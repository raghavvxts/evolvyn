"use client";
import { useRef, useState, useId, type FormEvent } from "react";
import { Plus, X, ArrowUpRight, Pencil } from "lucide-react";
import type { ItemRow, BriefingItem } from "../modules/briefing/model";
export function ItemEditor({
  onSave,
  disabled,
  row,
}: {
  row?: ItemRow;
  onSave: (item: BriefingItem, row?: ItemRow) => Promise<void>;
  disabled: boolean;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const editing = row;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    const date = String(f.get("dueAt") || "");
    setBusy(true);
    setError("");
    try {
      await onSave(
        {
          title: String(f.get("title")),
          notes: String(f.get("notes")),
          kind: f.get("kind") as BriefingItem["kind"],
          priority: f.get("priority") as BriefingItem["priority"],
          dueAt: date ? new Date(date).toISOString() : null,
          done: editing?.settings.done ?? false,
        },
        editing,
      );
      dialog.current?.close();
    } catch {
      setError("Could not save. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button
        className={row ? "icon-button" : "button primary"}
        aria-label={row ? `Edit ${row.settings.title}` : undefined}
        disabled={disabled}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        {row ? (
          <Pencil size={14} />
        ) : (
          <>
            <Plus size={16} />
            Add an item
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        className="editor"
        aria-labelledby={titleId}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <form onSubmit={submit} key={editing?.updated_at || "new"}>
          <div className="section-heading">
            <div>
              <p className="muted small">Make room for what matters</p>
              <h2 id={titleId}>A little intention.</h2>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Close item editor"
              disabled={busy}
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <label>
            What’s on your mind?
            <input
              name="title"
              defaultValue={editing?.settings.title}
              required
              maxLength={120}
              placeholder="One thing worth focusing on"
              autoFocus
            />
          </label>
          <div className="form-pair">
            <label>
              Type
              <select name="kind" defaultValue={editing?.settings.kind}>
                <option value="priority">Priority</option>
                <option value="deadline">Deadline</option>
                <option value="reminder">Reminder</option>
              </select>
            </label>
            <label>
              Importance
              <select
                name="priority"
                defaultValue={editing?.settings.priority || "normal"}
              >
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="low">Low</option>
              </select>
            </label>
          </div>
          <label>
            Due date <span className="muted">(optional, your local time)</span>
            <input
              name="dueAt"
              type="datetime-local"
              defaultValue={
                editing?.settings.dueAt
                  ? new Date(
                      Date.parse(editing.settings.dueAt) -
                        new Date(editing.settings.dueAt).getTimezoneOffset() *
                          60000,
                    )
                      .toISOString()
                      .slice(0, 16)
                  : ""
              }
            />
          </label>
          <label>
            A little context <span className="muted">(optional)</span>
            <textarea
              name="notes"
              defaultValue={editing?.settings.notes}
              maxLength={1000}
              rows={3}
              placeholder="Anything you want to remember"
            />
          </label>
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button className="button primary full" disabled={busy}>
            {busy ? "Saving…" : "Save item"}
            <ArrowUpRight size={16} />
          </button>
        </form>
      </dialog>
    </>
  );
}
