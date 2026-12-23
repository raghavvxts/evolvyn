import { endpoint } from "../../../../../server/http";
import {
  listBriefingItems,
  saveBriefingItem,
} from "../../../../../server/briefing";
export const GET = endpoint(listBriefingItems);
export const POST = endpoint((request) => saveBriefingItem(request));
