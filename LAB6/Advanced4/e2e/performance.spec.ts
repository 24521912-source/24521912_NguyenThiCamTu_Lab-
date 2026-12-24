import { cpus } from 'node:os';
import { expect, expectedText, outputText, setStream, signIn, streamStatus, test } from './fixtures.ts';

const RUNS = 5;
const TOKENS = 5000;
const RATE = 1000;
const CPU_SLOWDOWN = 6;
// Short enough to be typed while the stream runs, even on a slowed-down CPU.
const TYPED = 'typed while streaming';

type Mode = 'Baseline' | 'Batched';
interface Result {
  mode: Mode;
  updates: number;
  commits: number;
  inp: number;
  slowestKey: number;
  longTasks: number;
  longTaskMs: number;
}

const results: Result[] = [];

const median = (values: number[]) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? NaN;

// Each run uses a new page, because INP covers a whole page visit. The modes alternate, so a slow
// period of the computer does not affect only one of them.
for (let run = 1; run <= RUNS; run += 1) {
  for (const mode of ['Baseline', 'Batched'] as const) {
    test(`${mode} run ${run}`, async ({ page }) => {
      await signIn(page);
      await setStream(page, { tokens: TOKENS, rate: RATE, mode });
      const session = await page.context().newCDPSession(page);
      await session.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
      // INP can come from the click on Start, so key presses during the stream are recorded separately.
      const timings = await page.evaluateHandle(() => {
        const durations = { longTasks: [] as number[], keys: [] as number[] };
        new PerformanceObserver((list) => durations.longTasks.push(...list.getEntries().map((entry) => entry.duration))).observe({ type: 'longtask' });
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) if (entry.name === 'keydown') durations.keys.push(entry.duration);
        }).observe({ type: 'event', durationThreshold: 16 });
        return durations;
      });

      await page.getByRole('button', { name: 'Start' }).click();
      const draft = page.getByLabel('Draft your next message');
      await draft.click();
      await page.keyboard.type(TYPED, { delay: 100 });
      await expect(streamStatus(page)).toHaveText('Streaming…');
      await expect(streamStatus(page)).toHaveText(`Complete: ${TOKENS} tokens`, { timeout: 20_000 });
      await expect(draft).toHaveValue(TYPED);
      expect(await outputText(page)).toBe(expectedText(TOKENS));

      await expect.poll(() => page.evaluate(() => window.streamMetrics?.inp ?? null)).not.toBeNull();
      const { updates, commits, inp } = (await page.evaluate(() => window.streamMetrics))!;
      const { longTasks, keys } = await timings.jsonValue();
      results.push({
        mode,
        updates,
        commits,
        inp: inp!,
        slowestKey: Math.max(0, ...keys),
        longTasks: longTasks.length,
        longTaskMs: Math.round(longTasks.reduce((sum, ms) => sum + ms, 0)),
      });
      if (mode === 'Baseline') expect(updates).toBe(TOKENS);
      else expect(updates).toBeLessThan(TOKENS / 5);
    });
  }
}

test.afterAll(({ browser }) => {
  const row = (label: string, result: Omit<Result, 'mode'>) =>
    `| ${label} | ${result.updates} | ${result.commits} | ${result.inp} | ${result.slowestKey} | ${result.longTasks} | ${result.longTaskMs} |`;
  const lines = [`Chromium ${browser.version()}, Node.js ${process.version}, ${process.platform}, ${cpus()[0]?.model.trim()}`];
  for (const mode of ['Baseline', 'Batched'] as const) {
    const runs = results.filter((result) => result.mode === mode);
    const of = (key: Exclude<keyof Result, 'mode'>) => median(runs.map((result) => result[key]));
    lines.push(
      '',
      `| ${mode} | State updates | Commits | INP (ms) | Slowest key (ms) | Long tasks | Long task time (ms) |`,
      '| --- | --- | --- | --- | --- | --- | --- |',
      ...runs.map((result, index) => row(`Run ${index + 1}`, result)),
      row('Median', { updates: of('updates'), commits: of('commits'), inp: of('inp'), slowestKey: of('slowestKey'), longTasks: of('longTasks'), longTaskMs: of('longTaskMs') }),
    );
  }
  console.log(lines.join('\n'));
});
