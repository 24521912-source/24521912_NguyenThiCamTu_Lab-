-- The application role gets only the operations it needs and owns nothing.
-- scripts/create-runtime-role.sql must have created the role before this migration runs.
GRANT USAGE ON SCHEMA "public" TO "polyglot_app";

GRANT SELECT, INSERT ON "users" TO "polyglot_app";
GRANT SELECT ON "roles" TO "polyglot_app";
GRANT SELECT, INSERT, DELETE ON "user_roles" TO "polyglot_app";

-- Append-only: no UPDATE, DELETE or TRUNCATE.
GRANT SELECT, INSERT ON "moderation_audit_events" TO "polyglot_app";
GRANT USAGE ON SEQUENCE "moderation_audit_events_sequence_seq" TO "polyglot_app";
