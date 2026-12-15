#!/usr/bin/env python3
"""Builds the League Insider AU website from the dashboard's files and data.

  app/       the dashboard's page files (index.html, app.js, style.css, ...)
  data/      the dataset files (CSV) and datasets.json (id -> file, format, updated)
  shell/     site.css, dash-shim.js (this website's own files)
Writes everything into docs/ for GitHub Pages.
"""
import json, os, re, shutil, sys, html
ROOT = os.path.dirname(os.path.abspath(__file__))
APP, DATA, SHELL, OUT = (os.path.join(ROOT, d) for d in ('app', 'data', 'shell', 'docs'))

SITE_TEXT = [
    (' Each move has Story and Post buttons for Instagram graphics, and Caption for a ready-to-paste caption.', ''),
    (', or Story graphic to make an Instagram story image of it', ''),
]

def main():
    if os.path.isdir(OUT):
        for n in os.listdir(OUT):
            p = os.path.join(OUT, n)
            shutil.rmtree(p) if os.path.isdir(p) else os.remove(p)
    else:
        os.makedirs(OUT)
    # the dashboard runs each script in its own scope: do the same here
    for n in os.listdir(APP):
        if n == 'index.html':
            continue
        src = os.path.join(APP, n)
        if n.endswith('.js'):
            js = open(src, encoding='utf-8').read()
            # older iPhones (iOS before 16.4) can't read a regex lookbehind, which would stop
            # the whole file: build such a regex at run time instead, where it only fails if used
            js = re.sub(r'/(\(\?<[=!][^/\n]*?)/(?=\))', lambda m: 'new RegExp(' + json.dumps(m.group(1)) + ')', js)
            open(os.path.join(OUT, n), 'w', encoding='utf-8').write('(function () {\n' + js + '\n})();\n')
        else:
            shutil.copy(src, os.path.join(OUT, n))
    for n in ('site.css', 'dash-shim.js', 'd3.min.js', 'd3-LICENSE.txt'):
        shutil.copy(os.path.join(SHELL, n), os.path.join(OUT, n))
    shutil.copytree(DATA, os.path.join(OUT, 'data'))
    body = open(os.path.join(APP, 'index.html'), encoding='utf-8').read()
    body = re.sub(r'<meta name="dash-[^"]*"[^>]*>\s*', '', body)
    # words that describe the Instagram tools, which the public site leaves out
    for a, b in SITE_TEXT:
        body = body.replace(a, b)
    body = re.sub(r'<script>(.*?)</script>', lambda m: '<script>(function () {' + m.group(1) + '})();</script>', body, flags=re.S)
    shield = "data:image/svg+xml," + "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 132 156'%3E%3Cpath d='M66 4 L124 22 V78 C124 114 98 138 66 152 C34 138 8 114 8 78 V22 Z' fill='%2312804A' stroke='%23F5B800' stroke-width='7'/%3E%3C/svg%3E"
    page = f'''<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>League Insider AU · NRL draw, ladder, news &amp; signings</title>
<meta name="description" content="League Insider AU: the 2027 NRL draw, ladder, team news, signings tracker, squads, judiciary and casualty ward, plus previous seasons.">
<meta name="theme-color" content="#0A1A2F">
<meta property="og:title" content="League Insider AU">
<meta property="og:description" content="NRL stats, previews and form: draw, ladder, news, signings and squads.">
<meta property="og:url" content="https://leagueinsider.au/">
<link rel="icon" href="{shield}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,800;1,900&amp;display=swap">
<link rel="stylesheet" href="site.css">
<script src="d3.min.js"></script>
<script src="dash-shim.js" data-base="data/"></script>
</head>
<body>
<div id="dash-root">
{body}
</div>
<footer class="site-foot">League Insider AU is an independent fan site and isn't affiliated with the NRL or its clubs. Follow <a href="https://www.instagram.com/leagueinsider.au/">@leagueinsider.au</a>.</footer>
</body>
</html>
'''
    # stamp each local script and stylesheet with its content hash, so browsers fetch new code at once
    import hashlib
    def stamp(m):
        attr, name = m.group(1), m.group(2)
        p = os.path.join(OUT, name)
        if not os.path.isfile(p):
            return m.group(0)
        h = hashlib.sha256(open(p, 'rb').read()).hexdigest()[:10]
        return f'{attr}="{name}?v={h}"'
    page = re.sub(r'(src|href)="([\w.-]+\.(?:js|css))"', stamp, page)
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(page)
    open(os.path.join(OUT, 'CNAME'), 'w').write('leagueinsider.au\n')
    open(os.path.join(OUT, '.nojekyll'), 'w').write('')
    print('built', len(os.listdir(OUT)), 'files')

if __name__ == '__main__':
    main()
