export function hostedTargetConfig(env: Record<string, string | undefined>) {
  const ref = env.HOSTED_VERIFY_PROJECT_REF;
  if (
    !ref ||
    !/^[a-z]{20}$/.test(ref) ||
    env.HOSTED_VERIFY_DISPOSABLE !== "true" ||
    env.SUPABASE_URL !== `https://${ref}.supabase.co` ||
    !env.SUPABASE_PUBLISHABLE_KEY
  )
    throw new Error("hosted_configuration_required");
  return {
    url: env.SUPABASE_URL,
    ref,
    publishable: env.SUPABASE_PUBLISHABLE_KEY,
  };
}
