const apiKey = Deno.env.get("GEMINI_API_KEY");
const primaryModel = Deno.env.get("GEMINI_PRIMARY_MODEL") ?? "gemini-3-flash-preview";
const backgroundModel = Deno.env.get("GEMINI_BACKGROUND_MODEL") ?? "gemini-3.1-flash-lite-preview";
const embeddingModel = Deno.env.get("GEMINI_EMBEDDING_MODEL") ?? "gemini-embedding-001";
const embeddingDimensions = Number(Deno.env.get("GEMINI_EMBEDDING_DIMENSIONS") ?? "768");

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
  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY");
  }
}

export async function callGeminiJson<T>({
  systemInstruction,
  userPrompt,
  responseJsonSchema,
  model = primaryModel,
  thinkingLevel = "minimal",
  maxOutputTokens = 512
}: {
  systemInstruction: string;
  userPrompt: string;
  responseJsonSchema: Record<string, unknown>;
  model?: string;
  thinkingLevel?: "minimal" | "low" | "medium" | "high";
  maxOutputTokens?: number;
}): Promise<T> {
  assertApiKey();

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      system_instruction: {
        parts: [{ text: systemInstruction }]
      },
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }]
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
  return backgroundModel;
}

function normalizeVector(values: number[]) {
  const magnitude = Math.hypot(...values);
  if (!Number.isFinite(magnitude) || magnitude === 0) {
    return values;
  }

  return values.map((value) => value / magnitude);
}

export async function embedText(
  text: string,
  options?: {
    taskType?: GeminiEmbeddingTaskType;
    title?: string;
  }
): Promise<number[]> {
  assertApiKey();

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${embeddingModel}:embedContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify({
      content: {
        parts: [{ text }]
      },
      taskType: options?.taskType,
      title: options?.taskType === "RETRIEVAL_DOCUMENT" ? options.title : undefined,
      outputDimensionality: embeddingDimensions
    })
  });

  if (!response.ok) {
    throw new Error(`Gemini embedding request failed: ${response.status} ${await response.text()}`);
  }

  const payload = await response.json();
  const values = payload?.embedding?.values ?? payload?.embeddings?.[0]?.values ?? [];
  if (!Array.isArray(values)) {
    return [];
  }

  // Gemini docs note that reduced-dimension outputs from gemini-embedding-001
  // should be normalized manually. Embedding 2 auto-normalizes truncated vectors.
  if (embeddingModel === "gemini-embedding-001" && embeddingDimensions !== 3072) {
    return normalizeVector(values);
  }

  return values;
}

export function formatSearchQuery(query: string) {
  return `task: search result | query: ${query.trim()}`;
}
