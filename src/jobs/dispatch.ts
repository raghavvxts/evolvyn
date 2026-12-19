export interface DispatchStage {
  name: string;
  budgetMs: number;
  run: () => Promise<"idle" | "completed" | "lease_lost">;
}
export async function dispatchStages(
  stages: readonly DispatchStage[],
  deadline: number,
  now = Date.now,
) {
  const counts: Record<string, { completed: number; lostLeases: number }> = {};
  if (!stages.length) return counts;
  // Rotate first stage each minute so persistent slow work cannot starve another queue.
  const offset = Math.floor(now() / 60000) % stages.length;
  for (let round = 0; round < 2; round++)
    for (let index = 0; index < stages.length; index++) {
      const stage = stages[(offset + index) % stages.length]!;
      if (now() >= deadline - stage.budgetMs) continue;
      const outcome = await stage.run();
      const count = counts[stage.name] ?? { completed: 0, lostLeases: 0 };
      if (outcome === "completed") count.completed++;
      if (outcome === "lease_lost") count.lostLeases++;
      counts[stage.name] = count;
    }
  return counts;
}
