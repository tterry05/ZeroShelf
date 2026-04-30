export function jsonRequest(
  url: string,
  body: unknown,
  init?: RequestInit
) {
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    body: JSON.stringify(body),
    ...init
  });
}

export async function readJson<T>(response: Response) {
  return (await response.json()) as T;
}

export async function withEnv(values: Record<string, string>, action: () => Promise<void> | void) {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(values)) {
    previous.set(key, Deno.env.get(key));
    Deno.env.set(key, value);
  }

  try {
    return await action();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value == null) {
        Deno.env.delete(key);
      } else {
        Deno.env.set(key, value);
      }
    }
  }
}

export function stubModule<T extends object, K extends keyof T>(
  target: T,
  key: K,
  value: T[K]
) {
  const stubs = getTestStubs();
  const stubKey = String(key);
  const previous = stubs.get(stubKey);
  stubs.set(stubKey, value);
  return {
    restore() {
      if (previous) {
        stubs.set(stubKey, previous);
      } else {
        stubs.delete(stubKey);
      }
    }
  };
}

function getTestStubs() {
  const global = globalThis as typeof globalThis & {
    __zeroshelfTestStubs?: Map<string, unknown>;
  };
  if (!global.__zeroshelfTestStubs) {
    global.__zeroshelfTestStubs = new Map();
  }
  return global.__zeroshelfTestStubs;
}

export function responseJson<T>(value: T, init?: ResponseInit) {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: {
      "Content-Type": "application/json"
    },
    ...init
  });
}
