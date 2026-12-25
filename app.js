// Aluguel BH, versão fora do Claude.
// Anúncios e fotos da busca inicial vêm de data/anuncios.json e da pasta fotos/.
// Cores, notas, votos, visitas, ranking, anúncios importados e adicionados ficam no Firebase (Firestore)
// configurado em config.js. Sem config, o site funciona só neste aparelho.
//
// Um status por imóvel, montado só com os dados que já existem:
//   Finalista = está no ranking (ranking/main.ids)
//   Viável / Talvez / Descartado = marks.color amarelo / magenta / vermelho
//   Para avaliar = sem cor e fora do ranking

const SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl = n => typeof n === "number" && isFinite(n) ? "R$ " + n.toLocaleString("pt-BR", {maximumFractionDigits: 0}) : "";
const km = n => typeof n === "number" && isFinite(n) ? n.toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + " km" : "";
const safeUrl = u => typeof u === "string" && /^https:\/\//.test(u) ? u : "";
const plural = (n, a, b) => `${n} ${n == 1 ? a : b}`;
const ICON = {
  star: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-9 8"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  l: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  r: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  grip: '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>',
  cmp: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>',
  yes: '<svg viewBox="0 0 24 24"><path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h5.5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.3 20H7"/></svg>',
  no: '<svg viewBox="0 0 24 24"><path d="M17 13V4h3v9zM17 13l-4 7a2 2 0 0 1-3-2l1-4H5.5a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 6.7 4H17"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
};
const STATUS = {
  final: {l: "Finalista", short: "Finalista"},
  amarelo: {l: "Viável", short: "Viável"},
  magenta: {l: "Talvez", short: "Talvez"},
  vermelho: {l: "Descartado", short: "Descartar"},
  "": {l: "Para avaliar", short: ""}
};
const PEOPLE = ["Agne","Matheus"];
const VISIT = [["quero","Quero visitar"],["agendada","Agendada"],["visitei","Visitei"]];
const NS = [-19.9330,-43.9790], WORK = [-19.9555,-43.9575];
const pcQ = matchMedia("(min-width:960px)");

const S = {
  base: new Map(), remote: new Map(), listings: new Map(), marks: new Map(), ranking: [],
  lastRun: null, remoteRun: null, fs: null, F: null, mode: "carregando", loaded: false, prevVisit: 0,
  filter: "todos", me: "", cmp: [], tset: "final", tsort: null, sheet: null
};
try { const f = JSON.parse(localStorage.getItem("aluguel-ui") || "{}"); if (f.sort && [...$("#sort").options].some(o => o.value === f.sort)) $("#sort").value = f.sort; if (f.price) $("#price").value = f.price; if (["final","viavel","talvez"].includes(f.tset)) S.tset = f.tset; } catch {}
try { S.me = localStorage.getItem("aluguel-eu") || ""; S.cmp = JSON.parse(localStorage.getItem("aluguel-cmp") || "[]").filter(x => typeof x === "string").slice(0, 4); } catch {}
const saveUi = () => { try { localStorage.setItem("aluguel-ui", JSON.stringify({sort: $("#sort").value, price: $("#price").value, tset: S.tset})); localStorage.setItem("aluguel-cmp", JSON.stringify(S.cmp)); } catch {} };
try { S.prevVisit = +localStorage.getItem("aluguel-visita") || 0; localStorage.setItem("aluguel-visita", String(Date.now())); } catch {}
const shared = () => S.mode === "compartilhado";
let LMap = null, LLayer = null, leafletP = null;

/* ---------- dados ---------- */
function merge(){
  const m = new Map();
  for (const [id, b] of S.base) m.set(id, b);
  for (const [id, r] of S.remote) {
    const b = S.base.get(id);
    const l = {...(b || {}), ...r, id};
    l.photos = [...((b ? b.photos : r.photos) || []), ...(Array.isArray(r.extraPhotos) ? r.extraPhotos : [])];
    if (!l.title) continue;
    m.set(id, l);
  }
  S.listings = m;
}
const colorOf = id => S.marks.get(id)?.color || "";
const rankIds = () => S.ranking.filter(id => S.listings.has(id));
const rankOf = id => rankIds().indexOf(id);
const statusOf = id => rankOf(id) >= 0 ? "final" : colorOf(id);
const votesOf = id => { const v = S.marks.get(id)?.votes || {}; const o = {}; for (const [k, x] of Object.entries(v)) if (x === 1 || x === -1) o[k] = x; return o; };
const visitOf = id => { const v = S.marks.get(id)?.visit; return v && v.status ? v : null; };
const noteOf = id => S.marks.get(id)?.note || "";
function bothLike(id){ const v = Object.values(votesOf(id)); return v.length >= 2 && v.every(x => x === 1); }
const perM2 = l => l.total && l.area ? Math.round(l.total / l.area) : null;
const each = l => typeof l.total === "number" ? Math.round(l.total / 2) : null;
const fmtWhen = at => { const d = new Date(at); if (isNaN(d)) return ""; return d.toLocaleString("pt-BR", {weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}).replace(".", "").replace(",", ""); };
function isNew(l){ if (!l.addedAt || !S.prevVisit) return false; const t = Date.parse(l.addedAt); return t > S.prevVisit && Date.now() - t < 7*864e5; }
function factsLine(l){ return [l.tipo, l.quartos != null ? plural(l.quartos, "quarto", "quartos") : "", l.area ? `${l.area} m²` : "", l.vagas ? plural(l.vagas, "vaga", "vagas") : ""].filter(Boolean).join(" · "); }
function distShort(l){ const a = l.distAprox ? "≈" : ""; return [l.distNs != null ? `${a}${km(l.distNs)} da N. Suíça` : "", l.distWork != null ? `${a}${km(l.distWork)} do trabalho` : ""].filter(Boolean).join(" · "); }
function distTiny(l){ const a = l.distAprox ? "≈" : ""; return [l.distNs != null ? `${a}${km(l.distNs)} N. Suíça` : "", l.distWork != null ? `${a}${km(l.distWork)} trabalho` : ""].filter(Boolean).join(" · "); }
function peopleKnown(){ const s = new Set(PEOPLE); for (const m of S.marks.values()) for (const k of Object.keys(m.votes || {})) s.add(k); if (S.me) s.add(S.me); return [...s]; }
function visitLabel(v){ return !v ? "" : v.status === "agendada" ? (v.at ? fmtWhen(v.at) : "Visita agendada") : v.status === "visitei" ? "Visitado" : "Quero visitar"; }
function situacao(l){ return l.situacao && /breve|indispon|alugad|sem visita/i.test(l.situacao) ? l.situacao : ""; }

/* ---------- avisos ---------- */
function msg(text, ok){ $("#msg").innerHTML = text ? `<div class="banner${ok ? " ok" : ""}"><span>${esc(text)}</span><button class="ib" data-close aria-label="Fechar aviso">${ICON.x}</button></div>` : ""; }
$("#msg").addEventListener("click", e => { if (e.target.closest("[data-close]")) msg(""); });
let toastT, undoFn = null;
function toast(t, undo){
  const el = $("#toast"), host = SH.open ? SH : document.body; undoFn = undo || null;
  if (el.parentElement !== host) host.appendChild(el);
  el.innerHTML = esc(t) + (undo ? ` <button type="button">Desfazer</button>` : "");
  el.classList.toggle("act", !!undo); el.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => { el.classList.remove("on", "act"); undoFn = null; }, undo ? 4500 : 1500);
}
$("#toast").addEventListener("click", e => { if (e.target.closest("button") && undoFn) { const f = undoFn; undoFn = null; $("#toast").classList.remove("on", "act"); f(); } });
function onErr(e){
  console.error(e);
  const code = e && e.code || "";
  if (code === "permission-denied") msg("O banco recusou a gravação. Confira as regras do Firestore.");
  else if (code === "resource-exhausted") msg("O limite diário grátis do Firebase acabou. Amanhã volta a salvar.");
  else msg("Não consegui salvar. Confira a internet e tente de novo.");
}

/* ---------- quem é você ---------- */
function askMe(){
  return new Promise(ok => {
    const d = $("#who"); $("#who-list").innerHTML = peopleKnown().map(p => `<button class="btn" type="button" data-p="${esc(p)}">${esc(p)}</button>`).join("");
    d.showModal();
    d.onclick = e => { const b = e.target.closest("[data-p]"); if (b) { setMe(b.dataset.p); d.close(); ok(S.me); } };
    $("#who-form").onsubmit = e => { e.preventDefault(); const v = $("#who-name").value.trim().slice(0, 30); if (v) { setMe(v); d.close(); ok(S.me); } };
    d.onclose = () => ok(S.me);
  });
}
function setMe(p){ S.me = p; try { localStorage.setItem("aluguel-eu", p); } catch {} $("#mebtn-l").textContent = "Você: " + p; refreshSheet(); }
$("#mebtn").addEventListener("click", () => { $("#menu").open = false; askMe(); });
if (S.me) $("#mebtn-l").textContent = "Você: " + S.me;
document.addEventListener("click", e => { const m = $("#menu"); if (m.open && !m.contains(e.target)) m.open = false; });

/* ---------- gravação ---------- */
const LOCAL = "aluguel-local";
function saveLocal(){ if (shared()) return; try { localStorage.setItem(LOCAL, JSON.stringify({marks: [...S.marks], ranking: S.ranking})); } catch {} }
function loadLocal(){ try { const d = JSON.parse(localStorage.getItem(LOCAL) || "{}"); S.marks = new Map(Array.isArray(d.marks) ? d.marks : []); S.ranking = Array.isArray(d.ranking) ? d.ranking : []; } catch {} }

// Grava só o campo que mudou (merge), para uma pessoa não apagar o que a outra marcou.
async function setMark(id, patch, quiet){
  const cur = S.marks.get(id) || {};
  const p = {...patch, updatedAt: new Date().toISOString()};
  const next = {...cur, ...p};
  if (patch.votes) next.votes = {...(cur.votes || {}), ...patch.votes};
  if (patch.visit) next.visit = {...(cur.visit || {}), ...patch.visit};
  S.marks.set(id, next);
  changed(id); saveLocal();
  if (shared()) try { await S.F.setDoc(S.F.doc(S.fs, "marks", id), p, {merge: true}); if (!quiet) toast("Salvo"); } catch(e) { onErr(e); }
}
let rankBusy = Promise.resolve();
function setRanking(ids){
  const prev = new Set(S.ranking);
  S.ranking = ids; saveLocal();
  for (const id of new Set([...prev, ...ids])) patchCard(id);
  changed(null);
  if (shared()) rankBusy = rankBusy.then(() => S.F.setDoc(S.F.doc(S.fs, "ranking", "main"), {ids, updatedAt: new Date().toISOString()})).catch(onErr);
}

// Muda o status usando os campos de sempre: cor e ranking.
function setStatus(id, s, from){
  const before = {color: colorOf(id), rank: S.ranking.indexOf(id)};
  const cur = statusOf(id);
  let ids = S.ranking.filter(x => x !== id), color = before.color;
  if (s === cur) { if (s !== "final") color = ""; }           // tocar de novo desfaz
  else if (s === "final") { ids = before.rank >= 0 ? S.ranking : [...ids, id]; if (color !== "amarelo" && color !== "magenta") color = "amarelo"; }
  else color = s;
  if (color !== before.color) setMark(id, {color: color || null}, true);
  if (ids.join() !== S.ranking.join()) setRanking(ids);
  const now = statusOf(id);
  const undo = () => { const r = S.ranking.filter(x => x !== id); if (before.rank >= 0) r.splice(Math.min(before.rank, r.length), 0, id); if (colorOf(id) !== before.color) setMark(id, {color: before.color || null}, true); if (r.join() !== S.ranking.join()) setRanking(r); };
  const t = now === "final" ? `Finalista: ${rankOf(id) + 1}º` : now ? STATUS[now].l : "Voltou para avaliar";
  toast(t, from === "triagem" || now === "vermelho" || cur === "final" ? undo : null);
}

/* ---------- navegação ---------- */
const VIEWS = ["inicio","imoveis","finalistas","mapa","tabela"];
const TITLE = {inicio: "Aluguel BH", imoveis: "Imóveis", finalistas: "Finalistas", mapa: "Mapa", tabela: "Tabela"};
function view(){
  let h = location.hash.slice(1);
  if (h === "anuncios") h = "imoveis"; if (h === "ranking") h = "finalistas";
  if (h === "tabela" && !pcQ.matches) h = "inicio";
  return VIEWS.includes(h) ? h : "inicio";
}
function route(){
  const v = view();
  for (const x of VIEWS) $("#v-" + x).hidden = x !== v;
  $$("[data-t]").forEach(a => { if (a.dataset.t === v) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  $("#ttl").textContent = pcQ.matches ? "Aluguel BH" : TITLE[v];
  const filt = v === "imoveis" || v === "mapa";
  $("#chips").hidden = !filt; $("#fbtn").hidden = !(filt || v === "inicio");
  if (!filt) { $("#filters").classList.remove("open"); $("#fbtn").setAttribute("aria-expanded", "false"); }
  drawView(v);
  if (v === "mapa") openMap();
}
addEventListener("hashchange", () => { route(); scrollTo(0, 0); });
pcQ.addEventListener("change", route);
$("#fbtn").addEventListener("click", () => {
  if (view() === "inicio") { location.hash = "#imoveis"; setTimeout(() => { $("#filters").classList.add("open"); $("#fbtn").setAttribute("aria-expanded", "true"); $("#q").focus(); }, 0); return; }
  const o = $("#filters").classList.toggle("open"); $("#fbtn").setAttribute("aria-expanded", String(o)); if (o) $("#q").focus();
});
let qT; $("#q").addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(() => { drawView(view()); drawBadge(); }, 150); });
for (const id of ["#price","#sort"]) $(id).addEventListener("change", () => { saveUi(); drawView(view()); drawBadge(); });
function drawBadge(){ $("#fbadge").hidden = !($("#q").value.trim() || $("#price").value !== "2000"); }

/* ---------- filtros e contagem ---------- */
const FILTERS = [["todos","Todos",""],["new","Para avaliar","d-new"],["amarelo","Viável","d-amarelo"],["magenta","Talvez","d-magenta"],["final","Finalistas","d-final"],["juntos","Os dois curtiram",""],["visitas","Visitas",""],["vermelho","Descartados","d-vermelho"]];
function counts(){
  const n = {todos:0, new:0, amarelo:0, magenta:0, final:0, juntos:0, visitas:0, vermelho:0};
  for (const l of S.listings.values()) {
    const s = statusOf(l.id), c = colorOf(l.id);
    if (c === "vermelho" && s !== "final") n.vermelho++; else n.todos++;
    if (s === "final") n.final++; else if (!c) n.new++;
    if (c === "amarelo" && s !== "final") n.amarelo++; if (c === "magenta" && s !== "final") n.magenta++;
    if (bothLike(l.id)) n.juntos++; if (visitOf(l.id)) n.visitas++;
  }
  return n;
}
function drawChips(){
  const n = counts();
  $("#chips").innerHTML = FILTERS.filter(([k]) => k === "todos" || k === S.filter || n[k]).map(([k,l,d]) => `<button class="chip" type="button" data-f="${k}" aria-pressed="${S.filter===k}">${d ? `<span class="dot ${d}"></span>` : ""}${l} <small>${n[k]}</small></button>`).join("");
  $("#tn-fin").textContent = n.final || "";
  const nt = S.loaded ? homeLists().triage.length : 0, nb = $("#bn-new"); nb.hidden = !nt; nb.textContent = nt;
}
$("#chips").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.filter = b.dataset.f; drawChips(); drawView(view()); if (view() !== "mapa") scrollTo({top: 0}); });

function visible(){
  const q = $("#q").value.trim().toLowerCase(), max = +$("#price").value, sort = $("#sort").value, f = S.filter;
  let arr = [...S.listings.values()].filter(l => {
    const s = statusOf(l.id), c = colorOf(l.id);
    if (f === "vermelho") { if (!(c === "vermelho" && s !== "final")) return false; }
    else if (f === "visitas") { if (!visitOf(l.id)) return false; }
    else if (f === "juntos") { if (!bothLike(l.id)) return false; }
    else { if (c === "vermelho" && s !== "final") return false;
      if (f === "new" && (s || c)) return false;
      if (f === "final" && s !== "final") return false;
      if ((f === "amarelo" || f === "magenta") && (s === "final" || c !== f)) return false; }
    if (typeof l.total === "number" && l.total > max && f !== "visitas" && f !== "final") return false;
    if (q && ![l.title,l.bairro,l.cidade,l.site,l.tipo,l.descricao].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
  const n = v => typeof v === "number" ? v : 1e9;
  const tie = (a,b) => n(a.total) - n(b.total) || String(a.id).localeCompare(String(b.id));
  const cmp = {ns: (a,b) => n(a.distNs) - n(b.distNs), work: (a,b) => n(a.distWork) - n(b.distWork), area: (a,b) => (b.area||0) - (a.area||0), m2: (a,b) => n(perM2(a)) - n(perM2(b)), new: (a,b) => String(b.addedAt||"").localeCompare(String(a.addedAt||""))}[sort];
  arr.sort((a,b) => (cmp ? cmp(a,b) : 0) || tie(a,b));
  if (f === "final") { const r = rankIds(); arr.sort((a,b) => r.indexOf(a.id) - r.indexOf(b.id)); return arr; }
  if (f === "visitas") { const vk = l => { const v = visitOf(l.id); return (v.status === "agendada" ? "0" : v.status === "quero" ? "1" : "2") + (v.at || "9"); }; arr.sort((a,b) => vk(a).localeCompare(vk(b))); return arr; }
  // Primeiro o que vocês já curtiram: finalistas, viável, talvez, depois o resto.
  const ord = s => ({final: 0, amarelo: 1, magenta: 2, "": 3, vermelho: 4})[s] ?? 3, r = rankIds();
  arr.sort((a,b) => ord(statusOf(a.id)) - ord(statusOf(b.id)) || (statusOf(a.id) === "final" ? r.indexOf(a.id) - r.indexOf(b.id) : 0));
  return arr;
}
function hiddenByPrice(){ const max = +$("#price").value; return [...S.listings.values()].filter(l => typeof l.total === "number" && l.total > max && colorOf(l.id) !== "vermelho").length; }

/* ---------- fotos ---------- */
// "fotos/..." = arquivo do site; "fs:<id>" = foto guardada no banco (anúncios importados ou adicionados)
const fsCache = new Map(), fsPending = new Map();
function photoKeys(l){ return (Array.isArray(l.photos) ? l.photos : []).filter(p => typeof p === "string" && (/^fotos\/[A-Za-z0-9._\/-]+$/.test(p) || /^fs:[A-Za-z0-9_-]+$/.test(p))); }
function imgAttr(k){ return k.startsWith("fs:") ? (fsCache.has(k) ? `src="${esc(fsCache.get(k))}"` : `data-fs="${esc(k)}"`) : `src="${esc(k)}"`; }
async function loadFs(k){
  if (fsCache.has(k)) return fsCache.get(k);
  if (!S.fs) return "";
  if (!fsPending.has(k)) fsPending.set(k, S.F.getDoc(S.F.doc(S.fs, "fotos", k.slice(3))).then(s => {
    const d = s.exists() ? s.data().data : "";
    const ok = typeof d === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(d) ? d : "";
    fsCache.set(k, ok); return ok;
  }).catch(() => ""));
  return fsPending.get(k);
}
const io = "IntersectionObserver" in window ? new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); hydrate(e.target); } }, {rootMargin: "400px"}) : null;
async function hydrate(img){ const k = img.dataset.fs; if (!k) return; const src = await loadFs(k); if (src) { img.src = src; img.removeAttribute("data-fs"); } }
function watchImgs(root){ root.querySelectorAll("img[data-fs]").forEach(i => io ? io.observe(i) : hydrate(i)); }
async function resolve(k){ return k.startsWith("fs:") ? loadFs(k) : k; }
function thumb(l, cls = "th"){ const k = photoKeys(l)[0]; return k ? `<img class="${cls}" ${imgAttr(k)} alt="" loading="lazy">` : `<span class="${cls}"></span>`; }
function gallery(l, cls){
  const ph = photoKeys(l);
  if (!ph.length) return `<div class="${cls}"><div class="nophoto">${ICON.img}</div></div>`;
  return `<div class="${cls}"><div class="sc">${ph.map((k,i) => `<img ${imgAttr(k)} data-k="${esc(k)}" alt="Foto ${i+1}" loading="lazy" decoding="async">`).join("")}</div>${ph.length > 1 ? `<button class="nav prev" data-a="prev" aria-label="Foto anterior">${ICON.l}</button><button class="nav next" data-a="next" aria-label="Próxima foto">${ICON.r}</button><span class="cnt">1/${ph.length}</span>` : ""}</div>`;
}

/* ---------- pedaços de interface ---------- */
function pill(id, onPhoto){
  const s = statusOf(id), l = S.listings.get(id);
  if (s === "final") return `<span class="st s-final">${rankOf(id) + 1}º finalista</span>`;
  if (s) return `<span class="st s-${s}"><i></i>${STATUS[s].l}</span>`;
  return onPhoto && l && isNew(l) ? `<span class="st s-new">Novo</span>` : "";
}
function whoHtml(id){
  const v = votesOf(id), e = Object.entries(v);
  if (!e.length) return "";
  return `<span class="who" title="${esc(e.map(([p,x]) => p + (x > 0 ? " curtiu" : " não curtiu")).join(", "))}">${e.map(([p,x]) => `<span class="${x > 0 ? "y" : "n"}">${esc(p.slice(0,1).toUpperCase())}</span>`).join("")}</span>`;
}
function metaHtml(id){
  const v = visitOf(id);
  return [whoHtml(id), v ? `<span class="vis">${ICON.cal}${esc(visitLabel(v))}</span>` : ""].filter(Boolean).join("");
}
function priceHtml(l){ return `<div class="pr"><b>${esc(brl(l.total) || "Preço a confirmar")}</b>${l.total ? `<span>${esc(brl(each(l)))} cada</span>` : ""}</div>`; }
function overlay(l){ const sit = situacao(l); return `<div class="ovl">${pill(l.id, true)}${sit ? `<span class="st">${esc(sit)}</span>` : ""}</div>`; }
function cardHtml(l, opts = {}){
  const note = noteOf(l.id), s = statusOf(l.id);
  return `<li><article class="card${s === "vermelho" ? " gone" : ""}" data-id="${esc(l.id)}" tabindex="0">
    <div class="phwrap" style="position:relative">${gallery(l, "ph")}${overlay(l)}</div>
    <div class="body">${priceHtml(l)}<div class="t">${esc(l.title)}</div><div class="f">${esc(factsLine(l))}</div><div class="f">${esc(distShort(l))}</div>
      <div class="meta">${metaHtml(l.id)}</div>${note ? `<div class="note1">${esc(note)}</div>` : ""}</div>
    ${opts.decide ? `<div class="decide"><button data-a="status" data-s="vermelho">${ICON.x}Descartar</button><button data-a="status" data-s="magenta"><span class="dot d-magenta"></span>Talvez</button><button data-a="status" data-s="amarelo"><span class="dot d-amarelo"></span>Viável</button></div>` : ""}
  </article></li>`;
}
function rowHtml(l, right){ return `<li class="row" data-id="${esc(l.id)}" tabindex="0">${thumb(l)}<div class="x"><b>${esc(brl(l.total))}</b><span class="f">${esc(l.title)}</span></div>${right || ""}</li>`; }

// Atualiza um imóvel onde ele aparece, sem redesenhar listas nem voltar as fotos.
function patchCard(id){
  const l = S.listings.get(id); if (!l) return;
  $$(`.card[data-id="${CSS.escape(id)}"]`).forEach(card => {
    card.classList.toggle("gone", statusOf(id) === "vermelho");
    const o = $(".ovl", card); if (o) o.outerHTML = overlay(l);
    const m = $(".meta", card); if (m) m.innerHTML = metaHtml(id);
    const n = noteOf(id), nb = $(".note1", card);
    if (n && nb) nb.textContent = n; else if (n) $(".body", card).insertAdjacentHTML("beforeend", `<div class="note1">${esc(n)}</div>`); else if (nb) nb.remove();
  });
}
let viewT;
function changed(id){
  if (id) patchCard(id);
  drawChips();
  if (S.sheet && (!id || id === S.sheet.id)) refreshSheet();
  clearTimeout(viewT);
  viewT = setTimeout(() => { const v = view(); if (v === "inicio" || v === "finalistas" || v === "tabela") drawView(v); if (v === "mapa") drawMap(); if ($("#cmp").open) drawCmp(); }, id ? 350 : 0);
}

/* ---------- telas ---------- */
function drawView(v){
  if (!S.loaded) return;
  if (v === "inicio") drawHome();
  else if (v === "imoveis") drawGrid();
  else if (v === "finalistas") drawFinal();
  else if (v === "mapa") drawMap();
  else if (v === "tabela") drawTable();
  drawCmpBar();
}
function render(){ drawChips(); drawBadge(); drawView(view()); }

function homeLists(){
  const all = [...S.listings.values()];
  const n = v => typeof v === "number" ? v : 1e9;
  const triage = all.filter(l => !statusOf(l.id) && (typeof l.total !== "number" || l.total <= 2000))
    .sort((a,b) => (isNew(b) - isNew(a)) || String(b.addedAt||"").localeCompare(String(a.addedAt||"")) || n(a.total) - n(b.total));
  const visits = all.filter(l => { const v = visitOf(l.id); return v && v.status !== "visitei"; })
    .sort((a,b) => { const va = visitOf(a.id), vb = visitOf(b.id); return (va.status === "agendada" ? 0 : 1) - (vb.status === "agendada" ? 0 : 1) || String(va.at||"9").localeCompare(String(vb.at||"9")); });
  return {triage, visits, fin: rankIds().map(id => S.listings.get(id))};
}
function drawHome(){
  const {triage, visits, fin} = homeLists(), c = counts();
  S.homeTriage = triage.map(l => l.id);
  const secTriage = `<section class="sec"><div class="sec-h"><h2>Para avaliar</h2><span class="c">${triage.length || ""}</span>${triage.length ? `<a href="#imoveis" data-go="new">Ver em lista</a>` : ""}</div>
    ${triage.length ? `<ul class="grid" id="triage">${triage.slice(0, S.triageAll || pcQ.matches ? 999 : 6).map(l => cardHtml(l, {decide: true})).join("")}</ul>${!S.triageAll && !pcQ.matches && triage.length > 6 ? `<button class="btn" style="width:100%;margin-top:12px" data-more>Mostrar mais ${triage.length - 6}</button>` : ""}` : `<div class="done">Tudo avaliado. Anúncios novos aparecem aqui.</div>`}</section>`;
  const secVis = visits.length ? `<section class="sec"><div class="sec-h"><h2>Visitas</h2><span class="c">${visits.length}</span><a href="#imoveis" data-go="visitas">Todas</a></div>
    <ul class="rows" data-list="visitas">${visits.map(l => rowHtml(l, `<span class="when">${esc(visitLabel(visitOf(l.id)))}</span>`)).join("")}</ul></section>` : "";
  const secFin = `<section class="sec"><div class="sec-h"><h2>Finalistas</h2><span class="c">${fin.length || ""}</span>${fin.length ? `<a href="#finalistas">Ordenar</a>` : ""}</div>
    ${fin.length ? `<ul class="rows" data-list="final">${fin.slice(0, 5).map((l,i) => `<li class="row" data-id="${esc(l.id)}" tabindex="0"><span class="n">${i+1}</span>${thumb(l)}<div class="x"><b>${esc(brl(l.total))} <span class="f" style="font-weight:400">${esc(brl(each(l)))} cada</span></b><span class="f">${esc(l.title)}</span></div>${whoHtml(l.id)}</li>`).join("")}</ul>` : `<div class="done">Abra um imóvel e marque Finalista para montar o ranking.</div>`}</section>`;
  const sum = [["amarelo","Viável"],["magenta","Talvez"],["juntos","Os dois curtiram"],["vermelho","Descartados"]].filter(([k]) => c[k]);
  const secSum = sum.length ? `<section class="sec"><ul class="rows">${sum.map(([k,t]) => `<li class="row" data-go="${k}" tabindex="0"><span class="dot ${k === "juntos" ? "d-final" : "d-" + k}" style="margin:0 4px"></span><div class="x"><b style="font-weight:600">${t}</b></div><span class="f">${c[k]}</span>${ICON.r}</li>`).join("")}</ul></section>` : "";
  $("#v-inicio").innerHTML = pcQ.matches
    ? `<div class="home"><div class="main">${secTriage}</div><div class="side">${secVis}${secFin}${secSum}</div></div>`
    : `<div class="home">${secVis}${secTriage}${secFin}${secSum}</div>`;
  watchImgs($("#v-inicio"));
}
function drawGrid(){
  const arr = visible(), hp = hiddenByPrice();
  S.gridIds = arr.map(l => l.id);
  let html = arr.map(l => cardHtml(l)).join("");
  if (!arr.length) html = `<li class="empty">${S.filter === "visitas" ? "Nenhuma visita marcada ainda." : S.filter === "juntos" ? "Ainda não há imóvel que os dois curtiram." : S.filter === "new" ? "Tudo avaliado." : S.listings.size ? `Nada com esses filtros.<br><button type="button" data-clear>Limpar filtros</button>` : "Ainda não há anúncios."}</li>`;
  else if (hp && +$("#price").value < 99999 && !["vermelho","visitas","final"].includes(S.filter)) html += `<li class="empty" style="padding:20px 0">${plural(hp, "imóvel acima do preço escolhido", "imóveis acima do preço escolhido")}. <button type="button" data-allprice>Mostrar</button></li>`;
  $("#grid").innerHTML = html;
  watchImgs($("#grid"));
}
$("#grid").addEventListener("click", e => {
  if (e.target.closest("[data-clear]")) { S.filter = "todos"; $("#q").value = ""; $("#price").value = "2000"; saveUi(); drawChips(); drawBadge(); drawGrid(); }
  if (e.target.closest("[data-allprice]")) { $("#price").value = "99999"; saveUi(); drawBadge(); drawGrid(); }
});
function drawFinal(){
  const ids = rankIds(), box = $("#flist");
  if (!ids.length) { box.innerHTML = `<li class="empty">Nenhum finalista ainda. Abra um imóvel e marque Finalista.</li>`; return; }
  box.innerHTML = ids.map((id,i) => { const l = S.listings.get(id);
    return `<li class="fi" data-id="${esc(id)}" tabindex="0"><button class="grip" data-drag aria-label="Arrastar para mudar a posição">${ICON.grip}</button><span class="rk">${i+1}</span>${thumb(l)}
      <div class="x">${priceHtml(l)}<span class="t">${esc(l.title)}</span><span class="f">${esc(factsLine(l))}</span><span class="f">${esc(distTiny(l))}</span><div class="meta">${metaHtml(id)}</div></div></li>`; }).join("");
  watchImgs(box);
}

/* ---------- arrastar no ranking ---------- */
{
  let drag = null;
  const box = $("#flist");
  box.addEventListener("pointerdown", e => {
    const h = e.target.closest("[data-drag]"); if (!h) return;
    const li = h.closest("li"); if (!li) return;
    e.preventDefault(); h.setPointerCapture(e.pointerId);
    drag = {li}; li.classList.add("dragging"); document.body.classList.add("is-dragging");
  });
  box.addEventListener("pointermove", e => {
    if (!drag) return;
    const y = e.clientY;
    if (y < 90) scrollBy(0, -12); else if (y > innerHeight - 90) scrollBy(0, 12);
    const over = [...box.children].find(li => li !== drag.li && (() => { const r = li.getBoundingClientRect(); return y > r.top && y < r.bottom; })());
    if (!over) return;
    const r = over.getBoundingClientRect();
    box.insertBefore(drag.li, y > r.top + r.height / 2 ? over.nextSibling : over);
    [...box.children].forEach((li, i) => { const n = $(".rk", li); if (n) n.textContent = i + 1; });
  });
  const end = () => {
    if (!drag) return;
    drag.li.classList.remove("dragging"); document.body.classList.remove("is-dragging");
    const ids = [...box.children].map(li => li.dataset.id).filter(Boolean); drag = null;
    if (ids.join() !== rankIds().join()) { setRanking(ids); toast("Ranking atualizado"); }
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}
function moveRank(id, d){
  const ids = rankIds(), i = ids.indexOf(id), j = i + d;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]]; setRanking(ids);
}

/* ---------- abrir imóvel ---------- */
function listFor(el){
  const list = el.closest("[data-list]")?.dataset.list;
  if (el.closest("#triage")) return S.homeTriage || [];
  if (list === "final" || el.closest("#flist")) return rankIds();
  if (list === "visitas") return homeLists().visits.map(l => l.id);
  if (el.closest("#grid")) return S.gridIds || [];
  return [];
}
function onListClick(e){
  if (e.target.closest("[data-more]")) { S.triageAll = true; drawHome(); return; }
  const go = e.target.closest("[data-go]");
  if (go) { e.preventDefault(); S.filter = go.dataset.go; location.hash = "#imoveis"; if (view() === "imoveis") { drawChips(); drawGrid(); } return; }
  const b = e.target.closest("[data-a]");
  const card = e.target.closest("[data-id]"); if (!card) return;
  const id = card.dataset.id;
  if (b) {
    const a = b.dataset.a;
    if (a === "prev" || a === "next") { const sc = $(".sc", card); sc.scrollBy({left: (a === "next" ? 1 : -1) * sc.clientWidth, behavior: "smooth"}); return; }
    if (a === "status") { triage(card, id, b.dataset.s); return; }
  }
  if (e.target.closest("[data-drag], a")) return;
  openSheet(id, listFor(card), {ctx: card.closest("#triage") ? "triage" : ""});
}
function triage(card, id, s){
  const li = card.closest("li");
  card.classList.add("out");
  setTimeout(() => { setStatus(id, s, "triagem"); if (li && li.parentElement?.id === "triage") li.remove(); }, 180);
}
function onScroll(e){ const sc = e.target; if (!sc.classList?.contains("sc")) return; const c = sc.parentElement.querySelector(".cnt"); if (c) c.textContent = (Math.round(sc.scrollLeft / sc.clientWidth) + 1) + "/" + sc.children.length; sc.querySelectorAll("img[data-fs]").forEach(hydrate); }
for (const box of [$("#v-inicio"), $("#grid"), $("#flist")]) {
  box.addEventListener("click", onListClick); box.addEventListener("scroll", onScroll, true);
  box.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("[data-id]")) onListClick(e); });
}

/* ---------- ficha do imóvel ---------- */
const SH = $("#sheet");
function openSheet(id, list, opts = {}){
  if (!S.listings.has(id)) return;
  list = list && list.includes(id) ? list : [id];
  const wasOpen = SH.open;
  S.sheet = {id, list, ctx: opts.ctx || ""};
  drawSheet();
  if (!wasOpen) { SH.showModal(); history.pushState({sheet: 1}, ""); document.body.style.overflow = "hidden"; }
  $("#sh-body").scrollTop = 0;
}
function closeSheet(fromPop){
  if (!SH.open) return;
  if (S.sheet) flushNote(S.sheet.id);
  SH.close();
}
SH.addEventListener("close", () => { if (S.sheet) flushNote(S.sheet.id); S.sheet = null; document.body.style.overflow = ""; if (history.state?.sheet) history.back(); });
SH.addEventListener("click", e => { if (e.target === SH) closeSheet(); });
$("#sh-close").addEventListener("click", () => closeSheet());
function advance(id){
  setTimeout(() => { if (!S.sheet || S.sheet.id !== id) return; const {list} = S.sheet; const next = list.slice(list.indexOf(id) + 1).find(x => !statusOf(x)); if (next) { S.sheet.id = next; drawSheet(); $("#sh-body").scrollTop = 0; } else closeSheet(); }, 450);
}
function stepSheet(d){ if (!S.sheet) return; const {id, list} = S.sheet, i = list.indexOf(id), j = i + d; if (j < 0 || j >= list.length) return; flushNote(id); S.sheet.id = list[j]; drawSheet(); $("#sh-body").scrollTop = 0; }
$("#sh-prev").addEventListener("click", () => stepSheet(-1));
$("#sh-next").addEventListener("click", () => stepSheet(1));
SH.addEventListener("keydown", e => { if (e.target.matches("textarea, input") || !S.sheet) return; if (e.key === "ArrowLeft") stepSheet(-1); if (e.key === "ArrowRight") stepSheet(1);
  const k = {"1": "vermelho", "2": "magenta", "3": "amarelo", "4": "final"}[e.key]; if (k) { const b = $(`#sb-status [data-s="${k}"]`); if (b) b.click(); } });

function vsFirst(l){
  const top = rankIds()[0]; if (!top || top === l.id) return "";
  const t = S.listings.get(top); if (!t) return "";
  const out = [];
  const d = (a, b) => typeof a === "number" && typeof b === "number" ? a - b : null;
  const c = d(each(l), each(t)); if (c) out.push([c < 0, `${brl(Math.abs(c))} ${c < 0 ? "a menos" : "a mais"} cada`]);
  const w = d(l.distWork, t.distWork); if (w && Math.abs(w) >= .3) out.push([w < 0, `${km(Math.abs(w))} ${w < 0 ? "mais perto" : "mais longe"} do trabalho`]);
  const n = d(l.distNs, t.distNs); if (n && Math.abs(n) >= .3) out.push([n < 0, `${km(Math.abs(n))} ${n < 0 ? "mais perto" : "mais longe"} da N. Suíça`]);
  const a = d(l.area, t.area); if (a) out.push([a > 0, `${Math.abs(a)} m² ${a > 0 ? "maior" : "menor"}`]);
  if (!out.length) return "";
  return `<div class="blk"><h3>Comparado ao 1º finalista</h3><div class="vs">${out.map(([good, t]) => `<span class="${good ? "g" : "b"}">${esc(t)}</span>`).join("")}</div></div>`;
}
function statusBlock(id){
  const s = statusOf(id), r = rankOf(id), n = rankIds().length;
  return `<div class="seg status" role="group" aria-label="Status">${[["vermelho","Descartar"],["magenta","Talvez"],["amarelo","Viável"],["final","Finalista"]].map(([k,t]) => `<button type="button" data-a="status" data-s="${k}" aria-pressed="${s === k}">${k === "final" ? "" : `<span class="dot d-${k}"></span>`}${t}</button>`).join("")}</div>
    ${s === "final" ? `<div class="rkc"><b style="color:var(--ink)">${r + 1}º</b> de ${n}<span style="flex:1"></span><button class="btn" data-a="rk" data-d="-1"${r === 0 ? " disabled" : ""} aria-label="Subir no ranking">${ICON.up}Subir</button><button class="btn" data-a="rk" data-d="1"${r === n - 1 ? " disabled" : ""} aria-label="Descer no ranking">${ICON.down}Descer</button></div>` : ""}`;
}
function votesBlock(id){
  const v = votesOf(id);
  return peopleKnown().map(p => { const x = v[p] || 0, mine = !S.me || p === S.me;
    return `<div class="pp"><span class="nm">${esc(p)}${p === S.me ? "<small>você</small>" : ""}</span><button class="vb y" data-a="vote" data-p="${esc(p)}" data-v="1" aria-pressed="${x === 1}" aria-label="${esc(p)} curtiu"${mine ? "" : " disabled"}>${ICON.yes}</button><button class="vb n" data-a="vote" data-p="${esc(p)}" data-v="-1" aria-pressed="${x === -1}" aria-label="${esc(p)} não curtiu"${mine ? "" : " disabled"}>${ICON.no}</button></div>`; }).join("");
}
function visitBlock(id){
  const v = visitOf(id) || {};
  return `<div class="seg" role="group" aria-label="Visita">${VISIT.map(([k,t]) => `<button type="button" data-a="visit" data-s="${k}" aria-pressed="${v.status === k}">${t}</button>`).join("")}</div>
    ${v.status === "agendada" || v.status === "visitei" ? `<input type="datetime-local" class="vdate" data-a="vdate" value="${esc(v.at || "")}" aria-label="Data da visita">` : ""}`;
}
function drawSheet(){
  const {id, list} = S.sheet, l = S.listings.get(id), i = list.indexOf(id);
  $("#sh-pos").textContent = list.length > 1 ? `${i + 1} de ${list.length}` : "";
  $("#sh-prev").disabled = i <= 0; $("#sh-next").disabled = i >= list.length - 1;
  $("#sh-prev").hidden = $("#sh-next").hidden = list.length < 2;
  const url = safeUrl(l.url), pm = perM2(l), inC = S.cmp.includes(id);
  const costs = [["Aluguel",l.aluguel],["Condomínio",l.condominio],["IPTU",l.iptu],["Seguro incêndio",l.seguro],["Taxa de serviço",l.taxa],["Outros",l.outros]].filter(([,v]) => typeof v === "number" && v > 0);
  const kv = [["Cada um", brl(each(l))], ["Área", l.area ? l.area + " m²" : ""], ["Por m²", brl(pm)], ["Quartos", l.quartos != null ? String(l.quartos) : ""],
    ["Até a N. Suíça", l.distNs != null ? (l.distAprox ? "≈" : "") + km(l.distNs) : ""], ["Até o trabalho", l.distWork != null ? (l.distAprox ? "≈" : "") + km(l.distWork) : ""],
    ["Vagas", l.vagas ? String(l.vagas) : ""], ["Pet", l.pets === true ? "Aceita" : l.pets === false ? "Não aceita" : ""]].filter(([,v]) => v);
  const tags = [l.mobiliado === true ? "Mobiliado" : "", situacao(l), typeof l.caucao === "string" && l.caucao && !/^(não|nao)/i.test(l.caucao) ? "Caução: " + l.caucao : ""].filter(Boolean);
  $("#sh-body").innerHTML = `${gallery(l, "gal")}
  <div class="sh-in" data-id="${esc(id)}">
    <div class="hd"><div class="pr"><b>${esc(brl(l.total) || "Preço a confirmar")}</b>${l.total ? "<span>por mês</span>" : ""}</div><div class="t">${esc(l.title)}</div><div class="f">${esc(factsLine(l))}</div></div>
    ${kv.length ? `<div class="kv">${kv.map(([k,v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join("")}</div>` : ""}
    ${vsFirst(l)}
    <div class="blk"><h3>Status</h3><div id="sb-status">${statusBlock(id)}</div></div>
    <div class="blk"><h3>Votos</h3><div class="ppl" id="sb-votes">${votesBlock(id)}</div></div>
    <div class="blk"><h3>Visita</h3><div id="sb-visit">${visitBlock(id)}</div></div>
    <div class="blk"><h3>Nota de vocês</h3><textarea class="note" data-a="note" placeholder="O que acharam, o que perguntar" aria-label="Nota">${esc(noteOf(id))}</textarea></div>
    ${costs.length ? `<div class="blk"><h3>Custos por mês</h3><div class="costs">${costs.map(([k,v]) => `<div><span>${k}</span>${esc(brl(v))}</div>`).join("")}<div class="tot"><span style="color:inherit">Total</span>${esc(brl(l.total))}</div></div></div>` : ""}
    ${tags.length ? `<div class="tags">${tags.map(t => `<span class="tag${/Caução|indispon|alugad/i.test(t) ? " w" : ""}">${esc(t)}</span>`).join("")}</div>` : ""}
    ${l.descricao ? `<p class="desc">${esc(l.descricao)}</p>` : ""}
    <div class="links">${url ? `<a class="btn pri" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${ICON.ext}Abrir anúncio${l.site ? " no " + esc(l.site) : ""}</a>` : ""}
      <button class="btn" type="button" data-a="cmp" aria-pressed="${inC}">${ICON.cmp}${inC ? "Na comparação" : "Comparar"}</button>
      ${shared() && !photoKeys(l).length ? `<button class="btn" type="button" data-a="photo">${ICON.cam}Adicionar fotos</button>` : ""}</div>
  </div>`;
  watchImgs($("#sh-body"));
}
function refreshSheet(){
  if (!S.sheet || !SH.open) return;
  const id = S.sheet.id;
  if (!S.listings.has(id)) return;
  const st = $("#sb-status"); if (st) st.innerHTML = statusBlock(id);
  const vo = $("#sb-votes"); if (vo) vo.innerHTML = votesBlock(id);
  const vi = $("#sb-visit"); if (vi && !vi.contains(document.activeElement)) vi.innerHTML = visitBlock(id);
  const ta = $("#sh-body textarea.note"), note = noteOf(id);
  if (ta && document.activeElement !== ta && ta.value !== note && !noteTimers[id]) ta.value = note;
  const cb = $('#sh-body [data-a="cmp"]'); if (cb) { const inC = S.cmp.includes(id); cb.setAttribute("aria-pressed", inC); cb.lastChild.textContent = inC ? "Na comparação" : "Comparar"; }
}
$("#sh-body").addEventListener("scroll", onScroll, true);
$("#sh-body").addEventListener("click", async e => {
  const im = e.target.closest(".sc img");
  if (im) { const sc = im.parentElement; lbOpen([...sc.querySelectorAll("img")].map(x => x.dataset.k), [...sc.children].indexOf(im)); return; }
  const b = e.target.closest("[data-a]"); if (!b || !S.sheet) return;
  const id = S.sheet.id, a = b.dataset.a;
  if (a === "prev" || a === "next") { const sc = $("#sh-body .sc"); sc.scrollBy({left: (a === "next" ? 1 : -1) * sc.clientWidth, behavior: "smooth"}); }
  if (a === "status") { flushNote(id); setStatus(id, b.dataset.s, S.sheet.ctx === "triage" ? "triagem" : "ficha"); if (S.sheet.ctx === "triage" && statusOf(id)) advance(id); }
  if (a === "rk") moveRank(id, +b.dataset.d);
  if (a === "cmp") toggleCmp(id);
  if (a === "photo") pickPhotos(id);
  if (a === "vote") {
    if (!S.me) { await askMe(); if (!S.me) return; }
    if (b.dataset.p !== S.me) { toast("Seu voto fica na linha " + S.me); return; }
    const v = +b.dataset.v, cur = votesOf(id)[S.me] || 0; setMark(id, {votes: {[S.me]: cur === v ? 0 : v}});
  }
  if (a === "visit") { const v = visitOf(id), s = b.dataset.s; setMark(id, {visit: v && v.status === s ? {status: "", at: ""} : {status: s, at: v?.at || ""}}); if (s === "agendada" && !(v?.at)) setTimeout(() => { const d = $("#sh-body .vdate"); d?.focus(); try { d?.showPicker?.(); } catch {} }, 60); }
});
$("#sh-body").addEventListener("change", e => { if (e.target.dataset?.a === "vdate" && S.sheet) { const id = S.sheet.id, v = visitOf(id) || {status: "agendada"}; setMark(id, {visit: {status: v.status, at: e.target.value}}); } });
const noteTimers = {}, noteVals = {};
function flushNote(id){
  if (!noteTimers[id]) return;
  clearTimeout(noteTimers[id]); delete noteTimers[id];
  const v = noteVals[id], cur = S.marks.get(id) || {}; if ((cur.note||"") === v) return;
  setMark(id, {note: v});
}
$("#sh-body").addEventListener("input", e => { if (e.target.dataset.a !== "note" || !S.sheet) return; const id = S.sheet.id; noteVals[id] = e.target.value; clearTimeout(noteTimers[id]); noteTimers[id] = setTimeout(() => flushNote(id), 900); });
$("#sh-body").addEventListener("focusout", e => { if (e.target.dataset?.a === "note" && S.sheet) flushNote(S.sheet.id); });
addEventListener("pagehide", () => Object.keys(noteTimers).forEach(flushNote));

/* ---------- fotos em tela cheia ---------- */
const LB = {el: $("#lb"), list: [], i: 0};
async function lbShow(){
  const n = LB.list.length; LB.i = (LB.i + n) % n; const i = LB.i;
  $(".lc", LB.el).textContent = n > 1 ? (i+1) + " / " + n : ""; $(".lp", LB.el).hidden = $(".ln", LB.el).hidden = n < 2;
  const src = await resolve(LB.list[i]); if (LB.i === i && !LB.el.hidden) $("img", LB.el).src = src;
  if (n > 1) resolve(LB.list[(i+1) % n]).then(s => { if (s) new Image().src = s; });
}
function lbOpen(list, i){ if (!list.length) return; LB.list = list; LB.i = i; LB.el.hidden = false; history.pushState({lb: 1}, ""); lbShow(); if (SH.open) SH.appendChild(LB.el); $(".lx", LB.el).focus(); }
function lbClose(fromPop){ if (LB.el.hidden) return; LB.el.hidden = true; $("img", LB.el).removeAttribute("src"); document.body.appendChild(LB.el); if (!fromPop && history.state?.lb) history.back(); }
addEventListener("popstate", () => {
  if (!LB.el.hidden) { lbClose(true); return; }
  if (SH.open && !history.state?.sheet) { SH.close(); return; }
  if ($("#cmp").open && !history.state?.cmp) $("#cmp").close();
});
LB.el.addEventListener("click", e => { if (e.target.closest(".lp")) { LB.i--; lbShow(); } else if (e.target.closest(".ln")) { LB.i++; lbShow(); } else if (e.target.closest(".lx") || e.target === LB.el) lbClose(); });
addEventListener("keydown", e => { if (LB.el.hidden) return; e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); lbClose(); } if (e.key === "ArrowLeft") { LB.i--; lbShow(); } if (e.key === "ArrowRight") { LB.i++; lbShow(); } }, true);
{ let x0 = null; LB.el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, {passive: true}); LB.el.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { LB.i += dx < 0 ? 1 : -1; lbShow(); } }); }

/* ---------- tabela de comparação ---------- */
const yesNo = (v, a, b) => v === true ? a : v === false ? b : null;
const ROWS = [
  {k: "total", l: "Total por mês", f: l => l.total, fmt: brl, dir: -1},
  {k: "each", l: "Para cada um", f: each, fmt: brl, dir: -1},
  {k: "ns", l: "Até a Nova Suíça", f: l => l.distNs, fmt: km, dir: -1},
  {k: "work", l: "Até o trabalho", f: l => l.distWork, fmt: km, dir: -1},
  {k: "area", l: "Área", f: l => l.area, fmt: v => v + " m²", dir: 1},
  {k: "m2", l: "Por m²", f: perM2, fmt: brl, dir: -1},
  {k: "quartos", l: "Quartos", f: l => l.quartos, fmt: String, dir: 1},
  {k: "vagas", l: "Vagas", f: l => l.vagas ?? null, fmt: String, dir: 1},
  {k: "aluguel", l: "Aluguel", f: l => l.aluguel, fmt: brl, dir: -1, soft: 1},
  {k: "cond", l: "Condomínio + IPTU", f: l => (l.condominio || 0) + (l.iptu || 0) || null, fmt: brl, dir: -1, soft: 1},
  {k: "pet", l: "Pet", f: l => yesNo(l.pets, "Aceita", "Não"), fmt: v => v, cat: "Aceita"},
  {k: "mob", l: "Mobiliado", f: l => yesNo(l.mobiliado, "Sim", "Não"), fmt: v => v, cat: "Sim"},
  {k: "votes", l: "Votos", f: l => { const v = Object.values(votesOf(l.id)); return v.length ? v.reduce((a,b) => a + b, 0) : null; }, html: l => whoHtml(l.id) || "–", dir: 1},
  {k: "visit", l: "Visita", f: l => visitOf(l.id) ? visitLabel(visitOf(l.id)) : null, fmt: v => v},
  {k: "note", l: "Nota", f: l => noteOf(l.id) || null, fmt: v => v, note: 1}
];
function tableIds(set){
  const all = [...S.listings.values()], r = rankIds();
  if (set === "final") return r;
  const want = set === "viavel" ? ["final","amarelo"] : ["final","amarelo","magenta"];
  const ord = s => ({final: 0, amarelo: 1, magenta: 2})[s];
  return all.filter(l => want.includes(statusOf(l.id))).sort((a,b) => ord(statusOf(a.id)) - ord(statusOf(b.id)) || (r.indexOf(a.id) - r.indexOf(b.id)) || (a.total || 1e9) - (b.total || 1e9)).map(l => l.id);
}
function tableHtml(ids, opts = {}){
  let ls = ids.map(id => S.listings.get(id)).filter(Boolean);
  const sort = opts.sort && ROWS.find(r => r.k === opts.sort.k);
  if (sort) { const n = v => typeof v === "number" ? v : null; ls = [...ls].sort((a,b) => { const va = sort.f(a), vb = sort.f(b); if (va == null) return 1; if (vb == null) return -1; const d = (n(va) != null && n(vb) != null) ? va - vb : String(va).localeCompare(String(vb)); return opts.sort.desc ? -d : d; }); }
  const head = `<thead><tr><th>${ls.length} ${ls.length === 1 ? "imóvel" : "imóveis"}</th>${ls.map(l => { const r = rankOf(l.id), s = statusOf(l.id);
    return `<th data-col="${esc(l.id)}"><div class="col" data-id="${esc(l.id)}">${thumb(l, photoKeys(l).length ? "" : "ni")}<div class="cr">${r >= 0 ? `<span class="rk">${r + 1}º</span>` : pill(l.id)}${opts.drag ? `<span class="cgrip" data-cgrip title="Arraste para mudar o ranking">${ICON.grip}</span>` : ""}</div><div class="ct">${esc(l.title)}</div></div></th>`; }).join("")}</tr></thead>`;
  const body = ROWS.map(row => {
    const vals = ls.map(row.f), nums = vals.filter(v => typeof v === "number");
    let best = null, worst = null;
    if (row.dir && new Set(nums).size > 1 && !row.soft) { best = row.dir < 0 ? Math.min(...nums) : Math.max(...nums); const w = row.dir < 0 ? Math.max(...nums) : Math.min(...nums); worst = nums.length > 2 && nums.filter(x => x === w).length === 1 ? w : null; }
    const cats = row.cat ? vals.filter(v => v != null) : [];
    const on = sort && sort.k === row.k;
    return `<tr><th data-sort="${row.k}" class="${on ? "on" + (opts.sort.desc ? " desc" : "") : ""}${row.note ? " nosort" : ""}">${row.l}</th>${ls.map((l, i) => { const v = vals[i];
      const cls = v != null && v === best ? "best" : v != null && v === worst ? "worst" : row.cat && v === row.cat && new Set(cats).size > 1 ? "best" : row.note ? "nt" : "";
      return `<td${cls ? ` class="${cls}"` : ""}>${row.html ? row.html(l) : v == null || v === "" ? "–" : esc(row.fmt(v))}</td>`; }).join("")}</tr>`; }).join("");
  return `<table class="tbl">${head}<tbody>${body}</tbody></table>`;
}
function drawTable(){
  const ids = tableIds(S.tset), drag = S.tset === "final" && !S.tsort && ids.length > 1;
  const sets = [["final","Finalistas"],["viavel","Finalistas e viáveis"],["talvez","Com talvez"]];
  const box = $("#v-tabela");
  const sx = box.querySelector(".tbx")?.scrollLeft || 0;
  box.innerHTML = `<div class="tb-tools"><div class="seg" style="width:auto;display:inline-grid">${sets.map(([k,t]) => `<button type="button" data-set="${k}" aria-pressed="${S.tset === k}" style="padding:0 14px">${t}</button>`).join("")}</div><span class="sp"></span>
    ${S.tsort ? `<button class="btn" type="button" data-unsort>${S.tset === "final" ? "Voltar à ordem do ranking" : "Tirar ordenação"}</button>` : `<span class="f" style="color:var(--faint)">${drag ? "Arraste as colunas para mudar o ranking. Clique numa linha para ordenar." : "Clique numa linha para ordenar."}</span>`}</div>
    ${ids.length ? `<div class="tbx">${tableHtml(ids, {sort: S.tsort, drag})}</div>` : `<div class="empty">${S.tset === "final" ? "Nenhum finalista ainda." : "Nada marcado ainda."}</div>`}`;
  const tbx = box.querySelector(".tbx"); if (tbx) tbx.scrollLeft = sx;
  watchImgs(box);
}
$("#v-tabela").addEventListener("click", e => {
  const set = e.target.closest("[data-set]"); if (set) { S.tset = set.dataset.set; S.tsort = null; saveUi(); drawTable(); return; }
  if (e.target.closest("[data-unsort]")) { S.tsort = null; drawTable(); return; }
  const th = e.target.closest("th[data-sort]"); if (th && !th.classList.contains("nosort")) { const k = th.dataset.sort, row = ROWS.find(r => r.k === k); S.tsort = S.tsort && S.tsort.k === k ? {k, desc: !S.tsort.desc} : {k, desc: row.dir > 0 || !!row.cat}; drawTable(); return; }
  if (e.target.closest("[data-cgrip]")) return;
  const col = e.target.closest(".col[data-id]"); if (col) openSheet(col.dataset.id, [...$$("#v-tabela th[data-col]")].map(t => t.dataset.col));
});
// Arrastar colunas muda o ranking.
{
  let d = null;
  const box = $("#v-tabela");
  box.addEventListener("pointerdown", e => { const g = e.target.closest("[data-cgrip]"); if (!g) return; const th = g.closest("th"); e.preventDefault(); g.setPointerCapture(e.pointerId); d = {th, id: th.dataset.col, to: null, after: false}; th.classList.add("dragcol"); document.body.classList.add("is-dragging"); });
  box.addEventListener("pointermove", e => {
    if (!d) return;
    const ths = $$("#v-tabela th[data-col]");
    ths.forEach(t => t.classList.remove("dropl", "dropr"));
    const t = ths.find(t => { const r = t.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; });
    const tbx = box.querySelector(".tbx"), r0 = tbx.getBoundingClientRect();
    if (e.clientX < r0.left + 180) tbx.scrollLeft -= 14; else if (e.clientX > r0.right - 40) tbx.scrollLeft += 14;
    if (!t || t === d.th) { d.to = null; return; }
    const r = t.getBoundingClientRect(); d.after = e.clientX > r.left + r.width / 2; d.to = t.dataset.col;
    t.classList.add(d.after ? "dropr" : "dropl");
  });
  const end = () => {
    if (!d) return;
    const {id, to, after, th} = d; d = null; th.classList.remove("dragcol"); document.body.classList.remove("is-dragging");
    $$("#v-tabela th").forEach(t => t.classList.remove("dropl", "dropr"));
    if (!to) return;
    const ids = rankIds().filter(x => x !== id); let j = ids.indexOf(to); if (after) j++; ids.splice(j, 0, id);
    setRanking(ids); toast("Ranking atualizado");
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}

/* ---------- comparar (celular e computador) ---------- */
function toggleCmp(id){
  if (S.cmp.includes(id)) S.cmp = S.cmp.filter(x => x !== id);
  else { if (S.cmp.length >= 4) { toast("Dá para comparar até 4"); return; } S.cmp = [...S.cmp, id]; }
  saveUi(); refreshSheet(); drawCmpBar(); if ($("#cmp").open) drawCmp();
}
function drawCmpBar(){
  const ids = S.cmp.filter(id => S.listings.has(id)), bar = $("#cmpbar");
  bar.hidden = !ids.length;
  if (ids.length) $("#cmpbar-t").textContent = ids.length === 1 ? "1 imóvel para comparar" : `${ids.length} imóveis para comparar`;
  $("#cmpbar-go").disabled = ids.length < 2;
}
function drawCmp(){ const ids = S.cmp.filter(id => S.listings.has(id)); $("#cmp-body").innerHTML = tableHtml(ids, {}); watchImgs($("#cmp-body")); }
$("#cmpbar-go").addEventListener("click", () => { drawCmp(); $("#cmp").showModal(); history.pushState({cmp: 1}, ""); });
$("#cmpbar-clear").addEventListener("click", () => { S.cmp = []; saveUi(); drawCmpBar(); refreshSheet(); });
$("#cmp-close").addEventListener("click", () => { $("#cmp").close(); });
$("#cmp").addEventListener("close", () => { if (history.state?.cmp) history.back(); });
$("#cmp-body").addEventListener("click", e => { const col = e.target.closest(".col[data-id]"); if (col) { $("#cmp").close(); setTimeout(() => openSheet(col.dataset.id, S.cmp.slice()), 50); } });

/* ---------- mapa ---------- */
function loadLeaflet(){
  if (leafletP) return leafletP;
  leafletP = new Promise((ok, bad) => {
    const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(css);
    const s = document.createElement("script"); s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; s.onload = () => ok(window.L); s.onerror = bad; document.head.appendChild(s);
  });
  return leafletP;
}
async function openMap(){
  S.mapOn = true;
  try { await loadLeaflet(); } catch { $("#map").innerHTML = `<p class="empty">Não consegui carregar o mapa. Confira a internet.</p>`; return; }
  if (view() !== "mapa") return;
  if (!LMap) {
    LMap = L.map("map", {zoomControl: true, attributionControl: true}).setView([-19.935, -43.975], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(LMap);
    for (const [p, name] of [[NS, "Nova Suíça"], [WORK, "Trabalho"]]) {
      L.circle(p, {radius: 5000, color: "#141414", weight: 1, opacity: .35, dashArray: "4 6", fill: false, interactive: false}).addTo(LMap);
      L.marker(p, {icon: L.divIcon({className: "", html: `<span class="pin ref">${name}</span>`, iconSize: null}), keyboard: false, zIndexOffset: -100}).addTo(LMap);
    }
    LLayer = L.layerGroup().addTo(LMap);
  }
  LMap.invalidateSize({animate: false});
  drawMap(true);
  setTimeout(() => { LMap && LMap.invalidateSize(); }, 60);
}
function shortPrice(n){ return typeof n === "number" ? (n / 1000).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " mil" : "?"; }
function drawMap(fit){
  if (!LMap || !S.loaded || view() !== "mapa") return;
  LLayer.clearLayers();
  const arr = visible().filter(l => typeof l.lat === "number" && typeof l.lng === "number");
  S.mapIds = arr.map(l => l.id);
  const pts = [];
  for (const l of arr) {
    const s = statusOf(l.id), c = colorOf(l.id), rk = rankOf(l.id);
    const html = `<span class="pin${s === "final" ? " fin" : c ? " c-" + c : ""}">${rk >= 0 ? `${rk+1}º · ` : ""}${shortPrice(l.total)}</span>`;
    const m = L.marker([l.lat, l.lng], {icon: L.divIcon({className: "", html, iconSize: null}), riseOnHover: true, zIndexOffset: s === "final" ? 400 : c === "amarelo" ? 300 : c === "magenta" ? 200 : 0});
    const k = photoKeys(l)[0];
    m.bindPopup(() => `<div class="mpop" data-open="${esc(l.id)}">${k && !k.startsWith("fs:") ? `<img src="${esc(k)}" alt="">` : ""}<b>${esc(brl(l.total))}</b> <span class="f">${esc(brl(each(l)))} cada</span><div class="t" style="margin-top:2px">${esc(l.title)}</div><div class="f">${esc(factsLine(l))}</div><button class="btn pri" style="width:100%;margin-top:10px;height:38px">Ver imóvel</button></div>`, {maxWidth: 240, minWidth: 220});
    m.addTo(LLayer); pts.push([l.lat, l.lng]);
  }
  $("#mapcount").textContent = arr.length ? plural(arr.length, "imóvel", "imóveis") + " no mapa" : "Nenhum imóvel com esses filtros";
  if (fit && pts.length) { S.mapFitted = true; const near = arr.filter(l => (l.distNs ?? 0) <= 12).map(l => [l.lat, l.lng]); LMap.fitBounds(L.latLngBounds([...(near.length ? near : pts), NS, WORK]).pad(0.06), {maxZoom: 15}); }
}
$("#map").addEventListener("click", e => { const b = e.target.closest("[data-open]"); if (b) { LMap.closePopup(); openSheet(b.dataset.open, S.mapIds); } });

/* ---------- fotos enviadas pelo celular ---------- */
function shrink(file){
  return new Promise((ok, bad) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(u);
      const s = Math.min(1, 1100 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      let q = 0.82, d = c.toDataURL("image/jpeg", q);
      while (d.length > 900000 && q > 0.4) { q -= 0.12; d = c.toDataURL("image/jpeg", q); }
      ok(d);
    };
    img.onerror = () => { URL.revokeObjectURL(u); bad(new Error("imagem")); };
    img.src = u;
  });
}
async function storePhotos(listingId, dataUrls){
  const keys = [];
  for (const d of dataUrls) {
    const pid = listingId + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    await S.F.setDoc(S.F.doc(S.fs, "fotos", pid), {data: d, listing: listingId});
    keys.push("fs:" + pid); fsCache.set("fs:" + pid, d);
  }
  return keys;
}
function pickPhotos(id){
  if (!shared()) return;
  const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true;
  inp.onchange = async () => {
    try {
      msg("Enviando fotos…", true);
      const datas = []; for (const f of inp.files) if (f.type.startsWith("image/")) datas.push(await shrink(f));
      if (!datas.length) { msg(""); return; }
      const keys = await storePhotos(id, datas);
      await S.F.setDoc(S.F.doc(S.fs, "listings", id), {extraPhotos: S.F.arrayUnion(...keys)}, {merge: true});
      msg("");
    } catch(e) { onErr(e); }
  };
  inp.click();
}

/* ---------- adicionar anúncio ---------- */
const dlg = $("#dlg");
$("#addbtn").addEventListener("click", () => { $("#menu").open = false;
  if (!shared()) { msg("Para adicionar anúncios, o banco de dados precisa estar ligado."); return; }
  $("#f-err").textContent = ""; dlg.showModal();
});
$("#f-cancel").addEventListener("click", () => dlg.close());
$("#addForm").addEventListener("submit", async e => {
  e.preventDefault();
  const num = id => { const v = $(id).value; return v === "" ? null : +v; };
  const title = $("#f-title").value.trim(), total = num("#f-total");
  if (!title || total == null) { $("#f-err").textContent = "Preencha o endereço e o preço total."; return; }
  if (total > 2000) { $("#f-err").textContent = "Acima de R$ 2.000 não entra na lista."; return; }
  const url = safeUrl($("#f-url").value.trim());
  const id = "man-" + Date.now().toString(36) + Math.random().toString(36).slice(2,6);
  $("#f-save").disabled = true; $("#f-err").textContent = "Salvando…";
  try {
    const datas = []; for (const f of $("#f-photos").files) if (f.type.startsWith("image/")) datas.push(await shrink(f));
    const photos = datas.length ? await storePhotos(id, datas) : [];
    let site = ""; try { if (url) site = new URL(url).hostname.replace(/^www\./,"").split(".")[0]; } catch {}
    const doc = {id, source: "manual", site, title, bairro: $("#f-bairro").value.trim(), cidade: "Belo Horizonte", tipo: $("#f-tipo").value, total,
      aluguel: num("#f-aluguel"), condominio: num("#f-cond"), iptu: num("#f-iptu"), quartos: num("#f-quartos"), area: num("#f-area"),
      distNs: num("#f-dns"), distWork: num("#f-dw"), descricao: $("#f-desc").value.trim(), photos, addedAt: new Date().toISOString()};
    if (url) { doc.url = url; doc.key = "url:" + url; }
    for (const k of Object.keys(doc)) if (doc[k] === null || doc[k] === "") delete doc[k];
    doc.title = title;
    await S.F.setDoc(S.F.doc(S.fs, "listings", id), doc);
    $("#addForm").reset(); dlg.close();
  } catch(err) { onErr(err); $("#f-err").textContent = "Não consegui salvar."; }
  finally { $("#f-save").disabled = false; }
});

/* ---------- importar anúncios novos da busca automática ---------- */
const NUM = ["total","aluguel","condominio","iptu","seguro","taxa","outros","area","quartos","banheiros","vagas","comodos","distNs","distWork"];
const STR = ["key","source","site","title","bairro","cidade","tipo","situacao","descricao","addedAt"];
function clean(a){
  if (!a || typeof a !== "object") return null;
  const id = String(a.id || "");
  if (!/^[A-Za-z0-9_-]{2,80}$/.test(id) || typeof a.total !== "number" || !a.title) return null;
  const d = {id};
  for (const k of NUM) if (typeof a[k] === "number" && isFinite(a[k])) d[k] = a[k];
  for (const k of STR) if (typeof a[k] === "string" && a[k]) d[k] = a[k].slice(0, 600);
  for (const k of ["mobiliado","pets","distAprox"]) if (typeof a[k] === "boolean") d[k] = a[k];
  if (safeUrl(a.url)) d.url = a.url;
  d.source = d.source || "busca";
  d.addedAt = d.addedAt || new Date().toISOString();
  return d;
}
$("#impbtn").addEventListener("click", () => { $("#menu").open = false;
  if (!shared()) { msg("Para importar, o banco de dados precisa estar ligado."); return; }
  $("#impfile").value = ""; $("#impfile").click();
});
$("#impfile").addEventListener("change", async () => {
  const files = [...$("#impfile").files]; if (!files.length) return;
  let added = 0, skipped = 0, bad = 0, lastRun = null;
  const keys = new Set([...S.listings.values()].map(l => l.key).filter(Boolean));
  try {
    for (const f of files) {
      let j; try { j = JSON.parse(await f.text()); } catch { bad++; continue; }
      const list = Array.isArray(j) ? j : Array.isArray(j?.anuncios) ? j.anuncios : null;
      if (!list) { bad++; continue; }
      if (typeof j.lastRun === "string" && !isNaN(Date.parse(j.lastRun)) && (!lastRun || j.lastRun > lastRun)) lastRun = j.lastRun;
      for (const a of list) {
        const d = clean(a);
        if (!d) { bad++; continue; }
        if (S.listings.has(d.id) || (d.key && keys.has(d.key))) { skipped++; continue; }
        msg(`Importando ${d.title}…`, true);
        const fotos = (Array.isArray(a.fotos) ? a.fotos : []).filter(x => typeof x === "string" && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+\/=]+$/.test(x) && x.length < 1000000).slice(0, 12);
        d.photos = fotos.length ? await storePhotos(d.id, fotos) : [];
        await S.F.setDoc(S.F.doc(S.fs, "listings", d.id), d);
        S.remote.set(d.id, d); if (d.key) keys.add(d.key); added++;
      }
    }
    if (lastRun && (!S.remoteRun || lastRun > S.remoteRun)) await S.F.setDoc(S.F.doc(S.fs, "meta", "runs"), {lastRun, updatedAt: new Date().toISOString()}, {merge: true});
    merge(); render();
    msg(`${added} anúncio${added===1?"":"s"} novo${added===1?"":"s"} importado${added===1?"":"s"}` + (skipped ? `, ${skipped} já estava${skipped===1?"":"m"} na lista` : "") + (bad ? `, ${bad} item${bad===1?"":"s"} ilegíve${bad===1?"l":"is"}` : "") + ".", true);
  } catch(e) { onErr(e); }
});

/* ---------- carregar ---------- */
$("#v-inicio").innerHTML = `<div class="empty">Carregando…</div>`;
async function loadBase(){
  const r = await fetch("data/anuncios.json", {cache: "no-cache"});
  const j = await r.json();
  S.lastRun = j.lastRun || null;
  for (const l of j.anuncios || []) if (l && l.id) S.base.set(l.id, l);
}
function validConfig(c){ return c && typeof c === "object" && typeof c.apiKey === "string" && typeof c.projectId === "string" && c.apiKey && c.projectId; }
// Lê o bloco firebaseConfig de config.js mesmo que tenham colado o trecho inteiro do Firebase
// (com linhas "import", que impedem o arquivo de rodar como script comum).
async function readConfig(){
  if (validConfig(window.FIREBASE_CONFIG)) return window.FIREBASE_CONFIG;
  try {
    const txt = await (await fetch("config.js", {cache: "no-cache"})).text();
    for (const m of txt.matchAll(/firebaseConfig\s*=\s*\{([^}]*)\}/g)) {
      const cfg = {};
      for (const [, k, v] of m[1].matchAll(/([A-Za-z]+)\s*:\s*["']([^"']*)["']/g)) cfg[k] = v;
      if (validConfig(cfg)) return cfg;
    }
    return null;
  } catch { return null; }
}
async function connect(){
  const cfg = await readConfig();
  window.FIREBASE_CONFIG = cfg;
  if (!validConfig(cfg)) return false;
  const [A, F] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-firestore.js")]);
  const app = A.initializeApp(cfg);
  let fs;
  try { fs = F.initializeFirestore(app, {localCache: F.persistentLocalCache({tabManager: F.persistentMultipleTabManager()})}); }
  catch { fs = F.getFirestore(app); }
  S.F = F; S.fs = fs;
  return true;
}

(async () => {
  try { await loadBase(); }
  catch (e) { $("#v-inicio").innerHTML = `<div class="empty">Não consegui carregar os anúncios. Confira a internet e recarregue.</div>`; return; }
  let ok = false;
  try { ok = await connect(); } catch (e) { console.error(e); }
  if (!ok) {
    S.mode = "local"; loadLocal(); merge(); S.loaded = true; route(); render();
    msg("Sem conexão com o banco: as cores e o ranking ficam só neste aparelho por enquanto.");
    return;
  }
  S.mode = "compartilhado"; merge();
  const firstPaint = () => { if (S.loaded) return; S.loaded = true; route(); render(); };
  S.firstPaint = firstPaint; setTimeout(firstPaint, 4000);
  const F = S.F, fs = S.fs;
  const fail = e => { if (e?.code === "permission-denied") msg("O banco de dados recusou a leitura. Confira as regras do Firestore (passo 4 do guia)."); else console.error(e); };
  F.onSnapshot(F.collection(fs, "listings"), snap => { S.remote = new Map(snap.docs.map(d => [d.id, d.data()])); merge(); if (S.loaded) render(); }, fail);
  F.onSnapshot(F.collection(fs, "marks"), snap => {
    const prev = S.marks; S.marks = new Map(snap.docs.map(d => [d.id, d.data()]));
    if (!S.marksReady) { S.marksReady = true; if (S.rankReady) S.firstPaint(); else if (S.loaded) render(); return; }
    let any = false;
    for (const id of new Set([...prev.keys(), ...S.marks.keys()])) { const a = prev.get(id), b = S.marks.get(id); const ka = JSON.stringify([a?.color||"", a?.note||"", a?.votes||{}, a?.visit||{}]), kb = JSON.stringify([b?.color||"", b?.note||"", b?.votes||{}, b?.visit||{}]); if (ka !== kb) { patchCard(id); any = true; } }
    if (any) changed(null);
  }, fail);
  F.onSnapshot(F.doc(fs, "ranking", "main"), s => { const ids = s.exists() && Array.isArray(s.data().ids) ? [...s.data().ids] : []; if (!S.rankReady) { S.rankReady = true; S.ranking = ids; if (S.marksReady) S.firstPaint(); else if (S.loaded) render(); return; } if (ids.join() === S.ranking.join()) return; const prev = S.ranking; S.ranking = ids; for (const id of new Set([...prev, ...ids])) patchCard(id); changed(null); }, fail);
  F.onSnapshot(F.doc(fs, "meta", "runs"), s => { S.remoteRun = s.exists() ? s.data().lastRun || null : null; }, fail);
  // Na primeira vez com o banco ligado, leva as cores e o ranking feitos neste aparelho.
  try {
    const d = JSON.parse(localStorage.getItem(LOCAL) || "null");
    if (d && !localStorage.getItem(LOCAL + "-enviado")) {
      const marks = Array.isArray(d.marks) ? d.marks : [];
      for (const [id, m] of marks) if (m && typeof id === "string") await F.setDoc(F.doc(fs, "marks", id), m);
      if (Array.isArray(d.ranking) && d.ranking.length) {
        const cur = await F.getDoc(F.doc(fs, "ranking", "main"));
        if (!cur.exists() || !(cur.data().ids || []).length) await F.setDoc(F.doc(fs, "ranking", "main"), {ids: d.ranking, updatedAt: new Date().toISOString()});
      }
      localStorage.setItem(LOCAL + "-enviado", "1");
    }
  } catch (e) { console.error(e); }
})();
