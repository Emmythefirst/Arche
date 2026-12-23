import { registerClient } from "@arche/backend/oauth/server";
import { mayRegisterClient } from "@/server/accounts";
import { clientAddress } from "@/server/client-address";
import { authError, oauthStore, smallBody } from "@/server/oauth";

export async function POST(request: Request): Promise<Response> {
  if (!mayRegisterClient(clientAddress(request))) {
    return Response.json({ error: "temporarily_unavailable", error_description: "Too many registrations from here. Try again later." }, { status: 429 });
  }
  try {
    const client = registerClient(oauthStore(), JSON.parse(await smallBody(request)), Date.now());
    return Response.json(client, { status: 201 });
  } catch (error) {
    return authError(error);
  }
}
