export async function openAuthSessionAsync() {
  return { type: "dismiss" } as const;
}

export function maybeCompleteAuthSession() {
  return undefined;
}
