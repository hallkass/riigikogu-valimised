"""ERJK aruannete teisendus rakenduse andmeteks.
Kasutus: python -I erjk_convert.py <erjk_raw kaust> <väljundkaust>
Väljund: erjk.json (koondandmed) ja erjk_don.json (tasujate/rahastajate read)."""
import sys, os, json, re, html, collections

raw, out = sys.argv[1], sys.argv[2]
idx = json.load(open(os.path.join(raw, 'index.json'), encoding='utf-8-sig'))
warn = []

def num(x):
    if x is None:
        return 0
    if isinstance(x, (int, float)):
        return round(float(x), 2)
    s = html.unescape(str(x)).replace('\xa0', '').replace(' ', '').replace(',', '.')
    s = re.sub(r'[^0-9.\-]', '', s)
    if s in ('', '-', '.'):
        return 0
    try:
        return round(float(s), 2)
    except ValueError:
        return 0

def intish(v):
    return int(v) if float(v).is_integer() else v

def clean(s):
    s = html.unescape(str(s or ''))
    s = s.replace('\xa0', ' ')
    return re.sub(r'\s+', ' ', s).strip()

def nbsp(s):
    s = str(s or '')
    return len(re.match(r'^(?:&nbsp;|\xa0|\s)*', s).group(0).replace('&nbsp;', '\xa0')) >= 2

def row_levels(rows):
    """tasemed: esiletõstetud rida = 0, taandega = 2, muu = 1; kui esiletõstu pole, siis taandeta = 0, taandega = 1"""
    hl = any(any(isinstance(c, dict) and c.get('variant') == 'highlight' for c in row) for row in rows)
    out = []
    for row in rows:
        h = any(isinstance(c, dict) and c.get('variant') == 'highlight' for c in row)
        ind = nbsp(row[0]) if row else False
        out.append((0 if h else (2 if ind else 1)) if hl else (1 if ind else 0))
    return out

def dnum(s):
    """DD.MM.YYYY -> YYYYMMDD (int) või 0"""
    m = re.match(r'^\s*(\d{1,2})\.(\d{1,2})\.(\d{4})\s*$', str(s or ''))
    return int(m.group(3) + m.group(2).zfill(2) + m.group(1).zfill(2)) if m else 0

def load(path):
    try:
        with open(path, encoding='utf-8-sig') as f:
            return json.load(f)
    except Exception as e:
        warn.append('loe %s: %s' % (os.path.basename(path), e))
        return None

def val(c):
    return c.get('value') if isinstance(c, dict) else c

def heads(g):
    return [(h.get('key') if isinstance(h, dict) else None, clean(h.get('value') if isinstance(h, dict) else h)) for h in (g.get('headings') or [])]

def colmap(hd, wanted):
    """veergude indeksid andmereas; reanumbri veerg (counter) andmetes puudub"""
    cols = [h for h in hd if (h[0] or '') != 'counter' and h[1] not in ('Nr.', 'Nr')]
    out = {}
    for name, keys in wanted.items():
        for i, (k, v) in enumerate(cols):
            k2 = re.sub(r'^\d+_', '', k or '')
            if k2 in keys or v in keys:
                out[name] = i
                break
    return out, len(cols)

# ---------- kvartaliaruanded
parties = []          # [orgId, nimi]
pidx = {}
for o in idx['orgs']:
    pidx[o['id']] = len(parties)
    parties.append([int(o['id']), clean(o['label'])])
inc_types, inc_ti = [], {}
exp_cats, exp_ci = [], {}
qrows, qi, qe = [], [], []
names, nidx = [], {}
don_q = []
def tidx(t):
    if t not in inc_ti:
        inc_ti[t] = len(inc_types); inc_types.append(t)
    return inc_ti[t]
def nameix(n):
    if n not in nidx:
        nidx[n] = len(names); names.append(n)
    return nidx[n]
REV = {'date': ('date', 'Laekumise kuupäev'), 'type': ('group', 'Tululiik'), 'payer': ('payer', 'Tasuja nimi'),
       'reg': ('reg_code', 'Reg. kood või sünnikuupäev'), 'amount': ('amount', 'Laekunud summa')}
for q in idx['quarterly']:
    m = re.match(r'(\d{4}),\s*(\d)\.', q['label'])
    if not m:
        warn.append('periood? %s' % q['label']); continue
    y, qq = int(m.group(1)), int(m.group(2))
    rid = q['rid']
    rev = load(os.path.join(raw, 'q', 'rev_%s.json' % rid))
    exp = load(os.path.join(raw, 'q', 'exp_%s.json' % rid))
    filed = ''
    inc_total = 0; exp_total = 0
    k = len(qrows)
    by_type = collections.OrderedDict()
    if rev:
        filed = clean(rev[0].get('title', '')).split(' ')[0] if rev else ''
        for g in rev[0].get('groups', []):
            hd = heads(g)
            if not hd:
                continue
            cm, ncol = colmap(hd, REV)
            for row in g.get('data') or []:
                r = [c for c in row if not isinstance(c, dict)]
                if 'amount' not in cm or len(r) <= cm['amount']:
                    continue
                a = num(r[cm['amount']])
                t = clean(r[cm['type']]) if 'type' in cm else ''
                payer = clean(r[cm['payer']]) if 'payer' in cm else ''
                reg = clean(r[cm['reg']]) if 'reg' in cm else ''
                d = dnum(r[cm['date']]) if 'date' in cm else 0
                ti = tidx(t)
                bt = by_type.setdefault(ti, [0, 0]); bt[0] += a; bt[1] += 1
                inc_total += a
                don_q.append([k, d, ti, nameix(payer), reg, intish(round(a, 2))])
        # koondtabeli kontroll
        if len(rev) > 1:
            kt = 0
            for g in rev[1].get('groups', []):
                for row in g.get('data') or []:
                    r = [c for c in row if not isinstance(c, dict)]
                    if len(r) >= 3: kt += num(r[2])
            if rev[1].get('groups') and abs(kt - inc_total) > 1:
                warn.append('tulud %s %s %d/%d: ridade summa %s, koondtabel %s' % (parties[pidx[q['org']]][1], rid, y, qq, inc_total, kt))
    if exp:
        for g in exp[0].get('groups', []):
            rows = g.get('data') or []
            for row, lev in zip(rows, row_levels(rows)):
                r = [c for c in row if not isinstance(c, dict)]
                if len(r) < 2:
                    continue
                lab = clean(r[0])
                key = (lab, lev)
                if key not in exp_ci:
                    exp_ci[key] = len(exp_cats); exp_cats.append([lab, lev])
                a = num(r[1])
                qe.append([k, exp_ci[key], intish(a)])
                if lev == 0:
                    exp_total += a
            tb = [val(c) for c in (g.get('titleBar') or [])]
            if tb and clean(tb[0]).startswith('Kokku') and len(tb) > 1:
                tot = num(tb[1])
                if abs(tot - exp_total) > 1:
                    warn.append('kulud %s %s %d/%d: kategooriate summa %s, kokku %s' % (parties[pidx[q['org']]][1], rid, y, qq, exp_total, tot))
                exp_total = tot
    for ti, (a, n) in by_type.items():
        qi.append([k, ti, intish(round(a, 2)), n])
    qrows.append([pidx[q['org']], y, qq, int(rid), filed, intish(round(inc_total, 2)), intish(round(exp_total, 2))])

# ---------- valimiskampaaniad
EIDS = {}
for p in idx['periods']:
    n = clean(p['label']).lower()
    m = re.search(r'(\d{4})', n)
    yy = m.group(1) if m else ''
    eid = None
    if 'lääne-saare' in n: eid = None
    elif 'kohaliku omavalitsuse' in n: eid = 'kov' + yy
    elif 'euroopa parlamendi' in n: eid = 'ep' + yy
    elif 'riigikogu' in n: eid = 'rk' + yy
    EIDS[p['id']] = eid
elections, eli = [], {}
ents, ec, sp, rc, don_c = [], [], [], [], []
cat_names, cat_i = [], {}
pnames = {clean(o['label']).lower() for o in idx['orgs']}
EXP = {'doc_date': ('doc_date', 'Kuludok. kuupäev'), 'receiver': ('receiver', 'Makse saaja nimi'), 'reg': ('reg_code', 'Reg. kood või sünnikuupäev'),
       'cat': ('group', 'Kululiigid'), 'amount': ('amount', 'Kulu maksumus'), 'paid': ('paid_amount', 'Tasutud kulu summa'), 'unpaid': ('unpaid_amount', 'Tasumata kulu summa')}
INC = {'date': ('date', 'Laekumise kuupäev'), 'type': ('group', 'Laekumise liik'), 'funder': ('payer', 'funder', 'Rahastaja'),
       'reg': ('reg_code', 'Reg. kood või sünnikuupäev'), 'amount': ('amount', 'Laekunud summa')}
def catix(c):
    if c not in cat_i:
        cat_i[c] = len(cat_names); cat_names.append(c)
    return cat_i[c]
def person(label):
    m = re.match(r'^(.*?)\s+(\d{1,2}\.\d{1,2}\.\d{4})$', clean(label))
    if m:
        return (m.group(1), dnum(m.group(2)))
    m = re.match(r'^(.*?)\s+\d{6,9}$', clean(label))   # organisatsioon ise (registrikoodiga)
    return (m.group(1) if m else clean(label), 0)
for e in idx['events']:
    if EIDS.get(e['period']) is None:   # erakorralised valimised (nt Lääne-Saare 2014) jäetakse välja
        continue
    if e['period'] not in eli:
        eli[e['period']] = len(elections)
        elections.append([int(e['period']), clean(e['periodName']), EIDS.get(e['period'])])
    rep = load(os.path.join(raw, 'ev', 'ev_%s.json' % e['rid']))
    name = clean(e['label'])
    low = name.lower()
    # valimisliit enne erakonda (nt „Valimisliit Parteivaba Viimsi“)
    kind = 'A' if 'valimisliit' in low or low.startswith('vl ') else ('P' if low in pnames or 'erakond' in low or 'partei' in low else ('I' if name.upper() == name else 'A'))
    k = len(ents)
    filed = ''
    exp_t = paid_t = unpaid_t = inc_t = 0
    spend = collections.OrderedDict()   # (nimi, sünd) -> [kulu, tulu]
    recv = collections.Counter()
    if rep:
        for inst in rep:
            title = clean(re.sub(r'<br\s*/?>', ' | ', inst.get('title', '')))
            if not filed:
                mm = re.match(r'(\d{2}\.\d{2}\.\d{4})', title)
                filed = mm.group(1) if mm else ''
            part = title.split('|')[-1].strip().lower()
            groups = inst.get('groups', [])
            if 'kulud' in part and 'koond' not in part:
                hd = None
                for g in groups:
                    tb = [val(c) for c in (g.get('titleBar') or [])]
                    lab = clean(tb[0]) if tb and tb[0] not in (None, []) else ''
                    if g.get('headings'):
                        hd = heads(g)
                    rows = g.get('data') or []
                    if lab.startswith('Kokku') and not rows:
                        if len(tb) > 1: exp_t = num(tb[1])
                        if len(tb) > 2: paid_t = num(tb[2])
                        if len(tb) > 3: unpaid_t = num(tb[3])
                        continue
                    if not rows or not hd:
                        continue
                    cm, _ = colmap(hd, EXP)
                    who = person(lab) if lab else (name, 0)
                    s = spend.setdefault(who, [0, 0])
                    for row in rows:
                        r = [c for c in row if not isinstance(c, dict)]
                        if 'amount' not in cm or len(r) <= cm['amount']:
                            continue
                        a = num(r[cm['amount']])
                        s[0] += a
                        if 'receiver' in cm: recv[clean(r[cm['receiver']])] += a
            elif 'tulud' in part:
                hd = None
                for g in groups:
                    tb = [val(c) for c in (g.get('titleBar') or [])]
                    lab = clean(tb[0]) if tb and tb[0] not in (None, []) else ''
                    if g.get('headings'):
                        hd = heads(g)
                    rows = g.get('data') or []
                    if lab.startswith('Kokku') and not rows:
                        if len(tb) > 1: inc_t = num(tb[1])
                        continue
                    if not rows or not hd:
                        continue
                    cm, _ = colmap(hd, INC)
                    who = person(lab) if lab else (name, 0)
                    s = spend.setdefault(who, [0, 0])
                    for row in rows:
                        r = [c for c in row if not isinstance(c, dict)]
                        if 'amount' not in cm or len(r) <= cm['amount']:
                            continue
                        a = num(r[cm['amount']])
                        s[1] += a
                        funder = clean(r[cm['funder']]) if 'funder' in cm else ''
                        don_c.append([k, dnum(r[cm['date']]) if 'date' in cm else 0, clean(r[cm['type']]) if 'type' in cm else '',
                                      nameix(funder) if funder else -1, clean(r[cm['reg']]) if 'reg' in cm else '', intish(round(a, 2)), len(sp) + list(spend.keys()).index(who)])
            elif 'koond' in part:
                for g in groups:
                    rows = g.get('data') or []
                    for row, lev in zip(rows, row_levels(rows)):
                        r = [c for c in row if not isinstance(c, dict)]
                        if len(r) < 2:
                            continue
                        lab = clean(r[0])
                        if lab.startswith('-'):   # alamliik, nt „-Välireklaam“
                            lab, lev = lab.lstrip('-').strip(), 2
                        ec.append([k, catix(lab), lev, intish(num(r[1])), intish(num(r[2])) if len(r) > 2 else 0])
    if not exp_t:
        exp_t = sum(v[0] for v in spend.values())
    if not inc_t:
        inc_t = sum(v[1] for v in spend.values())
    for (nm, b), (ex, inc) in spend.items():
        sp.append([k, nm, b, intish(round(ex, 2)), intish(round(inc, 2))])
    for nm, a in recv.most_common(20):
        rc.append([k, nm, intish(round(a, 2))])
    ents.append([eli[e['period']], int(e['rid']), name, kind, filed, intish(round(inc_t, 2)), intish(round(exp_t, 2)), intish(round(unpaid_t, 2))])

core = {'v': 1, 'src': 'https://erjk.ee', 'fetched': idx.get('fetched', ''), 'parties': parties, 'q': qrows,
        'incT': inc_types, 'qi': qi, 'expC': exp_cats, 'qe': qe,
        'el': elections, 'ent': ents, 'cats': cat_names, 'ec': ec, 'sp': sp, 'rc': rc}

def bnum(reg):
    b = dnum(reg)
    return b if b else (reg or '')

# annetused (üksikread) + kampaaniate rahastajad; liikmemaksud kokku makstja, erakonna ja aasta kaupa
dn, dni = [], {}
def dname(n):
    if n not in dni:
        dni[n] = len(dn); dn.append(n)
    return dni[n]
don_rows, loans = [], []
fees = collections.OrderedDict()
for k, d, ti, ni, reg, a in don_q:
    t = inc_types[ti].lower()
    if 'annetus' in t:
        don_rows.append([k, d, dname(names[ni]), bnum(reg), a, 1 if 'mitte' in t else 0])
    elif 'liikmemaks' in t:
        key = (qrows[k][0], qrows[k][1], names[ni], bnum(reg))
        f = fees.setdefault(key, [0, 0]); f[0] += a; f[1] += 1
camp_rows = [[k, d, t, dname(names[ni]) if ni >= 0 else -1, bnum(reg), a, spi] for k, d, t, ni, reg, a, spi in don_c]
fn_, fni = [], {}
def fname(n):
    if n not in fni:
        fni[n] = len(fn_); fn_.append(n)
    return fni[n]
fee_rows = [[p, y, fname(n), b, intish(round(v[0], 2)), v[1]] for (p, y, n, b), v in fees.items()]
don = {'v': 1, 'names': dn, 'd': don_rows, 'c': camp_rows}
fee = {'v': 1, 'names': fn_, 'f': fee_rows}
os.makedirs(out, exist_ok=True)
# kaitse: kui aruandeid on oluliselt vähem kui varem, on allalaadimine tõenäoliselt katki
old_core = None
try:
    with open(os.path.join(out, 'erjk.json'), encoding='utf-8') as f:
        old_core = json.load(f)
except Exception:
    pass
if old_core and (len(qrows) < 0.95 * len(old_core.get('q', [])) or len(ents) < 0.9 * len(old_core.get('ent', []))):
    sys.exit('VIGA: aruandeid on vähem kui varem (%d/%d kvartaliaruannet, %d/%d kampaaniaaruannet), faile ei kirjutata üle'
             % (len(qrows), len(old_core.get('q', [])), len(ents), len(old_core.get('ent', []))))
# kui sisu (v.a laadimise aeg) ei muutunud, jääb alles eelmine aeg ja failid puutumata
if old_core:
    strip = lambda d: {k: v for k, v in d.items() if k != 'fetched'}
    if strip(old_core) == json.loads(json.dumps(strip(core), ensure_ascii=False)):
        core['fetched'] = old_core.get('fetched', core['fetched'])
changed = 0
for fn, obj in (('erjk.json', core), ('erjk_don.json', don), ('erjk_fee.json', fee)):
    path = os.path.join(out, fn)
    new = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
    try:
        with open(path, encoding='utf-8') as f:
            same = f.read() == new
    except Exception:
        same = False
    if not same:
        with open(path, 'w', encoding='utf-8', newline='\n') as f:
            f.write(new)
        changed += 1
    print(fn, len(new.encode('utf-8')), 'muutus' if not same else 'sama')
print('muutunud faile', changed)
print('erakondi', len(parties), 'kvartaliaruandeid', len(qrows), 'tulutüüpe', len(inc_types), 'kulukategooriaid', len(exp_cats))
print('valimisi', len(elections), 'kampaaniaaruandeid', len(ents), 'kulutajaid', len(sp), 'tasujate ridu', len(don_q), 'annetusi', len(don_rows), 'liikmemaksu kokkuvõtteid', len(fee_rows), 'rahastajate ridu', len(don_c))
print('tulutüübid:', inc_types)
print('hoiatusi', len(warn))
for w in warn[:40]:
    print('  ', w)
