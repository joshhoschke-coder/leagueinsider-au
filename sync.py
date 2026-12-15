#!/usr/bin/env python3
"""Keeps the website in step with the League Insider AU dashboard.

1. Save the dashboard's `datasets` documents to incoming/datasets.json and its
   `files` documents' ids and versions to incoming/files.json, each a JSON list of
   {"id": ..., "version": ..., "data": {...}} (files.json may leave out "data").
2. python3 sync.py check
   prints DATASET <id> <blob id> for each data file to download, and FILE <name>
   for each page file to fetch.
3. Put each downloaded data file at incoming/data/<dataset id>.csv and each
   fetched page file's text at incoming/app/<name>.
4. python3 sync.py apply
   copies them in, writes data/datasets.json, removes page files the dashboard
   no longer has, and rebuilds docs/. Then commit and push if git shows changes.
"""
import json, os, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
IN = os.path.join(ROOT, 'incoming')
MANIFEST = os.path.join(ROOT, 'data', 'datasets.json')
PARAMS = {'season': '2026', 'wseason': '2026'}

def load(p, default):
    try:
        return json.load(open(p, encoding='utf-8'))
    except FileNotFoundError:
        return default

def blob_of(doc):
    url = ((doc.get('data') or {}).get('source') or {}).get('url') or ''
    return url.rsplit('/', 1)[-1]

def plan():
    old = load(MANIFEST, {})
    sets, files = old.get('datasets', {}), old.get('files', {})
    todo_d = []
    for d in load(os.path.join(IN, 'datasets.json'), []):
        b = blob_of(d)
        have = os.path.exists(os.path.join(ROOT, 'data', d['id'] + '.csv'))
        if b and (not have or sets.get(d['id'], {}).get('blob') != b):
            todo_d.append((d['id'], b))
    todo_f = [f['id'] for f in load(os.path.join(IN, 'files.json'), [])
              if files.get(f['id']) != f['version'] or not os.path.exists(os.path.join(ROOT, 'app', f['id']))]
    return todo_d, todo_f

def check():
    d, f = plan()
    for i, b in d:
        print('DATASET', i, b)
    for n in f:
        print('FILE', n)
    if not d and not f:
        print('NOTHING TO FETCH')

def apply():
    todo_d, todo_f = plan()
    missing = [i for i, _ in todo_d if not os.path.exists(os.path.join(IN, 'data', i + '.csv'))]
    missing += [n for n in todo_f if not os.path.exists(os.path.join(IN, 'app', n))]
    if missing:
        sys.exit('missing downloads: ' + ', '.join(missing))
    os.makedirs(os.path.join(ROOT, 'data'), exist_ok=True)
    for i, _ in todo_d:
        shutil.copy(os.path.join(IN, 'data', i + '.csv'), os.path.join(ROOT, 'data', i + '.csv'))
    for n in todo_f:
        shutil.copy(os.path.join(IN, 'app', n), os.path.join(ROOT, 'app', n))
    files_now = {f['id']: f['version'] for f in load(os.path.join(IN, 'files.json'), [])}
    if files_now:
        for n in os.listdir(os.path.join(ROOT, 'app')):
            if n not in files_now:
                os.remove(os.path.join(ROOT, 'app', n))
    sets = {}
    for d in load(os.path.join(IN, 'datasets.json'), []):
        data = d.get('data') or {}
        src = data.get('source') or {}
        sets[d['id']] = {'file': d['id'] + '.csv', 'format': src.get('format', 'csv'), 'blob': blob_of(d),
                         'title': data.get('title'), 'updated': data.get('updated')}
    json.dump({'datasets': sets, 'files': files_now, 'params': PARAMS}, open(MANIFEST, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    subprocess.check_call([sys.executable, os.path.join(ROOT, 'build.py')])
    shutil.rmtree(IN, ignore_errors=True)
    print('applied', len(todo_d), 'data files and', len(todo_f), 'page files')

if __name__ == '__main__':
    {'check': check, 'apply': apply}.get(sys.argv[1] if len(sys.argv) > 1 else '', lambda: sys.exit(__doc__))()
