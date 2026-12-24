-- Creates or updates the login role of the application. Run it as the owner, before the
-- migrations, because they grant privileges to this role.
-- The password comes from the session setting polyglot.runtime_password, never from this file:
--   SELECT set_config('polyglot.runtime_password', '<password>', false);
DO $$
DECLARE
  password text := current_setting('polyglot.runtime_password');
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'polyglot_app') THEN
    CREATE ROLE polyglot_app;
  END IF;
  EXECUTE format(
    'ALTER ROLE polyglot_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
    password
  );
END
$$;
