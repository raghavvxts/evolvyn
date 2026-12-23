import { headers } from "next/headers";
import { DirectionExplorer } from "../../../prototypes/directions/explorer";
import "./directions.css";
export default async function DirectionsPage() {
  await headers();
  return <DirectionExplorer name={process.env.APP_NAME || "Evolvyn"} />;
}
