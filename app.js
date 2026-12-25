// Aluguel BH, versão fora do Claude.
// Anúncios e fotos da busca inicial vêm de data/anuncios.json e da pasta fotos/.
// Cores, notas, ranking, anúncios importados e adicionados ficam no Firebase (Firestore)
// configurado em config.js. Sem config, o site funciona só neste aparelho.

const SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
const $ = (s, r = document) => r.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const brl = n => typeof n === "number" && isFinite(n) ? "R$ " + n.toLocaleString("pt-BR", {maximumFractionDigits: 0}) : "";
const km = n => typeof n === "number" && isFinite(n) ? n.toLocaleString("pt-BR", {minimumFractionDigits: 1, maximumFractionDigits: 1}) + " km" : "";
const safeUrl = u => typeof u === "string" && /^https:\/\//.test(u) ? u : "";
const ICON = {
  star: '<svg viewBox="0 0 24 24"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
  chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
  img: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="M21 16l-5-5-9 8"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
  down: '<svg viewBox="0 0 24 24"><path d="M12 5v14M6 13l6 6 6-6"/></svg>',
  top: '<svg viewBox="0 0 24 24"><path d="M6 4h12M12 20V9M7 13l5-5 5 5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  l: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  r: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
  cam: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  grip: '<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/></svg>',
  cmp: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>',
  yes: '<svg viewBox="0 0 24 24"><path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h5.5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.3 20H7"/></svg>',
  no: '<svg viewBox="0 0 24 24"><path d="M17 13V4h3v9zM17 13l-4 7a2 2 0 0 1-3-2l1-4H5.5a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 6.7 4H17"/></svg>',
  cal: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  user: '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
  share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4"/></svg>'
};
const COLORS = [["amarelo","Viável"],["magenta","Talvez"],["vermelho","Descartar"]];
const PEOPLE = ["Agne","Matheus"];
const VISIT = [["quero","Quero visitar"],["agendada","Agendada"],["visitei","Visitei"]];
const NS = [-19.9330,-43.9790], WORK = [-19.9555,-43.9575];

const S = {
  base: new Map(), remote: new Map(), listings: new Map(), marks: new Map(), ranking: [],
  lastRun: null, remoteRun: null, color: "todos", rview: "fotos", fs: null, F: null, mode: "carregando", loaded: false, prevVisit: 0,
  me: "", cmp: []
};
try { const f = JSON.parse(localStorage.getItem("aluguel-ui") || "{}"); if (f.rview === "compacto") S.rview = "compacto"; if (f.sort && [...$("#sort").options].some(o => o.value === f.sort)) $("#sort").value = f.sort; if (f.price) $("#price").value = f.price; } catch {}
try { S.me = localStorage.getItem("aluguel-eu") || ""; S.cmp = JSON.parse(localStorage.getItem("aluguel-cmp") || "[]").filter(x => typeof x === "string").slice(0, 4); } catch {}
const saveUi = () => { try { localStorage.setItem("aluguel-ui", JSON.stringify({rview: S.rview, sort: $("#sort").value, price: $("#price").value})); localStorage.setItem("aluguel-cmp", JSON.stringify(S.cmp)); } catch {} };
try { S.prevVisit = +localStorage.getItem("aluguel-visita") || 0; localStorage.setItem("aluguel-visita", String(Date.now())); } catch {}
const shared = () => S.mode === "compartilhado";
let LMap = null, LLayer = null, leafletP = null;

/* ---------- abas ---------- */
const TABS = ["anuncios","ranking","mapa"];
function tab(){ const h = location.hash.slice(1); return TABS.includes(h) ? h : "anuncios"; }
function route(){
  const r = tab();
  for (const t of TABS) { $("#v-"+t).hidden = t !== r; const a = $("#t-"+t); if (t === r) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current"); }
  $("#fcolor").hidden = r === "ranking"; $("#rview").hidden = r !== "ranking";
  document.body.classList.toggle("on-map", r === "mapa");
  if (r === "mapa") openMap();
}
addEventListener("hashchange", () => { if (/^#(anuncios|ranking|mapa)?$/.test(location.hash) || !location.hash) { route(); if (Date.now() > (S.jumpUntil || 0)) scrollTo(0, 0); } }); route();
$("#fbtn").addEventListener("click", () => { const o = $("#filters").classList.toggle("open"); $("#fbtn").setAttribute("aria-expanded", String(o)); if (o) { if (tab() === "ranking") location.hash = "#anuncios"; $("#q").focus(); } });
document.addEventListener("click", e => { const m = $("#menu"); if (m.open && !m.contains(e.target)) m.open = false; });

/* ---------- avisos ---------- */
function msg(text, ok){ $("#msg").innerHTML = text ? `<div class="banner${ok ? " ok" : ""}"><span>${esc(text)}</span><button class="ib" data-close aria-label="Fechar aviso">${ICON.x}</button></div>` : ""; }
$("#msg").addEventListener("click", e => { if (e.target.closest("[data-close]")) msg(""); });
let toastT; function toast(t){ const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("on"), 1500); }
function onErr(e){
  console.error(e);
  const code = e && e.code || "";
  if (code === "permission-denied") msg("O banco recusou a gravação. Confira as regras do Firestore.");
  else if (code === "resource-exhausted") msg("O limite diário grátis do Firebase acabou. Amanhã volta a salvar.");
  else msg("Não consegui salvar. Confira a internet e tente de novo.");
}
function showLastRun(){}

/* ---------- quem é você ---------- */
function peopleKnown(){ const s = new Set(PEOPLE); for (const m of S.marks.values()) for (const k of Object.keys(m.votes || {})) s.add(k); if (S.me) s.add(S.me); return [...s]; }
function askMe(){
  return new Promise(ok => {
    const d = $("#who"); $("#who-list").innerHTML = peopleKnown().map(p => `<button class="btn" type="button" data-p="${esc(p)}">${esc(p)}</button>`).join("");
    d.showModal();
    d.onclick = e => { const b = e.target.closest("[data-p]"); if (b) { setMe(b.dataset.p); d.close(); ok(S.me); } };
    $("#who-form").onsubmit = e => { e.preventDefault(); const v = $("#who-name").value.trim().slice(0, 30); if (v) { setMe(v); d.close(); ok(S.me); } };
    d.onclose = () => ok(S.me);
  });
}
function setMe(p){ S.me = p; try { localStorage.setItem("aluguel-eu", p); } catch {} $("#mebtn-l").textContent = "Você: " + p; render(); }
$("#mebtn").addEventListener("click", () => { $("#menu").open = false; askMe(); });
if (S.me) $("#mebtn-l").textContent = "Você: " + S.me;

/* ---------- juntar anúncios da base com os do banco ---------- */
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

/* ---------- dados auxiliares ---------- */
const colorOf = id => S.marks.get(id)?.color || "";
const votesOf = id => { const v = S.marks.get(id)?.votes || {}; const o = {}; for (const [k, x] of Object.entries(v)) if (x === 1 || x === -1) o[k] = x; return o; };
const visitOf = id => { const v = S.marks.get(id)?.visit; return v && v.status ? v : null; };
function bothLike(id){ const v = Object.values(votesOf(id)); return v.length >= 2 && v.every(x => x === 1); }
const perM2 = l => l.total && l.area ? Math.round(l.total / l.area) : null;
const fmtWhen = at => { const d = new Date(at); if (isNaN(d)) return ""; return d.toLocaleString("pt-BR", {weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"}).replace(".", ""); };

/* ---------- filtros ---------- */
function counts(){
  const n = {todos:0, comcor:0, sem:0, amarelo:0, magenta:0, vermelho:0, visitas:0, juntos:0};
  for (const l of S.listings.values()) { const c = colorOf(l.id); if (c) n.comcor++; if (c === "vermelho") n.vermelho++; else { n.todos++; n[c || "sem"]++; } if (visitOf(l.id)) n.visitas++; if (bothLike(l.id)) n.juntos++; }
  return n;
}
function drawChips(){
  const n = counts();
  const items = [["todos","Todos",""],["comcor","Com cor","d-cor"],["amarelo","Viável","d-amarelo"],["magenta","Talvez","d-magenta"],["juntos","Os dois curtiram","d-heart"],["visitas","Visitas","d-cal"],["sem","Sem cor","d-none"],["vermelho","Descartados","d-vermelho"]];
  $("#fcolor").innerHTML = items.filter(([k]) => k === "todos" || k === S.color || n[k] || ["comcor","amarelo","magenta","sem"].includes(k)).map(([k,l,d]) => `<button class="chip" type="button" data-f="${k}" aria-pressed="${S.color===k}">${d?`<span class="dot ${d}"></span>`:""}${l} <small>${n[k]}</small></button>`).join("");
  const nr = S.ranking.filter(id => S.listings.has(id)).length;
  $("#nrank").textContent = nr ? nr : "";
}
$("#fcolor").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; S.color = b.dataset.f; drawChips(); renderGrid(); drawMap(); if (tab() !== "mapa") scrollTo({top: 0}); });
let qT; $("#q").addEventListener("input", () => { clearTimeout(qT); qT = setTimeout(() => { renderGrid(); drawMap(); }, 150); });
for (const id of ["#price","#sort"]) $(id).addEventListener("change", () => { saveUi(); renderGrid(); drawMap(); });

function visible(){
  const q = $("#q").value.trim().toLowerCase(), max = +$("#price").value, sort = $("#sort").value;
  let arr = [...S.listings.values()].filter(l => {
    const c = colorOf(l.id);
    if (S.color === "vermelho") { if (c !== "vermelho") return false; }
    else if (S.color === "comcor") { if (!c) return false; }
    else if (S.color === "visitas") { if (!visitOf(l.id)) return false; }
    else if (S.color === "juntos") { if (!bothLike(l.id)) return false; }
    else { if (c === "vermelho") return false; if (S.color === "sem" && c) return false; if ((S.color === "amarelo" || S.color === "magenta") && c !== S.color) return false; }
    if (typeof l.total === "number" && l.total > max && S.color !== "visitas") return false;
    if (q && ![l.title,l.bairro,l.cidade,l.site,l.tipo,l.descricao].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
  const n = v => typeof v === "number" ? v : 1e9;
  const tie = (a,b) => n(a.total) - n(b.total) || String(a.id).localeCompare(String(b.id));
  if (sort === "ns") arr.sort((a,b) => n(a.distNs) - n(b.distNs) || tie(a,b));
  else if (sort === "work") arr.sort((a,b) => n(a.distWork) - n(b.distWork) || tie(a,b));
  else if (sort === "area") arr.sort((a,b) => (b.area||0) - (a.area||0) || tie(a,b));
  else if (sort === "m2") arr.sort((a,b) => n(perM2(a)) - n(perM2(b)) || tie(a,b));
  else if (sort === "new") arr.sort((a,b) => String(b.addedAt||"").localeCompare(String(a.addedAt||"")) || tie(a,b));
  else arr.sort(tie);
  if (S.color === "visitas") { const vk = l => { const v = visitOf(l.id); return (v.status === "agendada" ? "0" : v.status === "quero" ? "1" : "2") + (v.at || "9"); }; arr.sort((a,b) => vk(a).localeCompare(vk(b))); return arr; }
  // Os que já têm cor vêm primeiro: viável, talvez, depois os sem cor.
  const ord = {amarelo: 0, magenta: 1, vermelho: 2};
  arr.sort((a,b) => (ord[colorOf(a.id)] ?? 3) - (ord[colorOf(b.id)] ?? 3));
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
function isNew(l){ if (!l.addedAt || !S.prevVisit) return false; const t = Date.parse(l.addedAt); return t > S.prevVisit && Date.now() - t < 7*864e5; }

/* ---------- cartão ---------- */
const plural = (n, a, b) => `${n} ${n == 1 ? a : b}`;
function factsLine(l){ return [l.tipo, l.quartos != null ? plural(l.quartos, "quarto", "quartos") : "", l.area ? `${l.area} m²` : "", l.vagas ? plural(l.vagas, "vaga", "vagas") : ""].filter(Boolean).join(" · "); }
function distLine(l){ const a = l.distAprox ? "≈" : ""; return [l.distNs != null ? `${a}${km(l.distNs)} da N. Suíça` : "", l.distWork != null ? `${a}${km(l.distWork)} do trabalho` : ""].filter(Boolean).join(" · "); }
function tagsHtml(l){
  const sit = l.situacao && /breve|indispon|alugad|sem visita/i.test(l.situacao) ? l.situacao : "";
  const v = visitOf(l.id);
  const vt = v ? (v.status === "agendada" ? "Visita " + (v.at ? fmtWhen(v.at) : "agendada") : v.status === "visitei" ? "Visitado" : "Quero visitar") : "";
  return `${isNew(l) ? `<span class="tag new">Novo</span>` : ""}${vt ? `<span class="tag vis">${esc(vt)}</span>` : ""}${sit ? `<span class="tag">${esc(sit)}</span>` : ""}`;
}
function votesHtml(id){
  const v = votesOf(id), mine = S.me ? v[S.me] || 0 : 0;
  const others = Object.entries(v).filter(([k]) => k !== S.me).map(([k, x]) => `<span class="ov ${x > 0 ? "y" : "n"}">${x > 0 ? ICON.yes : ICON.no}${esc(k)}</span>`).join("");
  return `<button class="vb y" data-a="vote" data-v="1" aria-pressed="${mine === 1}" aria-label="Curti">${ICON.yes}</button><button class="vb n" data-a="vote" data-v="-1" aria-pressed="${mine === -1}" aria-label="Não curti">${ICON.no}</button>${others}`;
}
function visitHtml(id){
  const v = visitOf(id) || {};
  return `<div class="seg2">${VISIT.map(([k,t]) => `<button type="button" data-a="visit" data-s="${k}" aria-pressed="${v.status === k}">${t}</button>`).join("")}</div>
    ${v.status === "agendada" || v.status === "visitei" ? `<input type="datetime-local" class="vdate" data-a="vdate" value="${esc(v.at || "")}" aria-label="Data da visita">` : ""}`;
}
function cardInner(l, rank){
  const m = S.marks.get(l.id) || {}, c = m.color || "", ph = photoKeys(l), inR = S.ranking.includes(l.id), url = safeUrl(l.url), inC = S.cmp.includes(l.id);
  const costs = [["Aluguel",l.aluguel],["Condomínio",l.condominio],["IPTU",l.iptu],["Seguro incêndio",l.seguro],["Taxa de serviço",l.taxa],["Outros",l.outros]].filter(([,v]) => typeof v === "number" && v > 0);
  const sub = [l.aluguel ? `aluguel ${brl(l.aluguel)}` : "", l.condominio ? `cond. ${brl(l.condominio)}` : ""].filter(Boolean).join(" + ");
  const tags = [l.pets === true ? "Aceita pet" : l.pets === false ? "Sem pet" : "", l.mobiliado === true ? "Mobiliado" : "", typeof l.caucao === "string" && l.caucao && !/^(não|nao)/i.test(l.caucao) ? "Caução: " + l.caucao : ""].filter(Boolean);
  const pm = perM2(l);
  const rhead = rank ? `<div class="rhead"><button class="grip" data-drag aria-label="Arrastar para mudar a posição">${ICON.grip}</button><span class="n">${rank.i+1}º</span><button class="rc" data-r="top" aria-label="Mover para o topo"${rank.i===0?" disabled":""}>${ICON.top}</button><button class="rc" data-r="up" aria-label="Subir"${rank.i===0?" disabled":""}>${ICON.up}</button><button class="rc" data-r="down" aria-label="Descer"${rank.i===rank.n-1?" disabled":""}>${ICON.down}</button><button class="rc" data-r="rm" aria-label="Tirar do ranking">${ICON.x}</button></div>` : "";
  return `${rhead}<div class="ph">${ph.length ? `<div class="sc">${ph.map((k,i) => `<img ${imgAttr(k)} data-k="${esc(k)}" alt="Foto ${i+1}" loading="lazy" decoding="async">`).join("")}</div>${ph.length>1?`<button class="nav prev" data-a="prev" aria-label="Foto anterior">${ICON.l}</button><button class="nav next" data-a="next" aria-label="Próxima foto">${ICON.r}</button><span class="cnt">1/${ph.length}</span>`:""}` : `<div class="nophoto">${ICON.img}<span>Sem fotos</span>${shared() ? `<button class="cb" data-a="photo" type="button">${ICON.cam}<span>Adicionar</span></button>` : ""}</div>`}
      <div class="tags-top">${tagsHtml(l)}</div></div>
    <div class="main">
      <div class="price"><b>${esc(brl(l.total) || "A confirmar")}</b>${sub ? `<span>${esc(sub)}</span>` : ""}</div>
      <div class="t">${esc(l.title)}</div>
      <div class="f">${esc(factsLine(l))}</div>
      <div class="f">${esc(distLine(l))}</div>
      ${tags.length ? `<div class="tags">${tags.map(t => `<i${/Caução/.test(t) ? ' class="w"' : ""}>${esc(t)}</i>`).join("")}</div>` : ""}
      <div class="votes">${votesHtml(l.id)}</div>
    </div>
    <details class="more"${m.note ? " open" : ""}><summary>${ICON.chev}${m.note ? "Detalhes e nota" : "Detalhes"}</summary>
      ${costs.length ? `<div class="costs">${costs.map(([k,v]) => `<span>${k}</span><span>${esc(brl(v))}</span>`).join("")}<span class="tot">Total</span><span class="tot">${esc(brl(l.total))}</span>${l.total ? `<span>Para cada um (÷2)</span><span>${esc(brl(Math.round(l.total/2)))}</span>` : ""}${pm ? `<span>Por m²</span><span>${esc(brl(pm))}</span>` : ""}</div>` : ""}
      ${l.descricao ? `<p class="desc">${esc(l.descricao)}</p>` : ""}
      <div class="lbl">Visita</div><div class="visit">${visitHtml(l.id)}</div>
      <textarea class="note" data-a="note" placeholder="Nota de vocês" aria-label="Nota">${esc(m.note||"")}</textarea>
    </details>
    <div class="acts">
      ${COLORS.map(([k,t]) => `<button class="cb" data-a="color" data-c="${k}" aria-pressed="${c===k}" aria-label="${t}"><span class="dot d-${k}"></span><span class="lb">${t}</span></button>`).join("")}
      <span class="sp"></span>
      ${rank ? "" : `<button class="ib" data-a="rank" aria-pressed="${inR}" aria-label="${inR ? "Tirar do ranking" : "Pôr no ranking"}" title="${inR ? "No ranking: " + (S.ranking.indexOf(l.id)+1) + "º" : "Pôr no ranking"}">${ICON.star}</button>`}
      <button class="ib" data-a="cmp" aria-pressed="${inC}" aria-label="${inC ? "Tirar da comparação" : "Comparar"}" title="Comparar">${ICON.cmp}</button>
      ${url ? `<a class="ib" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir anúncio${l.site ? " no " + esc(l.site) : ""}" title="Abrir anúncio">${ICON.ext}</a>` : ""}
    </div>`;
}
function cardHtml(l, rank){ const c = colorOf(l.id); return `<li${rank ? ' data-id="' + esc(l.id) + '"' : ""}><article class="card${c ? " c-" + esc(c) : ""}" data-id="${esc(l.id)}">${cardInner(l, rank)}</article></li>`; }

// Atualiza só o que muda num cartão, sem redesenhar a lista nem voltar as fotos.
function patchCards(id){
  const c = colorOf(id), inR = S.ranking.includes(id), inC = S.cmp.includes(id), l = S.listings.get(id);
  document.querySelectorAll(`.card[data-id="${CSS.escape(id)}"]`).forEach(card => {
    card.classList.remove("c-amarelo","c-magenta","c-vermelho"); if (c) card.classList.add("c-" + c);
    card.querySelectorAll('[data-a="color"]').forEach(b => b.setAttribute("aria-pressed", String(b.dataset.c === c)));
    const rk = card.querySelector('[data-a="rank"]'); if (rk) { rk.setAttribute("aria-pressed", String(inR)); rk.setAttribute("aria-label", inR ? "Tirar do ranking" : "Pôr no ranking"); rk.title = inR ? "No ranking: " + (S.ranking.indexOf(id)+1) + "º" : "Pôr no ranking"; }
    const cb = card.querySelector('[data-a="cmp"]'); if (cb) { cb.setAttribute("aria-pressed", String(inC)); cb.setAttribute("aria-label", inC ? "Tirar da comparação" : "Comparar"); }
    const vo = card.querySelector(".votes"); if (vo) vo.innerHTML = votesHtml(id);
    const tg = card.querySelector(".tags-top"); if (tg && l) tg.innerHTML = tagsHtml(l);
    const vi = card.querySelector(".visit"); if (vi && !vi.contains(document.activeElement)) vi.innerHTML = visitHtml(id);
    const ta = card.querySelector("textarea.note"); const note = S.marks.get(id)?.note || "";
    if (ta && document.activeElement !== ta && ta.value !== note && !noteTimers[id]) ta.value = note;
  });
  document.querySelectorAll(`.rrow[data-id="${CSS.escape(id)}"] .dot`).forEach(d => { d.className = "dot" + (c ? " d-" + c : ""); });
  if (S.mapOn) mapSoon();
}
let mapT; function mapSoon(){ cancelAnimationFrame(mapT); mapT = requestAnimationFrame(() => drawMap()); }

function renderGrid(){
  if (!S.loaded) return;
  const arr = visible(), hp = hiddenByPrice();
  let html = arr.map(l => cardHtml(l)).join("");
  if (!arr.length) html = `<li class="empty">${S.color === "visitas" ? "Nenhuma visita marcada ainda. Abra os Detalhes de um anúncio para marcar." : S.color === "juntos" ? "Ainda não há anúncio que os dois curtiram." : S.listings.size ? `Nada com esses filtros.<br><button type="button" data-clear>Limpar filtros</button>` : "Ainda não há anúncios."}</li>`;
  else if (hp && +$("#price").value < 99999 && !["vermelho","visitas"].includes(S.color)) html += `<li class="empty" style="padding:20px 0">${plural(hp, "anúncio acima do preço escolhido", "anúncios acima do preço escolhido")}. <button type="button" data-allprice>Mostrar</button></li>`;
  $("#grid").innerHTML = html;
  watchImgs($("#grid"));
  drawCmpBar();
}
$("#grid").addEventListener("click", e => {
  if (e.target.closest("[data-clear]")) { S.color = "todos"; $("#q").value = ""; $("#price").value = "2000"; saveUi(); drawChips(); renderGrid(); }
  if (e.target.closest("[data-allprice]")) { $("#price").value = "99999"; saveUi(); renderGrid(); }
});

function renderRank(){
  if (!S.loaded) return;
  const ids = S.ranking.filter(id => S.listings.has(id)), box = $("#rlist");
  $("#rview").querySelectorAll("[data-v]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === S.rview)));
  box.className = S.rview === "fotos" ? "grid" : "rlist";
  drawChips();
  if (!ids.length) { box.innerHTML = `<li class="empty">Ranking vazio. Toque na estrela de um anúncio para colocá-lo aqui.</li>`; return; }
  if (S.rview === "fotos") box.innerHTML = ids.map((id,i) => cardHtml(S.listings.get(id), {i, n: ids.length})).join("");
  else box.innerHTML = ids.map((id,i) => { const l = S.listings.get(id), k = photoKeys(l)[0], c = colorOf(id), url = safeUrl(l.url);
    const v = votesOf(id), vs = Object.entries(v).map(([p, x]) => `<span class="ov ${x > 0 ? "y" : "n"}">${x > 0 ? ICON.yes : ICON.no}${esc(p)}</span>`).join("");
    return `<li class="rrow" data-id="${esc(id)}"><button class="grip" data-drag aria-label="Arrastar para mudar a posição">${ICON.grip}</button><span class="n">${i+1}</span>${k ? `<img class="th" ${imgAttr(k)} data-k="${esc(k)}" alt="Fotos">` : `<span class="th"></span>`}
      <div><b>${esc(brl(l.total))}<span class="dot${c ? " d-" + esc(c) : ""}"></span>${vs}</b><div class="f">${esc(l.title)}</div><div class="f">${esc([factsLine(l), distLine(l)].filter(Boolean).join(" · "))}</div></div>
      <div class="ctl"><button class="rc" data-r="top" aria-label="Mover para o topo"${i===0?" disabled":""}>${ICON.top}</button>${url ? `<a class="rc" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="Abrir anúncio">${ICON.ext}</a>` : ""}<button class="rc" data-r="rm" aria-label="Tirar do ranking">${ICON.x}</button></div></li>`; }).join("");
  watchImgs(box);
}
$("#rview").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; S.rview = b.dataset.v; saveUi(); renderRank(); });
function render(){ drawChips(); renderGrid(); renderRank(); if (S.mapOn) drawMap(!S.mapFitted); }

/* ---------- arrastar no ranking ---------- */
{
  let drag = null;
  const box = $("#rlist");
  box.addEventListener("pointerdown", e => {
    const h = e.target.closest("[data-drag]"); if (!h) return;
    const li = h.closest("li"); if (!li) return;
    e.preventDefault(); h.setPointerCapture(e.pointerId);
    drag = {li, h, id: li.dataset.id || li.querySelector("[data-id]")?.dataset.id, y: e.clientY};
    li.classList.add("dragging"); document.body.classList.add("is-dragging");
  });
  box.addEventListener("pointermove", e => {
    if (!drag) return;
    const y = e.clientY, x = e.clientX;
    if (y < 80) scrollBy(0, -12); else if (y > innerHeight - 60) scrollBy(0, 12);
    drag.li.style.visibility = "hidden";
    const el = document.elementFromPoint(x, y); drag.li.style.visibility = "";
    const over = el && el.closest("#rlist > li");
    if (!over || over === drag.li) return;
    const r = over.getBoundingClientRect();
    const after = box.classList.contains("grid") ? (x > r.left + r.width / 2 || y > r.bottom - r.height / 3) : y > r.top + r.height / 2;
    box.insertBefore(drag.li, after ? over.nextSibling : over);
  });
  const end = () => {
    if (!drag) return;
    drag.li.classList.remove("dragging"); document.body.classList.remove("is-dragging");
    const ids = [...box.children].map(li => li.dataset.id || li.querySelector("[data-id]")?.dataset.id).filter(Boolean);
    drag = null;
    if (ids.join() !== S.ranking.filter(id => S.listings.has(id)).join()) { setRanking(ids); toast("Ranking atualizado"); } else renderRank();
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}

/* ---------- gravação ---------- */
const LOCAL = "aluguel-local";
function saveLocal(){ if (shared()) return; try { localStorage.setItem(LOCAL, JSON.stringify({marks: [...S.marks], ranking: S.ranking})); } catch {} }
function loadLocal(){ try { const d = JSON.parse(localStorage.getItem(LOCAL) || "{}"); S.marks = new Map(Array.isArray(d.marks) ? d.marks : []); S.ranking = Array.isArray(d.ranking) ? d.ranking : []; } catch {} }

// Grava só o campo que mudou (merge), para uma pessoa não apagar o que a outra marcou.
async function setMark(id, patch){
  const cur = S.marks.get(id) || {};
  const p = {...patch, updatedAt: new Date().toISOString()};
  const next = {...cur, ...p};
  if (patch.votes) next.votes = {...(cur.votes || {}), ...patch.votes};
  if (patch.visit) next.visit = {...(cur.visit || {}), ...patch.visit};
  S.marks.set(id, next);
  patchCards(id); drawChips(); saveLocal();
  if (shared()) try { await S.F.setDoc(S.F.doc(S.fs, "marks", id), p, {merge: true}); toast("Salvo"); } catch(e) { onErr(e); }
}
let rankBusy = Promise.resolve();
function setRanking(ids){
  S.ranking = ids; renderRank(); for (const id of S.listings.keys()) patchCards(id); saveLocal();
  if (shared()) rankBusy = rankBusy.then(() => S.F.setDoc(S.F.doc(S.fs, "ranking", "main"), {ids, updatedAt: new Date().toISOString()})).catch(onErr);
}

/* ---------- tela cheia ---------- */
const LB = {el: $("#lb"), list: [], i: 0};
async function lbShow(){
  const n = LB.list.length; LB.i = (LB.i + n) % n; const i = LB.i;
  $(".lc", LB.el).textContent = n > 1 ? (i+1) + " / " + n : ""; $(".lp", LB.el).hidden = $(".ln", LB.el).hidden = n < 2;
  const src = await resolve(LB.list[i]); if (LB.i === i && !LB.el.hidden) $("img", LB.el).src = src;
  if (n > 1) resolve(LB.list[(i+1) % n]).then(s => { if (s) new Image().src = s; });
}
function lbOpen(list, i){ if (!list.length) return; LB.list = list; LB.i = i; LB.el.hidden = false; document.body.style.overflow = "hidden"; history.pushState({lb: 1}, ""); lbShow(); $(".lx", LB.el).focus(); }
function lbClose(fromPop){ if (LB.el.hidden) return; LB.el.hidden = true; document.body.style.overflow = ""; $("img", LB.el).removeAttribute("src"); if (!fromPop && history.state?.lb) history.back(); }
addEventListener("popstate", () => { lbClose(true); if ($("#cmp").open) $("#cmp").close(); });
LB.el.addEventListener("click", e => { if (e.target.closest(".lp")) { LB.i--; lbShow(); } else if (e.target.closest(".ln")) { LB.i++; lbShow(); } else if (e.target.closest(".lx") || e.target === LB.el) lbClose(); });
addEventListener("keydown", e => { if (LB.el.hidden) return; if (e.key === "Escape") lbClose(); if (e.key === "ArrowLeft") { LB.i--; lbShow(); } if (e.key === "ArrowRight") { LB.i++; lbShow(); } });
{ let x0 = null; LB.el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, {passive: true}); LB.el.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { LB.i += dx < 0 ? 1 : -1; lbShow(); } }); }

function onScroll(e){ const sc = e.target; if (!sc.classList?.contains("sc")) return; const c = sc.parentElement.querySelector(".cnt"); if (c) c.textContent = (Math.round(sc.scrollLeft / sc.clientWidth) + 1) + "/" + sc.children.length; sc.querySelectorAll("img[data-fs]").forEach(hydrate); }
async function onCardClick(e){
  const im = e.target.closest(".sc img");
  if (im) { const sc = im.parentElement; lbOpen([...sc.querySelectorAll("img")].map(x => x.dataset.k), [...sc.children].indexOf(im)); return; }
  const th = e.target.closest("img.th");
  if (th) { const l = S.listings.get(th.closest("[data-id]").dataset.id); if (l) lbOpen(photoKeys(l), 0); return; }
  const r = e.target.closest("[data-r]");
  if (r) {
    const id = r.closest("[data-id]").dataset.id, ids = S.ranking.filter(x => S.listings.has(x)), i = ids.indexOf(id);
    if (r.dataset.r === "rm") ids.splice(i,1);
    else if (r.dataset.r === "top") { ids.splice(i,1); ids.unshift(id); }
    else { const j = r.dataset.r === "up" ? i-1 : i+1; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; }
    setRanking(ids); return;
  }
  const b = e.target.closest("[data-a]"); if (!b) return;
  const card = b.closest(".card"), id = card?.dataset.id; if (!id) return;
  const a = b.dataset.a;
  if (a === "prev" || a === "next") { const sc = $(".sc", card); sc.scrollBy({left: (a === "next" ? 1 : -1) * sc.clientWidth, behavior: "smooth"}); return; }
  if (a === "color") { flushNote(id); const c = b.dataset.c; setMark(id, {color: colorOf(id) === c ? null : c}); }
  if (a === "rank") { const inR = S.ranking.includes(id); setRanking(inR ? S.ranking.filter(x => x !== id) : [...S.ranking, id]); toast(inR ? "Saiu do ranking" : "No ranking: " + S.ranking.length + "º"); }
  if (a === "cmp") toggleCmp(id);
  if (a === "photo") pickPhotos(id);
  if (a === "vote") { if (!S.me && !(await askMe())) return; const v = +b.dataset.v, cur = votesOf(id)[S.me] || 0; setMark(id, {votes: {[S.me]: cur === v ? 0 : v}}); }
  if (a === "visit") { const v = visitOf(id), s = b.dataset.s; setMark(id, {visit: v && v.status === s ? {status: "", at: ""} : {status: s, at: v?.at || ""}}); if (s === "agendada" && !(v?.at)) setTimeout(() => card.querySelector(".vdate")?.showPicker?.(), 50); }
}
function onChange(e){
  if (e.target.dataset?.a === "vdate") { const id = e.target.closest(".card").dataset.id, v = visitOf(id) || {status: "agendada"}; setMark(id, {visit: {status: v.status, at: e.target.value}}); }
}
const noteTimers = {}, noteVals = {};
function flushNote(id){
  if (!noteTimers[id]) return;
  clearTimeout(noteTimers[id]); delete noteTimers[id];
  const v = noteVals[id], cur = S.marks.get(id) || {}; if ((cur.note||"") === v) return;
  setMark(id, {note: v});
}
function onNote(e){
  if (e.target.dataset.a !== "note") return;
  const id = e.target.closest(".card").dataset.id; noteVals[id] = e.target.value;
  clearTimeout(noteTimers[id]); noteTimers[id] = setTimeout(() => flushNote(id), 900);
}
for (const box of [$("#grid"), $("#rlist"), $("#cmp-body")]) {
  box.addEventListener("scroll", onScroll, true); box.addEventListener("click", onCardClick); box.addEventListener("input", onNote); box.addEventListener("change", onChange);
  box.addEventListener("focusout", e => { if (e.target.dataset?.a === "note") flushNote(e.target.closest(".card").dataset.id); });
}
addEventListener("pagehide", () => Object.keys(noteTimers).forEach(flushNote));

/* ---------- comparar ---------- */
function toggleCmp(id){
  if (S.cmp.includes(id)) S.cmp = S.cmp.filter(x => x !== id);
  else { if (S.cmp.length >= 4) { toast("Dá para comparar até 4"); return; } S.cmp = [...S.cmp, id]; }
  saveUi(); patchCards(id); drawCmpBar(); if ($("#cmp").open) drawCmp();
}
function drawCmpBar(){
  const ids = S.cmp.filter(id => S.listings.has(id)), bar = $("#cmpbar");
  bar.hidden = !ids.length;
  if (ids.length) $("#cmpbar-t").textContent = ids.length === 1 ? "1 para comparar. Escolha mais um." : `Comparar ${ids.length} imóveis`;
  $("#cmpbar-go").disabled = ids.length < 2;
}
function drawCmp(){
  const ls = S.cmp.map(id => S.listings.get(id)).filter(Boolean);
  const best = (f, dir) => { const v = ls.map(f).filter(x => typeof x === "number"); if (v.length < 2) return null; return dir < 0 ? Math.min(...v) : Math.max(...v); };
  const rows = [
    ["Total por mês", l => l.total, brl, -1],
    ["Para cada um", l => l.total ? Math.round(l.total/2) : null, brl, -1],
    ["Aluguel", l => l.aluguel, brl, 0],
    ["Condomínio", l => l.condominio, brl, 0],
    ["IPTU", l => l.iptu, brl, 0],
    ["Outras taxas", l => (l.seguro||0) + (l.taxa||0) + (l.outros||0) || null, brl, 0],
    ["Área", l => l.area, v => v + " m²", 1],
    ["Por m²", perM2, brl, -1],
    ["Quartos", l => l.quartos, v => String(v), 1],
    ["Vagas", l => l.vagas ?? null, v => String(v), 1],
    ["Até a N. Suíça", l => l.distNs, km, -1],
    ["Até o trabalho", l => l.distWork, km, -1],
    ["Pet", l => l.pets === true ? "Aceita" : l.pets === false ? "Não" : null, v => v, 0],
    ["Mobiliado", l => l.mobiliado === true ? "Sim" : l.mobiliado === false ? "Não" : null, v => v, 0],
    ["Situação", l => l.situacao || null, v => v, 0]
  ];
  const head = `<tr><th></th>${ls.map(l => { const k = photoKeys(l)[0], c = colorOf(l.id); return `<th><div class="card c-${esc(c)}" data-id="${esc(l.id)}" style="border:0">${k ? `<img class="cimg" ${imgAttr(k)} alt="">` : `<div class="cimg"></div>`}<div class="ct">${esc(l.title)}</div><div class="cl"><button class="ib" data-a="cmp" aria-label="Tirar da comparação">${ICON.x}</button>${safeUrl(l.url) ? `<a class="ib" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer" aria-label="Abrir anúncio">${ICON.ext}</a>` : ""}</div></div></th>`; }).join("")}</tr>`;
  const body = rows.map(([lab, f, fmt, dir]) => { const b = dir ? best(f, dir) : null; return `<tr><th>${lab}</th>${ls.map(l => { const v = f(l); return `<td${b != null && v === b ? ' class="best"' : ""}>${v == null || v === "" ? "–" : esc(fmt(v))}</td>`; }).join("")}</tr>`; }).join("")
    + `<tr><th>Cor</th>${ls.map(l => { const c = colorOf(l.id); return `<td>${c ? `<span class="dot d-${esc(c)}"></span> ${esc(COLORS.find(x => x[0] === c)?.[1] || "")}` : "–"}</td>`; }).join("")}</tr>`
    + `<tr><th>Votos</th>${ls.map(l => `<td>${Object.entries(votesOf(l.id)).map(([p, x]) => `<span class="ov ${x > 0 ? "y" : "n"}">${x > 0 ? ICON.yes : ICON.no}${esc(p)}</span>`).join("") || "–"}</td>`).join("")}</tr>`
    + `<tr><th>Ranking</th>${ls.map(l => { const i = S.ranking.indexOf(l.id); return `<td>${i >= 0 ? (i+1) + "º" : "–"}</td>`; }).join("")}</tr>`
    + `<tr><th>Visita</th>${ls.map(l => { const v = visitOf(l.id); return `<td>${v ? esc(v.status === "agendada" ? (v.at ? fmtWhen(v.at) : "Agendada") : v.status === "visitei" ? "Visitado" : "Quero visitar") : "–"}</td>`; }).join("")}</tr>`;
  $("#cmp-body").innerHTML = `<table class="ctab">${head}${body}</table>`;
  watchImgs($("#cmp-body"));
}
$("#cmpbar-go").addEventListener("click", () => { drawCmp(); $("#cmp").showModal(); history.pushState({cmp: 1}, ""); });
$("#cmpbar-clear").addEventListener("click", () => { const ids = S.cmp; S.cmp = []; saveUi(); ids.forEach(patchCards); drawCmpBar(); });
$("#cmp-close").addEventListener("click", () => { $("#cmp").close(); });
$("#cmp").addEventListener("close", () => { if (history.state?.cmp) history.back(); });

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
  if (!LMap) {
    LMap = L.map("map", {zoomControl: true, attributionControl: true}).setView([-19.935, -43.975], 13);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(LMap);
    for (const [p, name] of [[NS, "Nova Suíça"], [WORK, "Trabalho"]]) {
      L.circle(p, {radius: 5000, color: "#171717", weight: 1, opacity: .35, dashArray: "4 6", fill: false, interactive: false}).addTo(LMap);
      L.marker(p, {icon: L.divIcon({className: "", html: `<span class="pin ref">${name}</span>`, iconSize: null}), keyboard: false, zIndexOffset: -100}).addTo(LMap);
    }
    LLayer = L.layerGroup().addTo(LMap);
  }
  LMap.invalidateSize({animate: false});
  drawMap(true);
  setTimeout(() => { LMap.invalidateSize(); }, 60);
}
function shortPrice(n){ return typeof n === "number" ? (n / 1000).toLocaleString("pt-BR", {maximumFractionDigits: 1}) + " mil" : "?"; }
function drawMap(fit){
  if (!LMap || !S.loaded || tab() !== "mapa") return;
  LLayer.clearLayers();
  const arr = visible().filter(l => typeof l.lat === "number" && typeof l.lng === "number");
  const pts = [];
  for (const l of arr) {
    const c = colorOf(l.id), both = bothLike(l.id), rk = S.ranking.indexOf(l.id);
    const html = `<span class="pin${c ? " c-" + c : ""}${both ? " both" : ""}">${rk >= 0 ? `<b>${rk+1}º</b> ` : ""}${shortPrice(l.total)}</span>`;
    const m = L.marker([l.lat, l.lng], {icon: L.divIcon({className: "", html, iconSize: null}), riseOnHover: true, zIndexOffset: c === "amarelo" ? 300 : c === "magenta" ? 200 : 0});
    const k = photoKeys(l)[0];
    m.bindPopup(() => `<div class="pop">${k && !k.startsWith("fs:") ? `<img src="${esc(k)}" alt="">` : ""}<b>${esc(brl(l.total))}</b><div>${esc(l.title)}</div><div class="f">${esc(factsLine(l))}</div><div class="f">${l.geo === "bairro" ? "Posição aproximada (centro do bairro)" : "Posição aproximada"}</div><button class="btn" data-goto="${esc(l.id)}">Ver anúncio</button></div>`, {maxWidth: 240, minWidth: 200});
    m.addTo(LLayer); pts.push([l.lat, l.lng]);
  }
  $("#mapcount").textContent = arr.length ? plural(arr.length, "imóvel", "imóveis") + " no mapa" : "Nenhum imóvel com esses filtros";
  if (fit && pts.length) S.mapFitted = true;
  if (fit && pts.length) { const near = arr.filter(l => (l.distNs ?? 0) <= 12).map(l => [l.lat, l.lng]); LMap.fitBounds(L.latLngBounds([...(near.length ? near : pts), NS, WORK]).pad(0.06), {maxZoom: 15}); }
}
$("#map").addEventListener("click", e => { const b = e.target.closest("[data-goto]"); if (b) gotoListing(b.dataset.goto); });
function gotoListing(id){
  const l = S.listings.get(id); if (!l) return;
  if (!visible().includes(l)) { S.color = colorOf(id) === "vermelho" ? "vermelho" : "todos"; $("#q").value = ""; $("#price").value = "99999"; saveUi(); drawChips(); }
  S.jumpUntil = Date.now() + 1200; location.hash = "#anuncios"; route(); renderGrid();
  setTimeout(() => { const el = $(`#grid .card[data-id="${CSS.escape(id)}"]`); if (el) { el.scrollIntoView({block: "start", behavior: "smooth"}); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); } }, 80);
}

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
$("#grid").innerHTML = `<li class="empty">Carregando…</li>`;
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
  catch (e) { $("#grid").innerHTML = `<li class="empty">Não consegui carregar os anúncios. Confira a internet e recarregue.</li>`; return; }
  let ok = false;
  try { ok = await connect(); } catch (e) { console.error(e); }
  if (!ok) {
    S.mode = "local"; loadLocal(); merge(); S.loaded = true; showLastRun(); render();
    msg("Sem conexão com o banco: as cores e o ranking ficam só neste aparelho por enquanto.");
    return;
  }
  S.mode = "compartilhado"; merge(); S.loaded = true; showLastRun(); render();
  const F = S.F, fs = S.fs;
  const fail = e => { if (e?.code === "permission-denied") msg("O banco de dados recusou a leitura. Confira as regras do Firestore (passo 4 do guia)."); else console.error(e); };
  F.onSnapshot(F.collection(fs, "listings"), snap => { S.remote = new Map(snap.docs.map(d => [d.id, d.data()])); merge(); render(); }, fail);
  F.onSnapshot(F.collection(fs, "marks"), snap => {
    const prev = S.marks; S.marks = new Map(snap.docs.map(d => [d.id, d.data()]));
    if (!S.marksReady) { S.marksReady = true; render(); return; }
    for (const id of new Set([...prev.keys(), ...S.marks.keys()])) { const a = prev.get(id), b = S.marks.get(id); const ka = JSON.stringify([a?.color||"", a?.note||"", a?.votes||{}, a?.visit||{}]), kb = JSON.stringify([b?.color||"", b?.note||"", b?.votes||{}, b?.visit||{}]); if (ka !== kb) patchCards(id); }
    drawChips();
  }, fail);
  F.onSnapshot(F.doc(fs, "ranking", "main"), s => { const ids = s.exists() && Array.isArray(s.data().ids) ? [...s.data().ids] : []; if (ids.join() === S.ranking.join()) return; S.ranking = ids; renderRank(); for (const id of S.listings.keys()) patchCards(id); }, fail);
  F.onSnapshot(F.doc(fs, "meta", "runs"), s => { S.remoteRun = s.exists() ? s.data().lastRun || null : null; showLastRun(); }, fail);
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
