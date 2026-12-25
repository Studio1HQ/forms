import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userFromApiKey } from "@/lib/api-keys";
import { appOrigin } from "@/lib/github";
import { allow } from "@/lib/http";
import { createMcpServer } from "@/lib/mcp";

const rpcError = (status: number, message: string, headers?: HeadersInit) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status, headers });

/** MCP over streamable HTTP, without sessions: every request carries its own key. */
export async function POST(request: Request) {
  const userId = await userFromApiKey(request);
  if (!userId) {
    return rpcError(401, `This One Forms key is missing or was deleted. Create one at ${appOrigin(request)}/mcp`, {
      "www-authenticate": "Bearer",
    });
  }
  if (!(await allow("mcp", userId, 600, 600))) return rpcError(429, "Too many requests. Wait a few minutes, then try again.");

  const server = createMcpServer(userId, appOrigin(request));
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(request);
}

const notAllowed = () => rpcError(405, "This server only accepts POST.", { allow: "POST" });
export { notAllowed as GET, notAllowed as DELETE };
