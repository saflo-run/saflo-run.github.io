/* 지역 한정 캐릭터: 그 지역에서 실제 GPS로 달린 거리를 쌓고, 기준을 넘으면 획득 → 축하 화면 + 워치(휴대폰) 알림
 * - '지금 내 위치에서 달리기'(GPS)만 셉니다. 미리 달리기·걸음 감지는 실제 그 지역이 아니라서 빼요
 * - 1초마다 index.html 의 state.dist(누적 m)와 state.cur(지금 시군구)를 보고 늘어난 만큼 그 지역에 더함
 * - GPS가 튀는 것(1초에 15m 넘게)은 빼요
 */
import { CHARACTERS, REGIONS, regionOfLabel, josa } from "./items.js";
import * as wallet from "./wallet.js";
import { charImg } from "./avatar.js";

const MAX_MPS = 15;
const fmtKm = (m) => (Math.floor(m / 100) / 10).toFixed(1);

export function startRegionTracking(state, { onEquip } = {}) {
  let last = null, hinted = new Set(), prevCur = null;

  setInterval(() => {
    if (state.nav !== "gps") { last = null; prevCur = null; return; }
    const d = Number(state.dist) || 0;
    if (last === null || d < last) { last = d; return; }
    const delta = d - last; last = d;
    if (state.paused || delta <= 0 || delta > MAX_MPS * 1.5) return;
    const label = state.byCode?.[state.cur]?.label || "";
    const key = regionOfLabel(label);
    if (!key) { prevCur = state.cur; return; }
    if (state.cur !== prevCur && !hinted.has(key)) { hinted.add(key); hint(key); }   // 그 지역에 들어오면 한 번 안내
    prevCur = state.cur;
    for (const c of wallet.addRegionMeters(key, delta)) celebrate(c, onEquip);
  }, 1000);
}

/* 다음에 얻을 캐릭터와 진행 정도 */
export function regionProgress(c) {
  const m = wallet.getRegionMeters(c.region);
  return { m, need: c.km * 1000, pct: Math.min(1, m / (c.km * 1000)), text: `${REGIONS[c.region].label} ${fmtKm(Math.min(m, c.km * 1000))} / ${c.km}km` };
}

function hint(key) {
  const next = CHARACTERS.filter((c) => c.region === key && !wallet.isOwned(c.id)).sort((a, b) => a.km - b.km)[0];
  if (!next) return;
  const p = regionProgress(next);
  smallToast(`📍 ${REGIONS[key].label}에서 ${next.km}km 달리면 ${josa(next.name, "을", "를")} 얻어요 · 지금 ${fmtKm(p.m)}km`);
}

let toastEl = null, toastT = null;
export function smallToast(text) {
  if (!toastEl) { toastEl = document.createElement("div"); toastEl.className = "cv-toast"; toastEl.setAttribute("role", "status"); document.body.appendChild(toastEl); }
  toastEl.textContent = text; toastEl.classList.add("on");
  clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 4200);
}

/* 축하 화면: 캐릭터 등장 + 꽃가루, '지금 착용' */
export function celebrate(c, onEquip) {
  notifyWatch(c);
  const box = document.createElement("div");
  box.className = "cv-cele"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", `${c.name} 획득`);
  const colors = ["#c8f25b", "#ffd43b", "#ff8fab", "#74c0fc", "#b197fc", "#ffffff"];
  const confetti = Array.from({ length: 36 }, (_, i) =>
    `<i style="left:${(i * 37) % 100}%;background:${colors[i % colors.length]};--d:${(i % 9) * 0.12}s;--r:${(i * 47) % 360}deg;--x:${((i * 29) % 60) - 30}px"></i>`).join("");
  box.innerHTML = `<div class="cv-confetti" aria-hidden="true">${confetti}</div>
    <div class="cv-cele-card">
      <small>📍 ${REGIONS[c.region].label} 지역 한정 캐릭터 획득!</small>
      <div class="cv-cele-img"><img src="${charImg(c.id)}" alt="${c.name}"></div>
      <b>${c.name}</b>
      <p>${REGIONS[c.region].label}에서 ${c.km}km를 달려 ${josa(c.name, "을", "를")} 만났어요.</p>
      <button class="cv-cele-on">지금 착용하기</button>
      <button class="cv-cele-x">나중에</button>
    </div>`;
  document.body.appendChild(box);
  const close = () => box.remove();
  box.querySelector(".cv-cele-x").onclick = close;
  box.querySelector(".cv-cele-on").onclick = () => { wallet.equipChar(c.id); onEquip?.(c); close(); };
  box.querySelector(".cv-cele-on").focus();
}

/* 휴대폰 알림 → 갤럭시 워치에 그대로 전달 (알림 허용은 달리기 시작할 때 이미 물어봄) */
async function notifyWatch(c) {
  try {
    navigator.vibrate?.([120, 60, 120, 60, 240]);
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const opt = { body: `${REGIONS[c.region].label}에서 ${c.km}km 달성 · 상점에서 착용할 수 있어요`, tag: "saflo-character",
                  icon: "icon-192.png", badge: "icon-192.png", vibrate: [200, 100, 200], data: { url: location.href } };
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(`🎉 ${c.name} 획득!`, opt);
    else new Notification(`🎉 ${c.name} 획득!`, opt);
  } catch (e) { /* 알림이 안 돼도 축하 화면은 뜸 */ }
}
