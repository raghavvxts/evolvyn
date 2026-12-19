import { configureModule } from "../../../../../../server/module-routes";
import { endpoint } from "../../../../../../server/http";
export async function PUT(
  request: Request,
  context: { params: Promise<{ moduleId: string }> },
) {
  const { moduleId } = await context.params;
  return endpoint((request) => configureModule(request, moduleId))(request);
}
