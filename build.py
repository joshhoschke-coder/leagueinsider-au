#!/usr/bin/env python3
"""Builds the LeagueInsider.au website from the dashboard's files and data.

  app/       the dashboard's page files (index.html, app.js, style.css, ...)
  data/      the dataset files (CSV) and datasets.json (id -> file, format, updated)
  shell/     site.css, dash-shim.js (this website's own files)
Writes everything into docs/ for GitHub Pages.
"""
import hashlib, json, os, re, shutil, sys, html
ROOT = os.path.dirname(os.path.abspath(__file__))
APP, DATA, SHELL, OUT = (os.path.join(ROOT, d) for d in ('app', 'data', 'shell', 'docs'))

SITE_TEXT = [
    (' Each move has Story and Post buttons for Instagram graphics, and Caption for a ready-to-paste caption.', ''),
    (', or Story graphic to make an Instagram story image of it', ''),
]

def shell_file(n):
    return open(os.path.join(ROOT, 'shell', n), encoding='utf-8').read()

def add_theme(page, css):
    """the Light / Dark / Match phone picker (shell/theme.*): the picker goes first in the header's
    right-hand controls, its script runs before anything is drawn, and the light colours are made from css"""
    import sys
    sys.path.insert(0, os.path.join(ROOT, 'shell')); sys.dont_write_bytecode = True
    import theme
    k = page.find('<div class="site-lang'); k = k if k >= 0 else page.find('</header>')
    if k >= 0:
        page = page[:k] + shell_file('theme.html').strip() + '\n' + page[k:]
    page = re.sub(r'(<meta name="theme-color"[^>]*>)', lambda m: m.group(1) + '\n<script>' + shell_file('theme-head.js').strip() + '</script>', page, count=1)
    own = shell_file('theme.css')
    open(os.path.join(OUT, 'theme.css'), 'w', encoding='utf-8').write(own + theme.light(css + own, shell_file('theme-light.css')))
    # every light rule starts with html[data-theme="light"], so it wins over the dark one wherever it loads
    v = hashlib.sha256(open(os.path.join(OUT, 'theme.css'), 'rb').read()).hexdigest()[:10]
    k = page.find('</head>')
    return page[:k] + f'<link rel="stylesheet" href="theme.css?v={v}">\n' + page[k:]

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
    for n in ('site.css', 'insider-banner.css', 'dash-shim.js', 'd3.min.js', 'd3-LICENSE.txt', 'translate.js'):
        shutil.copy(os.path.join(SHELL, n), os.path.join(OUT, n))
    shutil.copytree(DATA, os.path.join(OUT, 'data'))
    body = open(os.path.join(APP, 'index.html'), encoding='utf-8').read()
    body = re.sub(r'<meta name="dash-[^"]*"[^>]*>\s*', '', body)
    # words that describe the Instagram tools, which the public site leaves out
    for a, b in SITE_TEXT:
        body = body.replace(a, b)
    body = re.sub(r'<script>(.*?)</script>', lambda m: '<script>(function () {' + m.group(1) + '})();</script>', body, flags=re.S)
    # the language selector, in the header where the (hidden) Reset button sits
    lang = open(os.path.join(SHELL, 'translate.html'), encoding='utf-8').read().strip()
    k = body.find('</header>')
    if k >= 0:
        body = body[:k] + lang + '\n  ' + body[k:]
    # the Insider.au network banner, linking the three Insider websites
    banner = open(os.path.join(SHELL, 'insider-banner.html'), encoding='utf-8').read()
    # the banner and footer go inside the page column, just above the menu,
    # so the phone menu stays pinned at the bottom of the screen over them
    foot = '<footer class="site-foot">LeagueInsider.au is an independent fan site and isn\'t affiliated with the NRL or its clubs. Follow <a href="https://www.instagram.com/leagueinsider.au/">@leagueinsider.au</a>.</footer>'
    k = body.find('<nav class="nrl-bottomnav"')
    if k < 0:
        body = body + banner + foot
    else:
        body = body[:k] + banner + foot + '\n' + body[k:]
    page = f'''<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>LeagueInsider.au · NRL draw, ladder, news &amp; signings</title>
<meta name="description" content="LeagueInsider.au: the 2027 NRL draw, ladder, team news, signings tracker, squads, judiciary and casualty ward, plus previous seasons.">
<meta name="theme-color" content="#0A1A2F">
<meta property="og:title" content="LeagueInsider.au">
<meta property="og:description" content="NRL stats, previews and form: draw, ladder, news, signings and squads.">
<meta property="og:url" content="https://leagueinsider.au/">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="/icon.svg?v=2" type="image/svg+xml">
<link rel="icon" href="/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,800;1,900&amp;display=swap">
<link rel="stylesheet" href="site.css">
<link rel="stylesheet" href="insider-banner.css">
<script src="d3.min.js"></script>
<script src="dash-shim.js" data-base="data/"></script>
<script src="translate.js" defer></script>
</head>
<body>
<div id="dash-root">
{body}
</div>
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
    # visitor counts: Cloudflare Web Analytics
    tag = open(os.path.join(SHELL, 'analytics.html'), encoding='utf-8').read().strip()
    k = page.rfind('</body>')
    page = page[:k] + tag + '\n' + page[k:]
    names = ('site.css', 'insider-banner.css', 'style.css')
    page = add_theme(page, '\n'.join(open(os.path.join(OUT, n), encoding='utf-8').read() for n in names) + '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>', page, flags=re.S)))
    open(os.path.join(OUT, 'index.html'), 'w', encoding='utf-8').write(page)
    # the full shield logo, as the tab icon, search icon and phone home-screen icon
    for n in os.listdir(os.path.join(ROOT, 'shell', 'icons')):
        shutil.copy(os.path.join(ROOT, 'shell', 'icons', n), os.path.join(OUT, n))
    open(os.path.join(OUT, 'CNAME'), 'w').write('leagueinsider.au\n')
    open(os.path.join(OUT, '.nojekyll'), 'w').write('')
    print('built', len(os.listdir(OUT)), 'files')

if __name__ == '__main__':
    main()
