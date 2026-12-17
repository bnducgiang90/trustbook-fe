"""Run both browser scenarios against a disposable PostgreSQL 18 cluster."""
import base64
import argparse
import ast
import re
import os
from pathlib import Path
import secrets
import shutil
import socket
import subprocess
import tempfile
import time
import urllib.error
import urllib.request

import bcrypt
import yaml

HERE = Path(__file__).resolve().parent
FE = HERE.parents[1]
# E2E_BE_DIR points at a copy of the BE commit under test (git archive); the sibling checkout can be on another commit.
BE = Path(os.environ.get('E2E_BE_DIR') or FE.parent / 'klktaccouting-v2').resolve()
PG_BIN = Path(os.environ.get('PG_BIN') or (Path(shutil.which('initdb')).parent if shutil.which('initdb')
              else Path(os.environ.get('ProgramFiles', 'C:/Program Files')) / 'PostgreSQL/18/bin'))


def tool(name):
    return PG_BIN / (name + '.exe' if os.name == 'nt' else name)


def run(args, env=None, sql=None):
    result = subprocess.run(args, input=sql, text=True, encoding='utf-8', errors='replace',
                            capture_output=True, env=env, timeout=120)
    if result.returncode:
        # psql output may include fixture values. Only report the failing executable.
        raise RuntimeError(f'{Path(args[0]).name} failed with status {result.returncode}')
    return result.stdout


def free_port():
    with socket.socket() as server:
        server.bind(('127.0.0.1', 0))
        return str(server.getsockname()[1])


def wait_ready(url, expected, process):
    for _ in range(200):
        if process.poll() is not None:
            raise RuntimeError('Test service exited before becoming ready')
        try:
            with urllib.request.urlopen(url, timeout=1) as response:
                if response.status == expected:
                    return
        except urllib.error.HTTPError as ex:
            if ex.code == expected:
                return
        except OSError:
            pass
        time.sleep(.3)
    raise TimeoutError(url)


def clone_connection(config):
    """Connection that only reads the structure of the public tables, from the isolated test database.

    The structure of the old tables is in no Git file, so it is copied from a database that has it. This is never
    qn_acc, UAT or production: the URL and role are checked, and the session is read only (structure, no rows).
    """
    if os.environ.get('KLKT_V2_DB_URL') != 'jdbc:postgresql://localhost:5433/trustbook_agent_test' \
            or os.environ.get('KLKT_V2_DB_USER', 'trustbook_agent') != 'trustbook_agent' or not os.environ.get('KLKT_V2_DB_PASSWORD'):
        raise RuntimeError('Set KLKT_V2_DB_URL to jdbc:postgresql://localhost:5433/trustbook_agent_test (role trustbook_agent) and KLKT_V2_DB_PASSWORD.')
    return dict(os.environ, PGHOST='localhost', PGPORT='5433', PGDATABASE='trustbook_agent_test', PGCLIENTENCODING='UTF8',
                PGUSER='trustbook_agent', PGPASSWORD=os.environ['KLKT_V2_DB_PASSWORD'],
                PGOPTIONS='-c default_transaction_read_only=on')


def migrations():
    """The migrations after portal-v2 and commerce, in the order the BE deploys them (deploy/render/apply-migrations.py)."""
    text = (BE / 'deploy/render/apply-migrations.py').read_text(encoding='utf-8-sig')
    order = ast.literal_eval(re.search(r'^ORDER = (\[.*?\])$', text, re.M | re.S).group(1))
    return [name + '.sql' for name in order if name not in ('portal-v2', 'commerce')]


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--review', action='store_true', help='Keep the isolated test environment available for manual UAT.')
    options.add_argument('--export-commerce-fixture', type=Path, metavar='EMPTY_DIRECTORY',
                         help='Save the verified synthetic commerce database for a persistent local review.')
    options.add_argument('--stop-review', action='store_true', help='Close the manual UAT environment after testing.')
    suites = {'catalog': 'account-lookup.cjs', 'entry': 'voucher-ux.cjs', 'portal': 'portal.cjs', 'commerce': 'commerce.cjs', 'product': 'product.cjs', 'catalogs': 'local-catalogs.cjs'}
    options.add_argument('--suite', choices=suites, help='Run one regression suite in a fresh PostgreSQL fixture.')
    args = options.parse_args()
    if args.export_commerce_fixture:
        if args.review or args.stop_review or args.suite:
            options.error('Fixture export runs its own commerce suite')
        export = args.export_commerce_fixture.resolve()
        export.mkdir(parents=True, exist_ok=True)
        if any(export.iterdir()):
            options.error('Fixture export requires an empty directory')
        args.suite = 'commerce'
    if args.suite and args.review:
        options.error('--review requires the full test run')
    session = BE/'target/portal-review-session.txt'
    stop = BE/'target/portal-review.stop'
    if args.stop_review:
        if session.exists():
            stop.touch()
        return
    if args.review and session.exists():
        raise RuntimeError('A local review session already exists. Check target/portal-review-session.txt.')
    app = yaml.safe_load((BE / 'src/main/resources/application.yaml').read_text(encoding='utf-8-sig'))
    db = next(c for c in app['database']['connections'] if c['name'] == 'businessdb')
    clone = clone_connection(db)
    psql = [tool('psql'), '-XqAtw', '-v', 'ON_ERROR_STOP=1']
    tables = run(psql, clone, "select tablename from pg_tables where schemaname='public' order by tablename").split()
    dump_args = [tool('pg_dump'), '--schema-only', '--no-owner', '--no-acl']
    for table in tables:
        dump_args.extend(['-t', 'public.' + table])
    ddl = run(dump_args, clone)
    # Triggers that call migration functions (product-v4 period and opening guards) are created again by their migration.
    ddl = '\n'.join(line for line in ddl.splitlines() if not (line.startswith(('CREATE TRIGGER', 'CREATE CONSTRAINT TRIGGER')) and 'portal_v2.' in line))
    routines = run(psql, clone, """select pg_get_functiondef(oid)||';' from pg_proc
        where pronamespace='public'::regnamespace and proname in ('sp_cate_search','sp_users_get_by_username')""")

    db_password, password = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
    pg, api, web = free_port(), free_port(), free_port()
    database = dict(os.environ, PGHOST='127.0.0.1', PGPORT=pg, PGDATABASE='postgres', PGUSER='qn_test',
                    PGPASSWORD=db_password, PGCLIENTENCODING='UTF8', PGOPTIONS='')
    java = str(Path(os.environ['JAVA_HOME']) / 'bin/java') if os.environ.get('JAVA_HOME') else 'java'
    jar = Path(os.environ.get('E2E_PORTAL_JAR') or BE / 'target/klktaccouting-v2-2.0.0-SNAPSHOT.jar').resolve()
    if not jar.is_file() or not (FE / 'dist/index.html').is_file():
        raise RuntimeError('Build the v2 JAR and FE dist first')

    with tempfile.TemporaryDirectory(prefix='ke-toan-cloud-e2e-') as directory:
        root = Path(directory)
        cluster = root / 'pg'
        pw_file = root / 'init.pw'
        pw_file.write_text(db_password + '\n', encoding='ascii')
        run([tool('initdb'), '-D', cluster, '-U', 'qn_test', '--encoding=UTF8', '--locale=C',
             '--auth=scram-sha-256', '--pwfile', pw_file])
        pw_file.unlink()
        subprocess.run([tool('pg_ctl'), '-D', cluster, '-o', '-h 127.0.0.1 -p ' + pg,
                        '-l', root/'postgres.log', '-w', 'start'], check=True, timeout=60,
                       stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        children = []
        try:
            run(psql, database, 'create extension "uuid-ossp";\n' + ddl + '\n' + routines)
            run(psql, database, (BE/'src/main/resources/db/portal-v2.sql').read_text(encoding='utf-8'))
            run(psql, database, (BE/'src/main/resources/db/commerce.sql').read_text(encoding='utf-8'))
            settlement_key = secrets.token_urlsafe(32)
            enrollment_key = secrets.token_urlsafe(32)
            invoice_key = secrets.token_urlsafe(32)
            hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
            run(psql + ['-v', 'app_hash=' + hashed], database, (HERE/'portal-fixture.sql').read_text(encoding='utf-8'))
            for migration in migrations():
                # Fresh database: entry-v1 has SQL functions that read a column numbering-v1 adds later (BE ORDER).
                # Body checks are deferred to call time, the migration text is applied unchanged.
                run(psql, dict(database, PGOPTIONS='-c check_function_bodies=off'),
                    (BE/'src/main/resources/db'/migration).read_text(encoding='utf-8'))
            run(psql, database, (HERE/'commerce-fixture.sql').read_text(encoding='utf-8'))
            db.update(url=f'jdbc:postgresql://127.0.0.1:{pg}/postgres', username='qn_test', password=db_password)
            app['database']['connections'] = [db]
            app.setdefault('trustbook',{}).update({'provisioning-delay-ms':400,'provisioning-initial-ms':1000,'service-mail':True,'mail-code-poll-ms':500,'mail-poll-ms':2000,'code-ip-limit':500,'code-global-limit':100000})
            app['spring'].pop('config', None)
            app['server'].update(address='127.0.0.1', port=int(api))
            app['app']['jwt']['secret'] = base64.b64encode(secrets.token_bytes(48)).decode()
            config = root/'fixture.yaml'
            config.write_text(yaml.safe_dump(app), encoding='utf-8')
            url = f'http://127.0.0.1:{web}'
            smtp_port = free_port()
            with (root/'spring.log').open('wb') as log:
                server = subprocess.Popen([java, '-jar', str(jar), '--spring.config.location='+config.as_uri()],
                                          env=dict(os.environ, KLKT_V2_WEB_ORIGIN=url, TRUSTBOOK_SETTLEMENT_KEY=settlement_key,
                                                   TRUSTBOOK_ENROLLMENT_KEY=enrollment_key, TRUSTBOOK_INVOICE_KEY=invoice_key,
                                                   SPRING_MAIL_HOST='127.0.0.1', SPRING_MAIL_PORT=smtp_port, TRUSTBOOK_MAIL_FROM='trustbook@example.test'), cwd=root, stdout=log, stderr=log)
            children.append(server)
            wait_ready(f'http://127.0.0.1:{api}/api/portal/dashboard', 401, server)
            site = subprocess.Popen(['node', str(HERE/'serve-portal.cjs'), api, web], cwd=FE,
                                    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            children.append(site)
            wait_ready(url, 200, site)
            env = dict(database, E2E_BASE_URL=url, E2E_MST='9900000001', E2E_OTHER_MST='9900000002',
                       E2E_USERNAME='account_e2e', E2E_PASSWORD=password, PSQL=str(tool('psql')), E2E_PORTAL_FIXTURE='isolated',
                       TRUSTBOOK_SETTLEMENT_KEY=settlement_key, TRUSTBOOK_ENROLLMENT_KEY=enrollment_key, TRUSTBOOK_INVOICE_KEY=invoice_key,
                       E2E_SMTP_PORT=smtp_port)
            for scenario in ([suites[args.suite]] if args.suite else suites.values()):
                subprocess.run(['node', str(HERE/scenario)], env=env, cwd=FE, check=True, timeout=240)
            if args.export_commerce_fixture:
                run([tool('pg_dump'), '--format=custom', '--no-owner', '--no-acl', '--file', export/'fixture.dump'], database)
                (export/'login.txt').write_text(password, encoding='ascii')
            if args.review:
                stop.unlink(missing_ok=True)
                # The review server has no mailbox for the staff code: the test account gets every staff role and a pass for the day.
                staff_pass = secrets.token_urlsafe(24)
                run(psql, database, f"""insert into commerce.staff(user_id,name,roles,added_by)
                    select u_id,'QA',array['admin','ops_approver','sales_approver','legal','finance'],'review' from k_users where username='account_e2e'
                    on conflict (user_id) do update set roles=excluded.roles;
                    insert into commerce.staff_pass(digest,user_id,expires)
                    select encode(sha256(convert_to('{staff_pass}','UTF8')),'hex'),u_id,now()+interval '24 hours' from k_users where username='account_e2e';""")
                with session.open('x', encoding='utf-8') as info:
                    info.write(f'TrustBook Cloud · QA local\n{url}/#/dashboard\nMST: 9900000001\nNăm: 2026\n'
                               f'Tên đăng nhập: account_e2e\nMật khẩu thử: {password}\nMã nội bộ thử: {staff_pass}\n')
                print('Manual UAT:', url, flush=True)
                try:
                    deadline=time.monotonic()+86400
                    while time.monotonic()<deadline and not stop.exists() and all(p.poll() is None for p in children):
                        time.sleep(2)
                finally:
                    session.unlink(missing_ok=True)
                    stop.unlink(missing_ok=True)
        finally:
            for child in reversed(children):
                if child.poll() is None:
                    child.terminate()
                child.wait(timeout=20)
            run([tool('pg_ctl'), '-D', cluster, '-m', 'fast', '-w', 'stop'])


if __name__ == '__main__':
    main()
