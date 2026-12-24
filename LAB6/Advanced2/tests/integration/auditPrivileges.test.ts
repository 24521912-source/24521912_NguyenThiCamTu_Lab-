import { randomUUID } from 'node:crypto';

import { Client } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { testUrls } from './databases.ts';

const PERMISSION_DENIED = { code: '42501' };
const db = new Client({ connectionString: testUrls.runtime() });
const operationId = randomUUID();

beforeAll(async () => {
  await db.connect();
  await db.query(
    `INSERT INTO moderation_audit_events (event_id, operation_id, event_type, actor_id, action, target_id)
     SELECT $1 || ':attempt', $1::uuid, 'attempted', id, 'content.hide', $1 FROM users WHERE external_id = 'seed-moderator'`,
    [operationId],
  );
});
afterAll(() => db.end());

describe('runtime role', () => {
  it('can append and read audit events', async () => {
    const { rows } = await db.query('SELECT event_type FROM moderation_audit_events WHERE target_id = $1', [operationId]);
    expect(rows).toEqual([{ event_type: 'attempted' }]);
  });

  it.each([
    ['UPDATE', "UPDATE moderation_audit_events SET action = 'forged'"],
    ['DELETE', 'DELETE FROM moderation_audit_events'],
    ['TRUNCATE', 'TRUNCATE moderation_audit_events'],
    ['ALTER TABLE', 'ALTER TABLE moderation_audit_events DISABLE TRIGGER ALL'],
    ['DROP TABLE', 'DROP TABLE moderation_audit_events'],
    ['CREATE TABLE', 'CREATE TABLE extra (id int)'],
    ['changing the role catalog', "INSERT INTO roles (name) VALUES ('root')"],
    ['deleting a user', 'DELETE FROM users'],
    ['becoming the owner', 'SET ROLE polyglot_owner'],
  ])('is refused %s', async (_name, sql) => {
    await expect(db.query(sql)).rejects.toMatchObject(PERMISSION_DENIED);
  });

  it('cannot grant itself more', async () => {
    // PostgreSQL answers with the warning "no privileges were granted" instead of an error.
    await db.query('GRANT UPDATE, DELETE, TRUNCATE ON moderation_audit_events TO polyglot_app');
    const { rows } = await db.query(
      "SELECT has_table_privilege('moderation_audit_events', 'UPDATE, DELETE, TRUNCATE') AS allowed",
    );
    expect(rows).toEqual([{ allowed: false }]);
  });

  it('is an ordinary role without ownership', async () => {
    const { rows } = await db.query(
      `SELECT r.rolsuper, r.rolcreatedb, r.rolcreaterole, r.rolbypassrls,
              (SELECT count(*)::int FROM pg_class c WHERE c.relowner = r.oid) AS owned
         FROM pg_roles r WHERE r.rolname = current_user`,
    );
    expect(rows).toEqual([
      { rolsuper: false, rolcreatedb: false, rolcreaterole: false, rolbypassrls: false, owned: 0 },
    ]);
  });
});
