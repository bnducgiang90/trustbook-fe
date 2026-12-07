"""Restore a consistent qn_acc backup into a disposable PostgreSQL 18 instance."""
import os
import argparse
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


def verify(local_uat=True, save_to=None):
    app = yaml.safe_load((runner['BE'] / 'src/main/resources/application.yaml').read_text(encoding='utf-8-sig'))
    source = runner['clone_connection'](next(c for c in app['database']['connections'] if c['name'] == 'businessdb'))
    if local_uat:
        from local_uat import DB
        if (source['PGDATABASE'],source['PGHOST'],str(source['PGPORT'])) != (DB,'127.0.0.1','5433'):
            raise RuntimeError('Expected local qn_acc on port 5433')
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
            if save_to is not None:
                import shutil
                # Reserve a new path. Keep previous operator backups even if a run fails.
                with save_to.open('xb') as out, backup.open('rb') as src:
                    shutil.copyfileobj(src,out)
            return (f'{len(actual)} bảng, {sum(v[0] for v in actual.values())} dòng khớp. '
                    f'Sao lưu {backup_seconds:.2f}s, khôi phục {restore_seconds:.2f}s.')
        finally:
            run([tool('pg_ctl'), '-D', cluster, '-m', 'fast', '-w', 'stop'])


def console():
    import tkinter as tk
    from tkinter import ttk
    from concurrent.futures import ThreadPoolExecutor
    from local_uat import ROOT
    from uuid import uuid4
    window=tk.Tk()
    window.title('TrustBook · Kiểm tra phục hồi')
    status=tk.StringVar(value='Nguồn qn_acc · 127.0.0.1:5433. Đích khôi phục là PostgreSQL tạm trên máy này.')
    ttk.Label(window,textvariable=status,wraplength=540).pack(padx=20,pady=16)
    pool=ThreadPoolExecutor(max_workers=1)
    def start():
        button.state(['disabled'])
        window.protocol('WM_DELETE_WINDOW',lambda:None)
        status.set('Đang sao lưu, khôi phục và đối chiếu từng bảng…')
        target=ROOT/('qn_acc-verified-'+uuid4().hex[:12]+'.dump')
        pending=pool.submit(verify,True,target)
        def check():
            if not pending.done():
                window.after(300,check)
                return
            try: status.set(pending.result()+' Bản sao: '+str(target))
            except Exception as e: status.set('Kiểm tra thất bại · '+type(e).__name__)
            button.state(['!disabled'])
            window.protocol('WM_DELETE_WINDOW',window.destroy)
        check()
    button=ttk.Button(window,text='Sao lưu và khôi phục thử',command=start)
    button.pack(pady=12)
    window.mainloop()
    pool.shutdown()

if __name__=='__main__':
    import sys
    sys.stdout.reconfigure(encoding='utf-8')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--local-uat',action='store_true')
    parser.add_argument('--console',action='store_true',help='Open the local operator window')
    args=parser.parse_args()
    if args.console: console()
    else: print(verify(args.local_uat))
