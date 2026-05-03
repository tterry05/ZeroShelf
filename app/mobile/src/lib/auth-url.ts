export type AuthRedirectParams = {
  accessToken?: string;
  code?: string;
  error?: string;
  errorCode?: string;
  errorDescription?: string;
  refreshToken?: string;
};

function readParams(source: string) {
  try {
    const url = new URL(source);
    const queryParams = new URLSearchParams(url.search);
    const fragmentParams = new URLSearchParams(url.hash.startsWith("#") ? url.hash.slice(1) : "");

    const read = (key: string) => queryParams.get(key) ?? fragmentParams.get(key) ?? undefined;

    return {
      accessToken: read("access_token"),
      code: read("code"),
      error: read("error"),
      errorCode: read("error_code"),
      errorDescription: read("error_description"),
      refreshToken: read("refresh_token")
    } satisfies AuthRedirectParams;
  } catch {
    return {} satisfies AuthRedirectParams;
  }
}

export function parseAuthRedirectUrl(url: string): AuthRedirectParams {
  return readParams(url);
}
