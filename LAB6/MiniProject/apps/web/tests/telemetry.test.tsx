import { act, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { recordBatch, recordVideoFps, telemetryAtom, useTelemetry } from '../src/state/telemetry.ts';

it('renders only the readers whose value changed', () => {
  let renders = 0;
  function Events() {
    renders += 1;
    return <p>{useTelemetry(({ liveEvents }) => liveEvents)} events</p>;
  }
  const before = telemetryAtom.get().liveEvents;
  render(<Events />);
  act(() => recordVideoFps(60));
  expect(renders).toBe(1);

  act(() => recordBatch(['2026-12-24T09:00:00.000Z', '2026-12-24T09:00:00.200Z'], Date.parse('2026-12-24T09:00:00.500Z')));
  expect(screen.getByText(`${before + 2} events`)).toBeInTheDocument();
  expect(renders).toBe(2);
  expect(telemetryAtom.get()).toMatchObject({ latencyMs: 300, videoFps: 60 });
});
