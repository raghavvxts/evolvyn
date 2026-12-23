"use client";
import { useState } from "react";
import {
  Activity,
  Command,
  ArrowUpRight,
  Focus,
  Grid2X2,
  Sun,
  Search,
  Terminal,
  CheckCircle2,
  Layers,
} from "lucide-react";
import type { DirectionProps, StudyView } from "./model";
import { ReadButton, TaskToggle, ViewContent } from "./shared";
export function Signal(props: DirectionProps) {
  const [filter, setFilter] = useState("");
  const open = props.tasks.filter((t) => !t.done).length;
  return (
    <div className="exploration signal">
      <aside className="signal-rail">
        <div className="signal-monogram">ev</div>
        <nav aria-label="Sample workspace">
          {(
            [
              { id: "today", label: "Today", Icon: Sun },
              { id: "focus", label: "Focus", Icon: Focus },
              { id: "modules", label: "Modules", Icon: Grid2X2 },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              aria-label={label}
              aria-current={props.view === id ? "page" : undefined}
              onClick={() => props.setView(id as StudyView)}
            >
              <Icon size={19} />
            </button>
          ))}
        </nav>
        <span className="signal-rail-end">
          <Terminal size={19} />
        </span>
      </aside>
      <div className="signal-body">
        <header className="signal-header">
          <a href="/prototypes/directions?v=2">
            {props.name}
            <span>/ workspace</span>
          </a>
          <span>
            <span className="signal-dot" />
            Design sandbox <Command size={13} />
          </span>
        </header>
        <div className="signal-heading">
          <div>
            <p>Personal operations / {props.view}</p>
            <h1>
              Stay ahead of your day<span>_</span>
            </h1>
          </div>
          <ReadButton read={props.read} label="Open briefing" />
        </div>
        <ViewContent props={props}>
          <div className="signal-status-grid">
            <div>
              <span>Priority queue</span>
              <strong>
                {open.toString().padStart(2, "0")}
                <small> open</small>
              </strong>
            </div>
            <div>
              <span>Completed in sandbox</span>
              <strong>
                {(props.tasks.length - open).toString().padStart(2, "0")}
                <small> / 03</small>
              </strong>
            </div>
            <div>
              <span>Briefing source</span>
              <strong className="signal-text-status">Manual inputs</strong>
            </div>
          </div>
          <div className="signal-grid">
            <section className="signal-queue">
              <div className="signal-panel-title">
                <span>
                  <Layers size={14} />
                  Priority queue
                </span>
                <span>{props.tasks.length} sample items</span>
              </div>
              <label className="signal-search">
                <Search size={14} />
                <input
                  aria-label="Filter sample queue"
                  placeholder="Filter the queue…"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
                <kbd>/</kbd>
              </label>
              <div className="signal-table-head">
                <span>State</span>
                <span>Item</span>
                <span>Scope</span>
              </div>
              {props.tasks
                .filter((t) =>
                  t.title.toLowerCase().includes(filter.toLowerCase()),
                )
                .map((task) => (
                  <div
                    key={task.id}
                    className={`signal-task ${task.done ? "done" : ""}`}
                  >
                    <TaskToggle task={task} toggle={props.toggle} />
                    <div>
                      <h2>{task.title}</h2>
                      <p>{task.detail}</p>
                    </div>
                    <span className="signal-tag">{task.category}</span>
                  </div>
                ))}
              {!props.tasks.some((t) =>
                t.title.toLowerCase().includes(filter.toLowerCase()),
              ) && (
                <p className="signal-no-results">
                  No sample items match that filter.
                </p>
              )}
              <div className="signal-queue-footer">
                <CheckCircle2 size={13} />
                <span>Local sandbox state · no account writes</span>
              </div>
            </section>
            <aside className="signal-notes">
              <div className="signal-panel-title">
                <span>
                  <Activity size={14} />
                  Briefing context
                </span>
                <span>01</span>
              </div>
              <div className="signal-note">
                <span className="signal-event-time">Build / next step</span>
                <h2>Give the idea a boundary.</h2>
                <p>
                  Define a problem, name the person who has it, and sketch the
                  smallest useful solution.
                </p>
                <button onClick={() => props.setView("focus")}>
                  Enter focus
                  <ArrowUpRight size={14} />
                </button>
              </div>
              <div className="signal-context-row">
                <span>Learning</span>
                <p>
                  Reading is exposure.
                  <br />
                  Practice is evidence.
                </p>
              </div>
              <div className="signal-context-row">
                <span>Career</span>
                <p>
                  Prepare the checklist.
                  <br />
                  Keep the next action clear.
                </p>
              </div>
            </aside>
          </div>
          <footer className="signal-footer">
            <span>
              <Terminal size={12} />
              evolvyn / daily-workspace
            </span>
            <span>Prototype data only · backend unchanged</span>
          </footer>
        </ViewContent>
      </div>
    </div>
  );
}
