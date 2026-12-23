#!/usr/bin/env python3
"""Keeps the website in step with the LeagueInsider.au dashboard.

1. Save the dashboard's `datasets` and `files` collections to disk (a folder of
   <id>.json documents, or a JSON / JSON-lines list of {"id", "data"} objects), then
   python3 sync.py prepare <datasets path> <files path>
2. python3 sync.py check
   prints DATASET <id> <blob id> for each data file to download.
3. Put each downloaded data file at incoming/data/<dataset id>.csv.
4. python3 sync.py apply
   copies them in, writes data/datasets.json, removes page files the dashboard
   no longer has, and rebuilds docs/. Then commit and push if git shows changes.
"""
import hashlib, json, os, re, shutil, subprocess, sys
ROOT = os.path.dirname(os.path.abspath(__file__))
IN = os.path.join(ROOT, 'incoming')
MANIFEST = os.path.join(ROOT, 'data', 'datasets.json')
PARAMS = {'season': '2026', 'wseason': '2026'}

# The dashboard's Tipping tab is private: its datasets and files (every id starting "tipping")
# and the blocks of index.html between these markers never come to this repository or the website.
PRIVATE = 'tipping'
PRIVATE_BLOCK = re.compile(r'<!-- dashboard-only:start -->.*?<!-- dashboard-only:end -->\n?', re.S)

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

def read_docs(path):
    """Documents as [{"id", "data"}] from a folder of <id>.json files or a JSON / JSON-lines file."""
    docs = []
    if os.path.isdir(path):
        for root, _, names in os.walk(path):
            for n in sorted(names):
                if n.endswith('.json'):
                    o = json.load(open(os.path.join(root, n), encoding='utf-8'))
                    if isinstance(o, dict) and 'data' in o and isinstance(o['data'], dict):
                        docs.append({'id': o.get('id') or n[:-5], 'data': o['data']})
                    else:
                        docs.append({'id': n[:-5], 'data': o})
        return docs
    text = open(path, encoding='utf-8').read().strip()
    try:
        o = json.loads(text)
        items = o if isinstance(o, list) else o.get('documents') or o.get('docs') or [o]
    except json.JSONDecodeError:
        items = [json.loads(l[l.find('{'):]) for l in text.splitlines() if '{' in l]
    for o in items:
        docs.append({'id': o['id'], 'data': o.get('data', {})})
    return docs

def prepare(dpath, fpath):
    shutil.rmtree(IN, ignore_errors=True)
    os.makedirs(os.path.join(IN, 'app'))
    os.makedirs(os.path.join(IN, 'data'))
    sets = [d for d in read_docs(dpath) if not d['id'].startswith(PRIVATE)]
    json.dump(sets, open(os.path.join(IN, 'datasets.json'), 'w', encoding='utf-8'), ensure_ascii=False)
    files = []
    for f in read_docs(fpath):
        text = (f['data'] or {}).get('text')
        if not isinstance(text, str) or '/' in f['id'] or f['id'].startswith('.') or f['id'].startswith(PRIVATE):
            continue
        if f['id'] == 'index.html':
            text = PRIVATE_BLOCK.sub('', text)
            if PRIVATE in text:
                sys.exit('the private Tipping tab is still in index.html after removing the dashboard-only blocks: not syncing')
        open(os.path.join(IN, 'app', f['id']), 'w', encoding='utf-8').write(text)
        files.append({'id': f['id'], 'version': hashlib.sha256(text.encode('utf-8')).hexdigest()[:16]})
    json.dump(files, open(os.path.join(IN, 'files.json'), 'w', encoding='utf-8'))
    print('prepared', len(sets), 'datasets and', len(files), 'page files')
    if not sets or not files:
        sys.exit('nothing read: check the paths')

def check():
    d, f = plan()
    for i, b in d:
        print('DATASET', i, b)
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
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'prepare' and len(sys.argv) == 4:
        prepare(sys.argv[2], sys.argv[3])
    elif cmd in ('check', 'apply'):
        {'check': check, 'apply': apply}[cmd]()
    else:
        sys.exit(__doc__)
