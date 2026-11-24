import { env } from "cloudflare:workers";
import { forwardApi } from "../../../lib/proxy";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ path: string[] }> };
async function handler(request: Request, context: Context) {
  const { path } = await context.params;
  return forwardApi(request, path, env.SCOUTIQ_API_ORIGIN);
}
export {
  handler as GET,
  handler as POST,
  handler as PATCH,
  handler as PUT,
  handler as DELETE,
  handler as HEAD,
};
