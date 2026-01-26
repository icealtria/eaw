/**
 * Utility for performing fetch with a timeout
 */

export interface FetchOptions extends RequestInit {
  timeout?: number;
}

/**
 * Fetch with a timeout
 * @param url The URL to fetch
 * @param options Fetch options including timeout in milliseconds
 * @returns The response object
 * @throws Error if the request times out or if the response is not OK
 */
export async function fetchWithTimeout(
  url: string,
  options: FetchOptions = {},
): Promise<Response> {
  const { timeout = 60000, ...fetchOptions } = options;

  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal,
    });
    clearTimeout(id);

    if (!response.ok) {
      const body = await response.text().catch(() => "No body");
      throw new Error(`HTTP error! status: ${response.status}, body: ${body}`);
    }

    return response;
  } catch (error: unknown) {
    clearTimeout(id);
    if (error instanceof Error) {
      if (error.name === "AbortError") {
        throw new Error(`Request timed out after ${timeout}ms`);
      }
      throw error;
    }
    throw new Error(String(error));
  }
}
