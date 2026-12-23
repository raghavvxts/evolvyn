"use client";
import { ArrowUpRight, Check, ArrowRight } from "lucide-react";
import {
  sampleModules,
  type DirectionProps,
  type StudyTask,
  type StudyView,
} from "./model";
export function StudyNav({
  view,
  setView,
}: {
  view: StudyView;
  setView: (view: StudyView) => void;
}) {
  return (
    <nav aria-label="Sample workspace">
      {(["today", "focus", "modules"] as const).map((v) => (
        <button
          key={v}
          aria-current={view === v ? "page" : undefined}
          onClick={() => setView(v)}
        >
          {v === "today" ? "Today" : v === "focus" ? "Focus" : "Modules"}
        </button>
      ))}
    </nav>
  );
}
export function TaskToggle({
  task,
  toggle,
}: {
  task: StudyTask;
  toggle: (id: string) => void;
}) {
  return (
    <button
      className={`study-check ${task.done ? "is-done" : ""}`}
      aria-label={`${task.done ? "Reopen" : "Complete"} ${task.title}`}
      aria-pressed={task.done}
      onClick={() => toggle(task.id)}
    >
      {task.done ? <Check size={14} /> : null}
    </button>
  );
}
export function ModuleStudy() {
  return (
    <section className="study-modules" aria-label="Module library">
      {sampleModules.map((module, i) => (
        <article key={module}>
          <span>{String(i + 1).padStart(2, "0")}</span>
          <h2>{module}</h2>
          <p>
            {i === 0
              ? "The first module. A place to start your day."
              : "Retained on the product roadmap."}
          </p>
        </article>
      ))}
    </section>
  );
}
export function FocusStudy({
  tasks,
  toggle,
}: {
  tasks: StudyTask[];
  toggle: (id: string) => void;
}) {
  const current = tasks.find((t) => !t.done);
  return (
    <section className="study-focus">
      <span>One thing at a time</span>
      <h2>{current ? current.title : "A little breathing room."}</h2>
      <p>
        {current
          ? current.detail
          : "All sample priorities are complete. Reopen one in Today to try again."}
      </p>
      {current && (
        <button onClick={() => toggle(current.id)}>
          Mark complete
          <ArrowRight size={18} />
        </button>
      )}
    </section>
  );
}
export function ViewContent({
  props,
  children,
}: {
  props: DirectionProps;
  children: React.ReactNode;
}) {
  return props.view === "modules" ? (
    <ModuleStudy />
  ) : props.view === "focus" ? (
    <FocusStudy tasks={props.tasks} toggle={props.toggle} />
  ) : (
    children
  );
}
export function ReadButton({
  read,
  label = "Read briefing",
}: {
  read: () => void;
  label?: string;
}) {
  return (
    <button className="study-read" onClick={read}>
      {label}
      <ArrowUpRight size={17} />
    </button>
  );
}
