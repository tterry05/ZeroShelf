function apiKey() {
  return Deno.env.get("GEMINI_API_KEY");
}

function primaryModel() {
  return Deno.env.get("GEMINI_PRIMARY_MODEL") ?? "gemini-3-flash-preview";
}

function embeddingModel() {
  return Deno.env.get("GEMINI_EMBEDDING_MODEL") ?? "gemini-embedding-2";
}

function embeddingDimensions() {
  return Number(Deno.env.get("GEMINI_EMBEDDING_DIMENSIONS") ?? "768");
}

export type GeminiEmbeddingTaskType =
  | "TASK_TYPE_UNSPECIFIED"
  | "RETRIEVAL_QUERY"
  | "RETRIEVAL_DOCUMENT"
  | "SEMANTIC_SIMILARITY"
  | "CLASSIFICATION"
  | "CLUSTERING"
  | "QUESTION_ANSWERING"
  | "FACT_VERIFICATION"
  | "CODE_RETRIEVAL_QUERY";

function assertApiKey() {
  if (!apiKey()) {
    throw new Error("Missing GEMINI_API_KEY");
  }
}

function getTestStub<T extends (...args: any[]) => any>(name: string) {
  const stubs = (globalThis as typeof globalThis & {
    __zeroshelfTestStubs?: Map<string, unknown>;
  }).__zeroshelfTestStubs;
  return stubs?.get(name) as T | undefined;
}

type GeminiUserPart =
  | {
      text: string;
    }
  | {
      inlineData: {
        data: string;
        mimeType: string;
      };
    };

export async function callGeminiJson<T>({
  systemInstruction,
  userPrompt,
  userParts,
  responseJsonSchema,
  model = primaryModel(),
  thinkingLevel = "minimal",
  maxOutputTokens = 512
}: {
  systemInstruction: string;
  userPrompt: string;
  userParts?: GeminiUserPart[];
  responseJsonSchema: Record<string, unknown>;
  model?: string;
  thinkingLevel?: "minimal" | "low" | "medium" | "high";
  maxOutputTokens?: number;
}): Promise<T> {
  const stub = getTestStub<typeof callGeminiJson>("callGeminiJson");
  if (stub) {
    return await stub({
      systemInstruction,
      userPrompt,
      userParts,
      responseJsonSchema,
      model,
      thinkingLevel,
      maxOutputTokens
    });
  }

  assertApiKey();

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey() ?? ""
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: [
        {
          role: "user",
          parts: userParts && userParts.length > 0 ? userParts : [{ text: userPrompt }]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        responseJsonSchema,
        thinkingConfig: {
          thinkingLevel
        },
        maxOutputTokens
      }
    })
  });

  if (!response.ok) {
    throw new Error(`Gemini JSON request failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  const text =
    payload?.candidates?.[0]?.content?.parts
      ?.map((part: { text?: string }) => part.text ?? "")
      .join("") ?? "";

  if (!text.trim()) {
    throw new Error("Gemini JSON response did not contain text content");
  }

  return JSON.parse(text) as T;
}

export function getBackgroundModel() {
  return Deno.env.get("GEMINI_BACKGROUND_MODEL") ?? "gemini-3.1-flash-lite-preview";
}

function normalizeVector(values: number[]) {
  const magnitude = Math.hypot(...values);
  if (!Number.isFinite(magnitude) || magnitude === 0) {
    return values;
  }

  return values.map((value) => value / magnitude);
}

function isEmbedding2Model(model: string) {
  return model === "gemini-embedding-2";
}

function buildEmbedding2Prompt(
  text: string,
  options?: {
    taskType?: GeminiEmbeddingTaskType;
    title?: string;
  }
) {
  const normalizedText = text.trim();
  const normalizedTitle = options?.title?.trim();

  switch (options?.taskType) {
    case "RETRIEVAL_QUERY":
    case "CODE_RETRIEVAL_QUERY":
      return [
        "Task: embed this user query for semantic retrieval against recipe and meal-planning documents.",
        `Query: ${normalizedText}`
      ].join("\n");
    case "RETRIEVAL_DOCUMENT":
      return [
        "Task: embed this recipe document for semantic retrieval.",
        normalizedTitle ? `Title: ${normalizedTitle}` : null,
        `Document: ${normalizedText}`
      ]
        .filter(Boolean)
        .join("\n");
    case "SEMANTIC_SIMILARITY":
      return [
        "Task: embed this text for semantic similarity comparison.",
        `Text: ${normalizedText}`
      ].join("\n");
    case "CLASSIFICATION":
      return [
        "Task: embed this text for classification.",
        `Text: ${normalizedText}`
      ].join("\n");
    case "CLUSTERING":
      return [
        "Task: embed this text for clustering similar items.",
        `Text: ${normalizedText}`
      ].join("\n");
    case "QUESTION_ANSWERING":
      return [
        "Task: embed this text for question answering retrieval.",
        `Text: ${normalizedText}`
      ].join("\n");
    case "FACT_VERIFICATION":
      return [
        "Task: embed this text for fact verification retrieval.",
        `Text: ${normalizedText}`
      ].join("\n");
    default:
      return normalizedText;
  }
}

export async function embedText(
  text: string,
  options?: {
    taskType?: GeminiEmbeddingTaskType;
    title?: string;
  }
): Promise<number[]> {
  const stub = getTestStub<typeof embedText>("embedText");
  if (stub) {
    return await stub(text, options);
  }

  const [embedding] = await embedTexts([{ text, options }]);
  return embedding ?? [];
}

export async function embedTexts(
  inputs: Array<{
    text: string;
    options?: {
      taskType?: GeminiEmbeddingTaskType;
      title?: string;
    };
  }>
): Promise<number[][]> {
  const stub = getTestStub<typeof embedTexts>("embedTexts");
  if (stub) {
    return await stub(inputs);
  }

  assertApiKey();
  const modelName = embeddingModel();
  const dimensions = embeddingDimensions();
  const usesEmbedding2 = isEmbedding2Model(modelName);
  const requests = inputs
    .map(({ text, options }) => {
      const requestText = usesEmbedding2 ? buildEmbedding2Prompt(text, options) : text.trim();
      if (!requestText) {
        return null;
      }

      return {
        model: `models/${modelName}`,
        content: {
          parts: [{ text: requestText }]
        },
        taskType: usesEmbedding2 ? undefined : options?.taskType,
        title: usesEmbedding2 ? undefined : options?.taskType === "RETRIEVAL_DOCUMENT" ? options.title : undefined,
        outputDimensionality: dimensions
      };
    })
    .filter((request): request is NonNullable<typeof request> => request !== null);

  if (requests.length === 0) {
    return [];
  }

  const endpoint = requests.length === 1 ? "embedContent" : "batchEmbedContents";
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelName}:${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey() ?? ""
    },
    body: JSON.stringify(
      requests.length === 1
        ? {
            content: requests[0].content,
            taskType: requests[0].taskType,
            title: requests[0].title,
            outputDimensionality: requests[0].outputDimensionality
          }
        : {
            requests
          }
    )
  });

  if (!response.ok) {
    throw new Error(`Gemini embedding request failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  const valuesList =
    requests.length === 1
      ? [payload?.embedding?.values ?? payload?.embeddings?.[0]?.values ?? []]
      : Array.isArray(payload?.embeddings)
        ? payload.embeddings.map((embedding: { values?: number[] }) => embedding?.values ?? [])
        : [];

  return valuesList.map((values: unknown) => {
    if (!Array.isArray(values)) {
      return [];
    }

    // Gemini docs note that reduced-dimension outputs from gemini-embedding-001
    // should be normalized manually. Embedding 2 auto-normalizes truncated vectors.
    if (!usesEmbedding2 && modelName === "gemini-embedding-001" && dimensions !== 3072) {
      return normalizeVector(values as number[]);
    }

    return values as number[];
  });
}

export function formatSearchQuery(query: string) {
  return query.trim();
}
