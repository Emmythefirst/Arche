import { registerClient } from "@arche/backend/oauth/server";
import { authError, oauthStore, smallBody } from "@/server/oauth";

export async function POST(request: Request): Promise<Response> {
  try {
    const client = registerClient(oauthStore(), JSON.parse(await smallBody(request)), Date.now());
    return Response.json(client, { status: 201 });
  } catch (error) {
    return authError(error);
  }
}
