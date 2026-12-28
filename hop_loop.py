#!/usr/bin/env python3
"""Autonomous hop v4: realtime internal loop inside one Actions window.

One scheduled run loops for LOOP_SECONDS (default 285 = 4m45s), polling
origin/main every POLL_SECONDS (default 10). New queue.json jobs or a changed
cmd.json committed during the window execute within one poll, results are
committed and pushed immediately. At the deadline the run stops cleanly and
the next */5 cron tick starts a fresh window. Concurrency group in the
workflow prevents overlap; a queued tick starts right after this one ends.
Allowlist only, no arbitrary bash, no secrets.
"""
import datetime, hashlib, json, os, re, subprocess, sys, time

LOOP_SECONDS = int(os.environ.get('LOOP_SECONDS', '285'))
POLL_SECONDS = int(os.environ.get('POLL_SECONDS', '10'))
EVENT = os.environ.get('EVENT_NAME', '')
ALLOWED = {'health', 'deploy-table', 'sitemap', 'state', 'chain', 'exec'}
EXEC_ALLOWED = {'id', 'whoami', 'pwd', 'date', 'uname', 'hostname'}


def sh(*args, check=False):
    p = subprocess.run(args, capture_output=True, text=True, timeout=120)
    if check and p.returncode != 0:
        print('CMD FAIL', args, p.returncode, p.stderr[-500:], flush=True)
    return p


def load_json(path, default):
    try:
        return json.load(open(path))
    except Exception:
        return default


def cmd_hash():
    try:
        return hashlib.sha256(open('cmd.json', 'rb').read()).hexdigest()
    except Exception:
        return ''


def execute(cmds, job_id, remaining):
    results = {}
    for c in cmds:
        parts = c if isinstance(c, list) else str(c).split()
        parts = [str(p) for p in parts]
        key = re.sub(r'[^A-Za-z0-9]+', '_', '_'.join(parts)).strip('_') + '_'
        ok = bool(parts) and parts[0] in ALLOWED and (
            parts[0] != 'exec' or (len(parts) == 2 and parts[1] in EXEC_ALLOWED))
        if not ok:
            results[key] = {'blocked': True, 'cmd': parts}
            continue
        p = subprocess.run(['bash', 'runner.sh'] + parts,
                           capture_output=True, text=True, timeout=60)
        results[key] = {'exitCode': p.returncode,
                        'stdout': p.stdout[-20000:], 'stderr': p.stderr[-2000:]}
    started = datetime.datetime.now(datetime.timezone.utc).isoformat()
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%d-%H%M%S')
    out = f'out-{stamp}.json'
    json.dump({'started': started, 'version': 4, 'event': EVENT, 'jobId': job_id,
               'cmds': cmds, 'results': results, 'done': True,
               'remainingJobs': len(remaining)}, open(out, 'w'), indent=2)
    json.dump({'started': started, 'version': 4, 'event': EVENT, 'jobId': job_id,
               'outFile': out, 'cmds': cmds, 'resultKeys': list(results.keys()),
               'done': True, 'remainingJobs': len(remaining)},
              open('latest.json', 'w'), indent=2)
    json.dump({'jobs': remaining}, open('queue.json', 'w'), indent=2)
    sh('git', 'config', 'user.email', 'actions@github.com')
    sh('git', 'config', 'user.name', 'porq-hop-bot')
    sh('git', 'add', out, 'latest.json', 'queue.json')
    if sh('git', 'diff', '--cached', '--quiet').returncode == 0:
        print('nothing to commit', job_id, flush=True)
        return out
    sh('git', 'commit', '-m',
       f'hop {out}\n\nAuthored-by: Venice sandbox agent\nExecuted-by: GitHub Actions',
       check=True)
    p = sh('git', 'push', 'origin', 'HEAD:main')
    if p.returncode != 0:
        print('push rejected, rebase and retry', p.stderr[-300:], flush=True)
        sh('git', 'pull', '--rebase', 'origin', 'main')
        sh('git', 'push', 'origin', 'HEAD:main', check=True)
    print('EXECUTED', job_id, out, list(results.keys()),
          'remaining', len(remaining), flush=True)
    return out


def main():
    deadline = time.time() + LOOP_SECONDS
    last_cmd_hash = cmd_hash()
    initial_cmd_pending = EVENT in ('push', 'workflow_dispatch')
    first = True
    executed = 0
    print(f'LOOP START event={EVENT} window={LOOP_SECONDS}s poll={POLL_SECONDS}s',
          flush=True)
    while True:
        if not first:
            sh('git', 'fetch', '-q', 'origin', 'main')
            sh('git', 'reset', '-q', '--hard', 'origin/main')
        first = False
        queue = load_json('queue.json', {'jobs': []})
        jobs = queue.get('jobs', []) if isinstance(queue, dict) else []
        if jobs:
            job = jobs[0]
            execute(job.get('cmds', []), str(job.get('id', 'job')), jobs[1:])
            executed += 1
            initial_cmd_pending = False
            last_cmd_hash = cmd_hash()
            continue
        h = cmd_hash()
        if h and (h != last_cmd_hash or initial_cmd_pending):
            initial_cmd_pending = False
            cmds = load_json('cmd.json', {}).get('cmds', [])
            execute(cmds, 'cmd', [])
            executed += 1
            last_cmd_hash = cmd_hash()
            continue
        remaining_s = deadline - time.time()
        if remaining_s <= 0:
            break
        time.sleep(min(POLL_SECONDS, max(0.1, remaining_s)))
    print(f'LOOP STOP executed={executed} window done, next cron starts fresh',
          flush=True)


if __name__ == '__main__':
    main()
