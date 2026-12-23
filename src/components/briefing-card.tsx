"use client";
import { Sun, Leaf, ArrowUpRight } from "lucide-react";
import { date, type Result } from "./types";
export function BriefingCard({
  latest,
  connected,
  enabled,
  busy,
  generate,
}: {
  latest: Result | undefined;
  connected: boolean;
  enabled: boolean;
  busy: boolean;
  generate: () => Promise<void>;
}) {
  return (
    <section className="briefing-card">
      <div className="section-heading">
        <div className="card-label">
          <span className="sage-icon">
            <Sun size={18} />
          </span>
          Your daily briefing
        </div>
        <span className="pill">
          {latest ? "Saved briefing" : "A fresh start"}
        </span>
      </div>
      <div className="briefing-content">
        <p className="reading-label">A moment to find your focus</p>
        <h2>
          {latest
            ? "Here’s what matters."
            : "Good days start\nwith a little intention."}
        </h2>
        <p className="briefing-intro">
          {latest
            ? `${latest.data.openItems ?? 0} open items in this saved snapshot. ${latest.data.overdue ? `${latest.data.overdue} past their due date.` : "Take things one considered step at a time."}`
            : "Your priorities, deadlines and reminders, brought together in one calm place. Start with what matters to you."}
        </p>
        {latest?.data.bounded && (
          <p className="muted small">
            Based on the latest 100 open items. Showing up to ten priorities.
          </p>
        )}
        {latest?.data.items?.length ? (
          <ol className="briefing-points">
            {latest.data.items.map((item, i) => (
              <li key={`${item.title}-${i}`}>
                <span>{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{item.title}</strong>
                  <small>
                    {item.kind}
                    {item.dueAt ? ` · ${date(item.dueAt)}` : ""}
                  </small>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="briefing-empty">
            <span className="fine-line" />
            <Leaf size={21} />
            <span className="fine-line" />
          </div>
        )}
      </div>
      <div className="briefing-footer">
        <span>
          <span className="status-dot" />
          {latest ? `Saved ${date(latest.created_at)}` : "Ready when you are"}
        </span>
        <button
          className="text-button"
          disabled={!connected || !enabled || busy}
          onClick={generate}
        >
          {busy ? "Working…" : "Generate briefing"}
          <ArrowUpRight size={16} />
        </button>
      </div>
    </section>
  );
}
