import { token } from "@arche/backend/oauth/server";
import { authError, oauthStore, smallBody } from "@/server/oauth";

export async function POST(request: Request): Promise<Response> {
  try {
    const issued = token(oauthStore(), new URLSearchParams(await smallBody(request)), Date.now());
    return Response.json(issued, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return authError(error);
  }
}
