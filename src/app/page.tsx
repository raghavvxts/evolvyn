import { headers } from "next/headers";
import { Workspace } from "../components/workspace";
import { modules } from "../modules/registry";
export default async function Page() {
  await headers();
  return (
    <Workspace
      initialDate={new Intl.DateTimeFormat("en", {
        weekday: "long",
        month: "long",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date())}
      name={process.env.APP_NAME || "Evolvyn"}
      modules={modules.map((m) => m.register())}
    />
  );
}
