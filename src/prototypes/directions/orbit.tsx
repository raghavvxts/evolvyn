"use client";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  ArrowRight,
  Sun,
  Focus,
  LayoutGrid,
  Check,
  Orbit as OrbitIcon,
} from "lucide-react";
import type { DirectionProps } from "./model";
import { TaskToggle, ViewContent } from "./shared";
export function Orbit(props: DirectionProps) {
  const reduce = useReducedMotion();
  const done = props.tasks.filter((t) => t.done).length;
  return (
    <div className="exploration orbit">
      <header className="orbit-header">
        <a href="/prototypes/directions?v=3">
          <OrbitIcon size={27} />
          {props.name}
        </a>
        <div>
          <span>For the next version of you.</span>
          <span className="orbit-avatar">You</span>
        </div>
      </header>
      <ViewContent props={props}>
        <section className="orbit-hero">
          <div>
            <p>A little curiosity goes a long way.</p>
            <h1>
              Your next
              <br />
              <span>starts here.</span>
            </h1>
          </div>
          <div className="orbit-hero-note">
            <span className="orbit-mini-star">✳</span>
            <p>
              Discover something.
              <br />
              Understand it.
              <br />
              <strong>Make it yours.</strong>
            </p>
          </div>
        </section>
        <section className="orbit-canvas">
          <motion.button
            whileHover={reduce ? {} : { transform: "translateY(-4px)" }}
            className="orbit-brief"
            onClick={props.read}
          >
            <div>
              <span className="orbit-chip">
                <Sun size={15} />
                The daily download
              </span>
              <ArrowUpRight size={26} />
            </div>
            <h2>
              A clear view.
              <br />A good place
              <br />
              to begin.
            </h2>
            <span className="orbit-brief-bottom">
              Open your briefing
              <ArrowRight size={18} />
            </span>
            <span className="orbit-art" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
          </motion.button>
          <section className="orbit-steps">
            <div className="orbit-steps-title">
              <h2>Ahead of you</h2>
              <span>{done}/3 explored</span>
            </div>
            {props.tasks.map((task) => (
              <article className={task.done ? "done" : ""} key={task.id}>
                <div>
                  <span>{task.category}</span>
                  <h3>{task.title}</h3>
                </div>
                <TaskToggle task={task} toggle={props.toggle} />
              </article>
            ))}
            <button
              className="orbit-start"
              onClick={() => props.setView("focus")}
            >
              Take the next step
              <ArrowUpRight size={19} />
            </button>
          </section>
          <section className="orbit-learning">
            <span>Keep your curiosity.</span>
            <div className="orbit-symbol" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
            </div>
            <h2>
              Don’t just
              <br />
              save it.
              <br />
              <em>Try it.</em>
            </h2>
            <p>
              One concept. One small experiment.
              <br />
              Something you can call your own.
            </p>
            <button onClick={() => props.setView("focus")}>
              Find your focus
              <ArrowRight size={17} />
            </button>
          </section>
        </section>
        <footer className="orbit-footer">
          <p>
            Progress has a rhythm.
            <br />
            <strong>Find yours.</strong>
          </p>
          <span>Sample workspace · nothing sent or saved</span>
        </footer>
      </ViewContent>
      <nav className="orbit-dock" aria-label="Sample workspace">
        {(
          [
            { id: "today", label: "Today", Icon: Sun },
            { id: "focus", label: "Focus", Icon: Focus },
            { id: "modules", label: "Modules", Icon: LayoutGrid },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            aria-current={props.view === id ? "page" : undefined}
            onClick={() => props.setView(id)}
          >
            <Icon size={18} />
            {label}
            {props.view === id && <Check size={12} />}
          </button>
        ))}
      </nav>
    </div>
  );
}
