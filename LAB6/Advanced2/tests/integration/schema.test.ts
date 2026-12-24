import { randomUUID } from 'node:crypto';

import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { testUrls } from './databases.ts';

const db = new Client({ connectionString: testUrls.owner() });

beforeAll(() => db.connect());
afterAll(() => db.end());

async function indexesOf(table: string) {
  const { rows } = await db.query<{ columns: string[]; unique: boolean; primary: boolean }>(
    `SELECT i.indisunique AS unique, i.indisprimary AS primary,
            array_agg(a.attname::text ORDER BY k.position) AS columns
       FROM pg_index i
       CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY AS k(attnum, position)
       JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = k.attnum
      WHERE i.indrelid = $1::regclass
      GROUP BY i.indexrelid, i.indisunique, i.indisprimary`,
    [table],
  );
  return rows;
}

async function foreignKeysOf(table: string) {
  const { rows } = await db.query<{ column: string; on_delete: string }>(
    `SELECT a.attname::text AS column, c.confdeltype::text AS on_delete
       FROM pg_constraint c
       JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      WHERE c.contype = 'f' AND c.conrelid = $1::regclass
      ORDER BY 1`,
    [table],
  );
  return rows;
}

describe('relational schema', () => {
  it('normalizes role assignments with a composite key and indexed foreign keys', async () => {
    const indexes = await indexesOf('user_roles');
    expect(indexes).toContainEqual({ columns: ['user_id', 'role_id'], unique: true, primary: true });

    const foreignKeys = await foreignKeysOf('user_roles');
    expect(foreignKeys.map((key) => key.column)).toEqual(['role_id', 'user_id']);
    for (const { column } of foreignKeys) {
      expect(indexes.some((index) => index.columns[0] === column)).toBe(true);
    }
  });

  it('keeps the external identity and the role name unique', async () => {
    expect(await indexesOf('users')).toContainEqual({ columns: ['external_id'], unique: true, primary: false });
    expect(await indexesOf('roles')).toContainEqual({ columns: ['name'], unique: true, primary: false });
    await expect(
      db.query('INSERT INTO users (id, external_id) VALUES ($1, $2)', [randomUUID(), 'seed-admin']),
    ).rejects.toMatchObject({ code: '23505' });
  });

  it('indexes the audit log by target and time and never cascades into it', async () => {
    expect(await indexesOf('moderation_audit_events')).toContainEqual({
      columns: ['target_id', 'action_timestamp'],
      unique: false,
      primary: false,
    });
    // 'r' is RESTRICT.
    expect(await foreignKeysOf('moderation_audit_events')).toEqual([{ column: 'actor_id', on_delete: 'r' }]);
  });

  it('accepts one attempt and one outcome per operation', async () => {
    const { rows } = await db.query<{ id: string }>("SELECT id FROM users WHERE external_id = 'seed-moderator'");
    const operationId = randomUUID();
    const append = (suffix: string, type: string) =>
      db.query(
        `INSERT INTO moderation_audit_events (event_id, operation_id, event_type, actor_id, action, target_id)
         VALUES ($1, $2, $3::audit_event_type, $4, 'content.hide', 'schema-test')`,
        [`${operationId}:${suffix}`, operationId, type, rows[0]?.id],
      );

    await append('attempt', 'attempted');
    await append('outcome', 'completed');
    await expect(append('outcome', 'failed')).rejects.toMatchObject({ code: '23505' });
    await expect(append('second-outcome', 'failed')).rejects.toMatchObject({ code: '23514' });
  });

  it('does not duplicate anything when the seed runs again', async () => {
    const { rows } = await db.query(
      `SELECT u.external_id, array_agg(r.name ORDER BY r.name) AS roles
         FROM users u JOIN user_roles ur ON ur.user_id = u.id JOIN roles r ON r.id = ur.role_id
        WHERE u.external_id LIKE 'seed-%' GROUP BY 1 ORDER BY 1`,
    );
    expect(rows).toEqual([
      { external_id: 'seed-admin', roles: ['admin', 'member'] },
      { external_id: 'seed-member', roles: ['member'] },
      { external_id: 'seed-moderator', roles: ['member', 'moderator'] },
    ]);
  });
});
