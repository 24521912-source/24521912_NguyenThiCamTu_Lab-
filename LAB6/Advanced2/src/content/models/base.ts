import type { Schema, SchemaOptions } from 'mongoose';

/** Fields that every content document has. */
export interface ContentBase {
  /** PostgreSQL users.id. MongoDB cannot check it, so it only ever comes from authenticate(). */
  authorId: string;
  clientRequestId: string;
  hidden: boolean;
  /** The moderation operation that set `hidden`, and its position in the audit log. */
  moderationOperationId?: string | undefined;
  moderationSequence: number;
  createdAt: Date;
  updatedAt: Date;
}

export const baseFields = {
  authorId: { type: String, required: true },
  clientRequestId: { type: String, required: true },
  hidden: { type: Boolean, required: true, default: false },
  moderationOperationId: { type: String },
  moderationSequence: { type: Number, required: true, default: 0 },
};

export const baseOptions = { timestamps: true, strict: 'throw' } satisfies SchemaOptions;

export function addBaseIndexes<T extends ContentBase>(schema: Schema<T>): void {
  schema.index({ createdAt: -1 });
  // The duplicate guarantee: one document per logical request of one author.
  schema.index({ authorId: 1, clientRequestId: 1 }, { unique: true });
}
