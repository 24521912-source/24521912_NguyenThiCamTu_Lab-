import { createInterface } from 'node:readline/promises';
import type { Readable, Writable } from 'node:stream';
import type { AskHuman } from './approvalHost.ts';

/** Shows control and bidirectional characters as escapes, so file or model text cannot disguise what is displayed. */
export function printable(text: string): string {
  return text.replaceAll('\r\n', '\n').replace(/[^\P{C}\n\t]/gu, (char) => `\\u{${char.codePointAt(0)!.toString(16)}}`);
}

export interface PromptStreams {
  input: Readable & { isTTY?: boolean };
  output: Writable;
}

/**
 * Shows the exact diff and approves only when the operator types `approve` and the start of the diff hash.
 * Any other answer, end of input, a timeout or a non-interactive session denies the patch.
 */
export function terminalPrompt({ input, output }: PromptStreams = { input: process.stdin, output: process.stdout }, timeoutMs = 300_000): AskHuman {
  return async (patch) => {
    if (!input.isTTY) {
      output.write('Approval needs an interactive terminal. The patch is denied.\n');
      return false;
    }
    const expected = `approve ${patch.diffSha256.slice(0, 8)}`;
    output.write(
      `\n=== Review required: propose_a11y_patch ===\nTarget:          ${printable(patch.path)}\nSource revision: ${patch.sourceSha256}\nDiff hash:       ${patch.diffSha256}\n\n${printable(patch.diff)}\n`,
    );
    const terminal = createInterface({ input, output });
    // question() never settles when the input ends, so closing the interface aborts it.
    const ended = new AbortController();
    terminal.once('close', () => ended.abort());
    try {
      const answer = await terminal.question(`Type "${expected}" to apply this patch. Anything else denies it: `, {
        signal: AbortSignal.any([ended.signal, AbortSignal.timeout(timeoutMs)]),
      });
      return answer.trim() === expected;
    } catch {
      return false;
    } finally {
      terminal.close();
    }
  };
}
