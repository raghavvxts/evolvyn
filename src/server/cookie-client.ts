import { createServerClient, type CookieOptions } from "@supabase/ssr";
export interface SessionCookieAdapter {
  getAll(): { name: string; value: string }[];
  setAll(
    values: { name: string; value: string; options: CookieOptions }[],
  ): void;
}
export function boundedFetch(fetcher: typeof fetch = fetch): typeof fetch {
  return (input, init) =>
    fetcher(input, {
      ...init,
      signal: init?.signal
        ? AbortSignal.any([init.signal, AbortSignal.timeout(5000)])
        : AbortSignal.timeout(5000),
      cache: "no-store",
    });
}
export function createCookieClient(
  url: string,
  publishableKey: string,
  cookies: SessionCookieAdapter,
  fetcher: typeof fetch = fetch,
) {
  return createServerClient(url, publishableKey, {
    global: { fetch: boundedFetch(fetcher) },
    cookieOptions: { httpOnly: true, secure: true, sameSite: "lax", path: "/" },
    cookies,
  });
}
