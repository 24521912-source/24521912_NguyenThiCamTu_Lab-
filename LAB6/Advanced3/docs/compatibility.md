# Gemini and remote MCP compatibility

Status: **partly verified live** on 2026-12-24 with `gemini-3.5-flash-lite` and a temporary HTTPS tunnel. Gemini reached the MCP server with the configured `Origin` and token: 15 requests, all answered 200 or 202. The review itself failed: `synthesize.ts` rejected the answer with "The model used a tool that is not allowed." The cause is still open. The other facts come from the installed packages and Google's documentation.

| Question | Finding | Source |
|---|---|---|
| Interactions API in the SDK | `ai.interactions.create()` exists | `@google/genai` 3.12.0 types |
| Remote MCP tool | `{ type: 'mcp_server', name, url, headers, allowed_tools: [{ mode, tools }] }` | same |
| Transport | Streamable HTTP only. SSE servers are not supported. | [Function calling guide](https://ai.google.dev/gemini-api/docs/function-calling) |
| Server name | No `-` in the name, so this project uses `pr_evidence` | same |
| Custom headers | Sent with every request to the server. No rule about `Origin` is stated. | same |
| Model | `gemini-3.8-flash` is in the model list. No page says which models support remote MCP. | [Interactions API](https://ai.google.dev/gemini-api/docs/interactions) |
| Step limit | There is no request field for it | SDK types |
| MCP protocol version Gemini sends | `2025-11-25`, without an `Mcp-Method` header | live run |
| Does the configured `Origin` arrive? | Yes, on every request | live run |

`GenerateContent` also has an `McpServer` type. The SDK marks it as unsupported on the Gemini API, so it is not an alternative.

## Lecture and SDK differences

- The 2026-07-28 protocol has no `initialize` handshake. It uses `server/discover`, and every request carries its protocol version. `initialize` works only for 2025-era clients.
- The SDK compares the `Mcp-Method`, `Mcp-Name` and `MCP-Protocol-Version` headers with the body and answers a contradiction with 400 and code -32020.
- The SDK's `originValidation()` lets a request without an `Origin` pass. The assignment does not, so `src/http/security.ts` checks it.

## How to finish this check

1. Start a tunnel: `cloudflared tunnel --url http://127.0.0.1:8787`.
2. Fill in `.env` as shown in `.env.example`.
3. Run `npm run smoke:gemini`. It prints each request that reached the server with its status, `Origin` and protocol version.

If `Origin` does not arrive, every row shows 403. The check must not be relaxed then: stop and choose an approved alternative.
