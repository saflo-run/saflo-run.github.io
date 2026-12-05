/* 러닝코인 지갑 · 보유 캐릭터 · 착용 캐릭터 · 지역별 달린 거리
 * 지금은 데모라서 이 휴대폰(localStorage)에만 저장해요. 서버로 옮길 때는 load/save 만 바꾸면 돼요.
 *
 * 코인 두 종류
 *   - 무료 코인: 달리기·미션·후기 보상 (addCoins)
 *   - 충전 코인: 충전 화면에서 산 코인 (addPaidCoins)
 *   saflo_coins 에는 둘을 합친 전체 잔액을 그대로 저장해요 (거리 이벤트·미션 파일이 이 값을 확인함)
 *   살 때는 충전 코인부터 먼저 써요 → 무료 코인이 최대한 남아서 유니콘(무료 코인 전용)을 사기 쉬움
 */
import { CHARACTERS, DEFAULT_ID, charById, isNight } from "./items.js";

const KEY = {
  coins: "saflo_coins", paid: "saflo_coins_paid", owned: "saflo_chars_owned", equipped: "saflo_char_equipped",
  region: "saflo_region_m",
};
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 저장 못 해도 앱은 계속 */ } },
};
const readJSON = (k, fb) => { try { const v = JSON.parse(store.get(k)); return v ?? fb; } catch (e) { return fb; } };
const int = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n > 0 ? n : 0; };

let coins = 0, paid = 0, owned = new Set(), equipped = DEFAULT_ID, regionM = {};
const listeners = new Set();

function load() {
  coins = int(store.get(KEY.coins));
  paid = Math.min(int(store.get(KEY.paid)), coins);
  const o = readJSON(KEY.owned, []);
  owned = new Set((Array.isArray(o) ? o : []).filter((id) => charById(id)));
  owned.add(DEFAULT_ID);
  const e = store.get(KEY.equipped);
  equipped = e && owned.has(e) ? e : DEFAULT_ID;
  const r = readJSON(KEY.region, {});
  regionM = {};
  for (const [k, v] of Object.entries(r && typeof r === "object" ? r : {})) if (Number.isFinite(+v) && +v > 0) regionM[k] = +v;
}
function save() {
  store.set(KEY.coins, String(coins));
  store.set(KEY.paid, String(paid));
  store.set(KEY.owned, JSON.stringify([...owned]));
  store.set(KEY.equipped, equipped);
  store.set(KEY.region, JSON.stringify(regionM));
}
function emit(info) { for (const fn of listeners) { try { fn(info); } catch (e) { console.error("캐릭터 상점 알림", e); } } }

load();
if (typeof window !== "undefined" && window.addEventListener) {
  window.addEventListener("storage", (e) => { if (Object.values(KEY).includes(e.key)) { load(); emit(); } });
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/* ---- 코인 ---- */
export const getCoins = () => coins;
export const getPaidCoins = () => paid;
export const getFreeCoins = () => coins - paid;
export function addCoins(n) {                  // 무료 코인 (달리기·미션·후기)
  n = Math.floor(Number(n));
  if (!(n > 0)) return false;
  coins += n; save(); emit();
  return true;
}
export function addPaidCoins(n) {              // 충전 코인
  n = Math.floor(Number(n));
  if (!(n > 0)) return false;
  coins += n; paid += n; save(); emit();
  return true;
}

/* ---- 캐릭터 ---- */
export const isOwned = (id) => owned.has(id);
export const getEquippedId = () => equipped;
/* 지금 지도에 보일 캐릭터: 야행성은 밤에만 (낮에는 기본 캐릭터) */
export function getShownId(now = new Date()) {
  const c = charById(equipped);
  return c && c.cat === "night" && !isNight(now) ? DEFAULT_ID : equipped;
}
/* 살 수 있는지 미리 확인 → { ok } 또는 { ok:false, reason, need } */
export function canBuy(id, now = new Date()) {
  const c = charById(id);
  if (!c || c.cat === "base" || c.cat === "region") return { ok: false, reason: "none" };
  if (owned.has(id)) return { ok: false, reason: "owned" };
  if (c.cat === "night" && !isNight(now)) return { ok: false, reason: "night" };
  if (c.freeOnly && coins - paid < c.price) return { ok: false, reason: "free", need: c.price - (coins - paid) };
  if (coins < c.price) return { ok: false, reason: "coins", need: c.price - coins };
  return { ok: true };
}
/* 구매: 성공하면 바로 착용까지 */
export function buyChar(id, now = new Date()) {
  const chk = canBuy(id, now);
  if (!chk.ok) return chk;
  const c = charById(id);
  if (!c.freeOnly) paid -= Math.min(paid, c.price);     // 충전 코인부터 사용 (무료 코인 전용은 무료 코인에서만)
  coins -= c.price;
  owned.add(id); equipped = id;
  save(); emit({ type: "buy", id });
  return { ok: true, char: c };
}
export function equipChar(id, now = new Date()) {
  const c = charById(id);
  if (!c || !owned.has(id)) return { ok: false, reason: "none" };
  if (c.cat === "night" && !isNight(now)) return { ok: false, reason: "night" };
  equipped = id; save(); emit({ type: "equip", id });
  return { ok: true };
}

/* ---- 지역 한정 ---- */
export const getRegionMeters = (key) => regionM[key] || 0;
/* 그 지역에서 달린 거리를 더하고, 새로 얻은 캐릭터 목록을 돌려줌 */
export function addRegionMeters(key, m) {
  if (!key || !(m > 0)) return [];
  regionM[key] = (regionM[key] || 0) + m;
  const got = CHARACTERS.filter((c) => c.cat === "region" && c.region === key && !owned.has(c.id) && regionM[key] >= c.km * 1000);
  for (const c of got) owned.add(c.id);
  save();
  if (got.length) emit({ type: "unlock", ids: got.map((c) => c.id) });
  return got;
}
