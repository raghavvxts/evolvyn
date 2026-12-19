import { enqueueModule } from "../../../../../../server/module-routes";
import { endpoint } from "../../../../../../server/http";
export async function POST(
  request: Request,
  context: { params: Promise<{ moduleId: string }> },
) {
  const { moduleId } = await context.params;
  return endpoint((request) => enqueueModule(request, moduleId))(request);
}
