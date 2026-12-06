/* 캐릭터 그리기 (2D 그림 + 효과). three.js·WebGL 없이 그림 파일만 써서 가볍고 어디서나 떠요.
 *   const av = createAvatar(칸, { mode: "map" | "preview" });
 *   av.setChar(id, { pop })   캐릭터 바꾸기 (pop: 뿅 튀어나오는 효과)
 *   av.setMoving(true|false)  달리기 동작 (통통 걷기 / 헤엄, 효과)
 *   av.setLook({ eyes, head, neck, chest })  소품 착용 (자리별 소품 id, 없으면 빈 자리)
 *   av.destroy()
 * 방향: 지도(map) — 멈춤: 정면, 달릴 때: 뒷모습 (지도가 달리는 방향을 위로 돌려주기 때문에 앞으로 달려가는 모습)
 *       미리보기(preview) — 정면 → 옆 → 뒤 → 옆(반대) 순서로 빙글 돌기
 */
import { charById, sizeOf, MAX_SIZE } from "./items.js";
import { accById, placeOf, SLOTS } from "./accessories.js";

const IMG = new URL("./img/chars/", import.meta.url).href;
const src = (id, view) => `${IMG}${id}_${view}.webp`;
const ACC = new URL("./img/acc/", import.meta.url).href;
export const accImg = (id, view = "thumb") => `${ACC}${id}_${view}.webp`;
const reduce = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const cache = new Set();
export function preload(id) {
  const c = charById(id); if (!c) return;
  for (const v of ["front", "side", "back"]) { const u = src(id, v); if (!cache.has(u)) { cache.add(u); new Image().src = u; } }
  if (c.runImg) { const u = src(c.runImg, "front"); if (!cache.has(u)) { cache.add(u); new Image().src = u; } }
}
export const charImg = (id, view = "front") => src(id, view);
export function preloadAcc(aid) {
  const a = accById(aid); if (!a) return;
  for (const v of a.views) { const u = accImg(aid, v); if (!cache.has(u)) { cache.add(u); new Image().src = u; } }
}

const TURN = [["front", 1], ["side", 1], ["back", 1], ["side", -1]];   // 미리보기 돌기 순서 ( -1 = 좌우 반전)

export function createAvatar(host, opts = {}) {
  const mode = opts.mode || "map";
  const root = document.createElement("div");
  root.className = `cv cv-${mode}`;
  root.innerHTML = `<div class="cv-fx cv-fx-back"></div><div class="cv-shadow"></div><div class="cv-ripple"><i></i><i></i></div>
    <div class="cv-body"><div class="cv-art"><img alt="" draggable="false"><div class="cv-acc"></div></div></div><div class="cv-fx cv-fx-front"></div><div class="cv-burst"></div>`;
  host.appendChild(root);
  const img = root.querySelector("img"), body = root.querySelector(".cv-body"), art = root.querySelector(".cv-art");
  const accBox = root.querySelector(".cv-acc");
  let look = {};
  const fxBack = root.querySelector(".cv-fx-back"), fxFront = root.querySelector(".cv-fx-front"), burst = root.querySelector(".cv-burst");
  let id = null, moving = false, turnI = 0, turnT = null, sparkT = null, alive = true;
  body.addEventListener("animationend", (e) => { if (e.animationName === "cvPop") body.classList.remove("pop"); });   // 뿅이 끝나면 다시 걷기 동작
  burst.addEventListener("animationend", () => burst.classList.remove("on"));

  function view() {
    if (mode === "preview") return TURN[turnI];
    return [moving ? "back" : "front", 1];
  }
  function draw() {
    const c = charById(id); if (!c) return;
    let [v, flip] = view();
    let file = src(id, v);
    if (v === "front" && moving && c.runImg) file = src(c.runImg, "front");   // 고양이: 달릴 때 웃는 얼굴
    if (img.getAttribute("src") !== file) img.src = file;
    art.style.transform = flip < 0 ? "scaleX(-1)" : "";      // 소품도 캐릭터와 같이 뒤집힘
    img.alt = c.name;
    drawAcc(v);
  }
  /* 소품: 캐릭터 그림 위에 자리(눈·머리·목·가슴)마다 한 장씩. 그 방향 그림이 없으면 숨김 (예: 뒷모습의 안경) */
  function drawAcc(v) {
    for (const slot of SLOTS) {
      let el = accBox.querySelector(`[data-slot="${slot}"]`);
      const a = accById(look[slot]);
      const p = a && placeOf(id, v, a);
      if (!p) { if (el) el.hidden = true; continue; }
      if (!el) { el = document.createElement("img"); el.alt = ""; el.draggable = false; el.dataset.slot = slot; accBox.appendChild(el); }
      const file = accImg(a.id, v);
      if (el.getAttribute("src") !== file) el.src = file;
      el.hidden = false;
      el.style.left = `${p.x - p.w}%`; el.style.top = `${p.y - p.w}%`;
      el.style.width = el.style.height = `${p.w * 2}%`;
    }
  }
  function fireflies(on) {
    fxBack.querySelectorAll(".ff").forEach((e) => e.remove());
    fxFront.querySelectorAll(".ff").forEach((e) => e.remove());
    if (!on) return;
    for (let i = 0; i < 6; i++) {                        // 앞뒤로 나눠서 캐릭터를 감싸는 느낌
      const f = document.createElement("i"); f.className = "ff";
      f.style.setProperty("--d", `${(i * 0.7).toFixed(2)}s`);
      f.style.setProperty("--x", `${[12, 82, 30, 70, 6, 90][i]}%`);
      f.style.setProperty("--y", `${[30, 22, 8, 46, 58, 64][i]}%`);
      (i % 2 ? fxFront : fxBack).appendChild(f);
    }
  }
  function sparkle(on) {
    clearInterval(sparkT); sparkT = null;
    if (!on || reduce()) return;
    sparkT = setInterval(() => {                         // 발밑에서 뒤(화면 아래)로 흘러가는 반짝이 = 달린 길 뒤로 남는 꼬리
      if (!root.isConnected) return;
      const s = document.createElement("i");
      s.className = "sp";
      s.textContent = ["✦", "✧", "★", "✦"][Math.floor(Math.random() * 4)];
      s.style.left = `${30 + Math.random() * 40}%`;
      s.style.setProperty("--dx", `${(Math.random() - .5) * 40}px`);
      s.style.color = ["#ffd6f4", "#fff6a8", "#c9f2ff", "#e2d4ff", "#ffffff"][Math.floor(Math.random() * 5)];
      s.addEventListener("animationend", () => s.remove());
      fxBack.appendChild(s);
    }, mode === "map" ? 110 : 160);
  }
  function size() {                                       // 지도: 보통=1 기준 / 미리보기: 가장 큰 고래가 칸에 꽉 차게
    const s = sizeOf(id);
    root.style.setProperty("--cv-s", (mode === "preview" ? s / MAX_SIZE : s).toFixed(3));
  }
  function effects() {
    const c = charById(id) || {};
    size();
    root.dataset.motion = c.motion || "hop";
    root.classList.toggle("moving", moving);
    fireflies(c.fx === "fireflies");
    sparkle(c.fx === "sparkle" && moving);
  }
  function pop() {
    if (reduce()) return;
    body.classList.remove("pop"); burst.classList.remove("on");
    void body.offsetWidth;                                // 애니메이션 다시 시작
    body.classList.add("pop"); burst.classList.add("on");
  }

  if (mode === "preview") {
    turnT = setInterval(() => {
      if (!alive || reduce() || document.hidden) return;
      turnI = (turnI + 1) % TURN.length; draw();
    }, 1100);
  }

  const api = {
    el: root,
    setChar(next, o = {}) {
      if (!charById(next)) return;
      const changed = next !== id;
      id = next; preload(id);
      if (mode === "preview" && changed) turnI = 0;
      draw(); effects();
      if (changed && o.pop) pop();
    },
    setMoving(v) { v = !!v; if (v === moving) return; moving = v; draw(); effects(); },
    setLook(next = {}, o = {}) {
      const changed = JSON.stringify(next) !== JSON.stringify(look);
      look = { ...next };
      for (const k of Object.keys(look)) if (!accById(look[k])) delete look[k];
      for (const k of Object.keys(look)) preloadAcc(look[k]);
      if (id) draw();
      if (changed && o.pop) pop();
    },
    get id() { return id; },
    destroy() { alive = false; clearInterval(turnT); clearInterval(sparkT); root.remove(); },
  };
  return api;
}
