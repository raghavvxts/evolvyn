import type { BriefingItem } from "../modules/briefing/model";
export type Module = { id: string; name: string; purpose: string };
export type Config = {
  enabled: boolean;
  config: {
    enabled: boolean;
    notifications: { email: boolean; telegram: boolean };
    schedule?: { intervalMinutes: number; timeZone: string };
  };
};
export type Result = {
  id: string;
  module_id: string;
  created_at: string;
  data: {
    generatedAt?: string;
    openItems?: number;
    overdue?: number;
    items?: BriefingItem[];
    bounded?: boolean;
  };
};
export type Execution = {
  id: string;
  status: string;
  summary: string | null;
  started_at: string;
  error_code: string | null;
};

export function date(value: string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export type ModuleView = "today" | "focus" | "history" | "modules" | "settings";
