import { z } from "zod";
const version = z.number().int().min(0).max(2147483646);
const timestamp = z.iso.datetime({ offset: true });
const nullableText = (max: number) =>
  z.string().trim().min(1).max(max).nullable().default(null);
const skillKey = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(80);
export const careerSchema = z
  .object({
    geographicScope: z.literal("worldwide"),
    workArrangements: z
      .array(z.enum(["remote", "onsite", "hybrid"]))
      .min(1)
      .max(3)
      .refine((items) => new Set(items).size === items.length),
    includeInternational: z.boolean(),
    minimumStipend: z.number().min(0).max(1000000000),
    includeUnpaid: z.boolean(),
    notificationMode: z.enum(["quiet", "balanced", "immediate"]),
  })
  .strict();
export const shoppingSchema = z
  .object({
    enabledCategories: z
      .array(
        z.enum([
          "food_delivery",
          "groceries",
          "electronics",
          "clothing",
          "student_software",
          "travel",
          "movies_entertainment",
        ]),
      )
      .max(7)
      .refine((items) => new Set(items).size === items.length),
    notificationMode: z.enum(["quiet", "balanced", "immediate"]),
  })
  .strict();
export const preferenceDefaults = {
  career: {
    geographicScope: "worldwide",
    workArrangements: ["remote", "onsite", "hybrid"],
    includeInternational: true,
    minimumStipend: 0,
    includeUnpaid: true,
    notificationMode: "balanced",
  },
  shopping: {
    enabledCategories: [
      "food_delivery",
      "groceries",
      "electronics",
      "clothing",
      "student_software",
      "travel",
      "movies_entertainment",
    ],
    notificationMode: "balanced",
  },
  memory: { enabled: false, personalizationEnabled: false },
} as const;
export function defaultPreferences() {
  return {
    ...structuredClone(preferenceDefaults),
    schemaVersion: 1 as const,
    version: 0,
    epoch: 0,
  };
}
export const preferencesPatchSchema = z
  .object({
    expectedVersion: version,
    preferences: z
      .object({
        career: careerSchema.partial().optional(),
        shopping: shoppingSchema.partial().optional(),
        memory: z
          .object({
            enabled: z.boolean().optional(),
            personalizationEnabled: z.boolean().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .refine((value) => Object.keys(value).length > 0),
  })
  .strict();
export const preferenceResetSchema = z
  .object({ expectedVersion: version })
  .strict();
export const memoryRecordSchema = z
  .object({
    kind: z.enum([
      "learning",
      "struggle",
      "project",
      "technology",
      "opportunity",
      "goal",
    ]),
    activity: z.enum([
      "reading",
      "exploration",
      "guided_practice",
      "independent_practice",
      "assessment",
      "milestone",
      "reflection",
      "plan",
    ]),
    title: z.string().trim().min(1).max(200),
    details: z.string().max(2000).default(""),
    occurredAt: timestamp,
    approved: z.literal(true),
    evidenceIds: z
      .array(z.uuid())
      .max(10)
      .default([])
      .refine((ids) => new Set(ids).size === ids.length),
  })
  .strict();
const sourceUrl = z
  .url()
  .max(2048)
  .refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  }, "HTTPS URL without credentials required")
  .transform((value) => new URL(value).href)
  .pipe(z.string().max(2048));
export const evidenceSchema = z
  .object({
    kind: z.enum([
      "reading",
      "guided_practice",
      "independent_work",
      "assessment",
      "project_artifact",
    ]),
    assistance: z.enum(["none", "guided", "ai_assisted"]).default("none"),
    state: z.enum(["active", "disputed", "retracted"]).default("active"),
    title: z.string().trim().min(1).max(200),
    notes: z.string().max(2000).default(""),
    url: sourceUrl.nullable().default(null),
    skillKey: skillKey.nullable().default(null),
    scope: nullableText(200),
    observedAt: timestamp,
    expiresAt: timestamp.nullable().default(null),
    approved: z.literal(true),
  })
  .strict()
  .refine(
    (value) =>
      !value.expiresAt ||
      Date.parse(value.expiresAt) > Date.parse(value.observedAt),
    "Expiry must follow observation",
  );
export const skillClaimSchema = z
  .object({
    skillKey,
    scope: z.string().trim().min(1).max(200),
    level: z.enum(["foundation", "intermediate", "advanced"]),
    basis: z.enum(["self_reported", "demonstrated"]),
    evidenceId: z.uuid().nullable().default(null),
    rubric: nullableText(2000),
    rubricVersion: nullableText(80),
    assessmentOutcome: z
      .enum(["not_assessed", "passed", "needs_work"])
      .default("not_assessed"),
    assessedAt: timestamp.nullable().default(null),
    reviewDueAt: timestamp.nullable().default(null),
    confidence: z.enum(["low", "medium", "high"]),
    notes: z.string().max(2000).default(""),
    approved: z.literal(true),
  })
  .strict()
  .superRefine((value, context) => {
    if (
      value.basis === "demonstrated" &&
      (!value.evidenceId ||
        !value.rubric ||
        !value.rubricVersion ||
        value.assessmentOutcome !== "passed" ||
        !value.assessedAt ||
        !value.reviewDueAt)
    )
      context.addIssue({
        code: "custom",
        message:
          "Demonstration requires scoped evidence, a passed rubric assessment and review dates",
      });
    if (
      value.assessedAt &&
      value.reviewDueAt &&
      Date.parse(value.reviewDueAt) <= Date.parse(value.assessedAt)
    )
      context.addIssue({
        code: "custom",
        message: "Review must follow assessment",
      });
  });
export const writeSchemas = {
  records: z
    .object({
      expectedVersion: version,
      expectedEpoch: version,
      item: memoryRecordSchema,
    })
    .strict(),
  evidence: z
    .object({
      expectedVersion: version,
      expectedEpoch: version,
      item: evidenceSchema,
    })
    .strict(),
  skills: z
    .object({
      expectedVersion: version,
      expectedEpoch: version,
      item: skillClaimSchema,
    })
    .strict(),
};
export const deleteMemoryItemSchema = z
  .object({ expectedVersion: version.min(1), expectedEpoch: version })
  .strict();
export const eraseMemorySchema = z
  .object({
    expectedEpoch: version,
    confirm: z.literal("DELETE_PERSONAL_MEMORY"),
  })
  .strict();
export const memoryCollectionSchema = z.enum(["records", "evidence", "skills"]);
export type MemoryCollection = z.infer<typeof memoryCollectionSchema>;
