/**
 * Fictional FPS telemetry and handcam evidence clips.
 *
 * All player handles, matches and measurements below are invented for
 * Lab 5 demonstration purposes. They are not verified evidence about
 * any real person.
 */
export const DATASET_NOTICE =
    'All clips are fictional demonstration data and are not evidence about real people.';

const rawClips = [
    {
        id: 'clip-001',
        player: 'NovaStrike',
        title: 'Harbor round 7 flick sequence',
        source: 'telemetry',
        fps: 144,
        recordedAt: '2026-10-02T14:05:00Z',
        telemetry: {
            map: 'Harbor',
            round: 7,
            avgFrameTimeMs: 6.9,
            pingMs: 22,
            inputLatencyMs: 11,
        },
    },
    {
        id: 'clip-002',
        player: 'NovaStrike',
        title: 'Harbor round 7 handcam view',
        source: 'handcam',
        fps: 60,
        recordedAt: '2026-10-02T14:05:00Z',
        telemetry: {
            map: 'Harbor',
            round: 7,
            avgFrameTimeMs: 16.7,
            pingMs: 22,
            inputLatencyMs: 11,
        },
    },
    {
        id: 'clip-003',
        player: 'NovaPulse',
        title: 'Foundry retake with frame drops',
        source: 'telemetry',
        fps: 98,
        recordedAt: '2026-10-05T09:40:00Z',
        telemetry: {
            map: 'Foundry',
            round: 12,
            avgFrameTimeMs: 10.2,
            pingMs: 48,
            inputLatencyMs: 19,
        },
    },
    {
        id: 'clip-004',
        player: 'EchoWarden',
        title: 'Skyline clutch 1v3',
        source: 'telemetry',
        fps: 240,
        recordedAt: '2026-10-08T18:20:00Z',
        telemetry: {
            map: 'Skyline',
            round: 15,
            avgFrameTimeMs: 4.2,
            pingMs: 15,
            inputLatencyMs: 8,
        },
    },
    {
        id: 'clip-005',
        player: 'EchoWarden',
        title: 'Skyline clutch handcam view',
        source: 'handcam',
        fps: 60,
        recordedAt: '2026-10-08T18:20:00Z',
        telemetry: {
            map: 'Skyline',
            round: 15,
            avgFrameTimeMs: 16.7,
            pingMs: 15,
            inputLatencyMs: 8,
        },
    },
    {
        id: 'clip-006',
        player: 'QuietLynx',
        title: 'Canal defuse under smoke',
        source: 'telemetry',
        fps: 165,
        recordedAt: '2026-10-11T21:10:00Z',
        telemetry: {
            map: 'Canal',
            round: 3,
            avgFrameTimeMs: 6.1,
            pingMs: 31,
            inputLatencyMs: 12,
        },
    },
];

function freezeClip(clip) {
    return Object.freeze({
        ...clip,
        fictional: true,
        telemetry: Object.freeze({ ...clip.telemetry }),
    });
}

export const evidenceClips = Object.freeze(rawClips.map(freezeClip));
