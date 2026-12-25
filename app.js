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
const COLORS = [["amarelo","Amarelo","Viável"],["magenta","Magenta","2ª prioridade"],["vermelho","Vermelho","Descartado"]];

const S = {
  base: new Map(), remote: new Map(), listings: new Map(), marks: new Map(), ranking: [],
  lastRun: null, remoteRun: null, color: "todos", rview: "fotos", fs: null, F: null, mode: "carregando", loaded: false
};
try { const f = JSON.parse(localStorage.getItem("aluguel-ui") || "{}"); if (f.color) S.color = f.color; if (f.rview === "compacto") S.rview = "compacto"; if (f.sort) $("#sort").value = f.sort; if (f.price) $("#price").value = f.price; } catch {}
const saveUi = () => { try { localStorage.setItem("aluguel-ui", JSON.stringify({color: S.color, rview: S.rview, sort: $("#sort").value, price: $("#price").value})); } catch {} };
const shared = () => S.mode === "compartilhado";

/* ---------- abas ---------- */
function route(){
  const r = location.hash === "#ranking" ? "ranking" : "anuncios";
  $("#v-anuncios").hidden = r !== "anuncios"; $("#v-ranking").hidden = r !== "ranking";
  for (const t of ["anuncios","ranking"]) { const a = $("#t-"+t); if (t === r) a.setAttribute("aria-current","page"); else a.removeAttribute("aria-current"); }
}
addEventListener("hashchange", route); route();

/* ---------- avisos ---------- */
function msg(text, ok){ $("#msg").innerHTML = text ? `<div class="banner${ok ? " ok" : ""}">${esc(text)}</div>` : ""; }
function onErr(e){
  console.error(e);
  const code = e && e.code || "";
  if (code === "permission-denied") msg("O banco de dados recusou a gravação. Confira se as regras do Firestore foram coladas como diz o guia (passo 4).");
  else if (code === "resource-exhausted") msg("O limite diário gratuito do Firebase acabou. Amanhã volta a gravar.");
  else msg("Não consegui salvar agora. Confira a internet e tente de novo.");
}
function showLastRun(){
  const r = [S.lastRun, S.remoteRun].filter(Boolean).sort().pop();
  $("#lastrun").textContent = r ? "Última busca: " + new Date(r).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"}) + "." : "";
}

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

/* ---------- filtros ---------- */
function drawChips(){
  const counts = {todos:0, comcor:0, sem:0, amarelo:0, magenta:0, vermelho:0};
  for (const l of S.listings.values()) { const c = S.marks.get(l.id)?.color; if (c) counts.comcor++; if (c === "vermelho") counts.vermelho++; else { counts.todos++; counts[c || "sem"]++; } }
  const items = [["todos","Todos",""],["comcor","Com cor","d-cor"],["amarelo","Amarelo","d-amarelo"],["magenta","Magenta","d-magenta"],["sem","Sem cor","d-none"],["vermelho","Descartados","d-vermelho"]];
  $("#fcolor").innerHTML = items.map(([k,l,d]) => `<button class="chip" data-f="${k}" aria-pressed="${S.color===k}">${d?`<span class="dot ${d}"></span>`:""}${l} <span>${counts[k]}</span></button>`).join("");
  const nRank = S.ranking.filter(id => S.listings.has(id)).length;
  $("#stats").innerHTML = `<button class="stat" data-f="todos" type="button"><b>${counts.todos}</b><span>na lista</span></button><button class="stat y" data-f="amarelo" type="button"><b>${counts.amarelo}</b><span>amarelos</span></button><button class="stat m" data-f="magenta" type="button"><b>${counts.magenta}</b><span>magenta</span></button><a class="stat" href="#ranking"><b>${nRank}</b><span>no ranking</span></a>`;
}
function pickColor(f){ S.color = f; saveUi(); if (location.hash === "#ranking") location.hash = "#anuncios"; render(); }
$("#fcolor").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; pickColor(b.dataset.f); });
$("#stats").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; pickColor(b.dataset.f); scrollTo({top: $("#fbar").offsetTop, behavior: "smooth"}); });
for (const id of ["#q","#price","#sort"]) $(id).addEventListener("input", () => { saveUi(); renderGrid(); });

function visible(){
  const q = $("#q").value.trim().toLowerCase(), max = +$("#price").value, sort = $("#sort").value;
  let arr = [...S.listings.values()].filter(l => {
    const c = S.marks.get(l.id)?.color || "";
    if (S.color === "vermelho") { if (c !== "vermelho") return false; }
    else if (S.color === "comcor") { if (!c) return false; }
    else { if (c === "vermelho") return false; if (S.color === "sem" && c) return false; if ((S.color === "amarelo" || S.color === "magenta") && c !== S.color) return false; }
    if (typeof l.total === "number" && l.total > max) return false;
    if (q && ![l.title,l.bairro,l.cidade,l.site,l.tipo,l.descricao].join(" ").toLowerCase().includes(q)) return false;
    return true;
  });
  const n = v => typeof v === "number" ? v : 1e9;
  if (sort === "price") arr.sort((a,b) => n(a.total) - n(b.total));
  else if (sort === "ns") arr.sort((a,b) => n(a.distNs) - n(b.distNs));
  else if (sort === "work") arr.sort((a,b) => n(a.distWork) - n(b.distWork));
  else arr.sort((a,b) => String(b.addedAt||"").localeCompare(String(a.addedAt||"")) || n(a.total) - n(b.total));
  // Os que já têm cor vêm primeiro: amarelo, magenta, depois vermelho e os sem cor (a ordem escolhida vale dentro de cada grupo).
  const ord = {amarelo: 0, magenta: 1, vermelho: 2};
  const co = l => ord[S.marks.get(l.id)?.color] ?? 3;
  arr.sort((a,b) => co(a) - co(b));
  return arr;
}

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
function isNew(l){ if (l.source !== "busca" || !l.addedAt) return false; return Date.now() - Date.parse(l.addedAt) < 2*864e5; }

/* ---------- cartão ---------- */
function cardHtml(l, rank){
  const m = S.marks.get(l.id) || {}, c = m.color || "", ph = photoKeys(l), inR = S.ranking.includes(l.id);
  const costs = [["Aluguel",l.aluguel],["Condomínio",l.condominio],["IPTU",l.iptu],["Seguro incêndio",l.seguro],["Taxa de serviço",l.taxa],["Taxas e outros",l.outros]]
    .filter(([,v]) => typeof v === "number" && v > 0).map(([k,v]) => `<span>${k} <i>${esc(brl(v))}</i></span>`).join("");
  const facts = [l.tipo, l.quartos != null ? `${l.quartos} quarto${l.quartos==1?"":"s"}` : "", l.banheiros != null ? `${l.banheiros} banheiro${l.banheiros==1?"":"s"}` : "", l.area ? `${l.area} m²` : "", l.vagas ? `${l.vagas} vaga${l.vagas==1?"":"s"}` : "", l.comodos ? `${l.comodos} cômodos` : ""].filter(Boolean).map(esc).join(" · ");
  const url = safeUrl(l.url);
  const rhead = rank ? `<div class="rhead"><span class="rn">${rank.i+1}º</span><div class="rctl"><button data-r="up" aria-label="Subir no ranking"${rank.i===0?" disabled":""}>↑</button><button data-r="down" aria-label="Descer no ranking"${rank.i===rank.n-1?" disabled":""}>↓</button><button data-r="rm" aria-label="Tirar do ranking">✕</button></div></div>` : "";
  return `<article class="card ${c?"c-"+esc(c):""}" data-id="${esc(l.id)}">${rhead}
    <div class="ph">${ph.length ? `<div class="sc">${ph.map((k,i) => `<img ${imgAttr(k)} data-k="${esc(k)}" alt="Foto ${i+1} de ${esc(l.title)}" loading="lazy" decoding="async">`).join("")}</div>${ph.length>1?`<button class="nav prev" data-a="prev" aria-label="Foto anterior">‹</button><button class="nav next" data-a="next" aria-label="Próxima foto">›</button><span class="cnt">1/${ph.length}</span>`:""}` : `<div class="none">Sem fotos salvas${url?" · veja no anúncio":""}</div>`}
      <div class="badges">${isNew(l)?`<span class="badge new">Novo</span>`:""}${l.site?`<span class="badge">${esc(l.site)}</span>`:""}</div></div>
    <div class="body">
      <div class="price"><b>${esc(brl(l.total) || "Preço a confirmar")}</b><span>total por mês</span></div>
      ${costs?`<div class="costs">${costs}</div>`:""}
      <h3>${esc(l.title)}</h3>
      ${facts?`<div class="facts">${facts}</div>`:""}
      <div class="dist" title="Distância em linha reta; ≈ quando calculada pelo centro do bairro">${l.distNs!=null?`<span><b>${l.distAprox?"≈ ":""}${esc(km(l.distNs))}</b> da Nova Suíça</span>`:""}${l.distWork!=null?`<span><b>${l.distAprox?"≈ ":""}${esc(km(l.distWork))}</b> do trabalho</span>`:""}</div>
      ${l.situacao?`<p class="desc"><b>${esc(l.situacao)}</b></p>`:""}
      ${l.descricao?`<p class="desc">${esc(l.descricao)}</p>`:""}
      ${url?`<a class="open" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir anúncio ↗</a>`:`<span class="desc">Link do anúncio não encontrado</span>`}
      <details class="nt"${m.note?" open":""}><summary>Notas de vocês</summary><textarea data-a="note" aria-label="Notas">${esc(m.note||"")}</textarea></details>
      <div class="acts">
        ${COLORS.map(([k,l2,t]) => `<button class="cbtn" data-a="color" data-c="${k}" aria-pressed="${c===k}" title="${l2}: ${t}" aria-label="${l2}: ${t}"><span class="dot d-${k}"></span></button>`).join("")}
        ${shared() ? `<button class="upl" data-a="photo" type="button">+ Foto</button>` : ""}
        ${rank ? "" : `<button class="rk" data-a="rank" aria-pressed="${inR}">${inR ? "No ranking #" + (S.ranking.indexOf(l.id)+1) : "+ Ranking"}</button>`}
      </div>
    </div></article>`;
}

function renderGrid(){
  if (!S.loaded) return;
  const arr = visible();
  $("#count").textContent = `${arr.length} anúncio${arr.length===1?"":"s"}` + (S.color === "vermelho" ? " descartados. Toque no vermelho de novo para trazer de volta." : S.color === "comcor" ? " com cor: amarelos, depois magenta, depois descartados." : "");
  $("#grid").innerHTML = arr.length ? arr.map(cardHtml).join("") : `<p class="empty">${S.listings.size ? "Nenhum anúncio com esses filtros." : "Ainda não há anúncios."}</p>`;
  watchImgs($("#grid"));
}

function renderRank(){
  if (!S.loaded) return;
  const ids = S.ranking.filter(id => S.listings.has(id));
  $("#rview").querySelectorAll("[data-v]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.v === S.rview)));
  const box = $("#rlist");
  box.className = S.rview === "fotos" ? "grid rgrid" : "rlist";
  if (!ids.length) { box.innerHTML = `<li class="empty">O ranking está vazio.</li>`; return; }
  if (S.rview === "fotos") box.innerHTML = ids.map((id,i) => `<li>${cardHtml(S.listings.get(id), {i, n: ids.length})}</li>`).join("");
  else box.innerHTML = ids.map((id,i) => { const l = S.listings.get(id), k = photoKeys(l)[0], c = S.marks.get(id)?.color, url = safeUrl(l.url);
    return `<li class="rrow" data-id="${esc(id)}"><span class="rn">${i+1}</span>${k?`<img class="rth" ${imgAttr(k)} data-k="${esc(k)}" alt="Foto de ${esc(l.title)}">`:`<span class="rth"></span>`}
      <div class="rt"><b>${esc(brl(l.total))}${c?` <span class="dot d-${esc(c)}"></span>`:""}</b>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(l.title)}</a>`:esc(l.title)}<br><span>${esc([l.quartos!=null?l.quartos+" qto":"", l.area?l.area+" m²":"", l.distNs!=null?km(l.distNs)+" da N. Suíça":"", l.distWork!=null?km(l.distWork)+" do trabalho":""].filter(Boolean).join(" · "))}</span></div>
      <div class="rctl"><button data-r="up" aria-label="Subir"${i===0?" disabled":""}>↑</button><button data-r="down" aria-label="Descer"${i===ids.length-1?" disabled":""}>↓</button><button data-r="rm" aria-label="Tirar do ranking">✕</button></div></li>`; }).join("");
  watchImgs(box);
}
$("#rview").addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (!b) return; S.rview = b.dataset.v; saveUi(); renderRank(); });
function render(){ drawChips(); renderGrid(); renderRank(); }
function renderKeepNote(){
  const ae = document.activeElement;
  if (ae?.dataset?.a !== "note") return render();
  drawChips(); if ($("#grid").contains(ae)) renderRank(); else renderGrid();
}

/* ---------- gravação ---------- */
const LOCAL = "aluguel-local";
function saveLocal(){ if (shared()) return; try { localStorage.setItem(LOCAL, JSON.stringify({marks: [...S.marks], ranking: S.ranking})); } catch {} }
function loadLocal(){ try { const d = JSON.parse(localStorage.getItem(LOCAL) || "{}"); S.marks = new Map(Array.isArray(d.marks) ? d.marks : []); S.ranking = Array.isArray(d.ranking) ? d.ranking : []; } catch {} }

async function setMark(id, patch){
  const cur = S.marks.get(id) || {};
  const next = {color: cur.color || null, note: cur.note || "", ...patch, updatedAt: new Date().toISOString()};
  S.marks.set(id, next); render(); saveLocal();
  if (shared()) try { await S.F.setDoc(S.F.doc(S.fs, "marks", id), next); } catch(e) { onErr(e); }
}
let rankBusy = Promise.resolve();
function setRanking(ids){
  S.ranking = ids; render(); saveLocal();
  if (shared()) rankBusy = rankBusy.then(() => S.F.setDoc(S.F.doc(S.fs, "ranking", "main"), {ids, updatedAt: new Date().toISOString()})).catch(onErr);
}

/* ---------- tela cheia ---------- */
const LB = {el: $("#lb"), list: [], i: 0};
async function lbShow(){ const n = LB.list.length; LB.i = (LB.i + n) % n; const i = LB.i; $(".lc", LB.el).textContent = (i+1) + "/" + n; $(".lp", LB.el).hidden = $(".ln", LB.el).hidden = n < 2; const src = await resolve(LB.list[i]); if (LB.i === i && !LB.el.hidden) $("img", LB.el).src = src; }
function lbOpen(list, i){ LB.list = list; LB.i = i; LB.el.hidden = false; document.body.style.overflow = "hidden"; lbShow(); }
function lbClose(){ LB.el.hidden = true; document.body.style.overflow = ""; $("img", LB.el).removeAttribute("src"); }
LB.el.addEventListener("click", e => { if (e.target.closest(".lp")) { LB.i--; lbShow(); } else if (e.target.closest(".ln")) { LB.i++; lbShow(); } else if (e.target.closest(".lx") || e.target === LB.el) lbClose(); });
addEventListener("keydown", e => { if (LB.el.hidden) return; if (e.key === "Escape") lbClose(); if (e.key === "ArrowLeft") { LB.i--; lbShow(); } if (e.key === "ArrowRight") { LB.i++; lbShow(); } });
{ let x0 = null; LB.el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, {passive: true}); LB.el.addEventListener("touchend", e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) { LB.i += dx < 0 ? 1 : -1; lbShow(); } }); }
function onScroll(e){ const sc = e.target; if (!sc.classList?.contains("sc")) return; const c = sc.parentElement.querySelector(".cnt"); if (c) c.textContent = (Math.round(sc.scrollLeft / sc.clientWidth) + 1) + "/" + sc.children.length; sc.querySelectorAll("img[data-fs]").forEach(hydrate); }
function onCardClick(e){
  const im = e.target.closest(".sc img");
  if (im) { const sc = im.parentElement; lbOpen([...sc.querySelectorAll("img")].map(x => x.dataset.k), [...sc.children].indexOf(im)); return; }
  const b = e.target.closest("[data-a]"); if (!b) return;
  const card = b.closest(".card"), id = card?.dataset.id; if (!id) return;
  const a = b.dataset.a;
  if (a === "prev" || a === "next") { const sc = $(".sc", card); sc.scrollBy({left: (a === "next" ? 1 : -1) * sc.clientWidth, behavior: "smooth"}); return; }
  if (a === "color") { const c = b.dataset.c; setMark(id, {color: S.marks.get(id)?.color === c ? null : c}); }
  if (a === "rank") { setRanking(S.ranking.includes(id) ? S.ranking.filter(x => x !== id) : [...S.ranking, id]); }
  if (a === "photo") pickPhotos(id);
}
const noteTimers = {};
function onNote(e){
  if (e.target.dataset.a !== "note") return;
  const id = e.target.closest(".card").dataset.id, v = e.target.value;
  clearTimeout(noteTimers[id]);
  noteTimers[id] = setTimeout(() => { const cur = S.marks.get(id) || {}; if ((cur.note||"") === v) return; const next = {color: cur.color || null, note: v, updatedAt: new Date().toISOString()}; S.marks.set(id, next); saveLocal(); if (shared()) S.F.setDoc(S.F.doc(S.fs, "marks", id), next).catch(onErr); }, 900);
}
for (const box of [$("#grid"), $("#rlist")]) { box.addEventListener("scroll", onScroll, true); box.addEventListener("click", onCardClick); box.addEventListener("input", onNote); }
$("#rlist").addEventListener("click", e => {
  const im = e.target.closest("img.rth");
  if (im) { const l = S.listings.get(im.closest("[data-id]").dataset.id); if (l) lbOpen(photoKeys(l), 0); return; }
  const b = e.target.closest("[data-r]"); if (!b) return;
  const id = b.closest("[data-id]").dataset.id, ids = S.ranking.filter(x => S.listings.has(x)), i = ids.indexOf(id);
  if (b.dataset.r === "rm") ids.splice(i,1);
  else { const j = b.dataset.r === "up" ? i-1 : i+1; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; }
  setRanking(ids);
});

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
$("#addbtn").addEventListener("click", () => {
  if (!shared()) { msg("Para adicionar anúncios, o banco de dados precisa estar ligado (veja o guia)."); return; }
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
$("#impbtn").addEventListener("click", () => {
  if (!shared()) { msg("Para importar, o banco de dados precisa estar ligado (veja o guia)."); return; }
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
$("#grid").innerHTML = `<p class="empty">Carregando anúncios…</p>`;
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
  catch (e) { $("#grid").innerHTML = `<p class="empty">Não consegui carregar os anúncios. Se você abriu o arquivo direto do computador, publique o site primeiro (veja o guia).</p>`; return; }
  let ok = false;
  try { ok = await connect(); } catch (e) { console.error(e); }
  if (!ok) {
    S.mode = "local"; loadLocal(); merge(); S.loaded = true; showLastRun(); render();
    msg(window.FIREBASE_CONFIG ? "Não consegui ligar o banco de dados. As cores e o ranking estão sendo guardados só neste aparelho." : "O banco de dados ainda não foi ligado: as cores e o ranking ficam só neste aparelho por enquanto. O guia explica como ligar.");
    return;
  }
  S.mode = "compartilhado"; merge(); S.loaded = true; showLastRun(); render();
  const F = S.F, fs = S.fs;
  const fail = e => { if (e?.code === "permission-denied") msg("O banco de dados recusou a leitura. Confira as regras do Firestore (passo 4 do guia)."); else console.error(e); };
  F.onSnapshot(F.collection(fs, "listings"), snap => { S.remote = new Map(snap.docs.map(d => [d.id, d.data()])); merge(); renderKeepNote(); }, fail);
  F.onSnapshot(F.collection(fs, "marks"), snap => {
    S.marks = new Map(snap.docs.map(d => [d.id, d.data()]));
    renderKeepNote();
  }, fail);
  F.onSnapshot(F.doc(fs, "ranking", "main"), s => { S.ranking = s.exists() && Array.isArray(s.data().ids) ? [...s.data().ids] : []; renderKeepNote(); }, fail);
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
