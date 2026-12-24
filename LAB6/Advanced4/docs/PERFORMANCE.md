# Baseline and batched streaming

These are synthetic lab measurements from one computer on 2026-12-24. They are not real-user INP, and they say nothing about percentiles in production.

## Result

Batching reduced the state updates from 5000 to about 250 per run. It did not improve INP: the median was 56 ms for the baseline and 64 ms with batching. The slowest key press during the stream was the same, 40 ms. Both modes stay below the 200 ms target.

## Scenario

`npm run build` and then `npm run test:perf` repeat the measurement.

| Setting | Value (the same for both modes) |
| --- | --- |
| Source | Synthetic stream, 5000 tokens, 1000 tokens per second, seed 1 |
| Browser | Chromium 161.0.8219.4, headless, CPU slowed down 6 times |
| Computer | Intel Core Ultra 7 255H, Windows, Node.js 24.14.0 |
| Interactions | Click Start, click the draft field, type 21 characters 100 ms apart |
| Runs | 5 per mode, alternating, each in a new page |

- **Baseline** calls the state setter once for every token, as a simple client would. Nothing slows it down on purpose.
- **Batched** collects tokens until the next animation frame and updates the state in `startTransition`.
- Both modes use the same stream, the same output component and the same final text, which every run checks.

INP comes from `web-vitals` with a threshold of 16 ms. It covers the whole page visit, including the click on Start. "Slowest key" is the longest `keydown` entry of the Event Timing API while the text was streaming. The browser rounds both to 8 ms. "Commits" counts the renders of the text that React committed.

## Measurements

| Baseline | State updates | Commits | INP (ms) | Slowest key (ms) | Long tasks | Long task time (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| Run 1 | 5000 | 283 | 56 | 40 | 0 | 0 |
| Run 2 | 5000 | 177 | 96 | 56 | 1 | 68 |
| Run 3 | 5000 | 277 | 64 | 48 | 0 | 0 |
| Run 4 | 5000 | 308 | 40 | 40 | 0 | 0 |
| Run 5 | 5000 | 307 | 32 | 32 | 0 | 0 |
| Median | 5000 | 283 | 56 | 40 | 0 | 0 |

| Batched | State updates | Commits | INP (ms) | Slowest key (ms) | Long tasks | Long task time (ms) |
| --- | --- | --- | --- | --- | --- | --- |
| Run 1 | 136 | 132 | 88 | 40 | 2 | 119 |
| Run 2 | 139 | 131 | 120 | 56 | 2 | 149 |
| Run 3 | 262 | 260 | 64 | 40 | 0 | 0 |
| Run 4 | 259 | 257 | 48 | 32 | 0 | 0 |
| Run 5 | 257 | 254 | 48 | 32 | 0 | 0 |
| Median | 257 | 254 | 64 | 40 | 0 | 0 |

## Why INP did not improve

- React already groups state updates that happen close together. Tokens arrive in network chunks, so 5000 updates of the baseline became only 177 to 308 commits.
- The output is cheap to render. Finished paragraphs are memoized, and only the last one changes.
- In a separate check of eight page visits at 500 tokens per second, the click on Start was the slowest interaction every time, once tied with a key press. It happens before any token arrives, so batching cannot make it faster.

Batching still gives a fixed upper limit of one update per frame that does not depend on how the network groups the tokens. Its benefit should grow when each update is expensive, for example with Markdown or syntax highlighting. That case was not measured.

## Limits of this measurement

- Other programs were running, and the values vary between runs. A difference of 8 ms is one rounding step, so the two INP medians should be read as equal.
- An earlier version of the test typed a longer text. One baseline run then finished streaming before the typing ended and failed. The text was shortened and the key measurement was added; the token count, the rate and the CPU setting did not change. The nine valid runs of that version also showed no INP improvement (72 to 96 ms for the baseline, 88 to 128 ms with batching).
