import { z } from "zod";
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const channel = z.strictObject({
  enabled: z.boolean(),
  frequency: z.enum(["immediate", "daily", "weekly"]),
  digestTime: clock,
  weeklyDay: z.number().int().min(1).max(7),
});
export const notificationSettingsSchema = z.strictObject({
  paused: z.boolean(),
  timeZone: z
    .string()
    .max(100)
    .refine((zone) => {
      try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return true;
      } catch {
        return false;
      }
    }),
  minimumSeverity: z.enum([
    "informational",
    "low",
    "medium",
    "high",
    "critical",
  ]),
  quietHours: z
    .strictObject({ enabled: z.boolean(), start: clock, end: clock })
    .refine((q) => q.start !== q.end),
  criticalBypassQuiet: z.boolean(),
  channels: z.strictObject({ telegram: channel, email: channel }),
});
export const notificationDefaults = notificationSettingsSchema.parse({
  paused: false,
  timeZone: "UTC",
  minimumSeverity: "informational",
  quietHours: { enabled: false, start: "22:00", end: "07:00" },
  criticalBypassQuiet: false,
  channels: {
    telegram: {
      enabled: false,
      frequency: "immediate",
      digestTime: "09:00",
      weeklyDay: 1,
    },
    email: {
      enabled: false,
      frequency: "daily",
      digestTime: "09:00",
      weeklyDay: 1,
    },
  },
});
export const notificationPreferencesInput = z.strictObject({
  expectedVersion: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  settings: notificationSettingsSchema,
});
export const destinationInput = z.strictObject({
  expectedVersion: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});
