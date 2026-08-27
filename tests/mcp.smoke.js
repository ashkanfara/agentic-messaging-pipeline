// Manual smoke test (not part of `npm test` — spawns a real subprocess and
// needs the HTTP server already running). Run with:
//   node src/server/index.js &
//   node tests/mcp.smoke.js
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const transport = new StdioClientTransport({ command: "node", args: ["src/mcp/server.js"] });
const client = new Client({ name: "smoke-test-client", version: "0.1.0" });
await client.connect(transport);

const tools = await client.listTools();
console.log("TOOLS:", tools.tools.map((t) => t.name));

const askResult = await client.callTool({ name: "ask_catalogue", arguments: { question: "what is your refund policy" } });
console.log("ASK_CATALOGUE:", askResult.content[0].text);

const listResult = await client.callTool({ name: "list_open_escalations", arguments: {} });
console.log("OPEN ESCALATIONS BEFORE:", listResult.content[0].text);

// Trigger a real escalation via the webhook so there's something to resolve.
await fetch("http://localhost:8080/webhook", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ id: "smoke-1", senderId: "smoke-user", channel: "dm", text: "terrible service, I want a refund" }),
});

const listResult2 = await client.callTool({ name: "list_open_escalations", arguments: {} });
console.log("OPEN ESCALATIONS AFTER TRIGGER:", listResult2.content[0].text);
const parsed = JSON.parse(listResult2.content[0].text);
const escId = parsed[0]?.id;

if (escId) {
  const resolveResult = await client.callTool({ name: "resolve_escalation", arguments: { id: escId, note: "smoke test resolution" } });
  console.log("RESOLVE RESULT:", resolveResult.content[0].text);
}

await client.close();
process.exit(0);
