import { z } from "zod";
export const briefingItemSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    notes: z.string().trim().max(1000).default(""),
    kind: z.enum(["priority", "deadline", "reminder"]),
    priority: z.enum(["high", "normal", "low"]),
    dueAt: z.iso.datetime({ offset: true }).nullable(),
    done: z.boolean().default(false),
  })
  .strict();
export type BriefingItem = z.infer<typeof briefingItemSchema>;
export type ItemRow = {
  id: string;
  updated_at: string;
  settings: BriefingItem;
};
export function buildBriefing(rows: ItemRow[], now: Date) {
  const active = rows.filter((r) => !r.settings.done);
  const rank = { high: 0, normal: 1, low: 2 };
  active.sort(
    (a, b) =>
      rank[a.settings.priority] - rank[b.settings.priority] ||
      (a.settings.dueAt
        ? Date.parse(a.settings.dueAt)
        : Number.MAX_SAFE_INTEGER) -
        (b.settings.dueAt
          ? Date.parse(b.settings.dueAt)
          : Number.MAX_SAFE_INTEGER) ||
      a.id.localeCompare(b.id),
  );
  const selected = active.slice(0, 10);
  const overdue = active.filter(
    (r) => r.settings.dueAt && Date.parse(r.settings.dueAt) < now.getTime(),
  ).length;
  const summary = active.length
    ? `${active.length} open item${active.length === 1 ? "" : "s"}${overdue ? `, ${overdue} overdue` : ""}. Start with ${selected[0]!.settings.title}.`
    : "A clear start. Add a priority, deadline or reminder to shape your next briefing.";
  return {
    summary,
    data: {
      generatedAt: now.toISOString(),
      openItems: active.length,
      overdue,
      items: selected.map(({ id, settings }) => ({
        id,
        title: settings.title,
        kind: settings.kind,
        priority: settings.priority,
        dueAt: settings.dueAt,
        done: settings.done,
      })),
      bounded: rows.length === 100,
    },
  };
}
