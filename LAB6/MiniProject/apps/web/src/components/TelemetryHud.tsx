import { useTelemetry } from '../state/telemetry.ts';
import type { Telemetry } from '../state/telemetry.ts';

const orDash = (value: number | null, unit: string) => (value === null ? 'No data yet' : `${Math.round(value)} ${unit}`);

const READINGS: { label: string; select: (telemetry: Telemetry) => string }[] = [
  { label: 'Live events', select: ({ liveEvents }) => String(liveEvents) },
  { label: 'Largest batch', select: ({ largestBatch }) => String(largestBatch) },
  { label: 'Delivery time', select: ({ latencyMs }) => orDash(latencyMs, 'ms') },
  { label: 'Reel playback', select: ({ videoFps }) => orDash(videoFps, 'fps') },
];

function Reading({ label, select }: (typeof READINGS)[number]) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{useTelemetry(select)}</dd>
    </div>
  );
}

/** Not a live region: these numbers change often and would interrupt a screen reader. */
export function TelemetryHud() {
  return (
    <details className="hud">
      <summary>Telemetry</summary>
      <dl>
        {READINGS.map((reading) => (
          <Reading key={reading.label} {...reading} />
        ))}
      </dl>
    </details>
  );
}
