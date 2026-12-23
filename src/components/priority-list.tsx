"use client";
import {
  Search,
  Plus,
  Check,
  Circle,
  CalendarDays,
  Trash2,
  ChevronDown,
} from "lucide-react";
import { api } from "./api";
import { date } from "./types";
import type { ItemRow } from "../modules/briefing/model";
import { ItemEditor } from "./item-editor";
import { useWorkspace } from "./use-workspace";
export function PriorityList({
  state,
}: {
  state: ReturnType<typeof useWorkspace>;
}) {
  const {
    busy,
    search,
    setSearch,
    searchRef,
    open,
    visible,
    save,
    action,
    load,
    items,
    setItems,
    nextItems,
    setNextItems,
  } = state;
  return (
    <section className="priorities-section" id="priorities">
      <div className="section-heading">
        <div>
          <h2>
            Your priorities
            <span className="count-label">
              {open.length}
              {nextItems ? "+" : ""}
            </span>
          </h2>
          <p className="muted small">
            A place for the things you don’t want to lose sight of.
          </p>
        </div>
        <ItemEditor
          onSave={save}
          disabled={!state.connected || !state.enabled || busy}
        />
        <div className="search-field">
          <Search size={16} />
          <input
            aria-label="Search loaded priorities"
            ref={searchRef}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Find an item…"
          />
          <kbd>⌘ K</kbd>
        </div>
      </div>
      <div className="task-list">
        {!visible.length ? (
          <div className="empty-items">
            <span className="empty-ring">
              <Plus size={20} />
            </span>
            <h3>
              {search
                ? "Nothing matches just yet."
                : "A little space for your next step."}
            </h3>
            <p>
              {search
                ? "Try another word. Search covers the items currently loaded."
                : "Add a priority, deadline or reminder. It will be here when you need it."}
            </p>
          </div>
        ) : (
          visible.map((row) => (
            <div
              className={`task-row ${row.settings.done ? "done" : ""}`}
              key={row.id}
            >
              <button
                className="check-button"
                disabled={busy}
                aria-label={`${row.settings.done ? "Reopen" : "Complete"} ${row.settings.title}`}
                aria-pressed={row.settings.done}
                onClick={() =>
                  action(async () =>
                    save(
                      {
                        ...row.settings,
                        done: !row.settings.done,
                      },
                      row,
                    ),
                  )
                }
              >
                {row.settings.done ? <Check size={14} /> : <Circle size={20} />}
              </button>
              <div className="task-description">
                <strong>{row.settings.title}</strong>
                {row.settings.notes && <p>{row.settings.notes}</p>}
              </div>
              <span className={`priority-tag ${row.settings.priority}`}>
                {row.settings.priority}
              </span>
              <span className="task-date">
                {row.settings.dueAt ? (
                  <>
                    <CalendarDays size={13} />
                    {date(row.settings.dueAt)}
                  </>
                ) : (
                  row.settings.kind
                )}
              </span>
              <ItemEditor onSave={save} disabled={busy} row={row} />
              <button
                className="icon-button"
                disabled={busy}
                aria-label={`Delete ${row.settings.title}`}
                onClick={() =>
                  action(async () => {
                    if (
                      !window.confirm(
                        `Delete “${row.settings.title}”? Saved briefing snapshots are retained.`,
                      )
                    )
                      return;
                    await api(`/api/v1/briefing/items/${row.id}`, {
                      method: "DELETE",
                      body: JSON.stringify({
                        expectedUpdatedAt: row.updated_at,
                      }),
                    });
                    await load();
                  })
                }
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
      {nextItems && (
        <button
          className="text-button"
          disabled={busy}
          onClick={() =>
            action(async () => {
              const r = await api<{
                items: ItemRow[];
                nextCursor: string | null;
              }>(
                `/api/v1/briefing/items?limit=50&cursor=${encodeURIComponent(nextItems)}`,
              );
              setItems([...items, ...r.items]);
              setNextItems(r.nextCursor);
            })
          }
        >
          Load more items
          <ChevronDown size={15} />
        </button>
      )}
    </section>
  );
}
