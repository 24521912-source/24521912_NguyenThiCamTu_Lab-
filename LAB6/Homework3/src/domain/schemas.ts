import { z } from 'zod';

const idSchema = z.string().trim().min(1).max(100);
const timestampSchema = z.iso.datetime();
/** Starts at 1. The publisher must raise it every time an existing record is corrected. */
const versionSchema = z.int().positive();
const countSchema = z.int().nonnegative();
const scoreSchema = z.int().min(0).max(99);

export const teamSchema = z.object({
  id: idSchema,
  name: z.string().trim().min(1).max(80),
});

export const matchStatusSchema = z.enum(['scheduled', 'in_progress', 'completed', 'postponed', 'abandoned']);

export const matchSchema = z
  .object({
    id: idSchema,
    version: versionSchema,
    kickoffAt: timestampSchema,
    status: matchStatusSchema,
    homeTeam: teamSchema,
    awayTeam: teamSchema,
    homeScore: scoreSchema.nullable(),
    awayScore: scoreSchema.nullable(),
  })
  .superRefine((match, context) => {
    if (match.homeTeam.id === match.awayTeam.id) {
      context.addIssue({ code: 'custom', path: ['awayTeam', 'id'], message: 'A team cannot play itself.' });
    }

    const scoreCount = [match.homeScore, match.awayScore].filter((score) => score !== null).length;
    if (match.status === 'completed' && scoreCount !== 2) {
      context.addIssue({ code: 'custom', path: ['homeScore'], message: 'A completed match needs both scores.' });
    }
    if ((match.status === 'scheduled' || match.status === 'postponed') && scoreCount !== 0) {
      context.addIssue({ code: 'custom', path: ['homeScore'], message: 'A match that has not started has no score.' });
    }
  });

export const standingsRowSchema = z.object({
  teamId: idSchema,
  teamName: z.string().trim().min(1).max(80),
  /** Official rank, or null when the source does not supply one. */
  rank: z.int().positive().nullable(),
  won: countSchema,
  drawn: countSchema,
  lost: countSchema,
  goalsFor: countSchema,
  goalsAgainst: countSchema,
  /** Not derived from results, because a league can deduct points. */
  points: z.int(),
});

export const standingsSnapshotSchema = z
  .object({
    id: idSchema,
    version: versionSchema,
    takenAt: timestampSchema,
    rows: z.array(standingsRowSchema).max(100),
  })
  .refine((snapshot) => new Set(snapshot.rows.map((row) => row.teamId)).size === snapshot.rows.length, {
    path: ['rows'],
    message: 'A team can appear only once in a snapshot.',
  });

export const reactionStorySchema = z.object({
  id: idSchema,
  version: versionSchema,
  matchId: idSchema,
  authorLabel: z.string().trim().min(1).max(60),
  text: z.string().trim().min(1).max(500),
  createdAt: timestampSchema,
  /** True for invented sample content. The UI labels it. */
  isSample: z.boolean(),
});

export type Team = z.infer<typeof teamSchema>;
export type Match = z.infer<typeof matchSchema>;
export type StandingsRow = z.infer<typeof standingsRowSchema>;
export type StandingsSnapshot = z.infer<typeof standingsSnapshotSchema>;
export type ReactionStory = z.infer<typeof reactionStorySchema>;
