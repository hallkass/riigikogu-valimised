  // ===================================================================
  // Erakondlik kuuluvus: praegu (Äriregistri erakondade liikmete nimekirjad, uuendatakse iga päev)
  // ja valimiste ajal (valimiste kandidaatide andmed: RK 2015-2023, EP 2014-2024, KOV 2021-2025)
  // ===================================================================
  var MEMB = { cur: null, el: null, wait: {}, err: {} };
  var MEMB_FILE = { cur: 'members.json', el: 'memb_el.json' };
  function membFetch(key) {
    if (MEMB[key]) return Promise.resolve(MEMB[key]);
    if (MEMB.wait[key]) return MEMB.wait[key];
    var p = fetch('data/' + MEMB_FILE[key]).then(function (r) { if (!r.ok) throw new Error('Andmefaili laadimine ebaõnnestus (HTTP ' + r.status + ').'); return r.json(); }).then(function (j) {
      MEMB[key] = key === 'cur' ? membPrep(j) : { pn: j.pn.map(mparty), e: j.e || {} };
      delete MEMB.wait[key];
      return MEMB[key];
    }, function (e) {
      delete MEMB.wait[key];
      MEMB.err[key] = location.protocol === 'file:' ? new Error('Erakondliku kuuluvuse andmed loetakse eraldi failist, mida brauser kohalikult avatud lehel ei luba. Ava leht veebiaadressilt.') : e;
      throw MEMB.err[key];
    });
    MEMB.wait[key] = p;
    return p;
  }
  function mparty(name) { var hp = C.hparty('', name); return { name: name, short: hp.short, color: hp.color }; }
  function membPrep(j) {
    var M = { fetched: j.fetched || '', since: j.since || '', byB: new Map(), goneByB: new Map() };
    M.parties = j.parties.map(function (p) { var o = mparty(p[1]); o.code = p[0]; o.n = p[2]; return o; });
    function put(map, b, o) { var k = String(b); if (!map.has(k)) map.set(k, []); map.get(k).push(o); }
    j.m.forEach(function (r) { put(M.byB, r[2], { p: r[0], nk: C.hkey(r[1]), joined: r[3], susp: r[4] }); });
    (j.gone || []).forEach(function (r) { put(M.goneByB, r[2], { p: r[0], nk: C.hkey(r[1]), joined: r[3], seen: r[4], gone: r[5] }); });
    return M;
  }
  // isiku liikmesus nime(de) (hkey) ja sünniaegade (YYYYMMDD) järgi
  function membPerson(nks, births) {
    var M = MEMB.cur, out = { cur: [], gone: [] };
    if (!M) return out;
    births.forEach(function (b) {
      (M.byB.get(String(b)) || []).forEach(function (o) { if (nameOk(nks, o.nk) && out.cur.indexOf(o) < 0) out.cur.push(o); });
      (M.goneByB.get(String(b)) || []).forEach(function (o) { if (nameOk(nks, o.nk) && out.gone.indexOf(o) < 0) out.gone.push(o); });
    });
    out.gone.sort(function (a, b) { return a.gone < b.gone ? 1 : -1; });
    return out;
  }
  // kuuluvus valimiste ajal: { p: erakond } või { none: true }; null = andmed puuduvad
  function membHas(eid) { return !!(MEMB.el && MEMB.el.e[eid]); }
  function membAt(eid, i) {
    if (!membHas(eid) || i == null || i < 0) return null;
    var v = MEMB.el.e[eid][i];
    if (v == null || v === -2) return null;
    return v === -1 ? { none: true } : { p: MEMB.el.pn[v] };
  }
  function membElList() {
    if (!MEMB.el) return '';
    var by = { rk: [], kov: [], ep: [] };
    Object.keys(MEMB.el.e).forEach(function (k) { var m = /^(rk|kov|ep)(\d{4})$/.exec(k); if (m) by[m[1]].push(+m[2]); });
    return ['rk', 'kov', 'ep'].filter(function (t) { return by[t].length; }).map(function (t) { return TYPES[t].short + ' ' + by[t].sort().join(', '); }).join('; ');
  }
  function isoD(s) { s = String(s || ''); return /^\d{4}-\d\d-\d\d$/.test(s) ? s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4) : s; }
  function mchip(p, short) { return '<span class="finpp" style="--pc:' + p.color + '"' + (short ? ' title="' + esc(p.name) + '"' : '') + '><span class="sw"></span>' + esc(short ? p.short : p.name) + '</span>'; }
  // ajaloo tabeli lahter
  function membCellHTML(eid, i) {
    if (!MEMB.el) return '<span class="muted">…</span>';
    if (!membHas(eid)) return '<span class="muted" title="Selle valimise kohta andmed puuduvad">–</span>';
    var v = membAt(eid, i);
    if (!v) return '<span class="muted" title="Kandidaati ei leitud valimiste kandidaatide andmetest">?</span>';
    return v.none ? '<span class="small muted">ei olnud liige</span>' : mchip(v.p, true);
  }
  function membPersonHTML(nks, births, at, full, name) {
    var M = MEMB.cur, h = '<div class="finperson membperson"><h3 class="fin-h3">Erakondlik kuuluvus</h3>';
    if (at && membHas(at.eid)) {
      var v = membAt(at.eid, at.i);
      h += '<p class="small"><b>' + esc(at.label) + ':</b> ' + (v ? (v.none ? 'ei olnud erakonna liige' : mchip(v.p)) : '<span class="muted">teadmata</span>') + ' <span class="muted">(kandidaatide andmed)</span></p>';
    }
    if (!births.length) h += '<p class="small muted">Sünniajata ei saa Äriregistri liikmete nimekirju isikuga kindlalt siduda.</p>';
    else if (!M) h += MEMB.err.cur ? '<p class="small muted">' + esc(MEMB.err.cur.message || MEMB.err.cur) + '</p>' : '<p class="small muted">Laadin Äriregistri andmeid…</p>';
    else {
      var m = membPerson(nks, births), asof = isoD(M.fetched);
      if (m.cur.length) h += m.cur.map(function (o) {
        var p = M.parties[o.p];
        return '<p class="small"><b>Praegu:</b> ' + mchip(p) + ' liige alates ' + fmtD(o.joined) +
          (o.susp ? ', <b>erakondlik kuuluvus peatatud</b>' + (typeof o.susp === 'number' ? ' ' + fmtD(o.susp) : ' (' + esc(o.susp) + ')') : '') +
          ' <span class="muted">(Äriregister, ' + asof + '; erakonnas ' + nf0.format(p.n) + ' liiget)</span></p>';
      }).join('');
      else h += '<p class="small"><b>Praegu:</b> ei ole erakonna liige <span class="muted">(' + M.parties.length + ' erakonna liikmete nimekirjad Äriregistris, ' + asof + ')</span></p>';
      if (m.gone.length) h += '<p class="small"><b>Lahkunud:</b> ' + m.gone.map(function (o) {
        return mchip(M.parties[o.p]) + ' <span class="muted">(liige alates ' + fmtD(o.joined) + ', nimekirjast kadunud ' + isoD(o.seen) + ' ja ' + isoD(o.gone) + ' vahel)</span>';
      }).join('; ') + '</p>';
    }
    if (full) {
      h += '<p class="small muted">Valimiste aegne kuuluvus on tabelis veerus „Erakonna liige“' + (MEMB.el ? ' (andmed: ' + esc(membElList()) + ')' : '') + '. ' +
        (M ? 'Lahkumisi jälgitakse alates ' + isoD(M.since) + '. ' : '') +
        (name ? 'Kogu liikmesuse ajalugu: <a href="https://ariregister.rik.ee/est/political_party/members_search?person_name=' + encodeURIComponent(name) + '" target="_blank" rel="noopener">Äriregistri erakonna liikmete otsing</a>.' : '') + '</p>';
    }
    return h + '</div>';
  }
  // kandidaadi kaardil (Riigikogu, kohalikud, EP) ja ajaloo kaardil; at = { eid, i, label } kandideerimine, mille kaart on avatud
  function fillMemb(boxId, name, birth, at, full, nks, births) {
    var box = byId(boxId); if (!box) return;
    var b = String(birth || '').replace(/-/g, '');
    births = births || (b.length === 8 && b.slice(4) !== '0000' ? [b] : []);
    nks = nks || [C.hkey(name)];
    var draw = function () { var bx = byId(boxId); if (bx) bx.innerHTML = membPersonHTML(nks, births, at, full, name); };
    var need = [];
    if (births.length && !MEMB.cur) need.push(membFetch('cur').catch(function () {}));
    if ((at || full) && !MEMB.el) need.push(membFetch('el').catch(function () {}));
    draw();
    if (need.length) Promise.all(need).then(draw);
  }
