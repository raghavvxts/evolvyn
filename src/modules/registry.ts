import { module as m0 } from "./briefing/index.js";
import { module as m1 } from "./project-sentinel/index.js";
import { module as m2 } from "./opportunity-radar/index.js";
import { module as m3 } from "./ai-intelligence/index.js";
import { module as m4 } from "./finance-ipo/index.js";
import { module as m5 } from "./release-radar/index.js";
import { module as m6 } from "./price-watcher/index.js";
import { module as m7 } from "./paper-scout/index.js";
import { module as m8 } from "./uptime-guardian/index.js";
import { module as m9 } from "./subscription-guardian/index.js";
import { module as m10 } from "./domain-deployment/index.js";

export const modules = [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10] as const;
export const moduleRegistry = new Map(
  modules.map((module) => [module.id, module]),
);
