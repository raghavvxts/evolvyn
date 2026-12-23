export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
  ) {
    super(code);
  }
}
export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(path, {
    ...options,
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const body = await response.json();
  if (!response.ok)
    throw new ApiError(body.error || "request_failed", response.status);
  return body as T;
}
export function errorMessage(error: unknown) {
  const code = error instanceof ApiError ? error.code : "";
  if (code === "setup_required")
    return "Cloud connection needs setup. Your workspace is ready; account access and saving will be available after deployment configuration.";
  if (code === "unauthorized")
    return "Sign in to save your priorities and generate a briefing.";
  if (code === "version_conflict")
    return "This item changed elsewhere. Refresh before trying again.";
  if (code === "module_disabled" || code === "invalid_reference")
    return "Enable Briefing before adding items or requesting a run.";
  if (code === "rate_limited")
    return "A few too many requests. Please try again in a minute.";
  return "That didn’t go through. Your saved data is unchanged. Please try again.";
}
