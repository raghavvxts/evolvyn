"use client";
import { useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Sun, ArrowUpRight, ArrowRight, X } from "lucide-react";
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
  const dialog = useRef<HTMLDialogElement>(null);
  const reduce = useReducedMotion();
  return (
    <section className="orbit-brief">
      <motion.button
        className="orbit-brief-open"
        aria-label="Open saved briefing"
        disabled={!latest}
        onClick={() => dialog.current?.showModal()}
        whileHover={reduce ? {} : { transform: "translateY(-3px)" }}
      >
        <span className="orbit-card-top">
          <span className="orbit-chip">
            <Sun size={16} />
            The daily download
          </span>
          <ArrowUpRight size={24} />
        </span>
        <h2>
          {latest ? (
            <>
              Your day.
              <br />A clearer
              <br />
              perspective.
            </>
          ) : (
            <>
              A clear view.
              <br />A good place
              <br />
              to begin.
            </>
          )}
        </h2>
        <span className="orbit-snapshot">
          {latest
            ? `${latest.data.openItems ?? 0} open items · saved ${date(latest.created_at)}`
            : "Your priorities, brought together."}
        </span>
        <span className="orbit-brief-bottom">
          {latest ? "Read your briefing" : "Your first briefing starts here"}
          <ArrowRight size={18} />
        </span>
        <span className="orbit-art" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </motion.button>
      <div className="orbit-brief-actions">
        <button
          className="text-button"
          disabled={!connected || !enabled || busy}
          onClick={generate}
        >
          {busy
            ? "Working…"
            : latest
              ? "Refresh briefing"
              : "Generate briefing"}
          <ArrowUpRight size={16} />
        </button>
      </div>
      <dialog
        className="editor briefing-dialog"
        ref={dialog}
        aria-labelledby="saved-briefing-title"
      >
        <div className="section-heading">
          <span className="muted small">
            {latest ? `Saved ${date(latest.created_at)}` : "Daily briefing"}
          </span>
          <button
            className="icon-button"
            aria-label="Close saved briefing"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <h2 id="saved-briefing-title">Here’s what matters.</h2>
        <p className="muted">
          This is a saved snapshot. New item changes appear in your next
          executed briefing.
        </p>
        {latest?.data.bounded && (
          <p className="muted small">
            Based on the latest 100 open items; showing up to ten priorities.
          </p>
        )}
        <ol className="briefing-points">
          {latest?.data.items?.map((item, i) => (
            <li key={`${i}:${item.title}`}>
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
        {!latest?.data.items?.length && (
          <p className="muted">No open items were included in this snapshot.</p>
        )}
      </dialog>
    </section>
  );
}
