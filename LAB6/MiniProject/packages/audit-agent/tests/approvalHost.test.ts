import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import type { ModelMessage } from 'ai';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { createAgent } from '../src/agent/createAgent.ts';
import { createMcpTools } from '../src/agent/mcpTools.ts';
import { StepBudget } from '../src/agent/stepBudget.ts';
import type { PatchCandidate } from '@s3t/mcp-audit-server/a11y/patchTypes';
import { ApprovalHost, type AskHuman } from '../src/host/approvalHost.ts';
import { terminalPrompt } from '../src/host/terminalPrompt.ts';
import { connectServer } from '@s3t/mcp-audit-server/mcp/client';
import { createGrantKey } from '@s3t/mcp-audit-server/security/approvalGrant';
import { tempProject } from '../../mcp-audit-server/tests/helpers.ts';
import { fakeModel, toolCall } from './fakeModel.ts';

const SOURCE = '<button id="save"></button>\n';
const INPUT = { path: 'index.html', rule: 'button-name', elementId: 'save', accessibleName: 'Save' };

async function runOnce(ask: AskHuman, input: object = INPUT) {
  const root = await tempProject({ 'index.html': SOURCE });
  const grantKey = createGrantKey();
  const client = await connectServer({ root, grantKey });
  onTestFinished(() => client.close());
  const host = new ApprovalHost({ client, root, grantKey, ask });
  const prompts: string[] = [];
  const model = fakeModel([[toolCall('propose_a11y_patch', input)], 'done'], (options) => prompts.push(JSON.stringify(options.prompt)));
  const agent = createAgent(model, await createMcpTools(client, (id, value) => host.execute(id, value)), new StepBudget());
  const messages: ModelMessage[] = [{ role: 'user', content: 'fix' }];

  const paused = await agent.generate({ messages });
  const request = paused.content.find((part) => part.type === 'tool-approval-request');
  if (!request) throw new Error('The agent did not pause for approval.');
  const source = () => readFile(path.join(root, 'index.html'), 'utf8');
  expect(await source()).toBe(SOURCE);
  const review = await host.review(request.toolCall.toolCallId, request.toolCall.input);
  messages.push(...paused.responseMessages, { role: 'tool', content: [{ type: 'tool-approval-response', approvalId: request.approvalId, ...review }] });
  const resumed = await agent.generate({ messages });
  return { review, resumed, prompts, source, host, root };
}

describe('approval host', () => {
  it('pauses before the patch, then applies it after approval of the exact diff', async () => {
    const ask = vi.fn<AskHuman>(async () => true);
    const run = await runOnce(ask);
    expect(ask).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ path: 'index.html', diff: expect.stringContaining('+<button aria-label="Save" id="save">') }));
    expect(await run.source()).toBe('<button aria-label="Save" id="save"></button>\n');
    expect(run.resumed.text).toBe('done');
    // The model learns the outcome but never sees a grant.
    expect(run.prompts.at(-1)).toContain('"applied":true');
    expect(run.prompts.join()).not.toMatch(/grant|nonce|[\w-]{80,}\.[\w-]{43}/);
  });

  it.each<[string, AskHuman]>([
    ['denial', async () => false],
    ['a prompt failure', () => Promise.reject(new Error('EOF'))],
    ['a truthy answer that is not true', async () => 'yes' as unknown as boolean],
  ])('changes nothing after %s', async (_label, ask) => {
    const run = await runOnce(ask);
    expect(run.review.approved).toBe(false);
    expect(await run.source()).toBe(SOURCE);
    expect(run.prompts.at(-1)).toContain('denied');
  });

  it('does not ask the human about a patch that cannot be previewed', async () => {
    const ask = vi.fn<AskHuman>(async () => true);
    const run = await runOnce(ask, { ...INPUT, elementId: 'missing' });
    expect(ask).not.toHaveBeenCalled();
    expect(run.review).toMatchObject({ approved: false, reason: expect.stringContaining('found 0') });
  });

  it('cannot execute without a review, twice, or after the source changed', async () => {
    const run = await runOnce(async () => false);
    await expect(run.host.execute('call-x', INPUT)).rejects.toThrow('approval is required');
    const approving = await runOnce(async () => true);
    await expect(approving.host.execute('call-x', INPUT)).rejects.toThrow('approval is required');
    await writeFile(path.join(approving.root, 'index.html'), SOURCE);
    expect((await approving.host.review('call-y', INPUT)).approved).toBe(true);
    await writeFile(path.join(approving.root, 'index.html'), `${SOURCE}<!-- edit -->`);
    await expect(approving.host.execute('call-y', INPUT)).rejects.toThrow('source changed');
  });
});

describe('terminal prompt', () => {
  const patch: PatchCandidate = { id: 'i', path: 'index.html', diffSha256: 'abcdef1234', sourceSha256: 's', diff: '-a\r\n+b\u001b[2K\u202e\n' };

  async function answer(text: string | null, isTTY = true, timeoutMs = 5_000) {
    const input = Object.assign(new PassThrough(), { isTTY });
    const output = new PassThrough();
    if (text === null) input.end();
    else input.write(text);
    const approved = await terminalPrompt({ input, output }, timeoutMs)(patch);
    return { approved, shown: String(output.read()) };
  }

  it('approves only the exact phrase and shows the target, hashes and a safe diff', async () => {
    const { approved, shown } = await answer('approve abcdef12\n');
    expect(approved).toBe(true);
    for (const text of ['index.html', 'Source revision: s', 'abcdef1234', '-a\n+b\\u{1b}[2K\\u{202e}\n']) expect(shown).toContain(text);
  });

  it.each(['\n', 'y\n', 'yes\n', 'approve\n', 'approve 00000000\n', 'APPROVE abcdef12\n'])('denies %j', async (text) => {
    expect((await answer(text)).approved).toBe(false);
  });

  it('denies on end of input, timeout and non-interactive sessions', async () => {
    expect((await answer(null)).approved).toBe(false);
    expect((await answer('', true, 50)).approved).toBe(false);
    expect((await answer('approve abcdef12\n', false)).approved).toBe(false);
  });
});
