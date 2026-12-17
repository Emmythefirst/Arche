import { serverMetadata } from "@arche/backend/oauth/server";
import { publicUrl } from "@/server/oauth";

export const dynamic = "force-dynamic";

export const GET = () => Response.json(serverMetadata(publicUrl()));
