"use client";
import { RefreshCw, Clock3, ChevronDown } from "lucide-react";
import { api } from "./api";
import type { Execution } from "./types";
import { useWorkspace } from "./use-workspace";
export function BriefingHistory({
  state,
}: {
  state: ReturnType<typeof useWorkspace>;
}) {
  const {
    busy,
    connected,
    action,
    load,
    job,
    history,
    nextHistory,
    setHistory,
    setNextHistory,
  } = state;
  return (
    <section className="panel">
      <div className="section-heading">
        <h2>Briefing executions</h2>
        <button
          className="button subtle"
          disabled={!connected || busy}
          onClick={() => action(load)}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      {job && (
        <p className="muted small">
          Latest request queued. Cloud dispatch must be configured for
          execution.
        </p>
      )}
      {!history.length ? (
        <div className="empty-items">
          <Clock3 size={28} />
          <h3>A history worth coming back to.</h3>
          <p>Your first executed briefing will appear here.</p>
        </div>
      ) : (
        history.map((h) => (
          <article key={h.id} className="history-row">
            <span
              className={`pill ${h.status === "succeeded" ? "success" : ""}`}
            >
              {h.status.replaceAll("_", " ")}
            </span>
            <div>
              <h3>{h.summary || "Briefing execution"}</h3>
              <p className="muted small">
                {new Date(h.started_at).toLocaleString()}
                {h.error_code ? ` · ${h.error_code}` : ""}
              </p>
            </div>
          </article>
        ))
      )}
      {nextHistory && (
        <button
          className="text-button"
          disabled={busy}
          onClick={() =>
            action(async () => {
              const r = await api<{
                executions: Execution[];
                nextCursor: string | null;
              }>(
                `/api/v1/modules/briefing/history?limit=20&cursor=${encodeURIComponent(nextHistory)}`,
              );
              setHistory([...history, ...r.executions]);
              setNextHistory(r.nextCursor);
            })
          }
        >
          Earlier runs
          <ChevronDown size={15} />
        </button>
      )}
    </section>
  );
}
