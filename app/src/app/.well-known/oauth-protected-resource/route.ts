import { resourceMetadata } from "@arche/backend/mcp/http";
import { publicUrl } from "@/server/oauth";

export const dynamic = "force-dynamic";

export const GET = () => Response.json(resourceMetadata(publicUrl()));
