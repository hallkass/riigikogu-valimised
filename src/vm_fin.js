  // ===================================================================
  // Erakondade rahastamine (ERJK aruanded): tulud ja kulud, valimiskampaaniad, annetajad
  // ===================================================================
  var FIN = { core: null, don: null, fee: null, wait: {} };
  var FS = { tab: 'erakonnad', year: 0, party: null, el: null, ent: null, q: '', dyear: 0, dparty: -1, donor: null, err: null, cview: 'el', ctype: 'rk', cmetric: 'exp' };
  var FIN_TABS = [['erakonnad', 'Erakondade tulud ja kulud'], ['kampaaniad', 'Valimiskampaaniad'], ['annetajad', 'Annetajad']];
  var FIN_GROUPS = [['state', 'Riigitoetus'], ['don', 'Annetused'], ['fee', 'Liikmemaksud'], ['other', 'Muud laekumised']];
  var KIND_FIN = { P: 'erakond', A: 'valimisliit', I: 'üksikkandidaat' };
  function eur(x) { return nf0.format(Math.round(x || 0)) + ' €'; }
  function eurShort(x) {
    var a = Math.abs(x);
    if (a >= 1e6) return nf1.format(x / 1e6) + ' mln €';
    if (a >= 1e4) return nf0.format(Math.round(x / 1e3)) + ' tuh €';
    return nf0.format(Math.round(x)) + ' €';
  }
  function finFetch(key, file) {
    if (FIN[key]) return Promise.resolve(FIN[key]);
    if (FIN.wait[key]) return FIN.wait[key];
    var p = (key === 'core' ? Promise.resolve() : finFetch('core', 'erjk.json')).then(function () {
      return fetch('data/' + file).then(function (r) { if (!r.ok) throw new Error('Andmefaili laadimine ebaõnnestus (HTTP ' + r.status + ').'); return r.json(); });
    }).then(function (j) {
      FIN[key] = key === 'core' ? finPrep(j) : key === 'don' ? donPrep(j) : feePrep(j);
      delete FIN.wait[key];
      return FIN[key];
    }, function (e) {
      delete FIN.wait[key];
      if (location.protocol === 'file:') throw new Error('Rahastamise andmed loetakse eraldi failidest, mida brauser kohalikult avatud lehel ei luba. Ava leht veebiaadressilt.');
      throw e;
    });
    FIN.wait[key] = p;
    return p;
  }
  function finGroup(t) { return /annetus/i.test(t) ? 'don' : /liikmemaks/i.test(t) ? 'fee' : /riigi/i.test(t) ? 'state' : 'other'; }
  function finPrep(j) {
    var F = { fetched: j.fetched || '' };
    F.parties = j.parties.map(function (p, i) { var hp = C.hparty('', p[1]); return { i: i, id: p[0], name: p[1], short: hp.short, color: hp.color }; });
    F.incT = j.incT; F.incG = j.incT.map(finGroup);
    F.expC = j.expC;
    F.catIx = {}; j.expC.forEach(function (c, i) { F.catIx[c[0]] = i; });
    F.q = j.q.map(function (r) { return { p: r[0], y: r[1], qq: r[2], rid: r[3], filed: r[4], inc: r[5], exp: r[6], it: {}, ec: {} }; });
    j.qi.forEach(function (r) { F.q[r[0]].it[r[1]] = [r[2], r[3]]; });
    j.qe.forEach(function (r) { F.q[r[0]].ec[r[1]] = r[2]; });
    var ys = new Set(); F.q.forEach(function (q) { ys.add(q.y); });
    F.years = Array.from(ys).sort(function (a, b) { return b - a; });
    F.py = new Map();
    F.q.forEach(function (q) {
      var k = q.p + '|' + q.y, o = F.py.get(k);
      if (!o) { o = { p: q.p, y: q.y, inc: 0, exp: 0, g: { state: 0, don: 0, fee: 0, other: 0 }, dn: 0, cat: {}, nq: 0, maxq: 0, hasExp: false, qs: [] }; F.py.set(k, o); }
      o.inc += q.inc; o.exp += q.exp; o.nq++; o.maxq = Math.max(o.maxq, q.qq); o.qs.push(q);
      if (q.exp || Object.keys(q.ec).some(function (ci) { return q.ec[ci]; })) o.hasExp = true; // 2013. aasta kuluaruanded on nullidega
      Object.keys(q.it).forEach(function (ti) { var g = F.incG[ti]; o.g[g] += q.it[ti][0]; if (g === 'don') o.dn += q.it[ti][1]; });
      Object.keys(q.ec).forEach(function (ci) { o.cat[ci] = (o.cat[ci] || 0) + q.ec[ci]; });
    });
    F.el = j.el.map(function (e, i) { return { i: i, pid: e[0], name: e[1], eid: e[2], year: +((e[1].match(/\d{4}/) || [0])[0]) }; });
    F.ent = j.ent.map(function (e, i) { return { i: i, el: e[0], rid: e[1], name: e[2], kind: e[3], filed: e[4], inc: e[5], exp: e[6], unpaid: e[7], cats: [], sp: [], rc: [] }; });
    j.ec.forEach(function (r) { F.ent[r[0]].cats.push({ c: j.cats[r[1]], lev: r[2], a: r[3], paid: r[4] }); });
    F.sp = j.sp.map(function (r, si) { var o = { si: si, k: r[0], name: r[1], b: r[2], ex: r[3], inc: r[4], nk: C.hkey(r[1]) }; F.ent[r[0]].sp.push(o); return o; });
    j.rc.forEach(function (r) { F.ent[r[0]].rc.push({ name: r[1], a: r[2] }); });
    F.spByB = new Map();
    F.sp.forEach(function (s) { if (!s.b) return; var k = String(s.b); if (!F.spByB.has(k)) F.spByB.set(k, []); F.spByB.get(k).push(s); });
    return F;
  }
  function donPrep(j) {
    var D = { names: j.names, d: j.d, c: j.c, donors: new Map(), byB: new Map() };
    function donor(ni, b) {
      var key = ni + '|' + b, o = D.donors.get(key);
      if (!o) {
        o = { key: key, ni: ni, name: j.names[ni], b: b, nk: C.hkey(j.names[ni]), rows: [], camp: [], sum: 0, n: 0 };
        D.donors.set(key, o);
        if (typeof b === 'number' && b) { var bk = String(b); if (!D.byB.has(bk)) D.byB.set(bk, []); D.byB.get(bk).push(o); }
      }
      return o;
    }
    j.d.forEach(function (r, i) { var o = donor(r[2], r[3]); o.rows.push(i); o.sum += r[4]; o.n++; });
    j.c.forEach(function (r, i) { if (r[3] < 0 || typeof r[4] !== 'number' || !r[4]) return; donor(r[3], r[4]).camp.push(i); });
    return D;
  }
  function feePrep(j) {
    var X = { names: j.names, byB: new Map() };
    j.f.forEach(function (r) {
      if (typeof r[3] !== 'number' || !r[3]) return;
      var k = String(r[3]);
      if (!X.byB.has(k)) X.byB.set(k, []);
      X.byB.get(k).push({ p: r[0], y: r[1], name: j.names[r[2]], nk: C.hkey(j.names[r[2]]), a: r[4], n: r[5] });
    });
    return X;
  }
  // isiku andmed: nimed (hkey) ja sünniajad (YYYYMMDD) -> annetaja, kulutaja ja liikmemaksu read
  function nameOk(nks, nk) { return nks.some(function (x) { return x === nk || autoAlias(x, nk); }); }
  function finPerson(nks, births) {
    var F = FIN.core, D = FIN.don, X = FIN.fee, out = { donors: [], sp: [], fees: [] };
    births.forEach(function (b) {
      if (!b || String(b).length !== 8) return;
      if (D) (D.byB.get(String(b)) || []).forEach(function (o) { if (nameOk(nks, o.nk)) out.donors.push(o); });
      if (F) (F.spByB.get(String(b)) || []).forEach(function (s) { if (nameOk(nks, s.nk)) out.sp.push(s); });
      if (X) (X.byB.get(String(b)) || []).forEach(function (f) { if (nameOk(nks, f.nk)) out.fees.push(f); });
    });
    return out;
  }
  function pinfo(p) { return FIN.core.parties[p]; }
  function qLabel(q) { return q.y + ' ' + q.qq + '. kv'; }
  function erjkQUrl(rid) { return 'https://www.erjk.ee/et/aruanded/erakondade-tulud-ja-laekumised?report=' + rid; }
  function erjkEUrl(rid) { return 'https://www.erjk.ee/et/aruanded/valimiskampaaniad?report=' + rid; }
  function byear(b) { b = String(b || ''); return b.length === 8 ? b.slice(0, 4) : ''; }
  function fmtD(d) { d = String(d || ''); return d.length === 8 ? d.slice(6, 8) + '.' + d.slice(4, 6) + '.' + d.slice(0, 4) : ''; }

  // ---------- marsruut ja leht
  function finRoute(parts) {
    if (parts[0] && FIN_TABS.some(function (t) { return t[0] === parts[0]; })) FS.tab = parts[0];
    renderFin();
  }
  function finHash() { return 'rahastamine/' + FS.tab; }
  function renderFin() {
    var main = byId('finMain');
    if (!FIN.core) {
      main.innerHTML = FS.err ? errorHTML(FS.err) : loadingHTML('Laadin ERJK andmeid…');
      if (!FS.err) finFetch('core', 'erjk.json').then(renderFin, function (e) { FS.err = e; renderFin(); });
      return;
    }
    var F = FIN.core;
    var h = '<nav class="tabs" role="tablist" aria-label="Rahastamise vaated">' + FIN_TABS.map(function (t) {
      var on = t[0] === FS.tab;
      return '<button type="button" class="tab" role="tab" aria-selected="' + on + '" tabindex="' + (on ? 0 : -1) + '" data-ftab="' + t[0] + '">' + t[1] + '</button>';
    }).join('') + '</nav><section class="panel" id="finPanel">';
    if (FS.tab === 'kampaaniad') h += finCampHTML(F);
    else if (FS.tab === 'annetajad') h += finDonorsHTML(F);
    else h += finPartiesHTML(F);
    h += '<p class="small muted finsrc">Allikas: Erakondade Rahastamise Järelevalve Komisjon, <a href="https://www.erjk.ee/et/aruanded/erakondade-tulud-ja-laekumised" target="_blank" rel="noopener">erjk.ee</a> (litsents CC BY 3.0)' + (F.fetched ? ', andmed seisuga ' + esc(fmtDate(F.fetched.slice(0, 10))) : '') + '. Kvartaliaruanded alates 2013, valimiskampaaniate aruanded alates 2013. aasta kohalikest valimistest.</p></section>';
    main.innerHTML = h;
    if (FS.tab === 'annetajad' && !FIN.don) finFetch('don', 'erjk_don.json').then(function () { if (page === 'fin' && FS.tab === 'annetajad') renderFin(); }, function (e) { FS.err = e; renderFin(); });
    if (FS.tab === 'erakonnad' && FS.party != null && !FIN.don) finFetch('don', 'erjk_don.json').then(function () { var b = byId('finTopDon'); if (b) b.innerHTML = finTopDonorsHTML(FS.party, FS.year); });
    if (FS.tab === 'kampaaniad' && FS.ent != null && !FIN.don) finFetch('don', 'erjk_don.json').then(function () { var b = byId('finFunders'); if (b) b.innerHTML = finFundersHTML(F.ent[FS.ent]); });
    if (FS.tab === 'kampaaniad') finResultsFill();
  }

  // ---------- erakondade tulud ja kulud
  function finPeriod(p, y) {
    var F = FIN.core, o = { inc: 0, exp: 0, g: { state: 0, don: 0, fee: 0, other: 0 }, dn: 0, cat: {}, hasExp: false, nq: 0 };
    (y ? [y] : F.years).forEach(function (yy) {
      var x = F.py.get(p + '|' + yy); if (!x) return;
      o.inc += x.inc; o.exp += x.exp; o.dn += x.dn; o.nq += x.nq; if (x.hasExp) o.hasExp = true;
      FIN_GROUPS.forEach(function (g) { o.g[g[0]] += x.g[g[0]]; });
      Object.keys(x.cat).forEach(function (ci) { o.cat[ci] = (o.cat[ci] || 0) + x.cat[ci]; });
    });
    return o;
  }
  function catSum(o, name) { var ci = FIN.core.catIx[name]; return ci == null ? 0 : (o.cat[ci] || 0); }
  function finPartiesHTML(F) {
    var y = FS.year;
    var h = '<p class="panel-intro">Erakondade kvartaliaruannete järgi: tulud tululiikide kaupa ja kulud kululiikide kaupa. Klõpsa erakonnal, et näha aastate võrdlust, kvartaleid ja suurimaid annetajaid.</p>';
    h += '<div class="pchips" role="group" aria-label="Aasta"><button type="button" class="pchip" data-fy="0" aria-pressed="' + (!y) + '">Kõik aastad</button>' + F.years.map(function (yy) {
      return '<button type="button" class="pchip" data-fy="' + yy + '" aria-pressed="' + (yy === y) + '">' + yy + '</button>';
    }).join('') + '</div>';
    var rows = F.parties.map(function (p) { return { p: p, o: finPeriod(p.i, y) }; }).filter(function (r) { return r.o.nq; }).sort(function (a, b) { return b.o.inc - a.o.inc; });
    var partial = y && rows.some(function (r) { var x = F.py.get(r.p.i + '|' + y); return x && x.maxq < 4; });
    if (partial) h += '<p class="small muted">' + y + '. aasta andmed on osalised (kõiki kvartaliaruandeid veel pole).</p>';
    var tot = { inc: 0, exp: 0, g: { state: 0, don: 0, fee: 0, other: 0 }, adv: 0 };
    h += '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th>Erakond</th><th class="num">Tulud</th>' + FIN_GROUPS.map(function (g) { return '<th class="num">' + g[1] + '</th>'; }).join('') + '<th class="num">Kulud</th><th class="num" title="Reklaamikulud">sh reklaam</th><th class="num" title="Tulud miinus kulud">Vahe</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var o = r.o, adv = catSum(o, 'Reklaamikulud');
      tot.inc += o.inc; tot.exp += o.exp; tot.adv += adv; FIN_GROUPS.forEach(function (g) { tot.g[g[0]] += o.g[g[0]]; });
      h += '<tr class="rowlink' + (FS.party === r.p.i ? ' is-sel' : '') + '" data-fp="' + r.p.i + '" style="--pc:' + r.p.color + '"><td><div class="pname"><span class="sw"></span><button type="button" class="plink" data-fp="' + r.p.i + '">' + esc(r.p.name) + '</button></div></td><td class="num"><b>' + eur(o.inc) + '</b></td>' +
        FIN_GROUPS.map(function (g) { return '<td class="num">' + (o.g[g[0]] ? eur(o.g[g[0]]) : '·') + '</td>'; }).join('') +
        '<td class="num">' + (o.hasExp ? eur(o.exp) : '–') + '</td><td class="num">' + (o.hasExp ? eur(adv) : '–') + '</td><td class="num">' + (o.hasExp ? '<span class="' + (o.inc - o.exp >= 0 ? 'up' : 'down') + '">' + (o.inc - o.exp >= 0 ? '+' : '−') + eur(Math.abs(o.inc - o.exp)) + '</span>' : '–') + '</td></tr>';
    });
    h += '</tbody><tfoot><tr><td>Kokku</td><td class="num">' + eur(tot.inc) + '</td>' + FIN_GROUPS.map(function (g) { return '<td class="num">' + eur(tot.g[g[0]]) + '</td>'; }).join('') + '<td class="num">' + eur(tot.exp) + '</td><td class="num">' + eur(tot.adv) + '</td><td></td></tr></tfoot></table></div>';
    h += '<p class="small muted">Muud laekumised: tulu erakonna varalt ja pangalaenud. Kulude aruanded on alates 2014. aastast.</p>';
    if (FS.party != null) h += finPartyHTML(FS.party);
    return h;
  }
  function finPartyHTML(pi) {
    var F = FIN.core, p = pinfo(pi), y = FS.year;
    var years = F.years.filter(function (yy) { return F.py.has(pi + '|' + yy); }).sort(function (a, b) { return a - b; });
    var o = finPeriod(pi, y);
    var h = '<section class="zsec finparty" id="finParty" style="margin-top:22px"><div class="zhead"><h2><span class="sw" style="--pc:' + p.color + ';width:14px;height:14px"></span>' + esc(p.name) + '</h2><dl class="comp-row">' +
      stat(y ? 'Tulud ' + y : 'Tulud kokku', eur(o.inc)) + stat('Kulud', o.hasExp ? eur(o.exp) : '–') + stat('Annetusi', nf0.format(o.dn), eur(o.g.don)) + stat('Aruandeid', o.nq, years.length ? years[0] + '–' + years[years.length - 1] : '') + '</dl><button type="button" class="btn btn-sm" data-fp="">Sulge</button></div>';
    h += '<div class="card finchart-card">' + finChartHTML(pi, years) + '</div>';
    // aastate tabel (ühtlasi graafiku tabelvaade)
    h += '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th>Aasta</th><th class="num">Tulud</th>' + FIN_GROUPS.map(function (g) { return '<th class="num">' + g[1] + '</th>'; }).join('') + '<th class="num">Kulud</th><th class="num">Reklaam</th><th class="num">Tööjõud</th><th class="num">Majandamine</th></tr></thead><tbody>' +
      years.slice().reverse().map(function (yy) {
        var x = F.py.get(pi + '|' + yy);
        return '<tr class="rowlink' + (yy === y ? ' is-sel' : '') + '" data-fy="' + yy + '"><td><b>' + yy + '</b>' + (x.maxq < 4 ? ' <span class="small muted">(' + x.nq + ' kv)</span>' : '') + '</td><td class="num"><b>' + eur(x.inc) + '</b></td>' + FIN_GROUPS.map(function (g) { return '<td class="num">' + (x.g[g[0]] ? eur(x.g[g[0]]) : '·') + '</td>'; }).join('') +
          '<td class="num">' + (x.hasExp ? eur(x.exp) : '–') + '</td><td class="num">' + (x.hasExp ? eur(catSum(x, 'Reklaamikulud')) : '–') + '</td><td class="num">' + (x.hasExp ? eur(catSum(x, 'Tööjõukulud')) : '–') + '</td><td class="num">' + (x.hasExp ? eur(catSum(x, 'Majandamiskulud')) : '–') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    // kvartalid valitud aastal ja kulude jaotus
    if (y) {
      var x = F.py.get(pi + '|' + y);
      if (x) {
        h += '<div class="fingrid"><div class="card scroll-x"><h3 class="fin-h3">' + y + ' kvartalite kaupa</h3><table class="tbl fintbl"><thead><tr><th>Kvartal</th><th>Esitatud</th><th class="num">Tulud</th><th class="num">Kulud</th><th></th></tr></thead><tbody>' +
          x.qs.slice().sort(function (a, b) { return a.qq - b.qq; }).map(function (q) {
            return '<tr><td>' + q.qq + '. kvartal</td><td class="small">' + esc(q.filed) + '</td><td class="num">' + eur(q.inc) + '</td><td class="num">' + (q.exp ? eur(q.exp) : '–') + '</td><td><a class="small" href="' + erjkQUrl(q.rid) + '" target="_blank" rel="noopener">ERJK aruanne</a></td></tr>';
          }).join('') + '</tbody></table></div>';
        h += '<div class="card scroll-x"><h3 class="fin-h3">Kulud liikide kaupa ' + y + '</h3>' + (x.hasExp ? '<table class="tbl fintbl"><tbody>' + F.expC.map(function (c, ci) {
          var a = x.cat[ci] || 0;
          return '<tr class="lev' + c[1] + '"><td>' + esc(c[0]) + '</td><td class="num">' + (a ? eur(a) : '·') + '</td></tr>';
        }).join('') + '</tbody></table>' : '<p class="small muted" style="padding:10px 14px">Kulude aruandeid selle aasta kohta pole.</p>') + '</div></div>';
      }
    }
    h += '<div id="finTopDon">' + (FIN.don ? finTopDonorsHTML(pi, y) : loadingHTML('Laadin annetajate andmeid…')) + '</div>';
    return h + '</section>';
  }
  // aastate tulud (virn tululiikide kaupa) ja kulud (joon); üks telg
  function finChartHTML(pi, years) {
    var F = FIN.core;
    if (!years.length) return '';
    var W = 760, H = 250, L = 64, R = 12, T = 14, B = 26;
    var data = years.map(function (yy) { var x = F.py.get(pi + '|' + yy); return { y: yy, x: x }; });
    var mx = Math.max.apply(null, data.map(function (d) { return Math.max(d.x.inc, d.x.hasExp ? d.x.exp : 0); }).concat([1]));
    var step = Math.pow(10, Math.floor(Math.log10(mx))), nice = [1, 2, 2.5, 5, 10].map(function (k) { return k * step; }).filter(function (v) { return v * 4 >= mx; })[0] || step * 10;
    var top = Math.ceil(mx / nice) * nice, ticks = [];
    for (var v = 0; v <= top + 1e-6; v += nice) ticks.push(v);
    var bw = (W - L - R) / data.length, barW = Math.max(6, Math.min(34, bw * 0.56));
    function yy(v) { return T + (H - T - B) * (1 - v / top); }
    var out = ['<svg class="finchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(pinfo(pi).name) + ' tulud ja kulud aastate kaupa">'];
    ticks.forEach(function (t) { out.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy(t).toFixed(1) + '" y2="' + yy(t).toFixed(1) + '" class="fgrid"/><text x="' + (L - 6) + '" y="' + (yy(t) + 4).toFixed(1) + '" class="fax" text-anchor="end">' + esc(eurShort(t)) + '</text>'); });
    var cols = { state: 'var(--fin-1)', don: 'var(--fin-2)', fee: 'var(--fin-3)', other: 'var(--fin-4)' };
    var line = [];
    data.forEach(function (d, i) {
      var cx = L + bw * (i + 0.5), x0 = cx - barW / 2, base = yy(0), acc = 0;
      var segs = FIN_GROUPS.map(function (g) { return { k: g[0], v: d.x.g[g[0]] }; }).filter(function (s) { return s.v > 0; });
      segs.forEach(function (s, si) {
        var y1 = yy(acc + s.v), y0 = yy(acc), hgt = Math.max(0, y0 - y1 - (si ? 2 : 0));
        acc += s.v;
        if (hgt <= 0) return;
        var yTop = y0 - (si ? 2 : 0) - hgt;
        if (si === segs.length - 1 && hgt > 4) {
          var r = 4;
          out.push('<path d="M' + x0.toFixed(1) + ' ' + (yTop + hgt).toFixed(1) + 'V' + (yTop + r).toFixed(1) + 'Q' + x0.toFixed(1) + ' ' + yTop.toFixed(1) + ' ' + (x0 + r).toFixed(1) + ' ' + yTop.toFixed(1) + 'H' + (x0 + barW - r).toFixed(1) + 'Q' + (x0 + barW).toFixed(1) + ' ' + yTop.toFixed(1) + ' ' + (x0 + barW).toFixed(1) + ' ' + (yTop + r).toFixed(1) + 'V' + (yTop + hgt).toFixed(1) + 'Z" style="fill:' + cols[s.k] + '"/>');
        } else out.push('<rect x="' + x0.toFixed(1) + '" y="' + yTop.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + hgt.toFixed(1) + '" style="fill:' + cols[s.k] + '"/>');
      });
      if (d.x.hasExp) line.push([cx, yy(d.x.exp)]); else line.push(null);
      out.push('<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" class="fax" text-anchor="middle">' + (data.length > 12 ? String(d.y).slice(2) : d.y) + '</text>');
    });
    var path = '', pen = false;
    line.forEach(function (pt) { if (!pt) { pen = false; return; } path += (pen ? 'L' : 'M') + pt[0].toFixed(1) + ' ' + pt[1].toFixed(1); pen = true; });
    if (path) out.push('<path d="' + path + '" class="fline"/>');
    line.forEach(function (pt) { if (pt) out.push('<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="4" class="fdot"/>'); });
    data.forEach(function (d, i) { out.push('<rect class="fhit" data-fcy="' + pi + '|' + d.y + '" x="' + (L + bw * i).toFixed(1) + '" y="' + T + '" width="' + bw.toFixed(1) + '" height="' + (H - T - B) + '"/>'); });
    out.push('</svg>');
    var lg = '<div class="legend finlegend">' + FIN_GROUPS.map(function (g) { return '<span><span class="sw" style="--pc:' + cols[g[0]] + '"></span>' + g[1] + '</span>'; }).join('') + '<span><svg class="g" viewBox="0 0 24 12" aria-hidden="true" style="width:24px"><line x1="1" y1="6" x2="23" y2="6" class="fline"/><circle cx="12" cy="6" r="4" class="fdot"/></svg>Kulud</span></div>';
    return lg + '<div class="finchart-wrap">' + out.join('') + '<div class="fintip" id="finTip" hidden></div></div>';
  }
  function finTipHTML(pi, y) {
    var x = FIN.core.py.get(pi + '|' + y); if (!x) return '';
    return '<b>' + y + (x.maxq < 4 ? ' (' + x.nq + ' kvartalit)' : '') + '</b><div>Tulud kokku <b>' + eur(x.inc) + '</b></div>' + FIN_GROUPS.map(function (g) { return x.g[g[0]] ? '<div>' + g[1] + ' ' + eur(x.g[g[0]]) + '</div>' : ''; }).join('') + '<div>Kulud <b>' + (x.hasExp ? eur(x.exp) : '–') + '</b></div>';
  }
  function finTopDonorsHTML(pi, y) {
    var F = FIN.core, D = FIN.don;
    if (!D) return '';
    var agg = new Map();
    D.d.forEach(function (r) {
      var q = F.q[r[0]]; if (q.p !== pi || (y && q.y !== y)) return;
      var k = r[2] + '|' + r[3], o = agg.get(k);
      if (!o) { o = { key: k, ni: r[2], b: r[3], sum: 0, n: 0, last: 0 }; agg.set(k, o); }
      o.sum += r[4]; o.n++; if (r[1] > o.last) o.last = r[1];
    });
    var list = Array.from(agg.values()).sort(function (a, b) { return b.sum - a.sum; });
    var tot = list.reduce(function (s, o) { return s + o.sum; }, 0);
    var h = '<h3 class="fin-h3" style="margin-top:16px">Suurimad annetajad' + (y ? ' ' + y : '') + ' <span class="small muted">(' + plural(list.length, 'annetaja', 'annetajat') + ', kokku ' + eur(tot) + ')</span></h3>';
    if (!list.length) return h + '<p class="small muted">Annetusi pole.</p>';
    return h + '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th class="num">#</th><th>Annetaja</th><th class="num">Summa</th><th class="num">Annetusi</th><th class="num">%</th><th>Viimati</th></tr></thead><tbody>' + list.slice(0, 25).map(function (o, i) {
      return '<tr><td class="num rk">' + (i + 1) + '.</td><td><button type="button" class="plink" data-fdon="' + esc(o.key) + '">' + esc(titleName(D.names[o.ni])) + '</button>' + (byear(o.b) ? ' <span class="small muted">s. ' + byear(o.b) + '</span>' : '') + '</td><td class="num"><b>' + eur(o.sum) + '</b></td><td class="num">' + o.n + '</td><td class="num">' + pct1(tot ? o.sum / tot : 0) + '</td><td class="small">' + fmtD(o.last) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function titleName(n) { return String(n || '').toLowerCase().replace(/(^|[\s-])(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }); }

  // ---------- valimiskampaaniad
  function campViewBar() {
    return '<div class="sortbar finview" role="group" aria-label="Vaade"><span>Vaade</span><button type="button" data-fcv="el" aria-pressed="' + (FS.cview === 'el') + '">Valimiste kaupa</button><button type="button" data-fcv="all" aria-pressed="' + (FS.cview === 'all') + '">Kõik valimised</button></div>';
  }
  function elShort(El) { return (El.eid ? ({ rk: 'RK', kov: 'KOV', ep: 'EP' })[El.eid.replace(/\d+/g, '')] + ' ' : '') + El.year; }
  function finCampHTML(F) {
    if (FS.cview === 'all') return campViewBar() + finCampAllHTML(F);
    var els = F.el.filter(function (e) { return e.eid; }).sort(function (a, b) { return b.year - a.year || b.pid - a.pid; });
    if (FS.el == null || !F.el[FS.el]) FS.el = els[0].i;
    var E = F.el[FS.el];
    var ents = F.ent.filter(function (e) { return e.el === E.i; }).sort(function (a, b) { return b.exp - a.exp || b.inc - a.inc; });
    var tot = { inc: 0, exp: 0, unpaid: 0, empty: 0 };
    ents.forEach(function (e) { tot.inc += e.inc; tot.exp += e.exp; tot.unpaid += e.unpaid; if (!e.inc && !e.exp) tot.empty++; });
    var h = campViewBar() + '<p class="panel-intro">Valimiskampaaniate aruanded: erakondade, valimisliitude ja üksikkandidaatide kampaania tulud ja kulud. Erakonna aruandes on kulud ja tulud kandidaatide kaupa. Klõpsa osalejal, et näha kululiike, kandidaate, makse saajaid ja rahastajaid.</p>';
    h += '<div class="pchips" role="group" aria-label="Valimised">' + els.map(function (e) {
      return '<button type="button" class="pchip" data-fel="' + e.i + '" aria-pressed="' + (e.i === E.i) + '">' + esc(e.name.replace('Kohaliku omavalitsuse volikogude valimised', 'Kohalikud').replace('Kohaliku omavalitsuse volikogude valimine', 'Kohalikud').replace('Euroopa Parlamendi valimised', 'Europarlament').replace('Riigikogu valimised', 'Riigikogu').replace(' Vallavolikogu valimised', ' vald')) + '</button>';
    }).join('') + '</div>';
    h += '<div class="kpis finkpis">' + kpi('Aruandeid', nf0.format(ents.length), tot.empty ? tot.empty + ' ilma tulude ja kuludeta' : '') + kpi('Kulud kokku', eur(tot.exp)) + kpi('Tulud kokku', eur(tot.inc)) + kpi('Tasumata', eur(tot.unpaid)) + '</div>';
    var showRes = !!E.eid;
    h += '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th>Osaleja</th><th class="num">Kulud</th><th class="num">Tulud</th><th class="num">Tasumata</th><th class="num" title="Kandidaadid, kelle kulud või tulud on aruandes eraldi">Kandidaate</th>' + (showRes ? '<th class="num">Hääli</th><th class="num">Kohti</th><th class="num" title="Kampaaniakulud hääle kohta">€ / hääl</th>' : '') + '</tr></thead><tbody id="finEntRows">';
    ents.forEach(function (e) {
      var col = e.kind === 'P' ? C.hparty('', e.name).color : e.kind === 'A' ? C.allianceColor(e.name) : C.IND_COLOR;
      var ncand = e.sp.filter(function (s) { return s.b; }).length;
      h += '<tr class="rowlink' + (FS.ent === e.i ? ' is-sel' : '') + '" data-fent="' + e.i + '" style="--pc:' + col + '"><td><div class="pname"><span class="sw"></span><button type="button" class="plink" data-fent="' + e.i + '">' + esc(e.kind === 'I' ? titleName(e.name) : e.name) + '</button> <span class="tag">' + KIND_FIN[e.kind] + '</span></div></td>' +
        '<td class="num"><b>' + (e.exp ? eur(e.exp) : '·') + '</b></td><td class="num">' + (e.inc ? eur(e.inc) : '·') + '</td><td class="num">' + (e.unpaid ? eur(e.unpaid) : '·') + '</td><td class="num">' + (ncand || '·') + '</td>' +
        (showRes ? '<td class="num" data-fres="v' + e.i + '">…</td><td class="num" data-fres="s' + e.i + '">…</td><td class="num" data-fres="c' + e.i + '">…</td>' : '') + '</tr>';
    });
    h += '</tbody><tfoot><tr><td>Kokku</td><td class="num">' + eur(tot.exp) + '</td><td class="num">' + eur(tot.inc) + '</td><td class="num">' + eur(tot.unpaid) + '</td><td></td>' + (showRes ? '<td></td><td></td><td></td>' : '') + '</tr></tfoot></table></div>';
    if (showRes) h += '<p class="small muted">Hääled ja kohad on mudeli andmetest; osaleja on seotud tulemusega nime järgi (valimisliidu puhul ka omavalitsuse järgi). Kui seost ei leitud, on lahter tühi.</p>';
    if (FS.ent != null && F.ent[FS.ent] && F.ent[FS.ent].el === E.i) h += finEntHTML(F.ent[FS.ent]);
    return h;
  }
  // erakondade kampaaniakulud läbi valimiste
  function finCampAllHTML(F) {
    var types = [['rk', 'Riigikogu'], ['kov', 'Kohalikud'], ['ep', 'Europarlament'], ['all', 'Kõik valimised']];
    var els = F.el.filter(function (e) { return e.eid && (FS.ctype === 'all' || e.eid.replace(/\d+/g, '') === FS.ctype); }).sort(function (a, b) { return a.year - b.year || a.pid - b.pid; });
    var vote = FS.cmetric === 'vote', ready = !vote || els.every(function (El) { return FINRES.has(El.eid); });
    var h = '<p class="panel-intro">Erakondade valimiskampaaniate kulud kõigil valimistel ERJK kampaaniaaruannete järgi. Erakond on läbi aastate üks rida ka nime muutumisel (nt IRL → Isamaa); valimisliidud ja üksikkandidaadid on kokku võetud.</p>';
    h += '<div class="finfilters"><div class="pchips" role="group" aria-label="Valimiste liik">' + types.map(function (t) {
      return '<button type="button" class="pchip" data-fct="' + t[0] + '" aria-pressed="' + (FS.ctype === t[0]) + '">' + t[1] + '</button>';
    }).join('') + '</div><div class="sortbar" role="group" aria-label="Näitaja"><span>Näita</span><button type="button" data-fcm="exp" aria-pressed="' + !vote + '">Kulud</button><button type="button" data-fcm="vote" aria-pressed="' + vote + '">Kulu hääle kohta</button></div></div>';
    if (!els.length) return h + '<p class="muted">Valimisi pole.</p>';
    if (!ready) {
      Promise.all(els.map(function (El) { return FINRES.has(El.eid) ? null : finResults(El).then(function (m) { FINRES.set(El.eid, m); }, function () { FINRES.set(El.eid, new Map()); }); }))
        .then(function () { if (page === 'fin' && FS.tab === 'kampaaniad' && FS.cview === 'all') renderFin(); });
      return h + loadingHTML('Laadin valimistulemusi hääle kohta arvutamiseks…');
    }
    var rows = new Map(), elIdx = new Map(els.map(function (El, k) { return [El.i, k]; }));
    F.ent.forEach(function (e) {
      if (!elIdx.has(e.el)) return;
      var key = e.kind === 'P' ? 'P' + partyFamily(e.name) : e.kind;
      var r = rows.get(key);
      if (!r) {
        r = { key: key, kind: e.kind, name: e.kind === 'A' ? 'Valimisliidud kokku' : e.kind === 'I' ? 'Üksikkandidaadid kokku' : e.name, last: -1, color: e.kind === 'P' ? C.hparty('', e.name).color : e.kind === 'A' ? '#5f8fa8' : C.IND_COLOR, cells: els.map(function () { return { exp: 0, inc: 0, n: 0, votes: 0, vn: 0 }; }), exp: 0, votes: 0 };
        rows.set(key, r);
      }
      var k = elIdx.get(e.el), c = r.cells[k];
      if (e.kind === 'P' && k >= r.last) { r.last = k; r.name = e.name; r.color = C.hparty('', e.name).color; }
      c.exp += e.exp; c.inc += e.inc; c.n++; r.exp += e.exp;
      if (vote) { var res = FINRES.get(F.el[e.el].eid).get(e.i); if (res && res.votes) { c.votes += res.votes; c.vn++; r.votes += res.votes; } }
    });
    var list = Array.from(rows.values()).filter(function (r) { return r.exp > 0; }).sort(function (a, b) { return (a.kind !== 'P') - (b.kind !== 'P') || b.exp - a.exp; });
    var mx = 0; list.forEach(function (r) { r.cells.forEach(function (c) { if (c.exp > mx) mx = c.exp; }); });
    function cellVal(c) { return vote ? (c.votes && c.exp ? c.exp / c.votes : null) : c.exp; }
    h += finCampChartHTML(list.slice(0, 9), els, vote);
    var tot = els.map(function () { return 0; });
    h += '<div class="card scroll-x"><table class="tbl fintbl fincamp"><thead><tr><th>Erakond / rühm</th>' + els.map(function (El) { return '<th class="num" title="' + esc(El.name) + '">' + elShort(El) + '</th>'; }).join('') + '<th class="num">' + (vote ? 'Kokku € / hääl' : 'Kokku') + '</th></tr></thead><tbody>';
    list.forEach(function (r) {
      h += '<tr style="--pc:' + r.color + '"><td><div class="pname"><span class="sw"></span>' + esc(r.name) + '</div></td>' + r.cells.map(function (c, k) {
        tot[k] += c.exp;
        var v = cellVal(c);
        if (!c.n) return '<td class="num muted">·</td>';
        return '<td class="num" title="' + esc('Kulud ' + eur(c.exp) + ', tulud ' + eur(c.inc) + (c.votes ? ', hääli ' + nf0.format(c.votes) : '')) + '">' + (v == null ? '–' : vote ? nf2.format(v) + ' €' : eur(v) + shareBar(c.exp, mx, r.color)) + '</td>';
      }).join('') + '<td class="num"><b>' + (vote ? (r.votes ? nf2.format(r.exp / r.votes) + ' €' : '–') : eur(r.exp)) + '</b></td></tr>';
    });
    h += '</tbody><tfoot><tr><td>Kokku</td>' + tot.map(function (t) { return '<td class="num">' + eur(t) + '</td>'; }).join('') + '<td class="num">' + eur(tot.reduce(function (s, t) { return s + t; }, 0)) + '</td></tr></tfoot></table></div>';
    h += '<p class="small muted">Kulud on kampaaniaaruannete järgi (sh tasumata kulud). ' + (vote ? 'Kulu hääle kohta = kampaaniakulud jagatud mudeli andmete järgi saadud häältega; kohalikel valimistel on erakonna hääled summeeritud üle omavalitsuste.' : 'Valimisaasta kvartaliaruannetes on erakondade kogukulud suuremad, sest sinna kuuluvad ka muud kulud.') + '</p>';
    return h;
  }
  function finCampChartHTML(list, els, vote) {
    if (!list.length) return '';
    var W = 760, H = 240, L = 64, R = 10, T = 12, B = 26;
    var vals = list.map(function (r) { return r.cells.map(function (c) { return vote ? (c.votes && c.exp ? c.exp / c.votes : 0) : c.exp; }); });
    var mx = Math.max.apply(null, [].concat.apply([1e-9], vals));
    var step = Math.pow(10, Math.floor(Math.log10(mx))), nice = [1, 2, 2.5, 5, 10].map(function (k) { return k * step; }).filter(function (v) { return v * 4 >= mx; })[0] || step * 10;
    var top = Math.ceil(mx / nice) * nice, ticks = [];
    for (var v = 0; v <= top + 1e-9; v += nice) ticks.push(v);
    var gw = (W - L - R) / els.length, bw = Math.max(3, Math.min(18, (gw * 0.82) / list.length - 2));
    function yy(v) { return T + (H - T - B) * (1 - v / top); }
    var fmt = vote ? function (x) { return nf2.format(x) + ' €'; } : eurShort;
    var out = ['<svg class="finchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Erakondade kampaaniakulud valimiste kaupa">'];
    ticks.forEach(function (t) { out.push('<line x1="' + L + '" x2="' + (W - R) + '" y1="' + yy(t).toFixed(1) + '" y2="' + yy(t).toFixed(1) + '" class="fgrid"/><text x="' + (L - 6) + '" y="' + (yy(t) + 4).toFixed(1) + '" class="fax" text-anchor="end">' + esc(fmt(t)) + '</text>'); });
    els.forEach(function (El, k) {
      var gx = L + gw * k, x0 = gx + (gw - list.length * (bw + 2)) / 2;
      list.forEach(function (r, i) {
        var val = vals[i][k];
        if (val > 0) {
          var x = x0 + i * (bw + 2), y1 = yy(val), hgt = Math.max(1, yy(0) - y1), rr = Math.min(4, bw / 2, hgt);
          out.push('<path d="M' + x.toFixed(1) + ' ' + yy(0).toFixed(1) + 'V' + (y1 + rr).toFixed(1) + 'Q' + x.toFixed(1) + ' ' + y1.toFixed(1) + ' ' + (x + rr).toFixed(1) + ' ' + y1.toFixed(1) + 'H' + (x + bw - rr).toFixed(1) + 'Q' + (x + bw).toFixed(1) + ' ' + y1.toFixed(1) + ' ' + (x + bw).toFixed(1) + ' ' + (y1 + rr).toFixed(1) + 'V' + yy(0).toFixed(1) + 'Z" style="fill:' + r.color + '"/>');
          out.push('<rect class="fhit" data-fcb="' + esc(r.name) + '|' + elShort(El) + '|' + esc(fmt(val)) + '" x="' + (x - 1).toFixed(1) + '" y="' + T + '" width="' + (bw + 2).toFixed(1) + '" height="' + (H - T - B) + '"/>');
        }
      });
      out.push('<text x="' + (gx + gw / 2).toFixed(1) + '" y="' + (H - 8) + '" class="fax" text-anchor="middle">' + esc(elShort(El)) + '</text>');
    });
    out.push('</svg>');
    var lg = '<div class="legend finlegend">' + list.map(function (r) { return '<span><span class="sw" style="--pc:' + r.color + '"></span>' + esc(r.kind === 'P' ? C.hparty('', r.name).short : r.name.replace(' kokku', '')) + '</span>'; }).join('') + '</div>';
    return '<div class="card finchart-card">' + lg + '<div class="finchart-wrap">' + out.join('') + '<div class="fintip" id="finTip" hidden></div></div></div>';
  }
  function finEntHTML(e) {
    var F = FIN.core, El = F.el[e.el];
    var h = '<section class="zsec" id="finEnt" style="margin-top:22px"><div class="zhead"><h2>' + esc(e.kind === 'I' ? titleName(e.name) : e.name) + '</h2><dl class="comp-row">' + stat('Kulud', eur(e.exp)) + stat('Tulud', eur(e.inc)) + stat('Tasumata', eur(e.unpaid)) + stat('Esitatud', esc(e.filed || '–')) + '</dl><div><a class="btn btn-sm" href="' + erjkEUrl(e.rid) + '" target="_blank" rel="noopener">ERJK aruanne</a> <button type="button" class="btn btn-sm" data-fent="">Sulge</button></div></div>';
    if (!e.inc && !e.exp && !e.cats.length) return h + '<p class="small muted">Aruandes kulusid ega tulusid pole.</p></section>';
    h += '<div class="fingrid">';
    // kululiigid
    var cats = e.cats.filter(function (c) { return c.a; });
    h += '<div class="card scroll-x"><h3 class="fin-h3">Kulud liikide kaupa</h3>' + (cats.length ? '<table class="tbl fintbl"><tbody>' + cats.map(function (c) {
      return '<tr class="lev' + Math.min(2, c.lev) + '"><td>' + esc(c.c) + '</td><td class="num">' + eur(c.a) + '</td><td class="num small muted">' + pct1(e.exp ? c.a / e.exp : 0) + '</td></tr>';
    }).join('') + '</tbody></table>' : '<p class="small muted" style="padding:10px 14px">–</p>') + '</div>';
    // makse saajad
    h += '<div class="card scroll-x"><h3 class="fin-h3">Suurimad makse saajad</h3>' + (e.rc.length ? '<table class="tbl fintbl"><tbody>' + e.rc.slice(0, 12).map(function (r) {
      return '<tr><td>' + esc(r.name) + '</td><td class="num">' + eur(r.a) + '</td></tr>';
    }).join('') + '</tbody></table>' : '<p class="small muted" style="padding:10px 14px">–</p>') + '</div></div>';
    // kandidaadid
    var sps = e.sp.filter(function (s) { return s.b && (s.ex || s.inc); }).sort(function (a, b) { return b.ex - a.ex || b.inc - a.inc; });
    var org = e.sp.filter(function (s) { return !s.b && (s.ex || s.inc); });
    if (sps.length || org.length) {
      h += '<h3 class="fin-h3" style="margin-top:16px">Kulud ja tulud kandidaatide kaupa</h3><div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th>Kandidaat / kulutaja</th><th class="num">Kulud</th><th class="num">Tulud</th></tr></thead><tbody>' +
        org.map(function (s) { return '<tr><td>' + esc(s.name) + ' <span class="tag">' + (e.kind === 'P' ? 'erakond' : 'organisatsioon') + '</span></td><td class="num">' + eur(s.ex) + '</td><td class="num">' + (s.inc ? eur(s.inc) : '·') + '</td></tr>'; }).join('') +
        sps.map(function (s) {
          var nm = titleName(s.name);
          return '<tr><td><button type="button" class="plink" data-vhist="' + esc(nm) + '" data-vhistb="' + s.b + '">' + esc(nm) + '</button> <span class="small muted">s. ' + byear(s.b) + '</span></td><td class="num">' + (s.ex ? eur(s.ex) : '·') + '</td><td class="num">' + (s.inc ? eur(s.inc) : '·') + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    h += '<div id="finFunders">' + (FIN.don ? finFundersHTML(e) : loadingHTML('Laadin rahastajate andmeid…')) + '</div>';
    return h + '</section>';
  }
  function finFundersHTML(e) {
    var D = FIN.don; if (!D) return '';
    var byType = new Map(), funders = new Map();
    D.c.forEach(function (r) {
      if (r[0] !== e.i) return;
      byType.set(r[2], (byType.get(r[2]) || 0) + r[5]);
      if (r[3] >= 0 && /annetus/i.test(r[2])) { var k = r[3] + '|' + r[4], o = funders.get(k); if (!o) { o = { key: k, ni: r[3], b: r[4], a: 0, n: 0 }; funders.set(k, o); } o.a += r[5]; o.n++; }
    });
    if (!byType.size) return '';
    var list = Array.from(funders.values()).sort(function (a, b) { return b.a - a.a; });
    return '<h3 class="fin-h3" style="margin-top:16px">Kampaania tulud</h3><div class="fingrid"><div class="card scroll-x"><table class="tbl fintbl"><tbody>' + Array.from(byType.entries()).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) {
      return '<tr><td>' + esc(x[0]) + '</td><td class="num">' + eur(x[1]) + '</td></tr>';
    }).join('') + '</tbody></table></div>' + (list.length ? '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th>Annetaja</th><th class="num">Summa</th></tr></thead><tbody>' + list.slice(0, 15).map(function (o) {
      return '<tr><td>' + (typeof o.b === 'number' ? '<button type="button" class="plink" data-fdon="' + esc(o.key) + '">' + esc(titleName(D.names[o.ni])) + '</button>' : esc(D.names[o.ni])) + '</td><td class="num">' + eur(o.a) + '</td></tr>';
    }).join('') + '</tbody></table></div>' : '') + '</div>';
  }
  // osalejate seos valimistulemusega (hääled, kohad)
  function finNorm(s) { return C.norm(s).replace(/["'„“”«»]/g, ' ').replace(/\bvalimisliit\b|\bvl\b/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
  function partyFamily(n) {
    n = C.norm(n);
    var fam = [[/isamaa|res publica/, 'isamaa'], [/keskerakond/, 'kesk'], [/reformierakond/, 'reform'], [/sotsiaaldemokraat|moodukad/, 'sde'], [/konservatiivne rahvaerakond/, 'ekre'], [/eesti 200/, 'e200'], [/rohelised/, 'roh'], [/parempoolsed/, 'pp'], [/vabaerakond/, 'vaba'], [/vasak/, 'vasak'], [/iseseisvuspartei/, 'isesei'], [/rahva uhtsuse/, 'ruhtsus'], [/koos/, 'koos'], [/rahvuslased ja konservatiivid/, 'erk'], [/elurikkuse/, 'elurikkus'], [/rahvaliit/, 'rl'], [/vabaduspartei/, 'vabaduspartei'], [/rahva tahe/, 'rahvatahe']];
    for (var i = 0; i < fam.length; i++) if (fam[i][0].test(n)) return fam[i][1];
    return n;
  }
  var FINRES = new Map();
  function finResultsFill() {
    var F = FIN.core, E = F.el[FS.el];
    if (!E || !E.eid) return;
    var apply = function (map) {
      F.ent.forEach(function (e) {
        if (e.el !== E.i) return;
        var r = map.get(e.i), v = document.querySelector('[data-fres="v' + e.i + '"]');
        if (!v) return;
        var s = document.querySelector('[data-fres="s' + e.i + '"]'), c = document.querySelector('[data-fres="c' + e.i + '"]');
        v.textContent = r ? nf0.format(r.votes) : '–';
        s.textContent = r ? String(r.seats) : '–';
        c.textContent = r && r.votes && e.exp ? nf2.format(e.exp / r.votes) : '–';
      });
    };
    if (FINRES.has(E.eid)) { apply(FINRES.get(E.eid)); return; }
    finResults(E).then(function (map) { FINRES.set(E.eid, map); if (page === 'fin' && FS.tab === 'kampaaniad' && FIN.core.el[FS.el] === E) apply(map); }, function () { apply(new Map()); });
  }
  function finResults(El) {
    var F = FIN.core, ents = F.ent.filter(function (e) { return e.el === El.i; }), out = new Map();
    if (El.eid.indexOf('rk') === 0) {
      var a = rkApp(), E0 = a && a.hist && a.hist.e[El.eid.slice(2)];
      if (!E0) return Promise.resolve(out);
      var byFam = new Map();
      E0.p.forEach(function (p) { byFam.set(partyFamily(p[1]), { votes: p[3], seats: p[4] }); });
      var ind = new Map();
      E0.c.forEach(function (r) { if (r[2] < 0) ind.set(C.hkey(r[1]), { votes: r[4], seats: r[7] ? 1 : 0 }); });
      ents.forEach(function (e) {
        if (e.kind === 'P') { var x = byFam.get(partyFamily(e.name)); if (x) out.set(e.i, x); }
        else if (e.kind === 'I') { var y = ind.get(C.hkey(e.name)); if (y) out.set(e.i, y); }
      });
      return Promise.resolve(out);
    }
    return loadElection(El.eid).then(function (E) {
      var votesL = new Array(E.lists.length).fill(0), seatsL = new Array(E.lists.length).fill(0);
      E.cands.forEach(function (c) { votesL[c.list] += c.v0; if (c.el) seatsL[c.list]++; });
      if (E.closed) E.lists.forEach(function (L, l) { votesL[l] = L.lv0; });
      var byFam = new Map(), byName = new Map(), byInd = new Map();
      E.lists.forEach(function (L, l) {
        var add = function (m, k) { var o = m.get(k); if (!o) { o = { votes: 0, seats: 0, units: [] }; m.set(k, o); } o.votes += votesL[l]; o.seats += seatsL[l]; if (L.unit != null) o.units.push(L.unit); };
        if (L.kind === 'P') { var p = E.parties[L.party]; add(byFam, partyFamily(p ? p.name : L.name)); }
        else if (L.kind === 'A') { add(byName, finNorm(L.name) + '|' + (L.unit != null ? finNorm(E.units[L.unit].name) : '')); add(byName, finNorm(L.name) + '|'); }
        else add(byInd, C.hkey(L.name));
      });
      ents.forEach(function (e) {
        if (e.kind === 'P') { var x = byFam.get(partyFamily(e.name)); if (x) out.set(e.i, x); }
        else if (e.kind === 'I') { var y = byInd.get(C.hkey(e.name)); if (y) out.set(e.i, y); }
        else {
          var m = e.name.match(/^(.*?)\s*\(([^()]*)\)\s*$/), nm = finNorm(m ? m[1] : e.name), mu = m ? finNorm(m[2].split(',')[0]) : '';
          var z = (mu && byName.get(nm + '|' + mu)) || byName.get(nm + '|');
          if (z && (mu || z.units.length === 1)) out.set(e.i, z);
        }
      });
      return out;
    });
  }

  // ---------- annetajad
  function finDonorsHTML(F) {
    var D = FIN.don;
    var h = '<p class="panel-intro">Erakondadele tehtud annetused kvartaliaruannete järgi (füüsilised isikud; nimi ja sünniaeg on avalikud ERJK aruannetes). Otsi annetajat nime järgi või vaata suurimaid annetajaid aasta ja erakonna kaupa.</p>';
    if (!D) return h + loadingHTML('Laadin annetuste andmeid…');
    h += '<div class="tools"><div class="grow"><label class="vh" for="finQ">Otsi annetajat</label><input class="inp" id="finQ" type="search" placeholder="Otsi annetajat nime järgi" value="' + esc(FS.q) + '" autocomplete="off"></div>' +
      '<label for="finDY">Aasta</label><select class="inp" id="finDY"><option value="0">Kõik</option>' + F.years.map(function (y) { return '<option value="' + y + '"' + (y === FS.dyear ? ' selected' : '') + '>' + y + '</option>'; }).join('') + '</select>' +
      '<label for="finDP">Erakond</label><select class="inp" id="finDP"><option value="-1">Kõik</option>' + F.parties.map(function (p) { return '<option value="' + p.i + '"' + (p.i === FS.dparty ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></div>';
    h += '<div id="finDonList">' + finDonListHTML() + '</div>';
    if (FS.donor) h += '<div id="finDonor">' + finDonorHTML(FS.donor) + '</div>';
    return h;
  }
  function finDonListHTML() {
    var F = FIN.core, D = FIN.don, q = C.hkey(FS.q || ''), y = FS.dyear, pp = FS.dparty;
    var agg = new Map();
    D.d.forEach(function (r) {
      var qq = F.q[r[0]];
      if ((y && qq.y !== y) || (pp >= 0 && qq.p !== pp)) return;
      var k = r[2] + '|' + r[3], o = agg.get(k);
      if (!o) { o = { key: k, ni: r[2], b: r[3], sum: 0, n: 0, parties: new Map() }; agg.set(k, o); }
      o.sum += r[4]; o.n++; o.parties.set(qq.p, (o.parties.get(qq.p) || 0) + r[4]);
    });
    var list = Array.from(agg.values());
    if (q.length >= 3) list = list.filter(function (o) { return C.hkey(D.names[o.ni]).indexOf(q) >= 0; });
    list.sort(function (a, b) { return b.sum - a.sum; });
    var tot = list.reduce(function (s, o) { return s + o.sum; }, 0);
    var h = '<p class="small muted">' + plural(list.length, 'annetaja', 'annetajat') + ', kokku ' + eur(tot) + (list.length > 50 ? '; näidatud 50 suurimat' : '') + '.</p>';
    if (!list.length) return h;
    return h + '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th class="num">#</th><th>Annetaja</th><th class="num">Summa</th><th class="num">Annetusi</th><th>Erakonnad</th></tr></thead><tbody>' + list.slice(0, 50).map(function (o, i) {
      var ps = Array.from(o.parties.entries()).sort(function (a, b) { return b[1] - a[1]; });
      return '<tr><td class="num rk">' + (i + 1) + '.</td><td><button type="button" class="plink" data-fdon="' + esc(o.key) + '">' + esc(titleName(D.names[o.ni])) + '</button>' + (byear(o.b) ? ' <span class="small muted">s. ' + byear(o.b) + '</span>' : '') + '</td><td class="num"><b>' + eur(o.sum) + '</b></td><td class="num">' + o.n + '</td><td class="small">' + ps.slice(0, 3).map(function (x) {
        var p = pinfo(x[0]); return '<span class="finpp" style="--pc:' + p.color + '"><span class="sw"></span>' + esc(p.short) + ' ' + eurShort(x[1]) + '</span>';
      }).join(' ') + (ps.length > 3 ? ' …' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
  function finDonorHTML(key) {
    var F = FIN.core, D = FIN.don, o = D.donors.get(key);
    if (!o) return '';
    var nm = titleName(o.name), rows = o.rows.map(function (i) { return D.d[i]; }).sort(function (a, b) { return b[1] - a[1]; });
    var byP = new Map(); rows.forEach(function (r) { var p = F.q[r[0]].p; byP.set(p, (byP.get(p) || 0) + r[4]); });
    var h = '<section class="zsec" id="finDonorSec" style="margin-top:22px"><div class="zhead"><h2>' + esc(nm) + (byear(o.b) ? ' <span class="small muted">s. ' + byear(o.b) + '</span>' : '') + '</h2><dl class="comp-row">' + stat('Annetanud kokku', eur(o.sum)) + stat('Annetusi', o.n) + stat('Erakondi', byP.size) + '</dl><div>' +
      (typeof o.b === 'number' ? '<button type="button" class="btn btn-sm" data-vhist="' + esc(nm) + '" data-vhistb="' + o.b + '">Kandideerimised</button> ' : '') + '<button type="button" class="btn btn-sm" data-fdon="">Sulge</button></div></div>';
    h += '<div class="pchips">' + Array.from(byP.entries()).sort(function (a, b) { return b[1] - a[1]; }).map(function (x) { var p = pinfo(x[0]); return '<span class="pchip" style="--pc:' + p.color + '"><span class="sw"></span>' + esc(p.name) + ' <b>' + eur(x[1]) + '</b></span>'; }).join('') + '</div>';
    h += '<div class="card scroll-x"><table class="tbl fintbl"><thead><tr><th>Kuupäev</th><th>Erakond</th><th>Liik</th><th class="num">Summa</th><th></th></tr></thead><tbody>' + rows.map(function (r) {
      var q = F.q[r[0]], p = pinfo(q.p);
      return '<tr><td class="small tnum">' + (fmtD(r[1]) || qLabel(q)) + '</td><td><span class="finpp" style="--pc:' + p.color + '"><span class="sw"></span>' + esc(p.name) + '</span></td><td class="small">' + (r[5] ? 'mitterahaline annetus' : 'rahaline annetus') + '</td><td class="num">' + eur(r[4]) + '</td><td><a class="small" href="' + erjkQUrl(q.rid) + '" target="_blank" rel="noopener">aruanne</a></td></tr>';
    }).join('') + '</tbody></table></div>';
    if (o.camp.length) {
      h += '<h3 class="fin-h3" style="margin-top:14px">Valimiskampaaniate rahastamine</h3><div class="card scroll-x"><table class="tbl fintbl"><tbody>' + o.camp.map(function (i) {
        var r = D.c[i], e = F.ent[r[0]], El = F.el[e.el];
        return '<tr><td class="small tnum">' + (fmtD(r[1]) || '') + '</td><td>' + esc(El.name) + '</td><td>' + esc(e.kind === 'I' ? titleName(e.name) : e.name) + '</td><td class="small">' + esc(r[2]) + '</td><td class="num">' + eur(r[5]) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    return h + '</section>';
  }

  // ---------- kandidaadi rahastamine (ajaloo kaart ja kandidaadi kaardid)
  function finPersonHTML(nks, births, full) {
    var F = FIN.core, D = FIN.don, m = finPerson(nks, births);
    var don = [], camp = [];
    m.donors.forEach(function (o) { o.rows.forEach(function (i) { don.push(D.d[i]); }); o.camp.forEach(function (i) { camp.push(D.c[i]); }); });
    don.sort(function (a, b) { return b[1] - a[1]; });
    var sumD = don.reduce(function (s, r) { return s + r[4]; }, 0);
    var byP = new Map(); don.forEach(function (r) { var p = F.q[r[0]].p; var o = byP.get(p) || { a: 0, n: 0, y0: 9999, y1: 0 }; o.a += r[4]; o.n++; var y = F.q[r[0]].y; o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y); byP.set(p, o); });
    var sps = m.sp.slice().sort(function (a, b) { return F.el[F.ent[b.k].el].year - F.el[F.ent[a.k].el].year; });
    var h = '<div class="finperson"><h3 class="fin-h3">Rahastamine (ERJK)</h3>';
    if (!don.length && !sps.length && !camp.length && !m.fees.length) return h + '<p class="small muted">ERJK aruannetes selle isiku (nime ja sünniaja järgi) annetusi ega kampaaniakulusid ei leitud.</p>' + (full ? finFeeBtn() : '') + '</div>';
    if (don.length) {
      h += '<p class="small"><b>Annetused erakondadele:</b> ' + eur(sumD) + ' (' + plural(don.length, 'annetus', 'annetust') + ') — ' + Array.from(byP.entries()).sort(function (a, b) { return b[1].a - a[1].a; }).map(function (x) {
        var p = pinfo(x[0]); return '<span class="finpp" style="--pc:' + p.color + '"><span class="sw"></span>' + esc(p.short) + ' ' + eur(x[1].a) + ' <span class="muted">(' + (x[1].y0 === x[1].y1 ? x[1].y0 : x[1].y0 + '–' + x[1].y1) + ')</span></span>';
      }).join(' ') + '</p>';
      if (full) h += '<details class="hdet"><summary>Kõik annetused (' + don.length + ')</summary><div class="scroll-x"><table class="tbl hmini"><thead><tr><th>Kuupäev</th><th>Erakond</th><th class="num">Summa</th></tr></thead><tbody>' + don.map(function (r) {
        var q = F.q[r[0]], p = pinfo(q.p);
        return '<tr><td class="tnum">' + (fmtD(r[1]) || qLabel(q)) + '</td><td>' + esc(p.name) + (r[5] ? ' <span class="muted">(mitterahaline)</span>' : '') + '</td><td class="num">' + eur(r[4]) + '</td></tr>';
      }).join('') + '</tbody></table></div></details>';
    } else h += '<p class="small muted">Annetusi erakondadele ei leitud.</p>';
    if (sps.length) {
      h += '<p class="small"><b>Valimiskampaaniad:</b></p><ul class="small finlist">' + sps.map(function (s) {
        var e = F.ent[s.k], El = F.el[e.el];
        return '<li>' + esc(El.name.replace('Kohaliku omavalitsuse volikogude valimised', 'Kohalikud').replace('Kohaliku omavalitsuse volikogude valimine', 'Kohalikud')) + ' · ' + esc(e.kind === 'I' ? 'üksikkandidaat' : e.name) + ': kulud <b>' + eur(s.ex) + '</b>' + (s.inc ? ', tulud ' + eur(s.inc) : '') + '</li>';
      }).join('') + '</ul>';
    }
    if (camp.length) h += '<p class="small"><b>Teiste kampaaniate rahastamine:</b> ' + eur(camp.reduce(function (s, r) { return s + r[5]; }, 0)) + ' (' + camp.length + ')</p>';
    if (m.fees.length) {
      var fp = new Map(); m.fees.forEach(function (f) { var o = fp.get(f.p) || { a: 0, y0: 9999, y1: 0 }; o.a += f.a; o.y0 = Math.min(o.y0, f.y); o.y1 = Math.max(o.y1, f.y); fp.set(f.p, o); });
      h += '<p class="small"><b>Liikmemaksud:</b> ' + Array.from(fp.entries()).map(function (x) { var p = pinfo(x[0]); return '<span class="finpp" style="--pc:' + p.color + '"><span class="sw"></span>' + esc(p.short) + ' ' + eur(x[1].a) + ' <span class="muted">(' + (x[1].y0 === x[1].y1 ? x[1].y0 : x[1].y0 + '–' + x[1].y1) + ')</span></span>'; }).join(' ') + '</p>';
    } else if (full) h += finFeeBtn();
    return h + '</div>';
  }
  function finFeeBtn() { return FIN.fee ? '' : '<p><button type="button" class="link small" data-ffee>Näita ka liikmemakse</button></p>'; }
  // kandidaadi kaardil (Riigikogu, kohalikud, EP) ja ajaloo kaardil
  function fillFin(boxId, name, birth, full, nks, births) {
    var box = byId(boxId); if (!box) return;
    var b = String(birth || '').replace(/-/g, '');
    births = births || (b.length === 8 && b.slice(4) !== '0000' ? [b] : []);
    nks = nks || [C.hkey(name)];
    if (!births.length) { box.innerHTML = full ? '<div class="finperson"><h3 class="fin-h3">Rahastamine (ERJK)</h3><p class="small muted">Sünniajata ei saa ERJK andmeid isikuga kindlalt siduda.</p></div>' : ''; return; }
    box.innerHTML = '<div class="finperson">' + loadingHTML('Laadin ERJK andmeid…') + '</div>';
    Promise.all([finFetch('core', 'erjk.json'), finFetch('don', 'erjk_don.json')]).then(function () {
      var bx = byId(boxId); if (bx) bx.innerHTML = finPersonHTML(nks, births, full);
    }, function (e) { var bx = byId(boxId); if (bx) bx.innerHTML = full ? '<div class="finperson">' + errorHTML(e) + '</div>' : ''; });
  }
  // kursori juures tööriistavihje aastagraafikul
  document.addEventListener('mousemove', function (ev) {
    var t = ev.target, tip = byId('finTip');
    if (!tip) return;
    if (!t.matches || !t.matches('.fhit')) { if (!tip.hidden) tip.hidden = true; return; }
    if (t.dataset.fcb) { var b = t.dataset.fcb.split('|'); tip.innerHTML = '<b>' + esc(b[0]) + '</b><div>' + esc(b[1]) + ': <b>' + esc(b[2]) + '</b></div>'; }
    else { var p = t.dataset.fcy.split('|'); tip.innerHTML = finTipHTML(+p[0], +p[1]); }
    tip.hidden = false;
    var wrap = tip.parentElement.getBoundingClientRect(), x = ev.clientX - wrap.left, y = ev.clientY - wrap.top;
    tip.style.left = Math.min(Math.max(8, x + 14), wrap.width - tip.offsetWidth - 8) + 'px';
    tip.style.top = Math.max(4, y - tip.offsetHeight - 10) + 'px';
  });
