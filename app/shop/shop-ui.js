/* 캐릭터 상점 화면: 홈 시트의 '캐릭터 상점' 줄 → 상점 창(코인 · 미리보기 · 탭 · 캐릭터 카드) → 코인 충전 창
 *
 * - 카드 그림을 누르면 위쪽 미리보기에서 그 캐릭터를 구경 (코인 안 듦). 미리보기를 누르면 달리는 모습
 * - 야행성 탭: 밤(저녁 6시~새벽 5시)에만 보임
 * - 지역 한정: 못 얻은 캐릭터는 검은 실루엣 + 자물쇠, 진행 막대 "울산 3.2 / 15km"
 * - 3,000코인 이상은 한 번 더 눌러야 구매 (실수 방지)
 * - 위쪽 [캐릭터 | 소품] 으로 바꿔 보기. 소품 카드 그림을 누르면 미리보기 캐릭터에 입혀 봄 (코인 안 듦)
 *   소품은 자리(눈·머리·목·가슴)마다 하나씩 동시에 착용. 어떤 캐릭터로 바꿔도 그대로 착용돼요
 */
import { CATEGORIES, CHARACTERS, COIN_PACKS, RANK_LABEL, REGIONS, NIGHT, charById, isNight, josa } from "./items.js";
import * as wallet from "./wallet.js";
import { createAvatar, charImg, accImg } from "./avatar.js";
import { ACC_CATS, ACCESSORIES, SLOT_LABEL, accById } from "./accessories.js";
import { regionProgress } from "./region.js";

const $ = (id) => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const fmt = (n) => n.toLocaleString("ko-KR");
const CONFIRM_FROM = 3000;

export function createShopUI() {
  let mode = "char", accTab = "all", tryAcc = {};
  let tab = "all", packIdx = 0, preview = null, previewId = null, previewRun = false, toastT = null, armed = null, armT = null;

  /* ---------- 뼈대 ---------- */
  const row = el("button", "row"); row.id = "shopRow";
  row.innerHTML = `<span class="ic sp-row-ic" aria-hidden="true"><img alt=""></span>
    <span class="t"><b>캐릭터 상점</b><small id="shopRowSub"></small></span>
    <span class="go" aria-hidden="true">›</span>`;
  const anchor = $("rkRow") || $("cmRow") || $("watchRow") || $("courseRow");
  if (anchor) anchor.after(row);
  else { row.classList.add("sp-fab"); document.body.appendChild(row); }

  const panel = el("section"); panel.id = "shopPanel"; panel.hidden = true;
  panel.setAttribute("role", "dialog"); panel.setAttribute("aria-modal", "true"); panel.setAttribute("aria-label", "캐릭터 상점");
  panel.innerHTML = `
    <div class="sp-head"><h2>캐릭터 상점</h2><button class="sp-x" id="spClose" aria-label="닫기">✕</button></div>
    <button class="sp-wallet" id="spWallet" aria-label="러닝코인 충전하기">
      <span class="sp-coin" aria-hidden="true">🪙</span>
      <span class="sp-bal"><small>내 러닝코인</small><b id="spBal" class="num"></b><small id="spBalSub" class="sp-bal-sub"></small></span>
      <span class="sp-plus">충전 +</span>
    </button>
    <div class="sp-stage">
      <div class="sp-preview" id="spPreview" role="button" tabindex="0" aria-label="미리보기: 누르면 달리는 모습"></div>
      <div class="sp-stage-t"><b id="spPvName"></b><small id="spPvSub"></small></div>
      <div class="sp-fit" id="spFit" hidden>
        <span class="sp-fit-t" id="spFitT"></span>
        <button class="sp-fit-reset" id="spFitReset">원래대로</button>
      </div>
    </div>
    <div class="sp-mode" id="spMode" role="group" aria-label="보기">
      <button data-m="char" aria-pressed="true">🐦 캐릭터</button><button data-m="acc" aria-pressed="false">🎀 소품</button>
    </div>
    <div class="sp-tabs" id="spTabs" role="group" aria-label="분류"></div>
    <div class="sp-note-bar" id="spNightNote" hidden></div>
    <div class="sp-grid" id="spGrid"></div>
    <div class="sp-sheet-wrap" id="spCharge" hidden>
      <div class="sp-scrim" id="spScrim"></div>
      <div class="sp-sheet" role="dialog" aria-modal="true" aria-label="러닝코인 충전">
        <div class="sp-grip"></div>
        <h3>러닝코인 충전</h3>
        <p class="sp-note" id="spNote"></p>
        <div class="sp-packs" id="spPacks"></div>
        <button class="sp-pay" id="spPay"></button>
      </div>
    </div>
    <div class="sp-toast" id="spToast" role="status" aria-live="polite"></div>`;
  document.body.appendChild(panel);

  /* ---------- 상태 글자 ---------- */
  const visible = (c, night) => (c.cat !== "night" || night);
  function statusOf(c, night) {
    if (c.cat === "base") return { own: true };
    if (c.cat === "region") return { own: wallet.isOwned(c.id), locked: !wallet.isOwned(c.id), prog: regionProgress(c) };
    return { own: wallet.isOwned(c.id), dayLocked: c.cat === "night" && !night };
  }

  /* ---------- 그리기 ---------- */
  function renderWallet() {
    const c = wallet.getCoins(), paid = wallet.getPaidCoins();
    $("spBal").textContent = `${fmt(c)} 코인`;
    $("spBalSub").textContent = `무료 ${fmt(c - paid)} · 충전 ${fmt(paid)}`;
    const me = charById(wallet.getShownId());
    $("shopRowSub").textContent = `🪙 ${fmt(c)} 코인 · 지금 ${me?.name || ""}`;
    row.querySelector(".sp-row-ic img").src = charImg(me?.id || "pigeon");
  }
  function renderTabs(night) {
    const box = $("spTabs"); box.textContent = "";
    for (const b of $("spMode").children) b.setAttribute("aria-pressed", String(b.dataset.m === mode));
    if (mode === "acc") {
      for (const t of ACC_CATS) {
        const b = el("button", null, t.label);
        b.setAttribute("aria-pressed", String(t.id === accTab));
        b.onclick = () => { accTab = t.id; renderAll(); };
        box.appendChild(b);
      }
      $("spNightNote").hidden = true;
      return;
    }
    for (const t of CATEGORIES) {
      if (t.id === "night" && !night) continue;              // 낮에는 야행성 탭 자체가 안 보임
      const b = el("button", null, t.label);
      b.setAttribute("aria-pressed", String(t.id === tab));
      b.onclick = () => { tab = t.id; renderAll(); };
      box.appendChild(b);
    }
    $("spNightNote").hidden = night;
    $("spNightNote").textContent = `🌙 야행성 캐릭터(올빼미·부엉이)는 저녁 ${NIGHT.from}시 ~ 새벽 ${NIGHT.to}시에만 상점에 나타나고, 밤에만 착용돼요.`;
  }
  const lookNow = () => {
    const look = { ...wallet.getAccLook() };
    for (const [slot, id] of Object.entries(tryAcc)) { if (id) look[slot] = id; else delete look[slot]; }
    return look;
  };
  function renderPreview() {
    const id = previewId || wallet.getShownId();
    preview?.setChar(id, { pop: true });
    preview?.setLook(lookNow(), { pop: true });
    const c = charById(id);
    $("spPvName").textContent = c.name;
    const on = Object.values(wallet.getAccLook()).map((a) => accById(a)?.name).filter(Boolean);
    $("spPvSub").textContent = `${RANK_LABEL[c.rank]} · ${c.desc}` + (on.length ? ` · 착용: ${on.join(", ")}` : "");
    const tryingChar = previewId && previewId !== wallet.getEquippedId();
    const tryingAcc = Object.keys(tryAcc).filter((k) => tryAcc[k] !== (wallet.getAccLook()[k] || null));
    const trying = tryingChar || tryingAcc.length > 0;
    $("spFit").hidden = !trying;
    if (trying) {
      const names = tryingAcc.map((k) => tryAcc[k] ? accById(tryAcc[k]).name : `${SLOT_LABEL[k]} 소품 벗기`);
      $("spFitT").textContent = !names.length ? `${c.name} 구경하는 중`
        : (tryingChar ? `${c.name} 구경 · ` : "") + `입어보는 중: ${names.join(", ")}`;
    }
  }
  function renderAccGrid() {
    const box = $("spGrid"); box.textContent = "";
    const list = ACCESSORIES.filter((a) => accTab === "all" || a.cat === accTab);
    const look = lookNow();
    for (const a of list) {
      const own = wallet.isAccOwned(a.id), on = wallet.isAccOn(a.id), trying = look[a.slot] === a.id && !on;
      const card = el("article", `sp-card sp-acc rank-${a.rank === "legend" ? "legend" : "normal"}` + (on ? " on" : "") + (trying ? " trying" : ""));
      const img = el("button", "sp-img");
      img.setAttribute("aria-label", `${a.name} 입어보기`);
      img.setAttribute("aria-pressed", String(look[a.slot] === a.id));
      const im = el("img"); im.alt = ""; im.decoding = "async"; im.loading = "lazy"; im.src = accImg(a.id);
      img.appendChild(im);
      img.appendChild(el("span", "sp-rank", `${SLOT_LABEL[a.slot]}`));
      if (look[a.slot] === a.id) img.appendChild(el("span", "sp-tryon", on ? "착용 중" : "입어보는 중"));
      img.onclick = () => tryOn(a);
      card.append(img, el("b", "sp-name", a.name), el("small", "sp-desc", a.desc));
      card.appendChild(el("div", "sp-price num", own ? "보유 중" : `🪙 ${fmt(a.price)}`));
      let label, cls = "sp-btn", act;
      if (on) { label = "벗기"; cls += " off"; act = () => takeOff(a); }
      else if (own) { label = "착용"; act = () => equipAcc(a); }
      else { label = armed === a.id ? "한 번 더 누르면 구매" : "구매"; cls += armed === a.id ? " buy armed" : " buy"; act = () => buyAcc(a); }
      const btn = el("button", cls, label);
      btn.onclick = act;
      card.appendChild(btn);
      box.appendChild(card);
    }
  }
  function renderGrid(night) {
    if (mode === "acc") { renderAccGrid(); return; }
    const box = $("spGrid"); box.textContent = "";
    const list = CHARACTERS.filter((c) => visible(c, night) && (tab === "all" || c.cat === tab || (tab === "shop" && c.cat === "base")));
    for (const c of list) {
      const st = statusOf(c, night), on = wallet.getEquippedId() === c.id;
      const card = el("article", `sp-card rank-${c.rank}` + (on ? " on" : "") + (previewId === c.id ? " trying" : "") + (st.locked ? " locked" : ""));
      const img = el("button", "sp-img");
      img.setAttribute("aria-label", `${c.name} 미리보기`);
      const im = el("img"); im.alt = ""; im.decoding = "async"; im.loading = "lazy"; im.src = charImg(c.id);
      img.appendChild(im);
      if (st.locked) img.appendChild(el("span", "sp-lock", "🔒"));
      img.appendChild(el("span", "sp-rank", RANK_LABEL[c.rank]));
      img.onclick = () => { previewId = previewId === c.id ? null : c.id; renderPreview(); renderGrid(isNight()); };
      card.append(img, el("b", "sp-name", c.name), el("small", "sp-desc", c.desc));

      if (c.cat === "region") {
        const p = st.prog;
        const bar = el("div", "sp-prog"); bar.setAttribute("role", "progressbar");
        bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", String(c.km)); bar.setAttribute("aria-valuenow", (p.m / 1000).toFixed(1));
        const fill = el("i"); fill.style.width = `${Math.round(p.pct * 100)}%`; bar.appendChild(fill);
        card.append(bar, el("small", "sp-prog-t num", st.own ? `${p.text} · 획득 완료` : p.text));
      } else if (c.cat !== "base") {
        const price = el("div", "sp-price num", st.own ? "보유 중" : `🪙 ${fmt(c.price)}`);
        if (c.freeOnly && !st.own) price.appendChild(el("span", "sp-free", "무료 코인 전용"));
        card.appendChild(price);
      } else card.appendChild(el("div", "sp-price", "기본 캐릭터"));

      let label, cls = "sp-btn", act = null, dis = false;
      if (st.own) {
        if (on) { label = "착용 중"; cls += " off"; dis = true; }
        else { label = "착용"; act = () => equip(c); }
      } else if (c.cat === "region") { label = `${REGIONS[c.region].label}에서 달리면 획득`; dis = true; cls += " wait"; }
      else { label = armed === c.id ? "한 번 더 누르면 구매" : "구매"; cls += armed === c.id ? " buy armed" : " buy"; act = () => buy(c); }
      const btn = el("button", cls, label); btn.disabled = dis;
      if (act) btn.onclick = act;
      card.appendChild(btn);
      box.appendChild(card);
    }
  }
  function renderPacks() {
    const box = $("spPacks"); box.textContent = "";
    COIN_PACKS.forEach((p, i) => {
      const b = el("button", "sp-pack");
      b.setAttribute("aria-pressed", String(i === packIdx));
      b.append(el("span", "c", `🪙 ${fmt(p.coins)} 코인`), el("span", "w num", `${fmt(p.won)}원`));
      b.onclick = () => { packIdx = i; renderPacks(); };
      box.appendChild(b);
    });
    const p = COIN_PACKS[packIdx];
    $("spPay").textContent = `${fmt(p.won)}원 결제하고 ${fmt(p.coins)}코인 받기`;
  }
  function renderAll() {
    const night = isNight();
    if (tab === "night" && !night) tab = "all";
    renderWallet(); renderTabs(night); renderGrid(night); renderPreview();
  }

  /* ---------- 소품 동작 ---------- */
  function tryOn(a) {                                  // 카드 그림: 입혀 보기 ↔ 원래대로
    const cur = lookNow()[a.slot];
    const worn = wallet.getAccLook()[a.slot] || null;
    if (cur === a.id) { if (worn === a.id) tryAcc[a.slot] = null; else delete tryAcc[a.slot]; }   // 다시 누르면 벗어 보기 / 원래대로
    else tryAcc[a.slot] = a.id;
    if (tryAcc[a.slot] === worn) delete tryAcc[a.slot];
    renderPreview(); renderAccGrid();
  }
  function equipAcc(a) {
    const r = wallet.equipAcc(a.id);
    if (r.ok) { delete tryAcc[a.slot]; toast(`${josa(a.name, "을", "를")} 착용했어요`); }
  }
  function takeOff(a) {
    const r = wallet.unequipAcc(a.slot);
    if (r.ok) { delete tryAcc[a.slot]; toast(`${josa(a.name, "을", "를")} 벗었어요`); }
  }
  function buyAcc(a) {
    const chk = wallet.canBuyAcc(a.id);
    if (!chk.ok) {
      if (chk.reason === "coins") { toast(`코인이 ${fmt(chk.need)}개 모자라요 · 약 ${Math.ceil(chk.need / 100)}km 더 달리면 돼요`); openCharge(`코인이 ${fmt(chk.need)}개 모자라요. 달려서 모으거나 충전해 보세요. (1km = 100코인)`); }
      return;
    }
    if (a.price >= CONFIRM_FROM && armed !== a.id) {
      armed = a.id; clearTimeout(armT); armT = setTimeout(() => { armed = null; renderGrid(isNight()); }, 3500);
      renderGrid(isNight()); return;
    }
    armed = null; clearTimeout(armT);
    const r = wallet.buyAcc(a.id);
    if (r.ok) { delete tryAcc[a.slot]; toast(`${a.name} 구매 완료! 바로 착용했어요`); }
  }

  /* ---------- 동작 ---------- */
  function equip(c) {
    const r = wallet.equipChar(c.id);
    if (r.ok) { previewId = null; toast(`${josa(c.name, "으로", "로")} 바꿨어요`); }
    else if (r.reason === "night") toast("야행성 캐릭터는 밤에만 착용할 수 있어요");
  }
  function buy(c) {
    const chk = wallet.canBuy(c.id);
    if (!chk.ok) {
      if (chk.reason === "coins") { toast(`코인이 ${fmt(chk.need)}개 모자라요 · 약 ${Math.ceil(chk.need / 100)}km 더 달리면 돼요`); openCharge(`코인이 ${fmt(chk.need)}개 모자라요. 달려서 모으거나 충전해 보세요. (1km = 100코인)`); }
      else if (chk.reason === "free") toast(`${josa(c.name, "은", "는")} 무료 코인으로만 살 수 있어요 · 무료 코인 ${fmt(chk.need)}개(약 ${Math.ceil(chk.need / 100)}km) 더 필요해요`);
      else if (chk.reason === "night") toast("야행성 캐릭터는 밤에만 살 수 있어요");
      return;
    }
    if (c.price >= CONFIRM_FROM && armed !== c.id) {          // 비싼 캐릭터는 한 번 더 눌러야 구매
      armed = c.id; clearTimeout(armT); armT = setTimeout(() => { armed = null; renderGrid(isNight()); }, 3500);
      renderGrid(isNight()); return;
    }
    armed = null; clearTimeout(armT);
    const r = wallet.buyChar(c.id);
    if (r.ok) { previewId = null; toast(`${c.name} 구매 완료! 바로 착용했어요`); }
  }
  function toast(text) {
    const t = $("spToast"); t.textContent = text; t.classList.add("on");
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600);
  }
  function open() {
    panel.hidden = false;
    if (!preview) preview = createAvatar($("spPreview"), { mode: "preview" });
    renderAll();
    $("spClose").focus();
  }
  function close() {
    closeCharge(); panel.hidden = true; previewId = null; armed = null; tryAcc = {};
    if (previewRun) { previewRun = false; preview?.setMoving(false); }
    row.focus?.();
  }
  function openCharge(note) {
    $("spNote").textContent = note || "데모 버전이에요. 실제로 결제되지는 않고 코인만 채워져요. 충전 코인으로는 유니콘(무료 코인 전용)을 살 수 없어요.";
    renderPacks(); $("spCharge").hidden = false; $("spPay").focus();
  }
  function closeCharge() { $("spCharge").hidden = true; }

  row.onclick = open;
  $("spClose").onclick = close;
  $("spWallet").onclick = () => openCharge();
  $("spScrim").onclick = closeCharge;
  $("spPay").onclick = () => {
    const p = COIN_PACKS[packIdx];
    wallet.addPaidCoins(p.coins);                        // 데모: 결제 없이 바로 지급 (실서비스는 결제 완료 후 서버에서 지급)
    closeCharge(); toast(`${fmt(p.coins)}코인이 충전됐어요`);
  };
  $("spFitReset").onclick = () => { previewId = null; tryAcc = {}; renderPreview(); renderGrid(isNight()); };
  for (const b of $("spMode").children) b.onclick = () => { if (mode === b.dataset.m) return; mode = b.dataset.m; armed = null; renderAll(); $("spGrid").scrollTop = 0; };
  const pv = $("spPreview");
  const togglePv = () => { previewRun = !previewRun; preview?.setMoving(previewRun); };
  pv.onclick = togglePv;
  pv.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); togglePv(); } });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || panel.hidden) return;
    if (!$("spCharge").hidden) closeCharge(); else close();
  });

  wallet.subscribe(() => { renderWallet(); if (!panel.hidden) renderAll(); });
  setInterval(() => { if (!panel.hidden) { const n = isNight(); renderTabs(n); renderGrid(n); } else renderWallet(); }, 60000);
  renderWallet();
  return { open, close, toast };
}
