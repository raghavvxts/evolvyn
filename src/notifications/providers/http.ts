import { NotificationDeliveryError } from "../worker";
export type ProviderFetch = typeof fetch;
export async function providerRequest(
  fetcher: ProviderFetch,
  url: string,
  init: RequestInit,
): Promise<{ status: number; headers: Headers; data: unknown }> {
  let response: Response;
  try {
    response = await fetcher(url, {
      ...init,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.any([
        init.signal ?? new AbortController().signal,
        AbortSignal.timeout(4500),
      ]),
    });
  } catch {
    // The request may have reached the provider. Do not blindly resend it.
    throw new NotificationDeliveryError(false, 0, true);
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    if (reader)
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 65536) {
          await reader.cancel();
          throw new Error("response_limit");
        }
        chunks.push(value);
      }
    return {
      status: response.status,
      headers: response.headers,
      data: JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown,
    };
  } catch {
    throw new NotificationDeliveryError(false, 0, true);
  } finally {
    reader?.releaseLock();
  }
}
export function retryAfter(headers: Headers): number {
  const raw = headers.get("retry-after");
  if (!raw) return 60;
  const seconds = /^\d+$/.test(raw)
    ? Number(raw)
    : Math.ceil((Date.parse(raw) - Date.now()) / 1000);
  return Number.isFinite(seconds) ? Math.min(86400, Math.max(1, seconds)) : 60;
}
