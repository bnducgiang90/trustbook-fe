"""Restore a consistent qn_acc backup into a disposable PostgreSQL 18 instance."""
import os
from pathlib import Path
import runpy
import secrets
import subprocess
import tempfile
import time

import psycopg
from psycopg import sql
import yaml

runner = runpy.run_path(str(Path(__file__).with_name('run-portal.py')))
run, tool = runner['run'], runner['tool']


def connect(env):
    return psycopg.connect(host=env['PGHOST'], port=env['PGPORT'], dbname=env['PGDATABASE'],
                           user=env['PGUSER'], password=env['PGPASSWORD'], options=env['PGOPTIONS'])


def inventory(connection):
    tables = connection.execute("""
        select schemaname, tablename from pg_tables
        where schemaname not in ('information_schema','pg_catalog') and schemaname !~ '^pg_'
        order by schemaname,tablename
    """).fetchall()
    result = {}
    for schema, table in tables:
        query = sql.SQL('select count(*), sum(hashtextextended(to_jsonb(t)::text,0)::numeric) from {} t')
        result[schema, table] = connection.execute(query.format(sql.Identifier(schema, table))).fetchone()
    return result


def main():
    app = yaml.safe_load((runner['BE'] / 'src/main/resources/application.yaml').read_text(encoding='utf-8-sig'))
    source = runner['clone_connection'](next(c for c in app['database']['connections'] if c['name'] == 'businessdb'))
    with tempfile.TemporaryDirectory(prefix='qn-restore-drill-') as directory:
        root = Path(directory)
        backup, cluster = root/'snapshot.dump', root/'pg'
        password = secrets.token_urlsafe(32)
        target = dict(os.environ, PGHOST='127.0.0.1', PGPORT=runner['free_port'](), PGDATABASE='postgres',
                      PGUSER='restore_test', PGPASSWORD=password, PGOPTIONS='')
        with connect(source) as origin:
            origin.execute('set transaction isolation level repeatable read read only')
            snapshot = origin.execute('select pg_export_snapshot()').fetchone()[0]
            started = time.monotonic()
            run([tool('pg_dump'), '-Fc', '-f', backup, '--snapshot', snapshot], source)
            backup_seconds = time.monotonic() - started
            expected = inventory(origin)

        pw = root/'init.pw'
        pw.write_text(password, encoding='ascii')
        run([tool('initdb'), '-D', cluster, '-U', target['PGUSER'], '--encoding=UTF8',
             '--locale=C', '--auth=scram-sha-256', '--pwfile', pw])
        pw.unlink()
        subprocess.run([tool('pg_ctl'), '-D', cluster, '-o', '-h 127.0.0.1 -p ' + target['PGPORT'],
                        '-l', root/'postgres.log', '-w', 'start'], timeout=60, check=True,
                       stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            started = time.monotonic()
            run([tool('pg_restore'), '--exit-on-error', '--single-transaction', '--no-owner', '--no-acl',
                 '-d', 'postgres', backup], target)
            restore_seconds = time.monotonic() - started
            with connect(target) as restored:
                actual = inventory(restored)
            if actual != expected:
                raise RuntimeError('Restored table inventory or row fingerprint differs from the snapshot')
            print(f'{len(actual)} tables, {sum(v[0] for v in actual.values())} rows verified; '
                  f'backup {backup_seconds:.2f}s, restore {restore_seconds:.2f}s')
        finally:
            run([tool('pg_ctl'), '-D', cluster, '-m', 'fast', '-w', 'stop'])


if __name__ == '__main__':
    main()
