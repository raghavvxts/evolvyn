import { z } from "zod";
const key = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/);
export const findingEventSchema = z
  .object({
    key,
    type: z.literal("module.finding"),
    version: z.literal(1),
    correlationKey: key,
    payload: z
      .object({
        subject: z.string().trim().min(1).max(200),
        details: z.string().trim().min(1).max(2000),
        severity: z.enum([
          "informational",
          "low",
          "medium",
          "high",
          "critical",
        ]),
        notify: z.boolean(),
      })
      .strict(),
  })
  .strict();
export const domainEventsSchema = z
  .array(findingEventSchema)
  .max(10)
  .refine(
    (events) =>
      new Set(events.map((event) => event.key)).size === events.length,
    "Duplicate event key",
  )
  .refine(
    (events) => Buffer.byteLength(JSON.stringify(events)) <= 32768,
    "Event batch too large",
  )
  .transform((events) =>
    [...events].sort((a, b) => a.key.localeCompare(b.key, "en")),
  );
export const resultDataSchema = z
  .record(z.string().min(1).max(80), z.json())
  .refine(
    (data) =>
      Object.keys(data).length <= 20 &&
      Buffer.byteLength(JSON.stringify(data)) <= 8192,
    "Result too large",
  );
export const executionEffectsSchema = z
  .object({
    data: resultDataSchema.default({}),
    events: domainEventsSchema.default([]),
  })
  .strict();
export type DomainEventInput = z.infer<typeof findingEventSchema>;
export type ResultData = z.infer<typeof resultDataSchema>;
