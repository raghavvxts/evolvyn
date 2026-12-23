import { ArrowUpRight } from "lucide-react";
import type { Module } from "./types";
export function ModuleLibrary({
  modules,
  onOpen,
}: {
  modules: Module[];
  onOpen: () => void;
}) {
  return (
    <div className="module-grid">
      {modules.map((m, index) => (
        <section
          className={`module-card ${m.id === "briefing" ? "available" : ""}`}
          key={m.id}
        >
          <div className="section-heading">
            <span className="module-number">
              {String(index + 1).padStart(2, "0")}
            </span>
            <span className="pill">
              {m.id === "briefing" ? "First module" : "Integration pending"}
            </span>
          </div>
          <h2>{m.name.replace(/^Evolvyn /, "")}</h2>
          <p>{m.purpose}</p>
          {m.id === "briefing" ? (
            <button className="text-button" onClick={() => onOpen()}>
              Open Briefing
              <ArrowUpRight size={16} />
            </button>
          ) : (
            <span className="muted small">
              Requirements preserved · Not connected
            </span>
          )}
        </section>
      ))}
    </div>
  );
}
