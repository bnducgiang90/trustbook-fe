"""Browser scenarios of FEAT-PARTNER-MERGE-01 on a running BE and FE with a synthetic unit.

Start the BE and the FE dev server yourself, with the BE pointed at the isolated test database:
  KLKT_V2_DB_URL=jdbc:postgresql://localhost:5433/trustbook_agent_test (role trustbook_agent)
This script checks that target, creates the unit, runs the scenario in a headless browser with a fresh profile,
and always removes the unit again. Nothing else is touched. The database password is read from KLKT_V2_DB_PASSWORD
and is never printed.

  python tests/e2e/run-partner-merge.py                 # AC-05 07 10 11 12 14 15 20 and the shared tax code error
  python tests/e2e/run-partner-merge.py --phase1        # AC-16: run it with the FE of release 1 (commit 01c8956) on the same port
"""
import argparse
import os
import secrets
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

import bcrypt

HERE = Path(__file__).resolve().parent
FE = HERE.parents[1]
MST = '9800000030'
WORKSPACE = '98000000-0000-4000-8000-0000000000aa'
PG_BIN = Path(os.environ.get('PG_BIN') or Path(os.environ.get('ProgramFiles', 'C:/Program Files')) / 'PostgreSQL/18/bin')
PSQL = str(PG_BIN / ('psql.exe' if os.name == 'nt' else 'psql'))
EXPECTED_URL = 'jdbc:postgresql://localhost:5433/trustbook_agent_test'
EXPECTED_USER = 'trustbook_agent'


def psql(script, variables, check=True):
    env = dict(os.environ, PGHOST='localhost', PGPORT='5433', PGDATABASE='trustbook_agent_test', PGUSER=EXPECTED_USER,
               PGPASSWORD=os.environ['KLKT_V2_DB_PASSWORD'], PGCLIENTENCODING='UTF8', PGOPTIONS='')
    args = [PSQL, '-X', '-q', '-v', 'ON_ERROR_STOP=1']
    for key, value in variables.items():
        args += ['-v', f'{key}={value}']
    result = subprocess.run(args + ['-f', str(HERE / script)], env=env, capture_output=True, text=True, encoding='utf-8', errors='replace')
    if result.returncode and check:
        # The output can hold fixture values, so only the first error line is shown.
        error = next((line for line in result.stderr.splitlines() if 'ERROR' in line), 'psql failed')
        raise RuntimeError(f'{script}: {error[:300]}')
    return result.returncode


def reachable(url, expected):
    try:
        with urllib.request.urlopen(url, timeout=3) as response:
            return response.status in expected
    except urllib.error.HTTPError as ex:
        return ex.code in expected
    except OSError:
        return False


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--phase1', action='store_true', help='Scenario of AC-16 against the FE of release 1')
    options.add_argument('--keep', action='store_true', help='Leave the synthetic unit in place (for looking by hand)')
    args = options.parse_args()
    if os.environ.get('KLKT_V2_DB_URL') != EXPECTED_URL or os.environ.get('KLKT_V2_DB_USER', EXPECTED_USER) != EXPECTED_USER:
        sys.exit('Stop: KLKT_V2_DB_URL must be ' + EXPECTED_URL + ' with role ' + EXPECTED_USER + ' in this shell and in the BE.')
    if 'KLKT_V2_DB_PASSWORD' not in os.environ:
        sys.exit('Stop: KLKT_V2_DB_PASSWORD is not set.')
    api = os.environ.get('E2E_API_URL', 'http://localhost:8081')
    web = os.environ.get('E2E_BASE_URL', 'http://localhost:9528')
    for url in (api, web):
        if not url.startswith(('http://localhost:', 'http://127.0.0.1:')):
            sys.exit('Stop: only localhost is allowed, got ' + url)
    if not reachable(api + '/api/portal/dashboard', (401,)) or not reachable(web, (200,)):
        sys.exit('Start the BE (port 8081) and the FE (port 9528) first.')

    password = secrets.token_urlsafe(18)
    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    variables = {'mst': MST, 'workspace': WORKSPACE}
    psql('partner-merge-cleanup.sql', variables, check=False)
    psql('partner-merge-fixture.sql', dict(variables, password_hash=hashed))
    scenario = 'partner-merge-phase1.cjs' if args.phase1 else 'partner-merge.cjs'
    env = dict(os.environ, E2E_BASE_URL=web, E2E_API_URL=api, E2E_MST=MST, E2E_PASSWORD=password,
               E2E_MANAGER='e2e_pm_manager', E2E_ACCOUNTANT='e2e_pm_accountant')
    status = 1
    try:
        status = subprocess.run(['node', str(HERE / scenario)], env=env, cwd=FE, timeout=900).returncode
    finally:
        if not args.keep:
            psql('partner-merge-cleanup.sql', variables)
            print('Synthetic unit removed.')
    sys.exit(status)


if __name__ == '__main__':
    main()
