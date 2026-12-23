import { endpoint } from "../../../../../../server/http";
import {
  saveBriefingItem,
  deleteBriefingItem,
} from "../../../../../../server/briefing";
type Context = { params: Promise<{ id: string }> };
export async function PATCH(request: Request, context: Context) {
  const { id } = await context.params;
  return endpoint((r) => saveBriefingItem(r, id))(request);
}
export async function DELETE(request: Request, context: Context) {
  const { id } = await context.params;
  return endpoint((r) => deleteBriefingItem(r, id))(request);
}
