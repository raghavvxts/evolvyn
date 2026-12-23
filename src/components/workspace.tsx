"use client";
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import {
  Sun,
  Layers,
  Clock3,
  SlidersHorizontal,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Search,
  ChevronDown,
  Check,
  Leaf,
  Sparkles,
  RefreshCw,
  LogOut,
  CalendarDays,
  ChevronRight,
  Trash2,
  Circle,
  Menu,
  X,
  PanelLeftClose,
} from "lucide-react";
import { api } from "./api";
import { useWorkspace } from "./use-workspace";
import { ItemEditor } from "./item-editor";
import { SignIn } from "./sign-in";
import { BriefingCard } from "./briefing-card";
import { ModuleLibrary } from "./module-library";
import { PreferencesPanel } from "./preferences-panel";
import type { ItemRow } from "../modules/briefing/model";
import { date, type Module, type Execution } from "./types";
const views = [
  { id: "today", label: "Today", icon: Sun },
  { id: "history", label: "Briefing history", icon: Clock3 },
  { id: "modules", label: "Your modules", icon: Layers },
  { id: "settings", label: "Preferences", icon: SlidersHorizontal },
] as const;
export function Workspace({
  name,
  modules,
  initialDate,
}: {
  name: string;
  modules: Module[];
  initialDate: string;
}) {
  const {
    dateLabel,
    mobileDialog,
    view,
    mobile,
    setMobile,
    compact,
    setCompact,
    user,
    auth,
    items,
    setItems,
    nextItems,
    setNextItems,
    configs,
    history,
    setHistory,
    nextHistory,
    setNextHistory,
    message,
    setMessage,
    busy,
    search,
    setSearch,
    job,
    searchRef,
    reduce,
    load,
    action,
    save,
    enabled,
    connected,
    open,
    visible,
    latest,
    enable,
    generate,
    navigate,
  } = useWorkspace(initialDate);
  const nav = (
    <>
      <a href="/" className="brand">
        <span className="brand-mark">
          <Layers size={22} />
        </span>
        <span>
          {name}
          <span className="brand-period">.</span>
        </span>
      </a>
      <div className="workspace-label">
        <span className="avatar">
          {user?.email?.slice(0, 1).toUpperCase() || "P"}
        </span>
        <div>
          <strong>Personal space</strong>
          <span>Your everyday, considered.</span>
        </div>
        <ChevronDown size={14} />
      </div>
      <p className="nav-caption">Workspace</p>
      <nav aria-label="Main navigation">
        {views.map((v) => (
          <button
            key={v.id}
            className={`nav-item ${view === v.id ? "selected" : ""}`}
            aria-current={view === v.id ? "page" : undefined}
            onClick={() => navigate(v.id)}
          >
            <v.icon size={18} />
            <span>{v.label}</span>
            {view === v.id && (
              <motion.span
                layoutId="nav-dot"
                className="nav-dot"
                transition={{ type: "spring", stiffness: 450, damping: 35 }}
              />
            )}
          </button>
        ))}
      </nav>
      <div className="sidebar-note">
        <span className="tiny-symbol">
          <Leaf size={18} />
        </span>
        <p>
          A little more intention.
          <br />
          <strong>A little less noise.</strong>
        </p>
        <span>Built around what matters to you.</span>
      </div>
      <div className="sidebar-bottom">
        <span className="status-dot" />
        <span>
          {connected ? "Account connected" : "Your personal intelligence space"}
        </span>
        {connected && (
          <button
            aria-label="Sign out"
            className="icon-button"
            onClick={() =>
              action(async () => {
                await api("/auth/sign-out", { method: "POST" });
                window.location.reload();
              })
            }
          >
            <LogOut size={16} />
          </button>
        )}
      </div>
    </>
  );
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className={`app-shell ${compact ? "compact" : ""}`}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <aside className="sidebar">{nav}</aside>
        <dialog
          ref={mobileDialog}
          className="mobile-navigation"
          aria-label="Navigation"
          onCancel={() => setMobile(false)}
        >
          <button
            className="mobile-backdrop"
            aria-label="Close navigation"
            onClick={() => setMobile(false)}
          />
          <aside className="sidebar mobile-sidebar">
            <button
              className="mobile-close icon-button"
              aria-label="Close navigation"
              onClick={() => setMobile(false)}
            >
              <X size={20} />
            </button>
            {nav}
          </aside>
        </dialog>
        <div className="workspace-main">
          <header className="topbar">
            <div className="breadcrumb">
              <button
                className="icon-button desktop-control"
                aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
                onClick={() => setCompact(!compact)}
              >
                <PanelLeftClose size={17} />
              </button>
              <button
                className="icon-button mobile-control"
                aria-label="Open navigation"
                aria-expanded={mobile}
                onClick={() => setMobile(true)}
              >
                <Menu size={20} />
              </button>
              <span>Personal space</span>
              <ChevronRight size={12} />
              <strong>{views.find((v) => v.id === view)?.label}</strong>
            </div>
            <div className="topbar-right">
              <span className="private-label">
                <span className="status-dot" />A space of your own
              </span>
              <span
                className="top-avatar"
                aria-label={user?.email || "Personal account"}
              >
                {user?.email?.slice(0, 1).toUpperCase() || <Leaf size={17} />}
              </span>
            </div>
          </header>
          <main id="main" tabIndex={-1}>
            <div className="page-heading">
              <div>
                <p className="date-label">{dateLabel}</p>
                <h1>
                  {view === "today"
                    ? "A little clarity for your day."
                    : view === "history"
                      ? "Your days, in perspective."
                      : view === "modules"
                        ? "Make room for more."
                        : "A space that feels like you."}
                </h1>
                <p className="page-description">
                  {view === "today"
                    ? "Everything that matters. A little less of everything else."
                    : view === "history"
                      ? "A record of your briefings, and the work behind them."
                      : view === "modules"
                        ? "One connected platform. Built thoughtfully, one module at a time."
                        : "Your account, your channels, your pace."}
                </p>
              </div>
              {view === "today" && (
                <ItemEditor
                  onSave={save}
                  disabled={!connected || !enabled || busy}
                />
              )}
            </div>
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
                  onClick={() => setMessage("")}
                >
                  <X size={16} />
                </button>
              </div>
            )}
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={view}
                initial={{
                  opacity: 0,
                  transform: reduce ? "none" : "translateY(6px)",
                }}
                animate={{ opacity: 1, transform: "translateY(0px)" }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0.1 : 0.2 }}
              >
                {view === "today" && (
                  <>
                    <div className="today-grid">
                      <BriefingCard
                        latest={latest}
                        connected={connected}
                        enabled={enabled}
                        busy={busy}
                        generate={generate}
                      />
                      <aside className="focus-column">
                        <section className="focus-card">
                          <span className="icon-tile">
                            <Sparkles size={19} />
                          </span>
                          <p className="reading-label">
                            Small steps. Real progress.
                          </p>
                          <h3>
                            What deserves
                            <br />
                            your attention?
                          </h3>
                          <p>
                            A project to move forward. A deadline to remember.
                            One small thing for yourself.
                          </p>
                          <button
                            className="text-button"
                            onClick={() => {
                              document
                                .getElementById("priorities")
                                ?.scrollIntoView({
                                  behavior: reduce ? "instant" : "smooth",
                                });
                              searchRef.current?.focus({ preventScroll: true });
                            }}
                          >
                            Find your focus
                            <ArrowRight size={15} />
                          </button>
                        </section>
                        <section className="module-status">
                          <div className="section-heading">
                            <span className="small">
                              <span
                                className={`status-dot ${enabled ? "" : "neutral"}`}
                              />
                              Briefing module
                            </span>
                            <span className="muted small">
                              {enabled ? "Enabled" : "Not enabled"}
                            </span>
                          </div>
                          <p>
                            {enabled
                              ? "Your next briefing uses your latest saved items."
                              : "Enable your first module to start collecting priorities."}
                          </p>
                          <button
                            className="button subtle full"
                            disabled={!connected || busy}
                            onClick={enable}
                          >
                            {enabled ? "Pause Briefing" : "Enable Briefing"}
                            <ArrowUpRight size={14} />
                          </button>
                        </section>
                      </aside>
                    </div>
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
                            A place for the things you don’t want to lose sight
                            of.
                          </p>
                        </div>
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
                                {row.settings.done ? (
                                  <Check size={14} />
                                ) : (
                                  <Circle size={20} />
                                )}
                              </button>
                              <div className="task-description">
                                <strong>{row.settings.title}</strong>
                                {row.settings.notes && (
                                  <p>{row.settings.notes}</p>
                                )}
                              </div>
                              <span
                                className={`priority-tag ${row.settings.priority}`}
                              >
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
                              <ItemEditor
                                onSave={save}
                                disabled={busy}
                                row={row}
                              />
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
                                    await api(
                                      `/api/v1/briefing/items/${row.id}`,
                                      {
                                        method: "DELETE",
                                        body: JSON.stringify({
                                          expectedUpdatedAt: row.updated_at,
                                        }),
                                      },
                                    );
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
                    <section className="grow-strip">
                      <span className="grow-icon">
                        <Layers size={22} />
                      </span>
                      <div>
                        <h3>One space. More possibilities.</h3>
                        <p>
                          Projects, opportunities, learning and more. Your next
                          chapter is already on the roadmap.
                        </p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => navigate("modules")}
                      >
                        Explore modules
                        <ArrowRight size={16} />
                      </button>
                    </section>
                  </>
                )}
                {view === "history" && (
                  <section className="panel">
                    <div className="section-heading">
                      <h2>Briefing executions</h2>
                      <button
                        className="button subtle"
                        disabled={!connected || busy}
                        onClick={() => action(load)}
                      >
                        <RefreshCw size={15} />
                        Refresh
                      </button>
                    </div>
                    {job && (
                      <p className="muted small">
                        Latest request queued. Cloud dispatch must be configured
                        for execution.
                      </p>
                    )}
                    {!history.length ? (
                      <div className="empty-items">
                        <Clock3 size={28} />
                        <h3>A history worth coming back to.</h3>
                        <p>Your first executed briefing will appear here.</p>
                      </div>
                    ) : (
                      history.map((h) => (
                        <article key={h.id} className="history-row">
                          <span
                            className={`pill ${h.status === "succeeded" ? "success" : ""}`}
                          >
                            {h.status.replaceAll("_", " ")}
                          </span>
                          <div>
                            <h3>{h.summary || "Briefing execution"}</h3>
                            <p className="muted small">
                              {new Date(h.started_at).toLocaleString()}
                              {h.error_code ? ` · ${h.error_code}` : ""}
                            </p>
                          </div>
                        </article>
                      ))
                    )}
                    {nextHistory && (
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() =>
                          action(async () => {
                            const r = await api<{
                              executions: Execution[];
                              nextCursor: string | null;
                            }>(
                              `/api/v1/modules/briefing/history?limit=20&cursor=${encodeURIComponent(nextHistory)}`,
                            );
                            setHistory([...history, ...r.executions]);
                            setNextHistory(r.nextCursor);
                          })
                        }
                      >
                        Earlier runs
                        <ChevronDown size={15} />
                      </button>
                    )}
                  </section>
                )}
                {view === "modules" && (
                  <ModuleLibrary
                    modules={modules}
                    onOpen={() => navigate("today")}
                  />
                )}
                {view === "settings" && (
                  <PreferencesPanel
                    user={user}
                    enabled={enabled}
                    configs={configs}
                  />
                )}
              </motion.div>
            </AnimatePresence>
            <footer className="page-footer">
              <span>
                {name}
                <span className="brand-period">.</span> A little more
                considered.
              </span>
              <span>Made for your everyday.</span>
            </footer>
          </main>
        </div>
      </div>
    </MotionConfig>
  );
}
