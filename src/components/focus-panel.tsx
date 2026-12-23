"use client";
import { ArrowRight, Check, CalendarDays } from "lucide-react";
import { date } from "./types";
import { useWorkspace } from "./use-workspace";
export function FocusPanel({
  state,
}: {
  state: ReturnType<typeof useWorkspace>;
}) {
  const item = state.focusedItem;
  return (
    <section className="focus-workspace">
      <div className="focus-orbit" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <p className="muted small">
        {item ? "From your loaded priorities" : "Space for your next step"}
      </p>
      <h2>{item?.settings.title || "Start with one thing."}</h2>
      <p>
        {item?.settings.notes ||
          "Give one useful next step your attention. You can always come back for the rest."}
      </p>
      {item?.settings.dueAt && (
        <span className="focus-due">
          <CalendarDays size={16} />
          {date(item.settings.dueAt)}
        </span>
      )}
      <div>
        {item ? (
          <button
            className="button primary"
            disabled={state.busy}
            onClick={() =>
              state.action(async () =>
                state.save({ ...item.settings, done: true }, item),
              )
            }
          >
            Mark complete
            <Check size={17} />
          </button>
        ) : (
          <button
            className="button primary"
            onClick={() => state.navigate("today")}
          >
            Go to your priorities
            <ArrowRight size={17} />
          </button>
        )}
        <button className="text-button" onClick={() => state.navigate("today")}>
          Back to today
          <ArrowRight size={17} />
        </button>
      </div>
      {state.nextItems && (
        <p className="muted small">
          More items are available in Today. Load them to include them here.
        </p>
      )}
    </section>
  );
}
