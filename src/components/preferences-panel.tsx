import { AppearanceSwitch } from "./theme/switch";
import { SlidersHorizontal, Bell, SunMoon } from "lucide-react";
import type { Config } from "./types";
export function PreferencesPanel({
  user,
  enabled,
  configs,
  onSignOut,
  busy,
}: {
  user: { email?: string } | null;
  enabled: boolean;
  configs: Record<string, Config>;
  onSignOut: () => void;
  busy: boolean;
}) {
  return (
    <div className="settings-grid">
      <section className="panel appearance-panel">
        <span className="icon-tile">
          <SunMoon size={20} />
        </span>
        <h2>A space in your light.</h2>
        <p className="muted">
          Choose your appearance. System follows your device’s setting.
        </p>
        <AppearanceSwitch expanded />
        <p className="small muted">Your choice applies to this browser.</p>
      </section>
      <section className="panel">
        <span className="icon-tile">
          <SlidersHorizontal size={20} />
        </span>
        <h2>Your workspace</h2>
        <dl className="settings-list">
          <div>
            <dt>Account</dt>
            <dd>{user?.email || "Not signed in"}</dd>
          </div>
          <div>
            <dt>Briefing</dt>
            <dd>{enabled ? "Enabled" : "Not enabled"}</dd>
          </div>
          <div>
            <dt>Schedule</dt>
            <dd>
              {configs.briefing?.config.schedule
                ? `Every ${configs.briefing.config.schedule.intervalMinutes} minutes · ${configs.briefing.config.schedule.timeZone}`
                : "Manual requests"}
            </dd>
          </div>
        </dl>
        <p className="muted small">
          Cloud execution requires a deployed dispatcher. No browser tab needs
          to stay open.
        </p>
        {user && (
          <button className="button subtle" disabled={busy} onClick={onSignOut}>
            Sign out of this browser
          </button>
        )}
      </section>
      <section className="panel">
        <span className="icon-tile">
          <Bell size={20} />
        </span>
        <h2>Delivery, at your pace.</h2>
        <p className="muted">
          Telegram and email share the same notification engine. Live provider
          delivery is not activated in this milestone.
        </p>
        <p className="small">
          Channel consent, verified destinations, quiet hours and digests remain
          managed by the existing backend. No messages are sent from this
          preview.
        </p>
      </section>
    </div>
  );
}
