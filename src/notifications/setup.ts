export function notificationSetup(env: Record<string, string | undefined>) {
  return {
    telegram: {
      transport: "implemented",
      credentialsPresent: Boolean(
        env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_WEBHOOK_SECRET,
      ),
      active: false,
      liveTested: false,
    },
    email: {
      transport: "implemented",
      provider: "resend",
      credentialsPresent: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
      active: false,
      liveTested: false,
    },
    blockers: [
      "hosted_verification",
      "durable_provider_journal",
      "quota_reservations",
      "live_recipient_tests",
      "email_unsubscribe_and_delivery_callbacks",
    ],
  };
}
