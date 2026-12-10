export const evidenceFixtures = [
  {
    id: 'reel-001',

    title: 'Training session - Sample A',

    description:
      'Synthetic evidence demonstrating complete telemetry and matching timeline events.',

    provenance: {
      kind: 'synthetic',
      source: 'Local demonstration fixture',
    },

    telemetry: {
      targetFps: 60,

      frameDeltaMilliseconds: [
        16.5,
        17.1,
        20.2,
        16.8,
      ],

      verticalRecoilAngleDegrees: 2.4,

      desyncMilliseconds: 18,
    },

    timeline: {
      banLog: [
        {
          eventId: 'event-001',
          timestamp: '2026-12-01T10:00:00+07:00',
          description: 'Simulated ban-log event.',
        },
      ],

      handcam: [
        {
          eventId: 'event-001',
          timestamp: '2026-12-01T10:00:00.250+07:00',
          description: 'Simulated corresponding handcam event.',
        },
      ],
    },
  },

  {
    id: 'reel-002',

    title: 'Training session - Sample B',

    description:
      'Synthetic evidence demonstrating partially unavailable telemetry and unmatched timeline events.',

    provenance: {
      kind: 'synthetic',
      source: 'Local demonstration fixture',
    },

    telemetry: {
      targetFps: 120,

      frameDeltaMilliseconds: [
        8.2,
        8.4,
        8.3,
        8.5,
      ],

      verticalRecoilAngleDegrees: null,

      desyncMilliseconds: 12,
    },

    timeline: {
      banLog: [
        {
          eventId: 'event-002',
          timestamp: '2026-12-01T11:00:00+07:00',
          description: 'Simulated ban-log event.',
        },
      ],

      handcam: [
        {
          eventId: 'event-003',
          timestamp: '2026-12-01T11:00:02+07:00',
          description: 'Unmatched simulated handcam event.',
        },
      ],
    },
  },

  {
    id: 'reel-003',

    title: 'Training session - Sample C',

    description:
      'Synthetic evidence demonstrating unavailable telemetry and incomplete timeline data.',

    provenance: {
      kind: 'synthetic',
      source: 'Local demonstration fixture',
    },

    telemetry: null,

    timeline: {
      banLog: [],
      handcam: [],
    },
  },
];