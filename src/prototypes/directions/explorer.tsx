"use client";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { MotionConfig } from "framer-motion";
import { X, ArrowRight } from "lucide-react";
import { Atelier } from "./atelier";
import { Signal } from "./signal";
import { Orbit } from "./orbit";
import { sampleTasks, type StudyView } from "./model";
const directions = [
  { name: "Atelier", Component: Atelier },
  { name: "Signal", Component: Signal },
  { name: "Orbit", Component: Orbit },
] as const;
function Study({ index, name }: { index: number; name: string }) {
  const [tasks, setTasks] = useState(() => sampleTasks.map((t) => ({ ...t })));
  const [view, setView] = useState<StudyView>("today");
  const dialog = useRef<HTMLDialogElement>(null);
  const Component = directions[index]!.Component;
  return (
    <>
      <Component
        name={name}
        tasks={tasks}
        view={view}
        setView={setView}
        toggle={(id) =>
          setTasks((current) =>
            current.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
          )
        }
        read={() => dialog.current?.showModal()}
      />
      <dialog
        className="direction-dialog"
        ref={dialog}
        aria-labelledby="sample-briefing-title"
      >
        <div>
          <span>Illustrative content · design preview</span>
          <button
            aria-label="Close sample briefing"
            onClick={() => dialog.current?.close()}
          >
            <X size={20} />
          </button>
        </div>
        <h2 id="sample-briefing-title">A direction for your day.</h2>
        <p>
          Start with your project outline. Give the problem a name, then decide
          the smallest thing you could build to test it.
        </p>
        <p>
          Next, revisit one concept and explain it without notes. Reading is a
          starting point; putting it into practice is a different step.
        </p>
        <ul>
          {tasks.map((t) => (
            <li key={t.id}>
              {t.done ? "Complete" : "Open"} · {t.title}
            </li>
          ))}
        </ul>
        <button
          className="direction-focus"
          onClick={() => {
            dialog.current?.close();
            setView("focus");
          }}
        >
          Focus on the next step
          <ArrowRight size={17} />
        </button>
      </dialog>
    </>
  );
}
export function DirectionExplorer({ name }: { name: string }) {
  const [current, setCurrent] = useState(0);
  const [replay, setReplay] = useState(0);
  const [ready, setReady] = useState(false);
  const picker = useRef<HTMLElement>(null);
  const highlight = useRef<HTMLSpanElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    const requested = parseInt(
      new URLSearchParams(window.location.search).get("v") || "1",
      10,
    );
    if (requested >= 1 && requested <= 3) setCurrent(requested - 1);
    const frame = requestAnimationFrame(() =>
      requestAnimationFrame(() => setReady(true)),
    );
    return () => cancelAnimationFrame(frame);
  }, []);
  function activate(index: number) {
    setCurrent(index);
    const url = new URL(window.location.href);
    url.searchParams.set("v", String(index + 1));
    window.history.replaceState(null, "", url);
  }
  useLayoutEffect(() => {
    function position() {
      const el = items.current[current];
      if (el && highlight.current) {
        highlight.current.style.width = `${el.offsetWidth}px`;
        highlight.current.style.transform = `translateX(${el.offsetLeft}px)`;
      }
    }
    position();
    window.addEventListener("resize", position);
    return () => window.removeEventListener("resize", position);
  }, [current]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          'input,textarea,select,[contenteditable="true"],dialog',
        ) ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey
      )
        return;
      const n = parseInt(event.key, 10);
      if (n >= 1 && n <= 3) activate(n - 1);
      else if (event.key === "ArrowRight") {
        event.preventDefault();
        activate((current + 1) % 3);
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        activate((current + 2) % 3);
      } else if (event.key.toLowerCase() === "r") setReplay((n) => n + 1);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [current]);
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <main className="direction-explorer" id="main">
        <nav
          ref={picker}
          className="proto-picker"
          aria-label="Prototype variants"
          data-ready={ready ? "" : undefined}
          data-position="top"
        >
          <span
            ref={highlight}
            className="proto-picker-highlight"
            aria-hidden="true"
          />
          {directions.map((direction, index) => (
            <button
              ref={(el) => {
                items.current[index] = el;
              }}
              className="proto-picker-item"
              data-active={current === index ? "" : undefined}
              aria-current={current === index ? "true" : undefined}
              key={direction.name}
              onClick={() => activate(index)}
            >
              {direction.name}
            </button>
          ))}
        </nav>
        <Study key={`${current}:${replay}`} index={current} name={name} />
        <div className="study-disclaimer">
          <span>Design study {current + 1}/3</span>
          <span>Sample content · no account changes</span>
          <span>1–3 to switch · ← → · R to reset</span>
        </div>
      </main>
    </MotionConfig>
  );
}
