import { HttpError } from './errors.ts';

interface RequestKey {
  authorUid: string;
  clientRequestId: string;
}

/** The part of a Mongoose model that is needed here, for any document type. */
interface OnceModel {
  new (fields: object): { save(): Promise<{ toObject(): object }> };
  collection: { findOne(filter: object): Promise<object | null> };
}

/**
 * Stores one record per client request. A repeated request returns the first record, and the
 * unique index decides the winner when two copies arrive together.
 *
 * `payload` is what the user asked for; the same request ID with other content is a conflict.
 * `complete` adds server-side fields and runs only when the record does not exist yet.
 */
export async function createOnce(
  model: OnceModel,
  key: RequestKey,
  payload: Record<string, unknown>,
  complete: () => Promise<Record<string, unknown>>,
): Promise<{ record: object; created: boolean }> {
  const { authorUid, clientRequestId } = key;
  const findOriginal = async () => {
    const original = (await model.collection.findOne({ authorUid, clientRequestId })) as Record<string, unknown> | null;
    if (original && Object.entries(payload).some(([name, value]) => original[name] !== value)) {
      throw new HttpError(409, 'This request ID was already used with different content');
    }
    return original;
  };

  const earlier = await findOriginal();
  if (earlier) return { record: earlier, created: false };

  try {
    const saved = await new model({ ...key, ...payload, ...(await complete()) }).save();
    return { record: saved.toObject(), created: true };
  } catch (error: unknown) {
    if ((error as { code?: unknown } | null)?.code !== 11000) throw error;
    const original = await findOriginal();
    if (original) return { record: original, created: false };
    // The other unique index: the uploaded asset already backs another record.
    throw new HttpError(409, 'This upload has already been published');
  }
}
