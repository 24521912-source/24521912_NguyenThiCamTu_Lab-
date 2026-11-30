// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_MESSAGE_LENGTH, ROOM_ID_PATTERN, supportMessageInputSchema } from './tools/supportMessageSchema';
import { SUPPORT_TOOL_NAME } from './webmcp/supportMessageTool';

const llmsTxt = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8');

describe('public/llms.txt', () => {
    it('documents the actual tool and its schema', () => {
        expect(llmsTxt).toContain(`### ${SUPPORT_TOOL_NAME}`);
        expect(llmsTxt).toContain(ROOM_ID_PATTERN.source);
        expect(llmsTxt).toContain(`1-${MAX_MESSAGE_LENGTH} characters`);
        for (const field of supportMessageInputSchema.required) {
            expect(llmsTxt).toContain(`\`${field}\``);
        }
    });

    it('states the consent policy, mock transport and lack of rate limiting honestly', () => {
        expect(llmsTxt).toMatch(/explicit human approval/i);
        expect(llmsTxt).toMatch(/local mock adapter/i);
        expect(llmsTxt).toMatch(/No enforced rate limit is implemented/);
        expect(llmsTxt).toMatch(/not a security control/i);
        expect(llmsTxt).toMatch(/consent is not authorization/i);
    });

    it('does not claim endpoints or expose secret-looking values', () => {
        expect(llmsTxt).toMatch(/No HTTP API is exposed/);
        expect(llmsTxt).not.toMatch(/https?:\/\/(?!.*example)/);
        expect(llmsTxt).not.toMatch(/(secret|api[_-]?key|token)\s*[:=]/i);
    });
});
