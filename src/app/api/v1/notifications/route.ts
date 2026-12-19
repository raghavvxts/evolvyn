import { endpoint } from "../../../../server/http";
import { readEventPage } from "../../../../server/event-pages";
export const GET = endpoint((request) =>
  readEventPage(request, "notifications"),
);
