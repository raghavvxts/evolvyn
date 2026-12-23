"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { useReducedMotion } from "framer-motion";
import type { ItemRow, BriefingItem } from "../modules/briefing/model";
import { api, ApiError, errorMessage } from "./api";
import type { Config, Result, Execution, ModuleView, Module } from "./types";
export function useWorkspace(initialDate: string) {
  const [dateLabel, setDateLabel] = useState(initialDate);
  useEffect(() => {
    setDateLabel(
      new Intl.DateTimeFormat(undefined, {
        weekday: "long",
        month: "long",
        day: "numeric",
      }).format(new Date()),
    );
  }, []);

  const [view, setModuleView] = useState<ModuleView>("today");
  const [user, setUser] = useState<{ email?: string } | null>(null);
  const [auth, setAuth] = useState<
    "loading" | "signed-out" | "setup" | "signed-in"
  >("loading");
  const [items, setItems] = useState<ItemRow[]>([]);
  const [nextItems, setNextItems] = useState<string | null>(null);
  const [configs, setConfigs] = useState<Record<string, Config>>({});
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [history, setHistory] = useState<Execution[]>([]);
  const [nextHistory, setNextHistory] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [job, setJob] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const reduce = useReducedMotion();
  const load = useCallback(async () => {
    const [m, i, r, h] = await Promise.all([
      api<{ modules: (Module & { configuration: Config | null })[] }>(
        "/api/v1/modules",
      ),
      api<{ items: ItemRow[]; nextCursor: string | null }>(
        "/api/v1/briefing/items?limit=50",
      ),
      api<{ results: Result[] }>("/api/v1/briefing"),
      api<{ executions: Execution[]; nextCursor: string | null }>(
        "/api/v1/modules/briefing/history?limit=20",
      ),
    ]);
    setConfigs(
      Object.fromEntries(
        m.modules
          .filter((x) => x.configuration)
          .map((x) => [x.id, x.configuration!]),
      ),
    );
    setItems(i.items);
    setNextItems(i.nextCursor);
    setResults(r.results.filter((x) => x.module_id === "briefing"));
    setHistory(h.executions);
    setNextHistory(h.nextCursor);
  }, []);
  useEffect(() => {
    let active = true;
    api<{ user: { email?: string } }>("/api/v1/session")
      .then(async (r) => {
        if (!active) return;
        setUser(r.user);
        setAuth("signed-in");
        await load();
      })
      .catch((e) => {
        if (!active) return;
        setAuth(
          e instanceof ApiError && e.status === 401 ? "signed-out" : "setup",
        );
        if (!(
          e instanceof ApiError &&
          (e.status === 401 || e.code === "setup_required")
        ))
          setMessage(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [load]);
  const requestedSearch = useRef(false);
  useEffect(() => {
    if (view === "today" && requestedSearch.current) {
      searchRef.current?.focus();
      requestedSearch.current = false;
    }
  }, [view]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        requestedSearch.current = true;
        setModuleView("today");
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, []);
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (e) {
      setMessage(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  async function save(item: BriefingItem, row?: ItemRow) {
    try {
      await api(`/api/v1/briefing/items${row ? `/${row.id}` : ""}`, {
        method: row ? "PATCH" : "POST",
        body: JSON.stringify({
          item,
          ...(row ? { expectedUpdatedAt: row.updated_at } : {}),
        }),
      });
      await load();
      setMessage(
        "Item saved. Your next briefing will include the latest changes.",
      );
    } catch (e) {
      setMessage(errorMessage(e));
      throw e;
    }
  }
  const enabled = configs.briefing?.enabled === true;
  const connected = auth === "signed-in";
  const open = items.filter((x) => !x.settings.done);
  const visible = items.filter((x) =>
    x.settings.title.toLowerCase().includes(search.toLowerCase()),
  );
  const latest = results[0];
  async function enable() {
    await action(async () => {
      const current = configs.briefing?.config;
      await api("/api/v1/modules/briefing/config", {
        method: "PUT",
        body: JSON.stringify({
          ...current,
          enabled: !enabled,
          notifications: current?.notifications ?? {
            email: false,
            telegram: false,
          },
        }),
      });
      await load();
    });
  }
  async function generate() {
    await action(async () => {
      const r = await api<{ jobId: string }>("/api/v1/modules/briefing/run", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
      });
      setJob(r.jobId);
      setMessage(
        "Briefing queued. It will run when the cloud dispatcher processes it. Refresh to check progress.",
      );
      await load();
    });
  }
  const navigate = (next: ModuleView) => {
    setModuleView(next);
    setMessage("");
  };
  const focusedItem = open.find((item) => item.id === focusedId) ?? open[0];
  const focusOn = (id: string) => {
    setFocusedId(id);
    navigate("focus");
  };
  return {
    focusedItem,
    focusOn,
    dateLabel,
    view,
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
  };
}
