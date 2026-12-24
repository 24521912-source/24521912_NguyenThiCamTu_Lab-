/** Identity announced by the MCP server. */
export const SERVER_INFO = { name: 'webdev-qa-server', version: '1.0.0' } as const;

/** Protocol revision required by the assignment. The client pins it, so a downgrade fails loudly. */
export const PROTOCOL_VERSION = '2026-07-28';

export const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

/** For the approval-gated tool: it edits files, and an approved call cannot be repeated. */
export const MUTATING = { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false } as const;
