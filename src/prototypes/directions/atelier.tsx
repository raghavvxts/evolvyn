"use client";
import { ArrowDownRight, ArrowUpRight, MoveUpRight } from "lucide-react";
import type { DirectionProps } from "./model";
import { ReadButton, StudyNav, TaskToggle, ViewContent } from "./shared";
export function Atelier(props: DirectionProps) {
  const open = props.tasks.filter((t) => !t.done).length;
  return (
    <div className="exploration atelier">
      <header className="atelier-masthead">
        <a href="/prototypes/directions?v=1" className="atelier-wordmark">
          {props.name}
          <span>Personal intelligence</span>
        </a>
        <StudyNav view={props.view} setView={props.setView} />
        <span className="atelier-edition">
          The everyday edition
          <ArrowUpRight size={15} />
        </span>
      </header>
      <ViewContent props={props}>
        <div className="atelier-title">
          <div>
            <span className="atelier-kicker">A considered start</span>
            <h1>
              Make room
              <br />
              for <em>what’s next.</em>
            </h1>
          </div>
          <p>
            A clear head.
            <br />A little direction.
            <br />
            Something worth building.
          </p>
          <ArrowDownRight className="atelier-arrow" size={72} />
        </div>
        <div className="atelier-rule">
          <span>Your daily briefing</span>
          <span>Three intentions. One day.</span>
        </div>
        <div className="atelier-columns">
          <article className="atelier-story">
            <div className="atelier-story-meta">
              <span>01 — The overview</span>
              <span>Sample briefing</span>
            </div>
            <h2>
              Less collecting.
              <br />
              More becoming.
            </h2>
            <p>
              You don’t need another list of things to read. You need a next
              step. Start by giving your next project a shape, then make time
              for one concept you want to understand.
            </p>
            <p className="atelier-story-last">
              Today’s invitation: turn something you’ve noticed into something
              you can make.
            </p>
            <ReadButton read={props.read} />
            <div className="atelier-footnote">
              <span>A thought to carry</span>
              <blockquote>
                “What could I build with
                <br />
                what I already know?”
              </blockquote>
            </div>
          </article>
          <section className="atelier-agenda">
            <div className="atelier-agenda-heading">
              <h2>The short list.</h2>
              <span>{open} to go</span>
            </div>
            {props.tasks.map((task, i) => (
              <article
                className={`atelier-task ${task.done ? "done" : ""}`}
                key={task.id}
              >
                <span className="atelier-task-number">0{i + 1}</span>
                <div>
                  <small>{task.category}</small>
                  <h3>{task.title}</h3>
                  <p>{task.detail}</p>
                </div>
                <TaskToggle task={task} toggle={props.toggle} />
              </article>
            ))}
            <button
              className="atelier-next"
              onClick={() => props.setView("focus")}
            >
              Give one thing your attention
              <MoveUpRight size={18} />
            </button>
          </section>
        </div>
        <footer className="atelier-bottom">
          <span>Discover with curiosity. Build with intention.</span>
          <span>{props.name} / Your next chapter</span>
        </footer>
      </ViewContent>
    </div>
  );
}
