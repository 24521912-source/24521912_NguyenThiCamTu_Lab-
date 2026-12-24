/**
 * Writes results and league tables. Only the owner's scripts import this file: no HTTP route
 * can change a match, a table or the streak.
 */
import { calculateLosingStreak, getTeamResults, matchSchema, TRACKED_TEAM } from '@s3t/contracts';
import type { Match, StandingsSnapshot, TrackerRecords } from '@s3t/contracts';
import mongoose from 'mongoose';

import { MatchModel, ReactionModel, StandingsModel, StreakModel, toDto } from './models.ts';

type Session = mongoose.mongo.ClientSession;

/** Returns false when the database already holds this version or a newer one. */
async function saveNewer(model: typeof MatchModel | typeof StandingsModel, record: Match | StandingsSnapshot, session: Session) {
  const collection = mongoose.connection.collection<{ _id: string; version: number }>(model.collection.collectionName);
  const { id, ...fields } = record;
  const stored = await collection.findOne({ _id: id }, { session });
  if (stored && stored.version >= record.version) return false;
  await collection.replaceOne({ _id: id }, fields, { upsert: true, session });
  return true;
}

/** Adds a Streak record when this revision of a match changed the tracked team's streak. */
async function recordStreak(match: Match, session: Session) {
  const completed = await MatchModel.find({ status: 'completed' }).session(session).lean();
  const streak = calculateLosingStreak(getTeamResults(completed.map((record) => toDto(matchSchema, record)), TRACKED_TEAM.id));
  if (streak.status === 'no-results') return;

  const { count, since } = streak;
  const teamId = TRACKED_TEAM.id;
  const latest = await StreakModel.findOne({ teamId }).sort({ createdAt: -1, _id: -1 }).session(session).lean();
  if (latest && latest.count === count && latest.since === since) return;
  await StreakModel.create([{ teamId, count, since, clientRequestId: `${match.id}:v${match.version}` }], { session });
}

/**
 * Publishes validated records and returns how many were new. A result and the streak it causes
 * commit together, so the Change Stream never shows one without the other being stored.
 *
 * ponytail: one owner runs this at a time. Two parallel runs could record the streak from
 * different matches; lock the team before adding a second writer.
 */
export async function publishRecords({ matches, standings, reactions }: TrackerRecords): Promise<number> {
  let written = 0;
  // In playing order, so the Streak collection also gets the values in between.
  for (const match of [...matches].sort((a, b) => Date.parse(a.kickoffAt) - Date.parse(b.kickoffAt))) {
    const isNew = await mongoose.connection.transaction(async (session) => {
      const saved = await saveNewer(MatchModel, match, session);
      if (saved) await recordStreak(match, session);
      return saved;
    });
    written += Number(isNew);
  }
  for (const table of standings) {
    written += Number(await mongoose.connection.transaction((session) => saveNewer(StandingsModel, table, session)));
  }
  for (const { id, version, createdAt, ...reaction } of reactions) {
    const { upsertedCount } = await ReactionModel.updateOne(
      { authorUid: 'demo-author', clientRequestId: id },
      { $setOnInsert: { ...reaction, version, createdAt: new Date(createdAt) } },
      { upsert: true, timestamps: false },
    );
    written += upsertedCount;
  }
  return written;
}
