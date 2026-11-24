"""Check the connection used by the hosted application, separate from migrations."""
from sqlalchemy import text


def has_limited_database_access(db):
    return bool(db.scalar(text("""
        SELECT NOT EXISTS (
            SELECT 1
              FROM pg_roles r
             WHERE pg_has_role(r.oid, 'MEMBER')
               AND (r.rolsuper OR r.rolcreatedb OR r.rolcreaterole
                    OR r.rolreplication OR r.rolbypassrls
                    OR r.rolname IN (
                        'pg_write_all_data', 'pg_read_all_data', 'pg_maintain',
                        'pg_read_server_files', 'pg_write_server_files', 'pg_execute_server_program',
                        'pg_signal_backend'
                    ))
        )
        AND NOT EXISTS (
            SELECT 1 FROM pg_database
             WHERE datname = current_database() AND pg_has_role(datdba, 'MEMBER')
        )
        AND NOT EXISTS (
            SELECT 1 FROM pg_namespace n
             WHERE n.nspname IN ('public', 'football_archive')
               AND has_schema_privilege(n.oid, 'CREATE')
        )
        AND NOT EXISTS (
            SELECT 1
              FROM pg_class c JOIN pg_namespace n ON c.relnamespace = n.oid
             WHERE n.nspname IN ('public', 'football_archive')
               AND c.relkind IN ('r','p','m','v','S')
               AND pg_has_role(c.relowner, 'MEMBER')
        )
    """)))
