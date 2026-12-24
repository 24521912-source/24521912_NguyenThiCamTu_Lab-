/** Invented demonstration content. It describes no real person, place or event. */
import type { Dossier } from '@s3t/contracts';

const author = { authorUid: 'demo-author', authorName: 'Demo author', isDemo: true } as const;

export const demoDossiers: Dossier[] = [
  {
    id: 'library-staircase',
    title: 'Loose handrail in the library',
    summary: 'A handrail on a library staircase came away from the wall. This dossier shows how reports, pictures and the repair are kept together.',
    stories: [
      { id: 'handrail-reported', happenedAt: 'Day 1, 08:10', title: 'Loose handrail', text: 'A visitor noticed that the upper half of the handrail moved. The staircase was closed and a repair was requested.' },
      { id: 'handrail-fixed', happenedAt: 'Day 3, 16:40', title: 'New wall anchors', text: 'Two new anchors were fitted. The staircase opened again after a load test.' },
    ],
    isDemo: true,
  },
  {
    id: 'flooded-underpass',
    title: 'Water in the underpass',
    summary: 'Heavy rain covered a pedestrian underpass twice in one week. The dossier collects the times, the water level and the detour.',
    stories: [
      { id: 'underpass-flooded', happenedAt: 'Day 1, 17:45', title: 'Flooded underpass', text: 'The water reached the second step. People used the crossing above it until the drain was cleared.' },
      { id: 'underpass-again', happenedAt: 'Day 6, 07:20', title: 'Water returns', text: 'The drain was blocked by leaves again. A weekly check was added to the cleaning plan.' },
    ],
    isDemo: true,
  },
  {
    id: 'dark-footpath',
    title: 'Dark footpath',
    summary: 'Three street lights in a row were out along a footpath. Neighbors noted the pole numbers so that the repair could be planned.',
    stories: [
      { id: 'footpath-dark', happenedAt: 'Day 2, 19:30', title: 'Three lights out', text: 'The pole numbers were noted for the maintenance team. One light at the end of the path still worked.' },
    ],
    isDemo: true,
  },
];

export const demoPosts = [
  {
    ...author,
    clientRequestId: 'demo-handrail',
    caption: 'The upper part of the handrail has come off its anchor.',
    imageUrl: '/media/handrail.svg',
    imageAlt: 'Drawing of a staircase. The yellow handrail is broken in the middle and its upper half hangs down.',
    dossierId: 'library-staircase',
    verification: 'verified',
  },
  {
    ...author,
    clientRequestId: 'demo-underpass',
    caption: 'Water up to the second step, 17:45.',
    imageUrl: '/media/underpass.svg',
    imageAlt: 'Drawing of an underpass with blue water covering the floor.',
    dossierId: 'flooded-underpass',
  },
  {
    ...author,
    clientRequestId: 'demo-footpath',
    caption: 'Only the last light on the right is working.',
    imageUrl: '/media/footpath.svg',
    imageAlt: 'Drawing of a footpath at night with four street lights, one of them lit.',
    dossierId: 'dark-footpath',
  },
] as const;

export const demoReels = [
  {
    ...author,
    clientRequestId: 'demo-handcam',
    title: 'Handcam POV, demo clip',
    description: 'A drawn animation seen from above: the left hand moves over a keyboard while the right hand moves a mouse. The clip has no sound.',
    videoUrl: '/media/handcam-demo.webm',
  },
] as const;

export const demoPetition = {
  title: 'Demo petition: weekly drain checks',
  description: 'Shows how the counter works. It is a test, not a real petition, and the number does not measure public support.',
  goal: 100,
  isDemo: true,
};
