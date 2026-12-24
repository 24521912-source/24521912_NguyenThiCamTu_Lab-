import { matchStatusSchema, verificationSchema } from '@s3t/contracts';
import { model, Schema } from 'mongoose';
import type { InferSchemaType } from 'mongoose';
import type { z } from 'zod';

// `version` is the application's own revision counter, so Mongoose's __v is not needed.
const options = { strict: 'throw', versionKey: false } as const;
const created = { ...options, timestamps: { createdAt: true, updatedAt: false } } as const;

const text = { type: String, required: true } as const;
const flag = { type: Boolean, required: true } as const;
const version = { type: Number, required: true, default: 1 } as const;
const authored = { version, authorUid: text, authorName: text, clientRequestId: text, isDemo: { ...flag, default: false } };

// Media stays with the storage provider. These collections hold references and metadata only.
const postDefinition = new Schema(
  {
    ...authored,
    caption: text,
    imageAlt: text,
    imageUrl: text,
    /** Unique: one uploaded asset can back only one post. */
    publicId: { type: String, unique: true, sparse: true },
    dossierId: { type: String, default: null },
    verification: { type: String, enum: verificationSchema.options, default: 'unverified' },
  },
  created,
);
postDefinition.index({ createdAt: -1 });
postDefinition.index({ dossierId: 1, createdAt: -1 });
postDefinition.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });

const reelDefinition = new Schema(
  { ...authored, title: text, description: text, videoUrl: text, publicId: { type: String, unique: true, sparse: true } },
  created,
);
reelDefinition.index({ createdAt: -1 });
reelDefinition.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });

const streakDefinition = new Schema(
  {
    version,
    teamId: text,
    count: { type: Number, required: true },
    since: { type: String, default: null },
    /** Names the match revision that caused this value, so a replayed event adds nothing. */
    clientRequestId: { ...text, unique: true },
  },
  created,
);
streakDefinition.index({ createdAt: -1 });

const dossierDefinition = new Schema(
  {
    _id: text,
    title: text,
    summary: text,
    stories: [new Schema({ id: text, happenedAt: text, title: text, text }, { _id: false })],
    isDemo: flag,
  },
  options,
);

const petitionDefinition = new Schema(
  { _id: text, version, title: text, description: text, goal: { type: Number, required: true }, count: { type: Number, default: 0 }, isDemo: flag },
  options,
);

const petitionSignatureDefinition = new Schema({ petitionId: text, uid: text }, created);
petitionSignatureDefinition.index({ petitionId: 1, uid: 1 }, { unique: true });

const team = { id: text, name: text };
const matchDefinition = new Schema(
  {
    _id: text,
    version,
    kickoffAt: text,
    status: { type: String, enum: matchStatusSchema.options, required: true },
    homeTeam: team,
    awayTeam: team,
    homeScore: { type: Number, default: null },
    awayScore: { type: Number, default: null },
    isDemo: flag,
  },
  options,
);

const count = { type: Number, required: true } as const;
const standingsDefinition = new Schema(
  {
    _id: text,
    version,
    takenAt: text,
    isDemo: flag,
    rows: [
      new Schema(
        {
          teamId: text,
          teamName: text,
          rank: { type: Number, default: null },
          won: count,
          drawn: count,
          lost: count,
          goalsFor: count,
          goalsAgainst: count,
          points: count,
        },
        { _id: false },
      ),
    ],
  },
  options,
);

const reactionDefinition = new Schema({ ...authored, matchId: text, text }, created);
reactionDefinition.index({ createdAt: -1 });
reactionDefinition.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });

export const PostModel = model('Post', postDefinition);
export const ReelModel = model('Reel', reelDefinition);
export const StreakModel = model('Streak', streakDefinition);
export const DossierModel = model('Dossier', dossierDefinition);
export const PetitionModel = model('Petition', petitionDefinition);
export const PetitionSignatureModel = model('PetitionSignature', petitionSignatureDefinition);
export const MatchModel = model('Match', matchDefinition);
export const StandingsModel = model('Standings', standingsDefinition, 'standings');
export const ReactionModel = model('Reaction', reactionDefinition);

export const allModels = [
  PostModel,
  ReelModel,
  StreakModel,
  DossierModel,
  PetitionModel,
  PetitionSignatureModel,
  MatchModel,
  StandingsModel,
  ReactionModel,
];

export type PostRecord = InferSchemaType<typeof postDefinition> & { _id: unknown };

/** Shapes a stored record as its public contract. Parsing drops every field the contract does not name. */
export function toDto<T extends z.ZodType>(schema: T, record: object): z.output<T> {
  const { _id, ...fields } = record as { _id: unknown };
  const plain = Object.entries(fields).map(([name, value]) => [name, value instanceof Date ? value.toISOString() : value]);
  return schema.parse({ ...Object.fromEntries(plain), id: String(_id) });
}

/** E11000 on an index that contains `field`. A violation of any other unique index is a real error. */
export function isDuplicateOf(field: string, error: unknown): boolean {
  const { code, keyPattern } = (error ?? {}) as { code?: unknown; keyPattern?: Record<string, unknown> };
  return code === 11000 && keyPattern?.[field] !== undefined;
}
