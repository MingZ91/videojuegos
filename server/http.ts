export const DEFAULT_FETCH_TIMEOUT_MS = 4500;

export interface FetchWithTimeoutOptions extends RequestInit {
  userAgent?: string;
}

export async function fetchWithTimeout(
  url: string,
  init?: FetchWithTimeoutOptions,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const { userAgent, headers, ...rest } = init ?? {};
    const mergedHeaders = new Headers(headers);
    if (userAgent && !mergedHeaders.has('User-Agent')) {
      mergedHeaders.set('User-Agent', userAgent);
    }
    return await fetch(url, {
      ...rest,
      headers: mergedHeaders,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
