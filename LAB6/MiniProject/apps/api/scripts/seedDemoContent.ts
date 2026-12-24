import { DossierModel, PetitionModel, PostModel, ReelModel } from '../src/models.ts';
import { PETITION_ID } from '../src/routes/petition.ts';
import { demoDossiers, demoPetition, demoPosts, demoReels } from './demoContent.ts';

/** Returns how many records were missing and have been added. */
export async function seedDemoContent(): Promise<number> {
  const insertMissing = { upsert: true, setDefaultsOnInsert: true } as const;
  const byRequest = ({ authorUid, clientRequestId }: { authorUid: string; clientRequestId: string }) => ({ authorUid, clientRequestId });

  const results = [
    await PetitionModel.updateOne({ _id: PETITION_ID }, { $setOnInsert: demoPetition }, insertMissing),
    ...(await Promise.all([
      ...demoDossiers.map(({ id, ...dossier }) => DossierModel.updateOne({ _id: id }, { $setOnInsert: dossier }, insertMissing)),
      ...demoPosts.map((post) => PostModel.updateOne(byRequest(post), { $setOnInsert: post }, insertMissing)),
      ...demoReels.map((reel) => ReelModel.updateOne(byRequest(reel), { $setOnInsert: reel }, insertMissing)),
    ])),
  ];
  return results.reduce((sum, { upsertedCount }) => sum + upsertedCount, 0);
}
