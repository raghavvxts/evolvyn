"use client";
import { MotionConfig, motion } from "framer-motion";
import {
  Orbit,
  ArrowUpRight,
  ArrowRight,
  Sun,
  Focus,
  Layers,
  Clock3,
  SlidersHorizontal,
  LogOut,
  RefreshCw,
  X,
} from "lucide-react";
import { useWorkspace } from "./use-workspace";
import { api } from "./api";
import type { Module, ModuleView } from "./types";
import { AppearanceSwitch } from "./theme/switch";
import { SignIn } from "./sign-in";
import { BriefingCard } from "./briefing-card";
import { PriorityList } from "./priority-list";
import { BriefingHistory } from "./briefing-history";
import { FocusPanel } from "./focus-panel";
import { ModuleLibrary } from "./module-library";
import { PreferencesPanel } from "./preferences-panel";
const views = [
  { id: "today", label: "Today", Icon: Sun },
  { id: "focus", label: "Focus", Icon: Focus },
  { id: "modules", label: "Your modules", Icon: Layers },
  { id: "history", label: "Briefing history", Icon: Clock3 },
  { id: "settings", label: "Preferences", Icon: SlidersHorizontal },
] as const;
const headings: Record<
  ModuleView,
  { top: string; bottom: string; description: string }
> = {
  today: {
    top: "Your next",
    bottom: "starts here.",
    description: "A little curiosity goes a long way.",
  },
  focus: {
    top: "One thing.",
    bottom: "Your attention.",
    description: "Give your next step a little room.",
  },
  modules: {
    top: "More ways",
    bottom: "to evolve.",
    description: "One connected space. Eleven possibilities.",
  },
  history: {
    top: "Your days,",
    bottom: "in perspective.",
    description: "A record of your briefings and the work behind them.",
  },
  settings: {
    top: "Make space",
    bottom: "your own.",
    description: "Your account, your channels, your pace.",
  },
};
export function Workspace({
  name,
  modules,
  initialDate,
}: {
  name: string;
  modules: Module[];
  initialDate: string;
}) {
  const state = useWorkspace(initialDate);
  const {
    view,
    user,
    connected,
    auth,
    dateLabel,
    enabled,
    busy,
    latest,
    open,
    nextItems,
    message,
    reduce,
  } = state;
  const heading = headings[view];
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="orbit-workspace">
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <header className="orbit-header">
          <a href="/" className="orbit-wordmark">
            <span className="brand-symbol" aria-hidden="true">
              <Orbit size={24} />
            </span>
            {name}
          </a>
          <div className="orbit-account">
            <span>For the next version of you.</span>
            <AppearanceSwitch />
            <button
              className="orbit-avatar"
              aria-label="Account preferences"
              onClick={() => state.navigate("settings")}
            >
              {user?.email?.slice(0, 1).toUpperCase() || "You"}
            </button>
            {connected && (
              <button
                className="icon-button"
                aria-label="Sign out"
                disabled={busy}
                onClick={() =>
                  state.action(async () => {
                    await api("/auth/sign-out", { method: "POST" });
                    window.location.reload();
                  })
                }
              >
                <LogOut size={17} />
              </button>
            )}
          </div>
        </header>
        <main id="main" tabIndex={-1}>
          <section className="orbit-hero">
            <div>
              <p>{view === "today" ? dateLabel : heading.description}</p>
              <h1>
                {heading.top}
                <br />
                <span>{heading.bottom}</span>
              </h1>
            </div>
            {view === "today" ? (
              <div className="orbit-hero-note">
                <span className="orbit-mini-star" aria-hidden="true">
                  ✳
                </span>
                <p>
                  Discover something.
                  <br />
                  Understand it.
                  <br />
                  <strong>Make it yours.</strong>
                </p>
              </div>
            ) : (
              <button
                className="text-button"
                onClick={() => state.navigate("today")}
              >
                Back to today
                <ArrowRight size={17} />
              </button>
            )}
          </section>
          {auth === "loading" && (
            <p className="connection-state" role="status">
              Connecting to your workspace…
            </p>
          )}
          {(auth === "signed-out" || auth === "setup") && (
            <SignIn setup={auth === "setup"} />
          )}
          {message && (
            <div className="notice" role="status">
              <span>{message}</span>
              <button
                className="icon-button"
                aria-label="Dismiss message"
                onClick={() => state.setMessage("")}
              >
                <X size={16} />
              </button>
            </div>
          )}
          <motion.div
            key={view}
            initial={{ opacity: reduce ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.16 }}
          >
            {view === "today" && (
              <>
                <div className="orbit-canvas">
                  <BriefingCard
                    latest={latest}
                    connected={connected}
                    enabled={enabled}
                    busy={busy}
                    generate={state.generate}
                  />
                  <section className="orbit-steps">
                    <div className="orbit-steps-title">
                      <h2>Ahead of you</h2>
                      <span>
                        {connected
                          ? `${open.length}${nextItems ? "+" : ""} open`
                          : "Your next steps"}
                      </span>
                    </div>
                    {open.length ? (
                      open.slice(0, 3).map((item) => (
                        <article key={item.id}>
                          <div>
                            <span>
                              {item.settings.kind} · {item.settings.priority}
                            </span>
                            <h3>{item.settings.title}</h3>
                          </div>
                          <button
                            className="icon-button"
                            aria-label={`Focus on ${item.settings.title}`}
                            onClick={() => state.focusOn(item.id)}
                          >
                            <ArrowUpRight size={18} />
                          </button>
                        </article>
                      ))
                    ) : (
                      <div className="orbit-steps-empty">
                        <span className="orbit-empty-symbol" aria-hidden="true">
                          ↗
                        </span>
                        <h3>
                          A little room
                          <br />
                          for what matters.
                        </h3>
                        <p>
                          Your saved priorities appear here. Start with one
                          thing you want to move forward.
                        </p>
                      </div>
                    )}
                    <button
                      className="orbit-start"
                      onClick={() => {
                        document.getElementById("priorities")?.scrollIntoView({
                          behavior: reduce ? "instant" : "smooth",
                        });
                        state.searchRef.current?.focus({ preventScroll: true });
                      }}
                    >
                      See your priorities
                      <ArrowUpRight size={19} />
                    </button>
                  </section>
                  <section className="orbit-learning">
                    <span>Keep your curiosity.</span>
                    <div className="orbit-symbol" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                      <i />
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
                    <button onClick={() => state.navigate("focus")}>
                      Find your focus
                      <ArrowRight size={17} />
                    </button>
                  </section>
                </div>
                <div className="orbit-tools">
                  <div>
                    <span
                      className={`status-dot ${enabled ? "" : "neutral"}`}
                    />
                    <strong>
                      Briefing {enabled ? "enabled" : "not enabled"}
                    </strong>
                    <span>
                      {enabled
                        ? "Your next run uses your latest saved priorities."
                        : "Enable your first module to begin."}
                    </span>
                  </div>
                  <div>
                    <button
                      className="button subtle"
                      disabled={!connected || busy}
                      onClick={state.enable}
                    >
                      {enabled ? "Pause Briefing" : "Enable Briefing"}
                      <ArrowUpRight size={15} />
                    </button>
                    <button
                      className="icon-button"
                      aria-label="Refresh workspace"
                      disabled={!connected || busy}
                      onClick={() => state.action(state.load)}
                    >
                      <RefreshCw size={16} />
                    </button>
                  </div>
                </div>
                <PriorityList state={state} />
              </>
            )}
            {view === "focus" && <FocusPanel state={state} />}
            {view === "history" && <BriefingHistory state={state} />}
            {view === "modules" && (
              <ModuleLibrary
                modules={modules}
                onOpen={() => state.navigate("today")}
              />
            )}
            {view === "settings" && (
              <PreferencesPanel
                user={user}
                enabled={enabled}
                configs={state.configs}
                busy={busy}
                onSignOut={() =>
                  state.action(async () => {
                    await api("/auth/sign-out", { method: "POST" });
                    window.location.reload();
                  })
                }
              />
            )}
          </motion.div>
          <footer className="orbit-footer">
            <p>
              Progress has a rhythm.
              <br />
              <strong>Find yours.</strong>
            </p>
            <span>
              {name} ·{" "}
              {connected
                ? "Your personal workspace"
                : "A space for your next chapter"}
            </span>
          </footer>
        </main>
        <nav className="orbit-dock" aria-label="Main navigation">
          {views.map(({ id, label, Icon }) => (
            <button
              key={id}
              aria-label={label}
              aria-current={view === id ? "page" : undefined}
              onClick={() => state.navigate(id)}
            >
              <Icon size={18} />
              <span>
                {label === "Your modules"
                  ? "Modules"
                  : label === "Briefing history"
                    ? "History"
                    : label}
              </span>
            </button>
          ))}
        </nav>
      </div>
    </MotionConfig>
  );
}
