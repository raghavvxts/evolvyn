import { notificationSetup } from "../../../../notifications/setup";
import { endpoint, json } from "../../../../server/http";
import { requireUser } from "../../../../server/session";
export const GET = endpoint(async (request) => {
  await requireUser(request);
  return json(notificationSetup(process.env));
});
