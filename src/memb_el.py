#!/usr/bin/env python3
"""Kandidaatide erakondlik kuuluvus valimiste ajal -> data/memb_el.json.

Kasutus: python3 -I src/memb_el.py <memb_el_fetch.ps1 väljundkaust> <data-kaust> [--rk src/data2023.json]

Allikad (Riigi valimisteenistus): avaandmete ELECTION_CANDIDATES.xml (RK 2023, EP 2024, KOV 2021, KOV 2025)
ja kandidaatide lehed (RK 2019, EP 2019, RK 2015, EP 2014; rida "Erakondlik kuuluvus").
Väljund: iga valimise kohta massiiv lehe andmete kandidaatide järjekorras (RK: ajaloo andmed hist.e[aasta].c,
KOV/EP: faili cands): erakonna indeks massiivis pn, -1 = ei olnud erakonna liige, -2 = teadmata.
"""
import json, os, re, sys, unicodedata
import xml.etree.ElementTree as ET

def hkey(name):
    s = unicodedata.normalize('NFD', str(name))
    s = ''.join(ch for ch in s if not ('̀' <= ch <= 'ͯ')).lower()
    s = re.sub(r'[-‐–]', ' ', s)
    s = re.sub(r'[^a-z0-9 ]', '', s)
    return re.sub(r'\s+', ' ', s).strip()

def same_name(a, b):
    a, b = hkey(a), hkey(b)
    if a == b: return True
    A, B = a.split(' '), b.split(' ')
    return all(t in B for t in A) or all(t in A for t in B)

def dmy(s):
    m = re.search(r'(\d{1,2})\.(\d{1,2})\.(\d{4})', s or '')
    return int('%04d%02d%02d' % (int(m.group(3)), int(m.group(2)), int(m.group(1)))) if m else 0

def memb_value(s):
    # '' = ei ole erakonna liige ("-" avaandmetes, "Puudub" kandidaatide lehtedel)
    s = re.sub(r'\s+', ' ', (s or '')).strip()
    return '' if s.lower() in ('', '-', '–', 'puudub', 'ei ole', 'ei kuulu') or s.endswith(':') else s

def parse_xml(path):
    root = ET.parse(path).getroot()
    ns = {'o': root.tag.split('}')[0].strip('{')}
    out = []
    def walk(el, units):
        tag = el.tag.split('}')[-1]
        if tag == 'adminUnit':
            units = units + [el.findtext('o:code', '', ns)]
        if tag == 'candidate':
            name = (el.findtext('o:forename', '', ns) + ' ' + el.findtext('o:surname', '', ns)).strip()
            out.append({'units': units[::-1], 'nr': int(el.findtext('o:candidateRegNumber', '0', ns) or 0), 'name': name,
                        'birth': dmy(el.findtext('o:birthday', '', ns)), 'memb': memb_value(el.findtext('o:partyName', '', ns))})
            return
        for ch in el: walk(ch, units)
    walk(root, [])
    return out

def parse_tsv(path):
    out, bad = [], 0
    for line in open(path, encoding='utf-8-sig'):
        line = line.rstrip('\n')
        if not line.strip(): continue
        url, _, txt = line.partition('\t')
        m = re.search(r'Kandidaat nr\.?\s*(\d+)\s*\|?\s*([^|]+?)\s*\|', txt)
        k = re.search(r'Erakondlik kuuluvus:\s*\|?\s*([^|]*?)\s*\|', txt + ' |')
        if not m or not k:
            bad += 1; continue
        b = re.search(r'Sünniaeg:\s*\|?\s*(\d\d?\.\d\d?\.\d{4})', txt)
        out.append({'units': [], 'nr': int(m.group(1)), 'name': m.group(2).strip(), 'birth': dmy(b.group(1)) if b else 0, 'memb': memb_value(k.group(1))})
    if bad: print('  %s: %d lehte ilma kandidaadi andmeteta' % (os.path.basename(path), bad))
    return out

SRC = {
    'RK_2023': ('rk', 2023, 'https://opendata.valimised.ee/api/RK_2023/ELECTION_CANDIDATES.xml'),
    'EP_2024': ('ep', 2024, 'https://opendata.valimised.ee/api/EP_2024/ELECTION_CANDIDATES.xml'),
    'KOV_2021': ('kov', 2021, 'https://opendata.valimised.ee/api/KOV_2021/ELECTION_CANDIDATES.xml'),
    'KOV_2025': ('kov', 2025, 'https://opendata.valimised.ee/api/KOV_2025/ELECTION_CANDIDATES.xml'),
    'RK_2019': ('rk', 2019, 'https://rk2019.valimised.ee/et/candidates/'),
    'EP_2019': ('ep', 2019, 'https://ep2019.valimised.ee/et/candidates/'),
    'RK_2015': ('rk', 2015, 'https://info.rk2015.vvk.ee/kandidaadid/'),
    'EP_2014': ('ep', 2014, 'https://info.ep2014.vvk.ee/kandidaadid/'),
}

def main():
    args = sys.argv[1:]
    rk_file = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data2023.json')
    if '--rk' in args:
        i = args.index('--rk'); rk_file = args[i + 1]; del args[i:i + 2]
    if len(args) != 2: raise SystemExit(__doc__)
    src, data_dir = args
    rk = json.load(open(rk_file, encoding='utf-8'))
    pn, pix, E, srcs = [], {}, {}, {}
    def pidx(name):
        # suurtähestuse poolest erinevad nimekujud ("EESTIMAA ÜHENDATUD VASAKPARTEI") üheks
        if not name: return -1
        k = name.lower()
        if k not in pix: pix[k] = len(pn); pn.append(name)
        elif pn[pix[k]] == pn[pix[k]].upper() or (name[:1].isupper() and sum(ch.isupper() for ch in name) > sum(ch.isupper() for ch in pn[pix[k]]) and name != name.upper()):
            pn[pix[k]] = name
        return pix[k]
    for key, (typ, year, url) in SRC.items():
        f = os.path.join(src, key + ('.xml' if url.endswith('.xml') else '.tsv'))
        if not os.path.exists(f):
            print('%s: fail puudub, jätan vahele' % key); continue
        rows = parse_xml(f) if f.endswith('.xml') else parse_tsv(f)
        eid = typ + str(year)
        # lehe andmete kandidaadid: (omavalitsuse kood, reg nr) -> indeks
        if typ == 'rk':
            cands = [(('',), r[0], r[1], r[8]) for r in rk['hist']['e'][str(year)]['c']]
        else:
            D = json.load(open(os.path.join(data_dir, eid + '.json'), encoding='utf-8'))
            if typ == 'kov':
                cands = [((D['units'][D['lists'][c[0]][0]]['code'],), c[2], c[3], c[8]) for c in D['cands']]
            else:
                cands = [(('',), c[1], c[2], c[6]) for c in D['cands']]
        by_nr = {(u[0], nr): i for i, (u, nr, _, _) in enumerate(cands)}
        by_nb = {}
        for i, (_, _, name, b) in enumerate(cands):
            by_nb.setdefault((hkey(name), str(b or '')), []).append(i)
        out = [-2] * len(cands)
        n_ok = n_name = n_miss = 0
        for r in rows:
            i = None
            for u in (r['units'] if typ == 'kov' else ['']):
                if (u, r['nr']) in by_nr: i = by_nr[(u, r['nr'])]; break
            if i is not None and not same_name(cands[i][2], r['name']):
                n_name += 1; i = None
            if i is None:
                hit = by_nb.get((hkey(r['name']), str(r['birth'] or '')), [])
                if len(hit) == 1: i = hit[0]
            if i is None:
                n_miss += 1; continue
            out[i] = pidx(r['memb']); n_ok += 1
        n_unk = sum(1 for v in out if v == -2)
        n_mem = sum(1 for v in out if v >= 0)
        print('%s: allikas %d, seotud %d (nimi erines reg nr järgi %d, sidumata %d); lehe kandidaate %d, neist teadmata %d, erakonna liikmeid %d' % (
            eid, len(rows), n_ok, n_name, n_miss, len(cands), n_unk, n_mem))
        E[eid] = out; srcs[eid] = url
    body = {'v': 1, 'src': srcs, 'pn': pn, 'e': E}
    txt = json.dumps(body, ensure_ascii=False, separators=(',', ':'))
    out_file = os.path.join(data_dir, 'memb_el.json')
    if os.path.exists(out_file) and open(out_file, encoding='utf-8').read() == txt:
        print('memb_el.json: sama'); return
    with open(out_file, 'w', encoding='utf-8', newline='\n') as fh: fh.write(txt)
    print('memb_el.json: %d valimist, %d erakonna nimekuju, %d baiti' % (len(E), len(pn), len(txt.encode('utf-8'))))

if __name__ == '__main__':
    main()
