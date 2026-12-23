import { z } from "zod";
const httpsUrl = z
  .url()
  .refine((value) => new URL(value).protocol === "https:", "HTTPS required");
export const environmentSchema = z
  .object({
    APP_NAME: z.string().min(1).default("Evolvyn"),
    APP_URL: httpsUrl,
    SUPABASE_URL: httpsUrl,
    SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    SUPABASE_SECRET_KEY: z.string().min(1),
    CRON_SECRET: z.string().min(32),
    TELEGRAM_BOT_TOKEN: z.string().min(1).optional(),
    TELEGRAM_WEBHOOK_SECRET: z
      .string()
      .regex(/^[A-Za-z0-9_-]{32,256}$/)
      .optional(),
    RESEND_API_KEY: z.string().min(1).optional(),
    EMAIL_FROM: z.email().optional(),
    EMAIL_REPLY_TO: z.email().optional(),
  })
  .superRefine((env, context) => {
    if (
      Boolean(env.TELEGRAM_BOT_TOKEN) !== Boolean(env.TELEGRAM_WEBHOOK_SECRET)
    )
      context.addIssue({
        code: "custom",
        message:
          "Telegram token and webhook secret must be configured together",
      });
    if (Boolean(env.RESEND_API_KEY) !== Boolean(env.EMAIL_FROM))
      context.addIssue({
        code: "custom",
        message: "Email key and sender must be configured together",
      });
  });
export function parseEnvironment(input: Record<string, string | undefined>) {
  // Empty deployment variables count as unconfigured optional integrations.
  return environmentSchema.parse(
    Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== ""),
    ),
  );
}
