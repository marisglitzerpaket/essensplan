(function () {
'use strict';

/* ---------- Grundlagen ---------- */
var CFG = window.ESSEN_CONFIG || {};
var LIVE = !!(CFG.supabaseUrl && CFG.supabaseAnonKey && window.supabase);
var CATS = ['Obst & Gemüse', 'Brot & Backwaren', 'Kühlregal', 'Fleisch & Fisch', 'Tiefkühl', 'Vorrat', 'Gewürze', 'Getränke', 'Sonstiges'];
var GUESS = [
  ['Tiefkühl', /\(tk\)|tiefkühl|tk-/],
  ['Fleisch & Fisch', /hack|huhn|hähnchen|hühn|fleisch|schnitzel|wurst|speck|schinken|lachs|fisch|rind|schwein|pute|bratwurst|garnele|thunfisch/],
  ['Kühlregal', /milch|sahne|butter|käse|parmesan|mozzarella|joghurt|quark|ei$|eier|schmand|crème|creme|frischkäse|feta/],
  ['Brot & Backwaren', /brot|brötchen|toast|baguette|wrap|tortilla/],
  ['Gewürze', /salz|pfeffer|paprikapulver|oregano|basilikum getr|curry|zimt|muskat|lorbeer|kümmel|chili|gewürz|brühe|thymian/],
  ['Obst & Gemüse', /apfel|banane|zitrone|möhre|karotte|zwiebel|knoblauch|kartoffel|tomate(?!nmark)|gurke|paprika|salat|lauch|sellerie|zucchini|brokkoli|blumenkohl|spinat|petersilie|schnittlauch|basilikum|champignon|pilz|kohl|erbsen|mais|bohnen|kürbis|ingwer|frühlingszwiebel|obst|beere/],
  ['Getränke', /saft|wasser|limo|tee$/],
  ['Vorrat', /nudel|spaghetti|reis|mehl|zucker|öl|essig|tomatenmark|passiert|dose|linsen|sauce|soße|brühe|haferflocken|grieß|couscous/]
];
var UNIT_MAP = { g: 'g', gr: 'g', gramm: 'g', kg: 'kg', ml: 'ml', l: 'l', liter: 'l', st: 'Stück', 'st.': 'Stück', stk: 'Stück', 'stk.': 'Stück', 'stück': 'Stück', el: 'EL', tl: 'TL', bund: 'Bund', dose: 'Dose', dosen: 'Dose', packung: 'Packung', packungen: 'Packung', pck: 'Packung', 'pck.': 'Packung', prise: 'Prise', prisen: 'Prise', zehe: 'Zehe', zehen: 'Zehe', becher: 'Becher', glas: 'Glas', flasche: 'Flasche', flaschen: 'Flasche', 'gläser': 'Glas', scheibe: 'Scheibe', scheiben: 'Scheibe', kopf: 'Kopf', stange: 'Stange', stangen: 'Stange' };

var $ = function (s) { return document.querySelector(s); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var ls = {
  get: function (k, d) { try { var v = localStorage.getItem('essen.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('essen.' + k, JSON.stringify(v)); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem('essen.' + k); } catch (e) {} }
};
function toast(msg) { var t = $('#toast'); t.textContent = msg; t.classList.remove('act'); t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(hideToast, 2600); }
function toastUndo(msg, undo) {
  toast(msg); clearTimeout(toast.t);
  var t = $('#toast'), b = document.createElement('button');
  b.type = 'button'; b.textContent = 'Rückgängig'; t.appendChild(b); t.classList.add('act');
  b.onclick = function () { hideToast(); undo(); };
  toast.t = setTimeout(hideToast, 7000);
}
function hideToast() { $('#toast').classList.remove('show', 'act'); }
function fail(e) { console.error(e); toast('Das hat leider nicht geklappt. Bitte nochmal versuchen.'); }
var PASTELL = ['#ffd6e3', '#d4f3e6', '#d6e8ff', '#e9ddff', '#fff1bf', '#ffe0cc', '#cff3f1'];
function hue(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 997; return PASTELL[h % PASTELL.length]; }
var PLURAL = { Glas: 'Gläser', Zehe: 'Zehen', Dose: 'Dosen', Flasche: 'Flaschen', Packung: 'Packungen', Prise: 'Prisen', Scheibe: 'Scheiben', Stange: 'Stangen' };
function unitText(u, n) { return n > 1 && PLURAL[u] ? PLURAL[u] : u; }
function todayStr(plus) { var d = new Date(); if (plus) d.setDate(d.getDate() + plus); return dateStr(d); }
function dateStr(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function dayLabel(start, i) {
  if (!start) return '';
  var p = start.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + i);
  return ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'][d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.';
}
function fmtNum(n) { var r = Math.round(n * 100) / 100; return String(r).replace('.', ','); }

/* ---------- Zustand ---------- */
var S = {
  recipes: [], byId: {}, plan: [], settings: { days: 7, start_date: null, kids_open: false, kids: [], kid_style: {} },
  who: ls.get('who', null), tab: ls.get('tab', 'woche'), session: null, proposals: [],
  planning: false, choice: null, loaded: false
};
function rec(id) { return id ? S.byId[id] : null; }
var ANIMALS = Object.keys(window.TIERE || {});
function kidStyle(name) {
  var st = (S.settings.kid_style || {})[name] || {}, i = Math.max(0, S.settings.kids.indexOf(name));
  var cols = window.KINDFARBEN || [{ c: '#ffb3c8' }];
  return { color: st.color || cols[i % cols.length].c, animal: st.animal && window.TIERE[st.animal] ? st.animal : ANIMALS[i % ANIMALS.length] };
}
function avatar(name, cls) { var k = kidStyle(name); return '<span class="ava ' + (cls || '') + '" style="background:' + esc(k.color) + '">' + window.tierSvg(k.animal) + '</span>'; }
function confetti() {
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var c = document.createElement('canvas'), x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, t0 = Date.now();
  c.className = 'confetti'; document.body.appendChild(c);
  var cols = ['#ffb3c8', '#cdb4fb', '#a9d6ff', '#a8e6cf', '#fff09a', '#ffc9a3', '#ff8fab'], P = [];
  for (var i = 0; i < 150; i++) P.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.6, vx: (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 4, r: Math.random() * 6, s: 6 + Math.random() * 7, c: cols[i % cols.length], o: Math.random() > 0.5 });
  (function frame() {
    var t = Date.now() - t0; x.clearRect(0, 0, W, H);
    P.forEach(function (p) { p.x += p.vx; p.y += p.vy; p.vy += 0.05; p.r += 0.1; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.globalAlpha = Math.max(0, 1 - Math.max(0, t - 2200) / 800);
      if (p.o) { x.beginPath(); x.arc(0, 0, p.s / 2, 0, 7); x.fill(); } else x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
    if (t < 3000) requestAnimationFrame(frame); else c.remove();
  })();
}
function setKidTheme(name) {
  var b = document.body;
  if (name) { b.classList.add('kid'); b.style.setProperty('--band', kidStyle(name).color); }
  else { b.classList.remove('kid'); b.style.removeProperty('--band'); }
}

/* ---------- Datenzugriff: Supabase oder Demo ---------- */
var api;
if (LIVE) {
  var sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey);
  var chk = function (r) { if (r.error) throw r.error; return r.data; };
  api = {
    load: function () {
      return Promise.all([
        sb.from('recipes').select('*').order('name'),
        sb.from('plan').select('*'),
        sb.from('settings').select('*').eq('id', 1).maybeSingle()
      ]).then(function (r) { return { recipes: chk(r[0]), planRows: chk(r[1]), settings: chk(r[2]) }; });
    },
    saveRecipe: function (r) {
      var row = { name: r.name, image_path: r.image_path || null, image_credit: r.image_credit || null, ingredients: r.ingredients, steps: r.steps, follow_up: r.follow_up || null };
      var q = r.id ? sb.from('recipes').update(row).eq('id', r.id) : sb.from('recipes').insert(row);
      return q.select().single().then(chk);
    },
    deleteRecipe: function (id) { return sb.from('recipes').delete().eq('id', id).then(chk); },
    savePlan: function (plan) {
      var rows = plan.map(function (id, i) { return { pos: i + 1, recipe_id: id || null }; });
      return sb.from('plan').upsert(rows).then(chk).then(function () { return sb.from('plan').delete().gt('pos', plan.length); }).then(chk);
    },
    saveSettings: function (part) { return sb.from('settings').update(part).eq('id', 1).then(chk); },
    sendProposal: function (kid, days) { return sb.from('proposals').insert({ kid: kid, days: days }).then(chk); },
    proposals: function () { return sb.from('proposals').select('*').eq('status', 'offen').order('created_at').then(chk); },
    saveProposals: function (list) { return Promise.all(list.map(function (p) { return sb.from('proposals').update({ days: p.days }).eq('id', p.id).then(chk); })); },
    closeProposals: function (ids) { return ids.length ? sb.from('proposals').update({ status: 'erledigt' }).in('id', ids).then(chk) : Promise.resolve(); },
    upload: function (id, blob) {
      var path = id + '-' + Date.now() + '.jpg';
      return sb.storage.from('bilder').upload(path, blob, { contentType: 'image/jpeg', upsert: true }).then(chk).then(function () { return path; });
    },
    imgUrl: function (p) { return sb.storage.from('bilder').getPublicUrl(p).data.publicUrl; },
    session: function () { return sb.auth.getSession().then(function (r) { return r.data.session; }); },
    signIn: function (pin) { return sb.auth.signInWithPassword({ email: CFG.elternEmail || 'eltern@example.com', password: 'Essensplan-' + pin }).then(chk).then(function (d) { return d.session; }); },
    signOut: function () { return sb.auth.signOut(); }
  };
} else {
  var D = null;
  var saveD = function () { ls.set('demo', D); };
  var demoInit = function () {
    if (!D) D = ls.get('demo', null);
    var fresh = !D;
    if (fresh) D = { recipes: [], plan: [null, null, null, null, null, null, null], settings: { days: 7, start_date: todayStr(), kids_open: false, kids: ['Kind 1', 'Kind 2', 'Kind 3', 'Kind 4'], kid_style: {} }, proposals: [] };
    // Neue und geänderte Rezepte übernehmen, der Wochenplan bleibt erhalten
    return fetch('rezepte.json').then(function (r) { if (!r.ok) throw new Error('rezepte.json'); return r.json(); }).then(function (list) {
      var by = {}; D.recipes.forEach(function (r) { by[r.base || r.name] = r; }); // base: Name in rezepte.json, falls umbenannt
      var raus = {}; // Gemüse, das jetzt extra ist: an schon geplanten Tagen bleibt es dabei
      function hat(x, n) { return !!x && (x.ingredients || []).some(function (it) { return it.name === n; }); }
      list.forEach(function (r) {
        [].concat(r.was || []).forEach(function (w) {
          var neu = by[r.name]; if (!by[w] || (neu && neu.own)) return;
          // Doppelt angelegt (alte App mit neuer Rezeptliste): den früheren Eintrag behalten, an ihm hängt das Foto
          if (neu) { D.recipes = D.recipes.filter(function (x) { return x !== neu; }); D.plan = D.plan.map(function (id) { return id === neu.id ? by[w].id : id; }); }
          by[r.name] = by[w]; delete by[w]; if (by[r.name].own) by[r.name].base = r.name;
        });
        var bei = r.beilage && list.filter(function (x) { return x.name === r.beilage; })[0], z = bei && bei.ingredients[0].name;
        if (z && by[r.name] && !by[r.name].own && hat(by[r.name], z) && !hat(r, z)) raus[by[r.name].id] = 'r-' + r.beilage; // was: früherer Name, falls hier umbenannt
        if (!by[r.name]) { by[r.name] = { id: 'r-' + r.name, name: r.name, image_path: null }; D.recipes.push(by[r.name]); }
        if (!by[r.name].own) { by[r.name].name = r.name; by[r.name].ingredients = r.ingredients || []; by[r.name].steps = r.steps || ''; }
        by[r.name].kind = r.kind || ''; by[r.name].tags = r.tags || [];
      });
      list.forEach(function (r) { if (!by[r.name].own) by[r.name].follow_up = r.follow_up && by[r.follow_up] ? by[r.follow_up].id : null;
        by[r.name].follow_soft = r.follow_soft && by[r.follow_soft] ? by[r.follow_soft].id : null; });
      D.plan.forEach(function (id, i) { if (raus[id]) addSalad(i, raus[id]); });
      saveD();
    }).catch(function (e) { if (!D.recipes.length) { D = null; throw e; } });
  };
  var later = function (v) { return Promise.resolve(v); };
  api = {
    load: function () {
      return demoInit().then(function () {
        return { recipes: D.recipes.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'de'); }), planRows: D.plan.map(function (id, i) { return { pos: i + 1, recipe_id: id }; }), settings: D.settings };
      });
    },
    saveRecipe: function (r) {
      var copy = JSON.parse(JSON.stringify(r));
      if (copy.id) { var was = D.recipes.filter(function (x) { return x.id === copy.id; })[0]; copy.base = was.base || was.name; copy.own = true; }
      if (!copy.id) { copy.id = 'demo' + Date.now(); D.recipes.push(copy); }
      else D.recipes = D.recipes.map(function (x) { return x.id === copy.id ? copy : x; });
      saveD(); return later(copy);
    },
    resetRecipe: function (id) { D.recipes.forEach(function (x) { if (x.id === id) delete x.own; }); saveD(); return later(); },
    deleteRecipe: function (id) {
      D.recipes = D.recipes.filter(function (x) { return x.id !== id; });
      D.recipes.forEach(function (x) { if (x.follow_up === id) x.follow_up = null; });
      D.plan = D.plan.map(function (p) { return p === id ? null : p; }); saveD(); return later();
    },
    savePlan: function (plan) { D.plan = plan.slice(); saveD(); return later(); },
    saveSettings: function (part) { for (var k in part) D.settings[k] = part[k]; saveD(); return later(); },
    sendProposal: function (kid, days) {
      if (!D.settings.kids_open) return Promise.reject(new Error('nicht freigegeben'));
      D.proposals.push({ id: 'p' + Date.now(), kid: kid, days: days, status: 'offen', created_at: new Date().toISOString() }); saveD(); return later();
    },
    proposals: function () { return later(D.proposals.filter(function (p) { return p.status === 'offen'; })); },
    saveProposals: function (list) { D.proposals = D.proposals.map(function (p) { var n = list.filter(function (x) { return x.id === p.id; })[0]; return n ? Object.assign({}, p, { days: n.days }) : p; }); saveD(); return later(); },
    closeProposals: function (ids) { D.proposals.forEach(function (p) { if (ids.indexOf(p.id) >= 0) p.status = 'erledigt'; }); saveD(); return later(); },
    upload: function (id, blob) {
      return new Promise(function (res) { var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.readAsDataURL(blob); });
    },
    imgUrl: function (p) { return p; },
    session: function () { return later({ demo: true }); }, // ohne Datenbank: kein Code nötig
    signIn: function (pin) { if (pin !== '1234') return Promise.reject(new Error('pin')); ls.set('demo.session', { demo: true }); return later({ demo: true }); },
    signOut: function () { ls.del('demo.session'); return later(); }
  };
}

function load() {
  var timer = setTimeout(function () { if (!S.loaded) $('#view').innerHTML = '<p class="empty"><b>Keine Verbindung</b>Die Daten konnten nicht geladen werden. Bitte Internet prüfen und oben auf Aktualisieren tippen.</p>'; }, 10000);
  return api.load().then(function (d) {
    clearTimeout(timer);
    S.recipes = d.recipes || [];
    S.byId = {}; S.recipes.forEach(function (r) { S.byId[r.id] = r; });
    var st = d.settings || {};
    S.settings = { days: st.days || 7, start_date: st.start_date || null, kids_open: !!st.kids_open, kids: st.kids || [], kid_style: st.kid_style || {} };
    var plan = []; for (var i = 0; i < S.settings.days; i++) plan.push(null);
    (d.planRows || []).forEach(function (row) { if (row.pos >= 1 && row.pos <= plan.length) plan[row.pos - 1] = S.byId[row.recipe_id] ? row.recipe_id : null; });
    S.plan = plan;
    S.loaded = true;
    if (S.who === 'eltern' && S.session) return api.proposals().then(function (p) { S.proposals = p || []; }).catch(function () { S.proposals = []; });
  }).then(render).catch(function (e) { clearTimeout(timer); console.error(e); $('#view').innerHTML = '<p class="empty"><b>Keine Verbindung</b>Die Daten konnten nicht geladen werden. Bitte oben auf Aktualisieren tippen.</p>'; });
}

/* ---------- Ketten (Resteessen) ---------- */
function enforceChains(plan) {
  for (var i = 0; i < plan.length - 1; i++) { var r = rec(plan[i]), n = nextCook(plan, i); if (r && r.follow_up && S.byId[r.follow_up] && n < plan.length) plan[n] = r.follow_up; }
  return plan;
}
/* Tage ohne Kochen (kind "Frei": Essen gehen, Nicht kochen) werden bei Resteessen übersprungen */
function isFrei(id) { var r = rec(id); return !!r && r.kind === 'Frei'; }
function nextCook(plan, i) { do i++; while (i < plan.length && isFrei(plan[i])); return i; }
function prevCook(plan, i) { do i--; while (i >= 0 && isFrei(plan[i])); return i; }
function lockedBy(plan, i) { var v = prevCook(plan, i), r = v >= 0 ? rec(plan[v]) : null; return r && r.follow_up && plan[i] === r.follow_up ? v : -1; }
/* Freiwilliges Folgeessen: wird nur auf einen leeren nächsten Tag gesetzt und lässt sich frei ändern */
function softFrom(plan, i) { var r = rec(plan[prevCook(plan, i)]); return !!(r && r.follow_soft && plan[i] === r.follow_soft); }
function pickDay(i, id) {
  if (isFrei(id)) return setFrei(i, id);
  var p = S.plan.slice(), r = rec(id), soft = r && rec(r.follow_soft); p[i] = id;
  var add = soft && i + 1 < p.length && !p[i + 1] && p.indexOf(soft.id) < 0; if (add) p[i + 1] = soft.id;
  if (!id) setSalads(i, []);
  savePlan(p);
  if (add) toastUndo('Tag ' + (i + 2) + ': ' + soft.name + ' aus den restlichen Kartoffeln', function () { p = S.plan.slice(); if (p[i + 1] === soft.id) p[i + 1] = null; savePlan(p); });
}
function blocks(plan) {
  var out = [], i = 0;
  while (i < plan.length) { var j = i, n; while ((n = nextCook(plan, j)) < plan.length && lockedBy(plan, n) === j) j = n; out.push(plan.slice(i, j + 1)); i = j + 1; }
  return out;
}
/* Tag ohne Kochen: Geplantes rückt nach hinten bis zum nächsten leeren Tag, sonst wird die Woche einen Tag länger */
function setFrei(i, id) {
  var order = S.plan.map(function (x, d) { return d; }), name = 'Tag ' + (i + 1) + ': ' + rec(id).name, msg = name;
  if (!S.plan[i] || isFrei(S.plan[i])) order[i] = -1;
  else {
    var e = S.plan.indexOf(null, i);
    if (e < 0 && order.length >= 14) return toast('Kein Platz mehr: Alle 14 Tage sind verplant.');
    if (e >= 0) order.splice(e, 1);
    order.splice(i, 0, -1);
    msg = name + '. ' + (e < 0 ? 'Der Rest rückt nach hinten, die Woche hat jetzt ' + order.length + ' Tage.' : 'Der Rest rückt nach hinten.');
  }
  reorder(order, i, id, msg);
}
/* Doch kochen: der freie Tag fällt weg, alles rückt wieder auf */
function dropFrei(i) {
  var order = S.plan.map(function (x, d) { return d; }); order.splice(i, 1); order.push(-1);
  reorder(order, -1, null, 'Tag ' + (i + 1) + ': wieder zum Kochen');
}
/* order[neuer Tag] = alter Tag oder -1 (leer); Salat, Nachtisch und Vorschläge wandern mit */
function reorder(order, at, id, msg) {
  var before = { plan: S.plan.slice(), des: desserts(), sal: salads(), props: S.proposals };
  function list(l) { return order.map(function (f) { return f < 0 ? null : l[f] || null; }); }
  function map(m) { var o = {}; order.forEach(function (f, to) { if (f >= 0 && m[f]) o[to] = m[f]; }); return o; }
  function apply(plan, des, sal, props) {
    ls.set('desserts', des); ls.set('salate', sal); S.choice = null; S.proposals = props;
    if (props.length) api.saveProposals(props).catch(fail);
    if (plan.length === S.settings.days) return savePlan(plan);
    S.settings.days = plan.length;
    api.saveSettings({ days: plan.length }).then(function () { return savePlan(plan); }).catch(fail);
  }
  var plan = list(S.plan); if (at >= 0) plan[at] = id;
  apply(plan, map(before.des), map(before.sal), before.props.map(function (p) { return Object.assign({}, p, { days: list(p.days || []) }); }));
  toastUndo(msg, function () { apply(before.plan, before.des, before.sal, before.props); });
}
function moveBlock(plan, dayIndex, dir) {
  var bl = blocks(plan), pos = 0, bi = -1;
  for (var k = 0; k < bl.length; k++) { if (dayIndex >= pos && dayIndex < pos + bl[k].length) { bi = k; break; } pos += bl[k].length; }
  var to = bi + dir; if (bi < 0 || to < 0 || to >= bl.length) return plan;
  var t = bl[bi]; bl[bi] = bl[to]; bl[to] = t;
  return enforceChains([].concat.apply([], bl));
}

// Tag verschieben: der Salat gehört zum Gericht und wandert mit
function moveDay(i, dir) {
  var pos = 0, bl = blocks(S.plan).map(function (b) { return b.map(function () { return pos++; }); }), bi = -1, old = salads(), neu = {};
  bl.forEach(function (b, k) { if (b.indexOf(i) >= 0) bi = k; });
  if (bi < 0 || !bl[bi + dir]) return;
  var plan = moveBlock(S.plan.slice(), i, dir), t = bl[bi]; bl[bi] = bl[bi + dir]; bl[bi + dir] = t;
  [].concat.apply([], bl).forEach(function (from, to) { if (old[from]) neu[to] = old[from]; });
  ls.set('salate', neu); savePlan(plan);
}

/* ---------- Mitesser: Rezepte gelten für 2 Erwachsene und 4 Kinder, ein Kind isst etwa 0,6 Portionen ---------- */
var NORMAL = { a: 2, k: 4 };
function guests() { var g = ls.get('mitesser', null); return g && g.a + g.k > 0 ? g : NORMAL; }
function portions(g) { return g.a + g.k * 0.6; }
function factor() { return portions(guests()) / portions(NORMAL); }
function guestText(g) { return [g.a ? g.a + (g.a === 1 ? ' Erwachsener' : ' Erwachsene') : '', g.k ? g.k + (g.k === 1 ? ' Kind' : ' Kinder') : ''].filter(Boolean).join(', '); }
// Runde Mengen; beim Einkaufen immer aufrunden, damit es reicht
function roundAmt(n, unit, buy) {
  var step = unit === 'g' || unit === 'ml' ? (n >= 100 ? 10 : 5) : unit === 'kg' || unit === 'l' ? 0.1 : unit === 'EL' || unit === 'TL' || !buy ? 0.5 : 1;
  var q = n / step, r = buy ? Math.ceil(q - 1e-6) : Math.max(1, Math.round(q));
  return Math.round(r * step * 100) / 100;
}
function scaled(it) { var f = factor(); return it.amount == null || it.amount === '' || f === 1 ? it : Object.assign({}, it, { amount: roundAmt(it.amount * f, it.unit) }); }

/* ---------- Eigene Fotos: liegen in der Datenbank des Browsers (IndexedDB), nur auf diesem Gerät ---------- */
var FOTOS = {}, FOTO_TAG = {}; // FOTO_TAG: an welchem Tag das Foto gemacht wurde
function fotoDb(mode, fn) {
  return new Promise(function (res, rej) {
    if (!window.indexedDB) return rej(new Error('indexedDB'));
    var o = indexedDB.open('essensplan', 1);
    o.onupgradeneeded = function () { o.result.createObjectStore('fotos'); };
    o.onerror = function () { rej(o.error); };
    o.onsuccess = function () {
      var db = o.result, t = db.transaction('fotos', mode), out = fn(t.objectStore('fotos'));
      t.oncomplete = function () { db.close(); res(out); };
      t.onerror = t.onabort = function () { db.close(); rej(t.error); };
    };
  });
}
function loadFotos() {
  return fotoDb('readwrite', function (st) {
    st.openCursor().onsuccess = function (e) { var c = e.target.result; if (!c) return; FOTOS[c.key] = URL.createObjectURL(new Blob([c.value.data], { type: 'image/jpeg' }));
      if (!c.value.day) c.update({ data: c.value.data, day: todayStr() }); // Fotos von vor dieser Version
      FOTO_TAG[c.key] = c.value.day || todayStr(); c.continue(); };
  }).catch(function (e) { console.error(e); });
}
function saveFoto(r, blob) {
  if (LIVE) {
    return (blob ? api.upload(r.id, blob) : Promise.resolve(null)).then(function (path) { r.image_path = path; r.image_credit = null; return api.saveRecipe(r); });
  }
  return (blob ? new Response(blob).arrayBuffer() : Promise.resolve(null)).then(function (data) {
    return fotoDb('readwrite', function (st) { if (data) st.put({ data: data, day: todayStr() }, r.id); else st.delete(r.id); });
  }).then(function () {
    if (FOTOS[r.id]) URL.revokeObjectURL(FOTOS[r.id]);
    if (blob) { FOTOS[r.id] = URL.createObjectURL(blob); FOTO_TAG[r.id] = todayStr(); } else { delete FOTOS[r.id]; delete FOTO_TAG[r.id]; }
  });
}
function fotoOf(r) { return r ? FOTOS[r.id] || (r.image_path ? api.imgUrl(r.image_path) : '') : ''; }
/* Knöpfe nur ohne Foto oder am Tag der Aufnahme; über die Einstellungen für heute wieder einblendbar */
function fotoOffen(r) { return !fotoOf(r) || !FOTO_TAG[r.id] || FOTO_TAG[r.id] === todayStr() || ls.get('fotozeigen', '') === todayStr(); }
function fotoBtns(r) {
  if (!fotoOffen(r)) return '';
  return '<label class="btn ghost sm filebtn">' + (fotoOf(r) ? 'Foto ändern' : 'Foto machen') + '<input type="file" accept="image/*" data-foto="' + esc(r.id) + '" aria-label="Foto für ' + esc(r.name) + '"></label>' +
    (fotoOf(r) ? '<button class="btn ghost sm" type="button" data-nofoto="' + esc(r.id) + '">Foto entfernen</button>' : '');
}
/* Foto-Knöpfe in einem offenen Fenster; again zeichnet das Fenster neu */
function bindFoto(again) {
  var inp = $('#sheet [data-foto]'), del = $('#sheet [data-nofoto]');
  if (inp) inp.onchange = function () {
    var f = inp.files && inp.files[0], r = rec(inp.dataset.foto); if (!f || !r) return;
    inp.parentNode.classList.add('busy');
    resize(f, 1200).then(function (b) { return saveFoto(r, b); }).then(function () { render(); again(); toast('Foto gespeichert'); })
      .catch(function (e) { console.error(e); inp.parentNode.classList.remove('busy'); inp.value = ''; toast('Das Foto konnte nicht gespeichert werden.'); });
  };
  if (del) del.onclick = function (e) {
    e.stopPropagation(); var r = rec(del.dataset.nofoto);
    ask('Foto von „' + r.name + '“ entfernen?', 'Entfernen').then(function (ok) { if (!ok) return again(); saveFoto(r, null).then(function () { render(); again(); }).catch(fail); });
  };
}

/* ---------- Bausteine ---------- */
var FREI_BILD = {
  'Essen gehen': '<path d="M26 58h68v38H26z" fill="#fff"/><path d="M56 68h14v28H56z" fill="#d9467f"/><circle cx="67" cy="83" r="1.6" fill="#fff"/><path d="M33 68h16v14H33zM77 68h11v14H77z" fill="#a9d6ff"/><path d="M28 34h64l8 20H20z" fill="#ff9dbb"/><path d="M41 34h13l-2 20H36zM66 34h13l5 20H68z" fill="#fff"/><path d="M20 54h16a8 8 0 0 1-16 0zM52 54h16a8 8 0 0 1-16 0zM84 54h16a8 8 0 0 1-16 0z" fill="#ff9dbb"/><path d="M36 54h16a8 8 0 0 1-16 0zM68 54h16a8 8 0 0 1-16 0z" fill="#fff"/><path d="M20 96h80" stroke="#8a5a3c" stroke-width="3" stroke-linecap="round"/>',
  'Nicht kochen': '<path d="M30 62h60v22a12 12 0 0 1-12 12H42a12 12 0 0 1-12-12z" fill="#fff"/><path d="M30 70h-8M90 70h8" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M26 60h68" stroke="#d9467f" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="54" r="4" fill="#d9467f"/><path d="M45 76q4 4 8 0M67 76q4 4 8 0" fill="none" stroke="#3b2a40" stroke-width="2.4" stroke-linecap="round"/><path d="M57 85q3 2 6 0" fill="none" stroke="#3b2a40" stroke-width="2" stroke-linecap="round"/><path d="M72 36h9l-9 10h9M87 20h11L87 32h11" fill="none" stroke="#8a6fc0" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'
};
function picHtml(r, withCredit) {
  if (r && r.kind === 'Frei') return '<div class="pic"><div class="ph" style="background:' + (r.name === 'Essen gehen' ? '#fff1bf' : '#e9ddff') + '"><svg viewBox="0 0 120 120" aria-hidden="true">' + (FREI_BILD[r.name] || '') + '</svg></div></div>';
  var src = fotoOf(r);
  if (src) {
    return '<div class="pic"><img src="' + esc(src) + '" alt="" loading="lazy">' + (withCredit && r.image_credit ? '<span class="credit">' + esc(r.image_credit) + '</span>' : '') + '</div>';
  }
  return '<div class="pic"><div class="ph" style="background:' + hue(r ? r.name : '') + '"><svg viewBox="0 0 120 120"><use href="#plate" xlink:href="#plate"/></svg></div></div>';
}
function amountText(it) { return it.amount == null || it.amount === '' ? '' : fmtNum(+it.amount) + (it.unit ? ' ' + unitText(it.unit, +it.amount) : ''); }
/* Rezept ändern oder bestätigen; bestätigt = Knöpfe weg */
function rzOffen(r) { return !ls.get('rezeptok', {})[r.id] || ls.get('fotozeigen', '') === todayStr(); }
function rzHtml(r) {
  if (!rzOffen(r)) return '';
  return '<div class="rz"><button class="btn sm eaten" type="button" data-rz="ok">✓ Rezept passt</button><button class="btn sm" type="button" data-rz="edit">Rezept ändern</button></div>';
}
function rzClick(e, r, again) {
  var b = e.target.closest('[data-rz]'); if (!b) return false;
  $('#sheet').onclick = null;
  if (b.dataset.rz === 'edit') { closeSheet(); editRecipe(r.id, again); return true; }
  var m = ls.get('rezeptok', {}); m[r.id] = 1; ls.set('rezeptok', m); again();
  toastUndo('Rezept bestätigt', function () { var n = ls.get('rezeptok', {}); delete n[r.id]; ls.set('rezeptok', n); if (!$('#modal').hidden) again(); });
  return true;
}
function backHtml(r) {
  var lis = (r.ingredients || []).map(function (it) {
    return '<li class="' + (it.cat === 'Reste' ? 'rest' : '') + '"><span class="amt">' + esc(amountText(scaled(it))) + '</span><span>' + esc(it.name) + '</span></li>';
  }).join('');
  var fu = rec(r.follow_up), other = factor() !== 1;
  return '<h3>' + esc(r.name) + '</h3>' + rzHtml(r) + '<h4>Zutaten für ' + esc(guestText(guests())) + '</h4><ul>' + (lis || '<li>Noch keine Zutaten eingetragen.</li>') + '</ul>' +
    '<h4>Zubereitung</h4>' + (other ? '<p class="hint">Mengen im Text unten (z. B. Wasser) gelten für ' + guestText(NORMAL) + '. Nimm davon das ' + fmtNum(Math.round(factor() * 10) / 10) + '-Fache.</p>' : '') + '<div class="steps">' + (esc(r.steps) || 'Noch keine Zubereitung eingetragen.') + '</div>' +
    (fu ? '<p class="hint">Am nächsten Tag gibt es daraus: <b>' + esc(fu.name) + '</b></p>' : '') +
    (rec(r.follow_soft) ? '<p class="hint">Passt gut für den nächsten Tag: <b>' + esc(rec(r.follow_soft).name) + '</b></p>' : '') +
    '<p class="hint">Antippen zum Umdrehen.</p>';
}
function openSheet(html) { $('#sheet').innerHTML = html; $('#modal').hidden = false; document.body.style.overflow = 'hidden'; }
function closeSheet() { $('#sheet').className = 'sheet'; $('#modal').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; }
function ask(text, okLabel) {
  return new Promise(function (res) {
    openSheet('<h2>' + esc(text) + '</h2><div class="bar"><button class="btn" type="button" data-a="no">Abbrechen</button><button class="btn main" type="button" data-a="yes">' + esc(okLabel) + '</button></div>');
    $('#sheet').onclick = function (e) { var b = e.target.closest('[data-a]'); if (!b) return; $('#sheet').onclick = null; closeSheet(); res(b.dataset.a === 'yes'); };
  });
}

/* Kategorien: ein Rezept kann mehrere haben ("tags" in rezepte.json) */
var TAGS = ['Suppe', 'Nudeln', 'Reis', 'Kartoffeln', 'Hähnchen', 'Hackfleisch', 'Fleisch', 'Fisch', 'Fufu', 'Ofengericht', 'Vegetarisch', 'Süßes', 'Gemüse', 'Salat', 'Schnell', 'Resteessen'];

/* Knöpfe für Tage ohne Kochen */
function freiBtns(current) {
  var l = S.recipes.filter(function (r) { return r.kind === 'Frei' && r.id !== current; });
  return l.length ? '<div class="freirow">' + l.map(function (r) { return '<button class="freibtn" type="button" data-id="' + esc(r.id) + '">' + picHtml(r) + '<b>' + esc(r.name) + '</b></button>'; }).join('') + '</div>' : '';
}

/* Auswahl eines Gerichts (Eltern und Kinder) */
function pickRecipe(title, current, cb, kind, skip) {
  var q = '', on = [];
  function found() {
    return S.recipes.filter(function (r) {
      return (r.kind || '') === (kind || '') && (skip || []).indexOf(r.id) < 0 && (!q || r.name.toLowerCase().indexOf(q) >= 0) && on.every(function (t) { return (r.tags || []).indexOf(t) >= 0; });
    });
  }
  // Nur Kategorien zeigen, die noch zu einem Treffer führen
  function chips() {
    var has = {}; on.forEach(function (t) { has[t] = 1; });
    found().forEach(function (r) { (r.tags || []).forEach(function (t) { has[t] = 1; }); });
    var all = TAGS.concat(Object.keys(has).filter(function (t) { return TAGS.indexOf(t) < 0; })).filter(function (t) { return has[t]; });
    if (!all.length) return '';
    return '<button type="button" class="chip' + (on.length ? '' : ' on') + '" data-tag="" aria-pressed="' + !on.length + '">Alle</button>' + all.map(function (t) {
      var sel = on.indexOf(t) >= 0;
      return '<button type="button" class="chip' + (sel ? ' on' : '') + '" data-tag="' + esc(t) + '" aria-pressed="' + sel + '">' + esc(t) + '</button>';
    }).join('');
  }
  function redraw() { $('#pchips').innerHTML = chips(); $('#pgrid').innerHTML = grid(); }
  function grid() {
    var list = found();
    return list.map(function (r) {
      var fu = rec(r.follow_up);
      return '<button type="button" class="tile' + (r.id === current ? ' sel' : '') + '" data-id="' + esc(r.id) + '">' + picHtml(r) + '<b>' + esc(r.name) + '</b>' + (fu ? '<small>Am Tag danach: ' + esc(fu.name) + '</small>' : '<small></small>') + '</button>';
    }).join('') || '<p class="empty">Kein Gericht gefunden.</p>';
  }
  openSheet('<h2>' + esc(title) + '</h2><input class="search" type="search" placeholder="Suchen …" aria-label="Gericht suchen">' + (kind || S.who !== 'eltern' ? '' : freiBtns(current)) + '<div class="chips" id="pchips">' + chips() + '</div><div class="tiles" id="pgrid">' + grid() + '</div>' +
    '<div class="bar">' + (current ? '<button class="btn ghost left" type="button" data-a="none">' + (kind ? 'Kein ' + kind : 'Tag leeren') + '</button>' : '') + '<button class="btn" type="button" data-a="close">Abbrechen</button></div>');
  var sheet = $('#sheet');
  sheet.querySelector('.search').oninput = function (e) { q = e.target.value.trim().toLowerCase(); redraw(); };
  sheet.onclick = function (e) {
    var c = e.target.closest('[data-tag]');
    if (c) { var n = c.dataset.tag, at = on.indexOf(n); if (!n) on = []; else if (at >= 0) on.splice(at, 1); else on.push(n); redraw(); return; }
    var t = e.target.closest('[data-id],[data-a]'); if (!t) return;
    if (t.dataset.a === 'close') { closeSheet(); return; }
    sheet.onclick = null; closeSheet(); cb(t.dataset.a === 'none' ? null : t.dataset.id);
  };
}

/* ---------- Ansichten ---------- */
function render() {
  var who = S.who;
  $('#demo').hidden = LIVE;
  var whoBtn = $('#who');
  whoBtn.hidden = !who; whoBtn.textContent = who === 'eltern' ? 'Eltern' : (who || '');
  var parent = who === 'eltern' && S.session;
  setKidTheme(who && who !== 'eltern' && S.settings.kids.indexOf(who) >= 0 ? who : null);
  $('#tabs').hidden = !parent; $('#settings').hidden = !parent;
  if (!S.loaded) return;
  if (!who) return renderWho();
  if (who === 'eltern') return S.session ? renderParent() : renderLogin();
  if (S.settings.kids.indexOf(who) < 0 && S.settings.kids.length) { S.who = null; ls.del('who'); return renderWho(); }
  renderKid();
}

function renderWho() {
  var kids = S.settings.kids;
  $('#view').innerHTML = '<h2 class="hello">Wer bist du?</h2>' +
    '<div class="whos">' + kids.map(function (k) { return '<button type="button" data-who="' + esc(k) + '" style="background:' + esc(kidStyle(k).color) + '">' + avatar(k) + '<span>' + esc(k) + '</span></button>'; }).join('') +
    '<button type="button" class="par" data-who="eltern">Eltern</button></div>' +
    (kids.length ? '' : '<p class="note">Die Namen der Kinder legen die Eltern unter „Kinder“ an.</p>');
}

function renderLogin() {
  S.pin = '';
  var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];
  $('#view').innerHTML = '<div class="login panel"><h3>Eltern-Code</h3><p class="note">Bitte den 4-stelligen Code eingeben.' + (LIVE ? '' : ' (Demo: 1234)') + '</p>' +
    '<div class="dots" id="dots">' + '<i></i><i></i><i></i><i></i></div><p class="err" id="lerr"></p>' +
    '<div class="pad">' + keys.map(function (k) { return k ? '<button type="button" data-pin="' + k + '"' + (k === '⌫' ? ' aria-label="Löschen"' : '') + '>' + k + '</button>' : '<span></span>'; }).join('') + '</div>' +
    '<div class="row" style="justify-content:center"><button class="btn ghost" type="button" data-who="">Zurück</button></div></div>';
}
function pinKey(k) {
  if (S.pinBusy) return;
  S.pin = k === '⌫' ? S.pin.slice(0, -1) : (S.pin + k).slice(0, 4);
  $('#lerr').textContent = '';
  var dots = document.querySelectorAll('#dots i');
  for (var i = 0; i < dots.length; i++) dots[i].classList.toggle('on', i < S.pin.length);
  if (S.pin.length < 4) return;
  S.pinBusy = true;
  api.signIn(S.pin).then(function (s) { S.pinBusy = false; S.session = s; return load(); })
    .catch(function () { S.pinBusy = false; S.pin = ''; renderLogin(); $('#lerr').textContent = 'Falscher Code.'; $('#dots').classList.add('shake'); });
}

function setTab(t) { S.tab = t; ls.set('tab', t); window.scrollTo(0, 0); render(); }

function renderParent() {
  if (['woche', 'einkauf', 'kinder'].indexOf(S.tab) < 0) S.tab = 'woche';
  var tabs = document.querySelectorAll('#tabs button');
  for (var i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].dataset.tab === S.tab);
  var open = latestProposals().length;
  $('#badge').hidden = !open; $('#badge').textContent = open;
  if (S.tab === 'einkauf') return renderShop();
  if (S.tab === 'kinder') return renderKids();
  renderWeek();
}

function renderWeek() {
  var st = S.settings;
  var html = '<div class="whead"><h2>Diese Woche</h2>' +
    '<div class="stepper sm"><button type="button" data-act="days-" aria-label="Einen Tag weniger">−</button><span>' + st.days + ' Tage</span><button type="button" data-act="days+" aria-label="Einen Tag mehr">+</button></div>' +
    '<button class="btn sm" type="button" data-act="newweek">Neue Woche</button></div><div class="wgrid">';
  S.plan.forEach(function (id, i) {
    var r = rec(id), lock = lockedBy(S.plan, i);
    var de = dessertOf(i), sa = saladsOf(i), tag = '<span class="wtag">Tag ' + (i + 1) + '</span>' + (lock >= 0 || softFrom(S.plan, i) ? '<span class="wrest">Reste</span>' : '');
    if (r) html += '<button type="button" class="wtile" data-open="' + i + '">' + '<span class="wpic">' + picHtml(r) + desDot(de) + salDot(sa) + '</span>' + tag + '<b>' + esc(r.name) + '</b></button>';
    else html += '<button type="button" class="wtile empty" data-act="pick" data-i="' + i + '"><span class="wplus">+</span>' + tag + '<b>Gericht wählen</b></button>';
  });
  var g = guests();
  $('#view').innerHTML = html + '</div>' + (factor() !== 1 || g.a !== NORMAL.a ? '<p class="note guestnote">Gerechnet für ' + esc(guestText(g)) + ' <button class="btn ghost sm" type="button" data-act="settings">Ändern</button></p>' : '');
}
/* Kleiner Kreis im Bild, wenn es an dem Tag Nachtisch gibt */
function desDot(de) {
  if (!de) return ''; var src = fotoOf(de);
  return '<span class="desdot" title="' + esc(de.name) + '">' + (src ? '<img src="' + esc(src) + '" alt="Nachtisch: ' + esc(de.name) + '">' : '<svg viewBox="0 0 40 40" role="img" aria-label="Nachtisch: ' + esc(de.name) + '"><path d="M8 20h24l-3 9a4 4 0 0 1-4 3H15a4 4 0 0 1-4-3z" fill="#a9d6ff"/><path d="M8 20a6 6 0 0 1 5-8 8 8 0 0 1 14 0 6 6 0 0 1 5 8z" fill="#fff1bf"/><circle cx="20" cy="8" r="3.4" fill="#d9467f"/><path d="M15 16l2 1M23 15l2 1M19 18l2-1" stroke="#8a5a3c" stroke-width="2" stroke-linecap="round"/></svg>') + '</span>';
}

/* Links im Bild: Gemüse und Salat als Beilage, höchstens zwei Kreise */
function salDot(list) {
  if (!list.length) return '';
  var more = list.length > 2, rest = list.slice(1).map(function (x) { return x.name; }).join(', ');
  return '<span class="saldots">' + list.slice(0, more ? 1 : 2).map(salDot1).join('') + (more ? '<span class="desdot saldot more" title="' + esc(rest) + '" aria-label="' + esc(rest) + '">+' + (list.length - 1) + '</span>' : '') + '</span>';
}
function salDot1(sa) {
  var src = fotoOf(sa), gem = (sa.tags || []).indexOf('Gemüse') >= 0, label = (gem ? 'Gemüse: ' : 'Salat: ') + esc(sa.name);
  if (!src && gem) return '<span class="desdot saldot" title="' + esc(sa.name) + '"><svg viewBox="0 0 40 40" role="img" aria-label="' + label + '"><path d="M16 21h8l-1 6 1 7h-8l1-7z" fill="#a8d98a"/><path d="M17 27l-5-6M23 27l5-6" stroke="#a8d98a" stroke-width="3.5" stroke-linecap="round"/><circle cx="11" cy="18" r="6" fill="#5fae5c"/><circle cx="29" cy="18" r="6" fill="#5fae5c"/><circle cx="20" cy="13" r="8" fill="#74c270"/><circle cx="20" cy="20" r="4.5" fill="#5fae5c"/><path d="M16 11q2-2 4-1M22 15q2-1 3 0" fill="none" stroke="#a8e0a2" stroke-width="1.6" stroke-linecap="round"/></svg></span>';
  return '<span class="desdot saldot" title="' + esc(sa.name) + '">' + (src ? '<img src="' + esc(src) + '" alt="' + label + '">' : '<svg viewBox="0 0 40 40" role="img" aria-label="' + label + '"><path d="M7 21c-2-6 3-10 7-8 1-6 10-7 12-1 5-2 9 3 7 9z" fill="#8fd08a"/><path d="M14 13c1 3 2 5 2 8M26 12c-1 3-2 6-2 9" fill="none" stroke="#5fae5c" stroke-width="1.6" stroke-linecap="round"/><circle cx="20" cy="17" r="3.6" fill="#ff8f7a"/><path d="M27 21l4-7 2.5 1.5-3 5.5z" fill="#ffab4a"/><path d="M5 20h30a15 13 0 0 1-9 13H14A15 13 0 0 1 5 20z" fill="#ffd9e6"/></svg>') + '</span>';
}

/* Große Karte: Antippen dreht um */
function openDay(i, back) {
  var r = rec(S.plan[i]); if (!r) return;
  if (isFrei(r.id)) return openFrei(i);
  var st = S.settings, lock = lockedBy(S.plan, i), de = dessertOf(i), sa = saladsOf(i);
  var html = '<div class="dayhead"><span class="daynum">Tag ' + (i + 1) + '</span><span class="date">' + esc(dayLabel(st.start_date, i)) + '</span>' +
    (lock >= 0 ? '<span class="chain">Reste von Tag ' + (lock + 1) + '</span>' : '') + '</div>' +
    '<div class="card big' + (back ? ' flipped' : '') + '" data-bigflip><div class="inner">' +
    '<div class="face front" role="button" tabindex="0" aria-label="' + esc(r.name) + ': Rezept zeigen">' + '<span class="wpic">' + picHtml(r, true) + desDot(de) + salDot(sa) + '</span><div class="fname">' + esc(r.name) + '<small>Rezept ↻</small></div></div>' +
    '<div class="face back">' + backHtml(r) + '</div></div></div>' +
    '<div class="desrow"><button class="btn sm eaten" type="button" data-a="eaten">✓ Bereits gegessen</button>' + sa.map(function (x) { return '<button class="btn sm" type="button" data-a="salshow" data-sal="' + esc(x.id) + '">' + esc(x.name) + '</button>'; }).join('') + '<button class="btn ghost sm" type="button" data-a="salpick">+ Gemüse / Salat</button>' + (de ? '<button class="btn sm" type="button" data-a="desshow">' + esc(de.name) + '</button><button class="btn ghost sm" type="button" data-a="despick">Nachtisch ändern</button>' : '<button class="btn ghost sm" type="button" data-a="despick">+ Nachtisch dazu</button>') +
    '<button class="btn ghost sm" type="button" data-a="frei">Nicht kochen</button>' + fotoBtns(r) + '</div><div class="bar">';
  if (lock >= 0) html += '<span class="note left">Wird automatisch mit Tag ' + (lock + 1) + ' geplant.</span>';
  else html += '<button class="btn sm left" type="button" data-a="pick">Anderes Gericht</button>' +
    '<button class="btn sm" type="button" data-a="up" aria-label="Einen Tag früher"' + (i === 0 ? ' disabled' : '') + '>▲</button>' +
    '<button class="btn sm" type="button" data-a="down" aria-label="Einen Tag später">▼</button>';
  html += '<button class="btn sm main" type="button" data-a="close">Schließen</button></div>';
  openSheet(html);
  $('#sheet').classList.add('daysheet');
  bindFoto(function () { openDay(i); });
  $('#sheet').onclick = function (e) {
    if (rzClick(e, r, function () { openDay(i, true); })) return;
    var c = e.target.closest('[data-bigflip]'); if (c) { c.classList.toggle('flipped'); return; }
    var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    var a = b.dataset.a; $('#sheet').onclick = null; closeSheet();
    if (a === 'pick') pickRecipe('Tag ' + (i + 1) + ': Gericht wählen', S.plan[i], function (id) { pickDay(i, id); });
    else if (a === 'despick') pickRecipe('Nachtisch für Tag ' + (i + 1), de ? de.id : null, function (id) { setDessert(i, id); }, 'Nachtisch');
    else if (a === 'salpick') pickRecipe('Gemüse oder Salat für Tag ' + (i + 1), null, function (id) { addSalad(i, id); render(); openDay(i); }, 'Salat', sa.map(function (x) { return x.id; }));
    else if (a === 'frei') askFrei(i);
    else if (a === 'eaten') markEaten(i);
    else if (a === 'desshow') openDessert(i, dessertOf);
    else if (a === 'salshow') openDessert(i, function () { return rec(b.dataset.sal); }, true);
    else if (a === 'up' || a === 'down') moveDay(i, a === 'up' ? -1 : 1);
  };
}

/* Heute nicht kochen: Essen gehen oder einfach frei */
function askFrei(i) {
  openSheet('<h2>Tag ' + (i + 1) + ': nicht kochen</h2><p class="note">„' + esc(rec(S.plan[i]).name) + '“ rückt einen Tag nach hinten, es geht nichts verloren.</p>' + freiBtns() + '<div class="bar"><button class="btn" type="button" data-a="close">Abbrechen</button></div>');
  $('#sheet').onclick = function (e) {
    var b = e.target.closest('[data-id],[data-a]'); if (!b) return;
    $('#sheet').onclick = null; closeSheet();
    if (b.dataset.id) setFrei(i, b.dataset.id); else openDay(i);
  };
}
/* Große Karte für einen Tag ohne Kochen */
function openFrei(i) {
  var r = rec(S.plan[i]);
  openSheet('<div class="dayhead"><span class="daynum">Tag ' + (i + 1) + '</span><span class="date">' + esc(dayLabel(S.settings.start_date, i)) + '</span></div>' +
    '<div class="freicard">' + picHtml(r) + '<b>' + esc(r.name) + '</b></div>' +
    '<div class="desrow"><button class="btn sm eaten" type="button" data-a="eaten">✓ Tag ist vorbei</button><button class="btn sm" type="button" data-a="doch">Doch kochen</button></div><div class="bar">' +
    '<button class="btn sm left" type="button" data-a="pick">Ändern</button>' +
    '<button class="btn sm" type="button" data-a="up" aria-label="Einen Tag früher"' + (i === 0 ? ' disabled' : '') + '>▲</button><button class="btn sm" type="button" data-a="down" aria-label="Einen Tag später">▼</button>' +
    '<button class="btn sm main" type="button" data-a="close">Schließen</button></div>');
  $('#sheet').onclick = function (e) {
    var b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
    var a = b.dataset.a; $('#sheet').onclick = null; closeSheet();
    if (a === 'eaten') markEaten(i);
    else if (a === 'doch') dropFrei(i);
    else if (a === 'pick') pickRecipe('Tag ' + (i + 1) + ': Gericht wählen', r.id, function (id) { pickDay(i, id); });
    else if (a === 'up' || a === 'down') moveDay(i, a === 'up' ? -1 : 1);
  };
}

/* Nachtisch oder Beilage ansehen (of liefert das Rezept, sal: Gemüse/Salat, lässt sich hier entfernen) */
function openDessert(i, of, sal) {
  var de = of(i); if (!de) return openDay(i);
  openSheet('<div class="desview">' + (fotoOf(de) ? '<div class="desfoto">' + picHtml(de) + '</div>' : '') + backHtml(de).replace('<p class="hint">Antippen zum Umdrehen.</p>', '') + '</div><div class="desrow">' + fotoBtns(de) + '</div><div class="bar">' + (sal ? '<button class="btn ghost sm left" type="button" data-a="salrm">Weglassen</button>' : '') + '<button class="btn sm main" type="button" data-a="close">Schließen</button></div>');
  bindFoto(function () { openDessert(i, of, sal); });
  $('#sheet').onclick = function (e) {
    if (rzClick(e, de, function () { openDessert(i, of, sal); })) return;
    var b = e.target.closest('[data-a]'); if (!b) return;
    $('#sheet').onclick = null; closeSheet(); if (b.dataset.a === 'salrm') { removeSalad(i, de.id); render(); } openDay(i);
  };
}

function savePlan(plan) {
  S.plan = enforceChains(plan); render();
  return api.savePlan(S.plan).catch(fail);
}

/* Bereits gegessen: Karte weg, alles rückt auf, hinten wird ein Tag frei */
function markEaten(i) {
  var from = i, lk; while ((lk = lockedBy(S.plan, from)) >= 0) from = lk; // Reste gibt es nur, wenn das Gericht davor auch gegessen ist
  var n = i - from + 1, gone = [], oldKey = checkKey(), oldStart = S.settings.start_date;
  for (var k = from; k <= i; k++) gone.push(k);
  var names = gone.filter(function (g) { return !isFrei(S.plan[g]); }).map(function (g) { return rec(S.plan[g]).name; });
  var before = { plan: S.plan.slice(), des: desserts(), sal: salads(), checked: ls.get(oldKey, {}), props: S.proposals };

  // Verbrauchte Mengen von den Haken abziehen, sonst gilt Gegessenes beim nächsten Mal noch als gekauft
  var left = {}, ch = JSON.parse(JSON.stringify(before.checked));
  shoppingList(S.plan.map(function (id, d) { return gone.indexOf(d) < 0; })).forEach(function (x) { left[x.key] = x; });
  shoppingList().forEach(function (x) {
    if (ch[x.key] == null) return;
    if (x.amt != null) ch[x.key] = Math.round((ch[x.key] - x.amt + (left[x.key] ? left[x.key].amt : 0)) * 1000) / 1000;
    if (x.amt == null ? !left[x.key] : ch[x.key] <= 0) delete ch[x.key];
  });

  function shift(list) { var l = list.slice(); l.splice(from, n); for (var m = 0; m < n; m++) l.push(null); return l; }
  function shiftMap(m) { var o = {}; Object.keys(m).forEach(function (d) { d = +d; if (d < from) o[d] = m[d]; else if (d > i) o[d - n] = m[d]; }); return o; }
  // Tag 1 ist jetzt der nächste Tag, aber nie in der Vergangenheit und höchstens morgen
  var start = oldStart;
  if (oldStart) { var q = oldStart.split('-'), nd = new Date(+q[0], +q[1] - 1, +q[2] + n); start = dateStr(nd); if (start < todayStr()) start = todayStr(); if (start > todayStr(1)) start = oldStart > todayStr(1) ? oldStart : todayStr(1); }

  function apply(plan, desMap, salMap, checked, date, props) {
    ls.del(checkKey()); S.settings.start_date = date; ls.set(checkKey(), checked); ls.set('desserts', desMap); ls.set('salate', salMap);
    S.choice = null; S.proposals = props;
    savePlan(plan); api.saveSettings({ start_date: date }).catch(fail);
    if (props.length) api.saveProposals(props).catch(fail);
  }
  apply(shift(S.plan), shiftMap(before.des), shiftMap(before.sal), ch, start, before.props.map(function (p) { return Object.assign({}, p, { days: shift(p.days || []) }); }));
  toastUndo(names.length ? names.join(' und ') + ': gegessen!' : 'Tag abgeschlossen, alles rückt auf', function () { apply(before.plan, before.des, before.sal, before.checked, oldStart, before.props); });
}

/* Einkaufsliste (only: optional, welche Tage zählen) */
function shoppingList(only) {
  var map = {}, order = [];
  S.plan.forEach(function (id, i) {
    if (only && !only[i]) return;
    var r = rec(id), de = dessertOf(i);
    [].concat.apply(r ? r.ingredients || [] : [], [de].concat(saladsOf(i)).map(function (x) { return x ? x.ingredients || [] : []; })).forEach(function (it) {
      if (it.cat === 'Reste' || !it.name) return;
      var unit = it.unit || '', amt = it.amount == null || it.amount === '' ? null : +it.amount;
      if (unit === 'kg') { unit = 'g'; amt = amt == null ? null : amt * 1000; }
      if (unit === 'l') { unit = 'ml'; amt = amt == null ? null : amt * 1000; }
      var key = it.name.trim().toLowerCase() + '|' + unit + '|' + (amt == null ? 'x' : 'n');
      if (!map[key]) { map[key] = { key: key, name: it.name.trim(), unit: unit, amt: amt, cat: CATS.indexOf(it.cat) >= 0 ? it.cat : guessCat(it.name), days: [] }; order.push(key); }
      else if (amt != null) map[key].amt += amt;
      if (map[key].days.indexOf(i + 1) < 0) map[key].days.push(i + 1);
    });
  });
  var f = factor();
  return order.map(function (k) { var x = map[k]; if (x.amt != null) x.amt = f === 1 ? Math.round(x.amt * 1000) / 1000 : roundAmt(x.amt * f, x.unit, true); return x; });
}
function qtyText(x) {
  if (x.amt == null) return '';
  if (x.unit === 'g' && x.amt >= 1000) return fmtNum(x.amt / 1000) + ' kg';
  if (x.unit === 'ml' && x.amt >= 1000) return fmtNum(x.amt / 1000) + ' l';
  return fmtNum(x.amt) + (x.unit ? ' ' + unitText(x.unit, x.amt) : '');
}
/* Nachtisch zu einem Tag und Vorrats-Check: nur auf diesem Gerät */
function desserts() { return ls.get('desserts', {}); }
function dessertOf(i) { return rec(desserts()[i]); }
function setDessert(i, id) { var d = desserts(); if (id) d[i] = id; else delete d[i]; ls.set('desserts', d); render(); }
/* Gemüse und Salat zu einem Tag (mehrere möglich, Liste von Ids): auch nur auf diesem Gerät */
function salads() { return ls.get('salate', {}); }
function saladIds(i) { return [].concat(salads()[i] || []); } // früher stand hier nur eine Id
function saladsOf(i) { return saladIds(i).map(rec).filter(Boolean); }
function setSalads(i, ids) { var s = salads(); if (ids.length) s[i] = ids; else delete s[i]; ls.set('salate', s); }
function addSalad(i, id) { var l = saladIds(i); if (l.indexOf(id) < 0) setSalads(i, l.concat([id])); }
function removeSalad(i, id) { setSalads(i, saladIds(i).filter(function (x) { return x !== id; })); }
var STAPLES = [['Brot', 'Brot & Backwaren'], ['Toast', 'Brot & Backwaren'], ['Brötchen', 'Brot & Backwaren'], ['Eier', 'Kühlregal'], ['Gouda', 'Kühlregal'], ['Butter', 'Kühlregal'], ['Hähnchenaufschnitt', 'Kühlregal'], ['Erdbeermarmelade', 'Vorrat'], ['Honig', 'Vorrat'], ['Nutella', 'Vorrat'], ['Obst', 'Obst & Gemüse'], ['Quetschies', 'Vorrat'], ['Kleine Brezeln', 'Vorrat'], ['Kekse', 'Vorrat']];
function stapleHtml() {
  var st = ls.get('vorrat', {}), open = STAPLES.filter(function (x) { return !st[x[0]]; });
  if (!open.length) return '<p class="note stapledone">Frühstück und Schulbrote geprüft ✓ <button class="btn ghost sm" type="button" data-act="restaple">Nochmal prüfen</button></p>';
  return '<section class="group staples"><h3>Frühstück, Schulbrote & Snacks</h3><p class="note">Ist davon noch genug da?</p>' + open.map(function (x) {
    return '<div class="staple"><b>' + esc(x[0]) + '</b><button class="btn ghost sm" type="button" data-staple="' + esc(x[0]) + '" data-v="da">Ist da</button><button class="btn main sm" type="button" data-staple="' + esc(x[0]) + '" data-v="kaufen">Kaufen</button></div>';
  }).join('') + '</section>';
}
function setStaple(name, v) {
  var st = ls.get('vorrat', {}); st[name] = v; ls.set('vorrat', st);
  if (v === 'kaufen' && !extras().some(function (x) { return x.name === name && ls.get(checkKey(), {})['extra|' + x.id] == null; })) {
    var hit = STAPLES.filter(function (x) { return x[0] === name; })[0];
    ls.set('extras', extras().filter(function (x) { return x.name !== name; }).concat([{ id: Date.now() + '-' + Math.floor(Math.random() * 1000), name: name, unit: '', amount: null, cat: hit[1] }]));
  }
  render();
}
function checkKey() { return 'checked.' + (S.settings.start_date || 'x'); }
function isDone(x, checked) { var c = checked[x.key]; return c != null && (x.amt == null || c >= x.amt); }
/* Kurze Liste: nur, was noch fehlt (ein Teil kann schon gekauft sein) */
function missing(x, checked) { var c = checked[x.key]; return c != null && x.amt != null && c < x.amt ? Object.assign({}, x, { amt: Math.round((x.amt - c) * 1000) / 1000 }) : x; }
/* Eigene Artikel (Milch, Klopapier …): nur auf diesem Gerät */
function extras() { return ls.get('extras', []); }
function shopItems() {
  return shoppingList().concat(extras().map(function (x) { return { key: 'extra|' + x.id, id: x.id, name: x.name, unit: x.unit || '', amt: x.amount, cat: x.cat, days: [], extra: true }; }));
}
function addExtra(text) {
  var it = parseLine(text, {}); if (!it) return false;
  if (CATS.indexOf(it.cat) < 0) it.cat = 'Sonstiges';
  it.id = Date.now() + '-' + Math.floor(Math.random() * 1000);
  ls.set('extras', extras().concat([it])); return true;
}

function shopCount() {
  var items = shopItems(), checked = ls.get(checkKey(), {});
  var left = items.filter(function (x) { return !isDone(x, checked); }).length;
  return items.length ? (left ? left + ' von ' + items.length + ' noch offen' : 'Alles im Wagen!') : 'noch leer';
}
function shopAll() { return ls.get('shopview', 'offen') === 'alles'; }
var SHOP_DONE = '<p class="empty"><b>Alles im Wagen!</b>Unter „Alles“ siehst du die ganze Liste mit den abgehakten Sachen.</p>';
function renderShop() {
  var items = shopItems(), checked = ls.get(checkKey(), {}), all = shopAll();
  var html = '<div class="vhead"><div style="flex:1 1 260px"><h2>Einkaufsliste</h2><p>Für Tag 1 bis ' + S.plan.length + ' · ' + esc(guestText(guests())) + ' · <span id="shopcount">' + shopCount() + '</span></p></div>' +
    '<div class="row"><button class="btn sm" type="button" data-act="copy">Liste kopieren</button>' + (all ? '<button class="btn ghost sm" type="button" data-act="uncheck">Haken entfernen</button>' : '') + '</div></div>' +
    '<div class="seg" role="group" aria-label="Ansicht der Liste"><button type="button" data-shopview="offen" aria-pressed="' + !all + '">Noch offen</button><button type="button" data-shopview="alles" aria-pressed="' + all + '">Alles</button></div>' +
    '<form class="addextra" id="addextra"><input class="t" id="extraname" placeholder="Noch etwas? z. B. 2 l Milch" aria-label="Eigenen Artikel hinzufügen" autocomplete="off" enterkeyhint="done"><button class="btn main" type="submit" aria-label="Hinzufügen">+</button></form>' + stapleHtml();
  if (!items.length) { $('#view').innerHTML = html + '<p class="empty"><b>Noch nichts geplant</b>Wähle unter „Woche“ Gerichte aus, dann steht hier, was du kaufen musst.</p>'; return; }
  if (!all) items = items.filter(function (x) { return !isDone(x, checked); });
  if (!items.length) { $('#view').innerHTML = html + SHOP_DONE; return; }
  html += '<div class="shop">';
  CATS.forEach(function (c) {
    var g = items.filter(function (x) { return x.cat === c; }); if (!g.length) return;
    html += '<section class="group"><h3>' + esc(c) + '</h3>' + g.map(function (x) {
      var done = isDone(x, checked);
      return '<label class="item' + (done ? ' done' : '') + '"><input type="checkbox" data-key="' + esc(x.key) + '" data-amt="' + (x.amt == null ? '' : x.amt) + '"' + (!all && checked[x.key] != null ? ' data-had="' + checked[x.key] + '"' : '') + (done ? ' checked' : '') + '>' +
        '<span class="q">' + esc(qtyText(all ? x : missing(x, checked))) + '</span><span class="n">' + esc(x.name) + '</span>' +
        (x.extra ? '<button type="button" class="xdel" data-rmextra="' + esc(x.id) + '" aria-label="' + esc(x.name) + ' löschen">✕</button>' : '<span class="d">Tag ' + x.days.join(', ') + '</span>') + '</label>';
    }).join('') + '</section>';
  });
  $('#view').innerHTML = html + '</div>';
}
function shopText() {
  var checked = ls.get(checkKey(), {}), all = shopAll(), out = [];
  var items = shopItems().filter(function (x) { return all || !isDone(x, checked); });
  CATS.forEach(function (c) {
    var g = items.filter(function (x) { return x.cat === c; }); if (!g.length) return;
    out.push(c + ':'); g.forEach(function (x) { if (!all) x = missing(x, checked); out.push('- ' + (qtyText(x) ? qtyText(x) + ' ' : '') + x.name); }); out.push('');
  });
  return out.join('\n').trim();
}

/* Rezept bearbeiten */
function guessCat(name) {
  var n = name.toLowerCase();
  for (var i = 0; i < GUESS.length; i++) if (GUESS[i][1].test(n)) return GUESS[i][0];
  return 'Sonstiges';
}
function parseLine(line, oldByName) {
  var s = line.trim(); if (!s) return null;
  var cat = null, bar = s.lastIndexOf('|');
  if (bar > 0) { cat = s.slice(bar + 1).trim(); s = s.slice(0, bar).trim(); }
  var m = s.match(/^(\d+(?:[.,]\d+)?|\d+\/\d+|½|¼|¾)\s*(.*)$/), amt = null, unit = '', rest = s;
  if (m) {
    var a = m[1]; amt = a === '½' ? 0.5 : a === '¼' ? 0.25 : a === '¾' ? 0.75 : a.indexOf('/') > 0 ? (+a.split('/')[0] / +a.split('/')[1]) : +a.replace(',', '.');
    rest = m[2];
    var um = rest.match(/^(\S+)\s+(.+)$/);
    if (um && UNIT_MAP[um[1].toLowerCase()]) { unit = UNIT_MAP[um[1].toLowerCase()]; rest = um[2]; }
    else if (!um && UNIT_MAP[rest.toLowerCase()]) { unit = UNIT_MAP[rest.toLowerCase()]; rest = ''; }
  }
  rest = rest.trim(); if (!rest) return null;
  var old = oldByName[rest.toLowerCase()];
  if (cat) { var hit = CATS.concat(['Reste']).filter(function (c) { return c.toLowerCase() === cat.toLowerCase(); })[0]; cat = hit || null; }
  return { amount: amt, unit: unit, name: rest, cat: cat || (old && old.cat) || guessCat(rest) };
}
function lineOf(it) { return ((amountText(it) ? amountText(it) + ' ' : '') + it.name + (it.cat === 'Reste' ? ' | Reste' : '')); }

function editRecipe(id, done) {
  var r = id ? JSON.parse(JSON.stringify(rec(id))) : { name: '', ingredients: [], steps: '', follow_up: null, image_path: null };
  done = done || function () {};
  var opts = '<option value="">Kein Resteessen</option>' + S.recipes.filter(function (x) { return x.id !== r.id && !x.kind; }).map(function (x) {
    return '<option value="' + esc(x.id) + '"' + (x.id === r.follow_up ? ' selected' : '') + '>' + esc(x.name) + '</option>';
  }).join('');
  openSheet('<form id="recform"><h2>' + (id ? 'Rezept ändern' : 'Neues Rezept') + '</h2>' +
    '<label class="f" for="rn">Name</label><input class="t" id="rn" required value="' + esc(r.name) + '">' +
    '<label class="f" for="ri">Zutaten für ' + guestText(NORMAL) + '</label><p class="note">Eine Zutat pro Zeile, z. B. „500 g Hackfleisch“. Was vom Vortag übrig ist, bekommt „| Reste“ ans Ende und kommt nicht auf die Einkaufsliste.</p>' +
    '<textarea class="t" id="ri" rows="' + Math.max(6, (r.ingredients || []).length + 1) + '">' + esc((r.ingredients || []).map(lineOf).join('\n')) + '</textarea>' +
    '<label class="f" for="rs">Zubereitung</label><textarea class="t" id="rs" rows="12">' + esc(r.steps) + '</textarea>' +
    (r.kind ? '' : '<label class="f" for="rf">Am nächsten Tag gibt es daraus</label><select class="t" id="rf">' + opts + '</select>' +
    '<p class="note">Wird dieses Gericht geplant, kommt das Resteessen automatisch auf den Tag danach.</p>') +
    '<div class="bar">' + (r.own && api.resetRecipe ? '<button class="btn ghost left" type="button" id="rreset">Original</button>' : '') +
    '<button class="btn" type="button" id="rcancel">Abbrechen</button><button class="btn main" type="submit">Speichern</button></div></form>');
  $('#rcancel').onclick = function () { closeSheet(); done(); };
  if ($('#rreset')) $('#rreset').onclick = function () {
    ask('Deine Änderungen an „' + r.name + '“ verwerfen und das ursprüngliche Rezept zurückholen?', 'Zurückholen').then(function (ok) {
      if (!ok) return editRecipe(id, done);
      api.resetRecipe(id).then(load).then(function () { toast('Original zurückgeholt'); done(); }).catch(fail);
    });
  };
  $('#recform').onsubmit = function (e) {
    e.preventDefault();
    var oldByName = {}; (r.ingredients || []).forEach(function (it) { oldByName[it.name.toLowerCase()] = it; });
    // Bekannte Zutaten aus anderen Rezepten behalten ihre Abteilung im Laden
    S.recipes.forEach(function (x) { (x.ingredients || []).forEach(function (it) { var k = it.name.toLowerCase(); if (!oldByName[k] && it.cat !== 'Reste') oldByName[k] = it; }); });
    r.name = $('#rn').value.trim();
    if (!r.name) return;
    if (S.recipes.some(function (x) { return x.id !== r.id && x.name.toLowerCase() === r.name.toLowerCase(); })) { toast('Ein Rezept mit diesem Namen gibt es schon.'); return; }
    r.ingredients = $('#ri').value.split('\n').map(function (l) { return parseLine(l, oldByName); }).filter(Boolean);
    r.steps = $('#rs').value.trim();
    if ($('#rf')) r.follow_up = $('#rf').value || null;
    var btn = e.target.querySelector('[type=submit]'); btn.disabled = true; btn.textContent = 'Speichert …';
    api.saveRecipe(r).then(load).then(function () { closeSheet(); toast('Rezept gespeichert'); done(); })
      .catch(function (err) { btn.disabled = false; btn.textContent = 'Speichern'; fail(err); });
  };
}
function resize(file, max) {
  return new Promise(function (res, rej) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      c.toBlob(function (b) { b ? res(b) : rej(new Error('toBlob')); }, 'image/jpeg', 0.85);
    };
    img.onerror = rej; img.src = url;
  });
}

/* Einstellungen */
function openSettings() {
  var g = Object.assign({}, guests());
  function line(k, label, note) {
    return '<div class="setrow"><span><b>' + label + '</b><small>' + note + '</small></span><div class="stepper"><button type="button" data-g="' + k + '" data-d="-1" aria-label="' + label + ': weniger"' + (g[k] <= 0 || g.a + g.k <= 1 ? ' disabled' : '') + '>−</button><span aria-live="polite">' + g[k] + '</span><button type="button" data-g="' + k + '" data-d="1" aria-label="' + label + ': mehr"' + (g[k] >= 30 ? ' disabled' : '') + '>+</button></div></div>';
  }
  function draw() {
    var normal = g.a === NORMAL.a && g.k === NORMAL.k;
    $('#sheet').innerHTML = '<h2>Einstellungen</h2><section class="panel"><h3>Mitesser</h3><p class="note">Habt ihr Besuch? Rezepte und Einkaufsliste rechnen sich automatisch um.</p>' +
      line('a', 'Erwachsene', 'ganze Portion') + line('k', 'Kinder', 'gut eine halbe Portion') +
      '<p class="note">' + (normal ? 'Das ist eure normale Familie.' : 'Gilt für alle geplanten Tage, bis du es zurückstellst.') + '</p>' +
      (normal ? '' : '<button class="btn sm" type="button" data-a="normal">Zurück auf ' + guestText(NORMAL) + '</button>') +
      '</section><section class="panel"><h3>Fotos und Rezepte</h3><p class="note">Der Foto-Knopf verschwindet am Tag nach der Aufnahme, „Rezept ändern“ nach dem Bestätigen. Hier holst du beide für heute zurück.</p>' +
      (ls.get('fotozeigen', '') === todayStr() ? '<p class="note"><b>Heute sind alle Knöpfe sichtbar.</b></p>' : '<button class="btn sm" type="button" data-a="fotos" style="margin-top:12px">Knöpfe heute zeigen</button>') +
      '</section><div class="bar"><button class="btn main" type="button" data-a="close">Fertig</button></div>';
  }
  function keep() { if (g.a === NORMAL.a && g.k === NORMAL.k) ls.del('mitesser'); else ls.set('mitesser', g); draw(); render(); }
  openSheet(''); draw();
  $('#sheet').onclick = function (e) {
    var b = e.target.closest('[data-g],[data-a]'); if (!b || b.disabled) return;
    if (b.dataset.g) { g[b.dataset.g] += +b.dataset.d; keep(); var n = $('#sheet [data-g="' + b.dataset.g + '"][data-d="' + b.dataset.d + '"]'); if (n && !n.disabled) n.focus(); return; }
    if (b.dataset.a === 'fotos') { ls.set('fotozeigen', todayStr()); draw(); return; }
    if (b.dataset.a === 'normal') { g = Object.assign({}, NORMAL); keep(); return; }
    $('#sheet').onclick = null; closeSheet();
  };
}

/* Kinder-Verwaltung und Vorschläge */
function latestProposals() {
  var by = {};
  S.proposals.forEach(function (p) { if (!by[p.kid] || p.created_at > by[p.kid].created_at) by[p.kid] = p; });
  return Object.keys(by).map(function (k) { return by[k]; });
}
function proposalRows() {
  var props = latestProposals();
  return S.plan.map(function (cur, i) {
    var picks = {};
    props.forEach(function (p) { var id = (p.days || [])[i] || null; if (id && !S.byId[id]) id = null; (picks[id || ''] = picks[id || ''] || []).push(p.kid); });
    var keys = Object.keys(picks), agree = keys.length === 1 && keys[0] !== '' && !isFrei(cur);
    return { i: i, cur: cur, picks: picks, agree: agree, same: agree && keys[0] === (cur || '') };
  });
}
function renderKids() {
  var st = S.settings, props = latestProposals();
  var html = '<div class="vhead"><h2>Kinder</h2></div>' +
    '<section class="panel"><h3>Mitplanen</h3><label class="switch"><input type="checkbox" id="kopen"' + (st.kids_open ? ' checked' : '') + '><span class="tr"></span><b>' + (st.kids_open ? 'Die Kinder dürfen gerade mitplanen' : 'Mitplanen ist gesperrt') + '</b></label>' +
    '<p class="note">Nur wenn das an ist, können die Kinder einen Vorschlag schicken. Sonst sehen sie nur den Plan.</p>' +
    '<h3 style="margin-top:16px;font-size:20px">Kinder</h3><p class="note">Antippen, um Farbe und Tier auszusuchen.</p><div class="kids">' + st.kids.map(function (k, i) {
      return '<div class="kidrow"><button type="button" class="kidbtn" data-style="' + i + '">' + avatar(k) + '<b>' + esc(k) + '</b></button><button type="button" class="btn ghost sm" data-rmkid="' + i + '" aria-label="' + esc(k) + ' entfernen">Entfernen</button></div>';
    }).join('') + '</div>' +
    '<form class="row" id="addkid"><input class="t" id="kidname" placeholder="Name" style="max-width:220px" aria-label="Name eines Kindes"><button class="btn" type="submit">Hinzufügen</button></form></section>';
  html += '<section class="panel"><h3>Vorschläge</h3>';
  if (!props.length) html += '<p class="note">Noch keine Vorschläge. ' + (st.kids_open ? 'Die Kinder können jetzt auf ihren Geräten planen.' : 'Schalte oben „Mitplanen“ ein, damit die Kinder planen können.') + '</p>';
  else {
    if (S.choice && S.choice.length !== S.plan.length) S.choice = null;
    if (!S.choice) S.choice = proposalRows().map(function (row) { return row.agree ? Object.keys(row.picks)[0] : (row.cur || ''); });
    html += '<p class="note">Von ' + props.map(function (p) { return esc(p.kid); }).join(', ') + '. Wo sich alle einig sind, ist der Vorschlag schon ausgewählt. Sonst entscheidest du. Ausgewählt ist das Gericht mit rotem Rand.</p>';
    proposalRows().forEach(function (row) {
      var keys = Object.keys(row.picks); if (keys.indexOf(row.cur || '') < 0) keys.unshift(row.cur || '');
      var tag = row.same ? '<span class="tag">Wie geplant</span>' : row.agree ? '<span class="tag">Alle einig</span>' : '<span class="tag warn">Du entscheidest</span>';
      html += '<div class="prow"><div><div class="daynum">Tag ' + (row.i + 1) + '</div>' + tag + '</div><div class="opts">' + keys.map(function (k) {
        var r = rec(k), who = row.picks[k] || [], label = [];
        if (k === (row.cur || '')) label.push('dein Plan');
        if (who.length) label.push(who.join(', '));
        return '<button type="button" class="opt' + (S.choice[row.i] === k ? ' on' : '') + '" data-pick="' + row.i + '" data-id="' + esc(k) + '">' + picHtml(r) + '<span>' + esc(r ? r.name : 'Nichts') + '<small>' + esc(label.join(' · ')) + '</small></span></button>';
      }).join('') + '</div></div>';
    });
    html += '<div class="row" style="margin-top:14px"><button class="btn main" type="button" data-act="applyprop">In den Plan übernehmen</button><button class="btn ghost" type="button" data-act="dropprop">Vorschläge verwerfen</button></div>' +
      '<p class="note">Resteessen kommen beim Übernehmen automatisch auf den Tag danach.</p>';
  }
  $('#view').innerHTML = html + '</section>' + (LIVE ? '<p class="note" style="text-align:center"><button class="btn ghost sm" type="button" data-act="logout">Abmelden</button></p>' : '');
}

function editKidStyle(name) {
  var cur = kidStyle(name), sel = { color: cur.color, animal: cur.animal };
  function draw() {
    $('#sheet').innerHTML = '<h2>' + esc(name) + '</h2><div class="stylepreview">' + '<span class="ava big" style="background:' + esc(sel.color) + '">' + window.tierSvg(sel.animal) + '</span></div>' +
      '<label class="f">Farbe</label><div class="swatches">' + window.KINDFARBEN.map(function (c) {
        return '<button type="button" class="sw' + (c.c === sel.color ? ' on' : '') + '" data-col="' + c.c + '" style="background:' + c.c + '" aria-label="' + esc(c.name) + '"></button>';
      }).join('') + '</div>' +
      '<label class="f">Tier</label><div class="animals">' + ANIMALS.map(function (a) {
        return '<button type="button" class="an' + (a === sel.animal ? ' on' : '') + '" data-ani="' + a + '" style="background:' + esc(sel.color) + '">' + window.tierSvg(a) + '<small>' + esc(window.TIERE[a].name) + '</small></button>';
      }).join('') + '</div>' +
      '<div class="bar"><button class="btn" type="button" data-a="close">Abbrechen</button><button class="btn main" type="button" data-a="save">Speichern</button></div>';
  }
  openSheet(''); draw();
  $('#sheet').onclick = function (e) {
    var b = e.target.closest('[data-col],[data-ani],[data-a]'); if (!b) return;
    if (b.dataset.col) { sel.color = b.dataset.col; draw(); return; }
    if (b.dataset.ani) { sel.animal = b.dataset.ani; draw(); return; }
    $('#sheet').onclick = null; closeSheet();
    if (b.dataset.a !== 'save') return;
    var ks = JSON.parse(JSON.stringify(S.settings.kid_style || {})); ks[name] = sel;
    S.settings.kid_style = ks; render(); api.saveSettings({ kid_style: ks }).catch(fail);
  };
}

/* Kinderansicht */
function draftKey() { return 'draft.' + S.who + '.' + (S.settings.start_date || 'x'); }
function renderKid() {
  var st = S.settings, name = S.who;
  if (!st.kids_open) S.planning = false;
  var plan = S.planning ? ls.get(draftKey(), null) || S.plan.slice() : S.plan;
  if (plan.length !== S.plan.length) plan = S.plan.slice();
  var sent = ls.get('sent.' + name, null);
  var html = '<div class="hellorow">' + avatar(name, 'big') + '<h2 class="hello">Hallo ' + esc(name) + '!</h2></div>';
  if (st.kids_open && !S.planning) {
    html += '<div class="banner"><b>' + (sent && sent === st.start_date ? 'Dein Vorschlag ist angekommen. Du kannst ihn noch ändern.' : 'Du darfst mitplanen!') + '</b><button class="btn" type="button" data-act="kplan">Mitplanen</button></div>';
  }
  if (S.planning) html += '<div class="banner"><b>Tippe auf einen Tag und such dir ein Essen aus.</b><button class="btn" type="button" data-act="ksend">Vorschlag senden</button><button class="btn" type="button" data-act="kstop">Abbrechen</button></div>';
  else html += '<p class="note" style="font-size:18px;margin:4px 0 18px">Das gibt es diese Woche zu essen:</p>';
  html += '<div class="days">';
  plan.forEach(function (id, i) {
    var r = rec(id), lock = lockedBy(plan, i) >= 0 || isFrei(id);
    html += '<div class="day"><div class="dayhead"><span class="daynum">Tag ' + (i + 1) + '</span></div>';
    if (r) html += '<button type="button" class="kcard' + (lock ? ' lock' : '') + '"' + (S.planning && !lock ? ' data-kpick="' + i + '"' : ' tabindex="-1"') + '>' + picHtml(r) + '<b>' + esc(r.name) + '</b></button>';
    else html += S.planning ? '<button class="slot kslot" type="button" data-kpick="' + i + '">+ Essen aussuchen</button>' : '<div class="slot kslot">Noch offen</div>';
    html += '</div>';
  });
  $('#view').innerHTML = html + '</div>';
}

/* ---------- Ereignisse ---------- */
document.addEventListener('click', function (e) {
  var t = e.target;
  if (t.closest('#modal') && t.id === 'modal') { closeSheet(); return; }
  if (t.closest('#sheet')) return;
  var tab = t.closest('[data-tab]'); if (tab) { setTab(tab.dataset.tab); return; }
  var w = t.closest('[data-who]');
  if (w) { S.who = w.dataset.who || null; S.who ? ls.set('who', S.who) : ls.del('who'); S.planning = false; if (S.who === 'eltern') S.tab = 'woche'; load(); return; }
  if (t.closest('#who')) { if (S.planning) return; S.who = null; ls.del('who'); render(); return; }
  if (t.closest('#settings')) { openSettings(); return; }
  if (t.closest('#refresh')) { location.reload(); return; } // ganze Seite, damit auch die App selbst neu ist
  var pn = t.closest('[data-pin]'); if (pn) { pinKey(pn.dataset.pin); return; }
  var rx = t.closest('[data-rmextra]'); if (rx) { e.preventDefault(); ls.set('extras', extras().filter(function (x) { return x.id !== rx.dataset.rmextra; })); render(); return; }
  var sv = t.closest('[data-shopview]'); if (sv) { ls.set('shopview', sv.dataset.shopview); render(); return; }
  var sp = t.closest('[data-staple]'); if (sp) { setStaple(sp.dataset.staple, sp.dataset.v); return; }
  var od = t.closest('[data-open]'); if (od) { openDay(+od.dataset.open); return; }
  var rk = t.closest('[data-rmkid]');
  if (rk) {
    var kn = S.settings.kids[+rk.dataset.rmkid];
    ask(kn + ' aus der Liste entfernen?', 'Entfernen').then(function (ok) {
      if (!ok) return; var kids = S.settings.kids.filter(function (k) { return k !== kn; });
      var ks = JSON.parse(JSON.stringify(S.settings.kid_style || {})); delete ks[kn];
      S.settings.kids = kids; S.settings.kid_style = ks; render(); api.saveSettings({ kids: kids, kid_style: ks }).catch(fail);
    });
    return;
  }
  var sy = t.closest('[data-style]'); if (sy) { editKidStyle(S.settings.kids[+sy.dataset.style]); return; }
  var pk = t.closest('[data-pick]'); if (pk) { S.choice[+pk.dataset.pick] = pk.dataset.id; render(); return; }
  var kp = t.closest('[data-kpick]');
  if (kp) {
    var ki = +kp.dataset.kpick, draft = ls.get(draftKey(), null) || S.plan.slice();
    pickRecipe('Tag ' + (ki + 1) + ': Was möchtest du essen?', draft[ki], function (id) { draft[ki] = id; ls.set(draftKey(), enforceChains(draft)); render(); });
    return;
  }
  var a = t.closest('[data-act]'); if (!a) return;
  var act = a.dataset.act, i = +a.dataset.i;
  if (act === 'pick') pickRecipe('Tag ' + (i + 1) + ': Gericht wählen', S.plan[i], function (id) { pickDay(i, id); });
  else if (act === 'up' || act === 'down') moveDay(i, act === 'up' ? -1 : 1);
  else if (act === 'days-' || act === 'days+') {
    var n = Math.max(1, Math.min(14, S.settings.days + (act === 'days+' ? 1 : -1))); if (n === S.settings.days) return;
    var p2 = S.plan.slice(0, n); while (p2.length < n) p2.push(null);
    S.settings.days = n; api.saveSettings({ days: n }).then(function () { return savePlan(p2); }).catch(fail);
  }
  else if (act === 'newweek') ask('Neue Woche starten? Der Plan wird geleert und heute ist Tag 1.', 'Neue Woche').then(function (ok) {
    if (!ok) return; var ch = ls.get(checkKey(), {}); ls.set('extras', extras().filter(function (x) { return ch['extra|' + x.id] == null; })); ls.del(checkKey()); ls.del('vorrat'); ls.del('desserts'); ls.del('salate');
    var p3 = S.plan.map(function () { return null; }); S.settings.start_date = todayStr();
    api.saveSettings({ start_date: S.settings.start_date }).then(function () { return savePlan(p3); }).catch(fail);
  });
  else if (act === 'copy') {
    var txt = shopText();
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { toast('Liste kopiert'); }, function () { toast('Kopieren ging leider nicht'); });
    else toast('Kopieren geht in diesem Browser nicht');
  }
  else if (act === 'settings') openSettings();
  else if (act === 'restaple') { ls.del('vorrat'); render(); }
  else if (act === 'uncheck') {
    var ck = checkKey(), old = ls.get(ck, {}); ls.del(ck); render();
    if (Object.keys(old).length) toastUndo('Alle Haken entfernt', function () { ls.set(ck, old); render(); });
  }
  else if (act === 'applyprop') {
    var p4 = S.choice.map(function (k) { return k || null; }), ids = S.proposals.map(function (x) { return x.id; });
    savePlan(p4).then(function () { return api.closeProposals(ids); }).then(function () { S.choice = null; toast('Plan übernommen'); return load(); }).catch(fail);
  }
  else if (act === 'dropprop') ask('Alle Vorschläge verwerfen?', 'Verwerfen').then(function (ok) {
    if (!ok) return; api.closeProposals(S.proposals.map(function (x) { return x.id; })).then(function () { S.choice = null; return load(); }).catch(fail);
  });
  else if (act === 'logout') api.signOut().then(function () { S.session = null; S.who = null; ls.del('who'); render(); });
  else if (act === 'kplan') { S.planning = true; if (!ls.get(draftKey(), null)) ls.set(draftKey(), S.plan.slice()); render(); }
  else if (act === 'kstop') { S.planning = false; render(); }
  else if (act === 'ksend') {
    var d = enforceChains(ls.get(draftKey(), null) || S.plan.slice());
    api.sendProposal(S.who, d).then(function () { ls.set('sent.' + S.who, S.settings.start_date); S.planning = false; toast('Vorschlag gesendet!'); render(); confetti(); })
      .catch(function (err) { console.error(err); toast('Senden ging nicht. Vielleicht ist Mitplanen gerade gesperrt.'); load(); });
  }
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && !$('#modal').hidden) closeSheet();
  if ($('#dots') && /^[0-9]$|^Backspace$/.test(e.key)) pinKey(e.key === 'Backspace' ? '⌫' : e.key);
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('front')) { e.preventDefault(); e.target.closest('.card').click(); }
});
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.matches('input[data-key]')) {
    var c = ls.get(checkKey(), {}); if (t.checked) c[t.dataset.key] = t.dataset.amt === '' ? 1 : +t.dataset.amt; else if (t.dataset.had) c[t.dataset.key] = +t.dataset.had; else delete c[t.dataset.key]; ls.set(checkKey(), c);
    var row = t.closest('.item'); row.classList.toggle('done', t.checked); $('#shopcount').textContent = shopCount();
    // Kurze Liste: Abgehaktes noch kurz zeigen (falls verklickt), dann ausblenden
    if (!shopAll()) setTimeout(function () {
      if (!t.checked || !document.contains(row)) return;
      row.classList.add('gone');
      setTimeout(function () {
        if (!t.checked) { row.classList.remove('gone'); return; }
        var sec = row.closest('.group'), shop = row.closest('.shop'); row.remove();
        if (sec && !sec.querySelector('.item')) sec.remove();
        if (shop && !shop.querySelector('.item')) shop.outerHTML = SHOP_DONE;
      }, 250);
    }, 700);
    return;
  }
  if (t.id === 'kopen') { S.settings.kids_open = t.checked; render(); api.saveSettings({ kids_open: t.checked }).catch(fail); }
});
document.addEventListener('submit', function (e) {
  if (e.target.id === 'addextra') { e.preventDefault(); if (addExtra($('#extraname').value)) { render(); $('#extraname').focus(); } return; }
  if (e.target.id === 'addkid') {
    e.preventDefault(); var v = $('#kidname').value.trim(); if (!v || S.settings.kids.indexOf(v) >= 0) return;
    var kids = S.settings.kids.concat([v]); S.settings.kids = kids; render(); api.saveSettings({ kids: kids }).catch(fail);
  }
});
document.addEventListener('visibilitychange', function () { if (!document.hidden && S.loaded && $('#modal').hidden) load(); });
setInterval(function () { if (!document.hidden && S.loaded && $('#modal').hidden && !S.planning && S.who !== 'eltern') load(); }, 60000);

/* ---------- Start ---------- */
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
api.session().then(function (s) { S.session = s; if (!LIVE && !S.who) { S.who = 'eltern'; ls.set('who', 'eltern'); } }).catch(function () {}).then(function () { return LIVE ? null : Promise.race([loadFotos(), new Promise(function (r) { setTimeout(r, 2500); })]); }).then(load);
})();
