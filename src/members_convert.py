#!/usr/bin/env python3
"""Erakondade liikmete nimekirjad (Äriregister, CSV) -> lehe andmefail data/members.json.

Kasutus: python3 -I src/members_convert.py <csv-kaust> <data-kaust> [--rk src/data2023.json] [--date YYYY-MM-DD]

Avaldatakse ainult nende liikmete andmed, kes on kandideerinud mõnel lehel olevatel valimistel
(sama sünniaeg ja sama või väga sarnane nimi); teiste kohta ainult liikmete arv erakonniti.
Iga päev võrreldakse eelmise korra failiga: kui kandidaadist liige on nimekirjast kadunud,
lisatakse kirje "gone" (lahkumise kuupäev = esimene päev, mil teda nimekirjas enam polnud).
"""
import csv, glob, json, os, re, sys, unicodedata
from datetime import date

def hkey(name):
    s = unicodedata.normalize('NFD', str(name))
    s = ''.join(ch for ch in s if not ('̀' <= ch <= 'ͯ')).lower()
    s = re.sub(r'[-‐–]', ' ', s)
    s = re.sub(r'[^a-z0-9 ]', '', s)
    return re.sub(r'\s+', ' ', s).strip()

def edit_dist2(a, b):
    if abs(len(a) - len(b)) > 2: return 3
    prev = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        cur = [i]; mn = i
        for j in range(1, len(b) + 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] != b[j - 1])))
            mn = min(mn, cur[j])
        if mn > 2: return 3
        prev = cur
    return prev[len(b)]

def auto_alias(a, b):
    # sama reegel mis lehel (vm_hist.js autoAlias): üks nimi sisaldab teise kõiki osi või erinevus on kuni 2 tähte
    if a == b: return True
    A, B = a.split(' '), b.split(' ')
    return all(t in B for t in A) or all(t in A for t in B) or edit_dist2(a, b) <= 2

def dmy(s):
    m = re.match(r'\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$', s or '')
    return int('%04d%02d%02d' % (int(m.group(3)), int(m.group(2)), int(m.group(1)))) if m else 0

def candidates(data_dir, rk_file):
    """sünniaeg (YYYYMMDD) -> kandidaatide nimed (hkey) kõigilt valimistelt"""
    by_b = {}
    def add(name, b):
        b = str(b or '')
        if len(b) != 8 or b.endswith('0000'): return
        by_b.setdefault(b, set()).add(hkey(name))
    rk = json.load(open(rk_file, encoding='utf-8'))
    for e in rk['hist']['e'].values():
        for r in e['c']: add(r[1], r[8])
    n = 0
    for f in sorted(glob.glob(os.path.join(data_dir, '*.json'))):
        base = os.path.basename(f)
        m = re.match(r'^(kov|ep)\d{4}\.json$', base)
        if not m: continue
        E = json.load(open(f, encoding='utf-8')); n += 1
        for c in E['cands']:
            if m.group(1) == 'kov': add(c[3], c[8])
            else: add(c[2], c[6])
    return by_b, n

def read_csv(path):
    with open(path, encoding='utf-8-sig', newline='') as fh:
        rows = list(csv.reader(fh, delimiter=';'))
    if not rows or not rows[0] or rows[0][0].strip() != 'Eesnimi' or len(rows[0]) < 4:
        raise SystemExit('Vigane CSV: ' + path)
    out = []
    for r in rows[1:]:
        if len(r) < 4 or not (r[0].strip() or r[1].strip()): continue
        susp = r[4].strip() if len(r) > 4 else ''
        out.append((r[0].strip(), r[1].strip(), dmy(r[2]), dmy(r[3]), dmy(susp) or (susp[:60] if susp else 0)))
    return out

def fix_case(s):
    # nimed on Äriregistris tavalise suurtähestusega; kui mõni on SUURTÄHTEDES, siis "Mari-Liis Maasikas"
    return s.title() if s == s.upper() else s

def main():
    args = sys.argv[1:]
    opt = {}
    for k in ('--rk', '--date'):
        if k in args:
            i = args.index(k); opt[k] = args[i + 1]; del args[i:i + 2]
    if len(args) != 2: raise SystemExit(__doc__)
    src, out_dir = args
    rk_file = opt.get('--rk', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data2023.json'))
    today = opt.get('--date', date.today().isoformat())
    plist = json.load(open(os.path.join(src, 'parties.json'), encoding='utf-8-sig'))
    if isinstance(plist, dict): plist = [plist]
    by_b, n_el = candidates(out_dir, rk_file)
    out_file = os.path.join(out_dir, 'members.json')
    prev = json.load(open(out_file, encoding='utf-8')) if os.path.exists(out_file) else None

    parties, m = [], []
    for pi, p in enumerate(plist):
        rows = read_csv(os.path.join(src, p['code'] + '.csv'))
        if prev:
            old = next((x for x in prev['parties'] if x[0] == p['code']), None)
            if old and old[2] > 50 and len(rows) < old[2] * 0.5:
                raise SystemExit('%s: liikmeid %d, eelmisel korral %d - tõenäoliselt vigane allalaadimine' % (p['name'], len(rows), old[2]))
        parties.append([p['code'], p['name'], len(rows), sum(1 for r in rows if r[4])])
        for fn, ln, b, joined, susp in rows:
            if not b: continue
            name = fix_case((fn + ' ' + ln).strip())
            hk = hkey(name)
            cands = by_b.get(str(b))
            if cands and any(auto_alias(hk, x) for x in cands):
                m.append([pi, name, b, joined, susp])
    m.sort(key=lambda r: (hkey(r[1]), r[2], r[0]))

    # lahkunud liikmed: eelmise korra kandidaatidest liikmed, keda enam nimekirjas pole
    since = prev.get('since', prev.get('fetched')) if prev else today
    gone = [list(g) for g in (prev.get('gone', []) if prev else [])]
    if prev:
        code_ix = {p[0]: i for i, p in enumerate(parties)}
        # sama liikmesus = sama erakond, sünniaeg ja astumise kuupäev (nimi võib vahepeal muutuda)
        cur = {(r[0], r[2], r[3]) for r in m}
        for r in prev['m']:
            pi = code_ix.get(prev['parties'][r[0]][0])
            if pi is None: continue
            if (pi, r[2], r[3]) not in cur:
                gone.append([pi, r[1], r[2], r[3], prev['fetched'], today])
        # kui sama liikmesus on jälle nimekirjas, oli kadumine ajutine
        gone = [g for g in gone if (g[0], g[2], g[3]) not in cur]
        seen, g2 = set(), []
        for g in gone:
            k = (g[0], hkey(g[1]), g[2], g[3])
            if k in seen: continue
            seen.add(k); g2.append(g)
        gone = g2
    gone.sort(key=lambda r: (hkey(r[1]), r[2], r[5]))

    body = {'v': 1, 'fetched': today, 'since': since,
            'src': 'https://ariregister.rik.ee/est/political_party/members/<registrikood>',
            'parties': parties, 'm': m, 'gone': gone}
    if prev:
        same = {k: prev.get(k) for k in ('parties', 'm', 'gone')} == {k: body[k] for k in ('parties', 'm', 'gone')}
        if same:
            print('members.json: sama (%d kandidaadist liiget)' % len(m)); return
    def dump(rows): return '[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows) + '\n]'
    txt = ('{"v":1,"fetched":%s,"since":%s,"src":%s,\n"parties":%s,\n"m":%s,\n"gone":%s}\n' % (
        json.dumps(today), json.dumps(since), json.dumps(body['src']), dump(parties), dump(m), dump(gone)))
    json.loads(txt)
    with open(out_file + '.tmp', 'w', encoding='utf-8', newline='\n') as fh: fh.write(txt)
    os.replace(out_file + '.tmp', out_file)
    tot = sum(p[2] for p in parties)
    print('members.json: muutus - %d erakonda, %d liiget, neist kandideerinud %d; lahkunuid %d; valimisi %d + RK' % (len(parties), tot, len(m), len(gone), n_el))

if __name__ == '__main__':
    main()
