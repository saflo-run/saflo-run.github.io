/* 가까이서 보는 상세 3D 건물 (네모 블록 대신 실제 건물에 가까운 모양)
 * buildings.js 가 init 할 때 같이 켜요. 설정은 config.js 의 detail · facade · landmarks.
 *
 * 줌 detail.fromZoom 이상에서, 화면 가운데 반경 detail.radius(m) 안의 건물을 three.js 로 다시 만들어요.
 *  - 아파트: 층마다 창문·발코니 난간, 옆면은 창 없는 벽, 옥상 옥탑(계단실)
 *  - 오피스·고층: 유리 커튼월, 꼭대기 크라운(살짝 들어간 유리 상자)
 *  - 단독주택: 경사 지붕(맞배·모임지붕, 기와색) 또는 평평한 옥상(초록 방수 페인트) + 옥탑방
 *  - 상가·빌라: 1층은 가게 유리창과 간판 띠, 위층은 창문
 *  - 대형 저층(쇼핑몰·학교·공장): 패널 벽 + 가로 유리 띠, 옥상 설비
 *  - 랜드마크(config.js landmarks): 이름으로 찾아서 재질·모양을 따로 (벽돌 캠퍼스, 유리 컨벤션, 위로 갈수록 좁아지는 타워 등)
 * 반경 밖의 건물과, 줌이 낮을 때는 원래의 색 블록(buildings.js)이 그대로 보여요.
 * 데이터는 같은 OpenStreetMap 타일: 건물 바닥 모양·높이 + 토지이용(주거지역) + 장소 이름(POI).
 * floors.js 가 있으면 국토교통부 건물 데이터의 실제 층수·주용도로 높이와 종류를 정해요.
 */
window.BuildingDetail = (() => {
  const THREE_URL = "https://unpkg.com/three@0.160.0/build/three.module.js";
  const LAYER_ID = "sf-bldg-detail";
  const CFG = () => window.BUILDINGS_CONFIG || {};
  const D = () => CFG().detail || {};
  const FLIP = true;   // 지도 좌표계(남쪽이 +y)라서 앞면 방향을 뒤집어야 함

  let map = null, THREE = null, srcId = null, renderer = null, scene = null, camera = null;
  let M = null, group = null, origin = null, scale = 1, theme = "day", lights = null;
  let shown = new Set(), lastKey = "", busy = false, timer = 0, enabled = true, floorsBusy = false;

  /* ---------- 작은 도우미 ---------- */
  const rand = (id, seed = 0) => { let h = (Math.floor(id / 10) * 2654435761 + seed * 40503) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
  const pickOf = (arr, r) => arr[Math.floor(r * arr.length) % arr.length];
  const merc = (lng, lat) => [(lng + 180) / 360, (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))) / 360];
  const areaOf = (r) => { let a = 0; for (let i = 0, n = r.length; i < n; i++) { const p = r[i], q = r[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
  const centroid = (r) => { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; };
  const inside = (pt, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const scaleRing = (r, c, f) => r.map((p) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f]);
  // 가장 작은 둘레 사각형 (건물 방향·길이·폭)
  function obb(r) {
    let best = null; const n = Math.min(r.length, 64);
    for (let i = 0; i < n; i++) {
      const a = r[i], b = r[(i + 1) % r.length]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.5) continue;
      const ux = [dx / L, dy / L], uy = [-ux[1], ux[0]];
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (const p of r) { const s = p[0] * ux[0] + p[1] * ux[1], t = p[0] * uy[0] + p[1] * uy[1]; a0 = Math.min(a0, s); a1 = Math.max(a1, s); b0 = Math.min(b0, t); b1 = Math.max(b1, t); }
      const area = (a1 - a0) * (b1 - b0);
      if (!best || area < best.area) best = { area, ux, uy, a0, a1, b0, b1 };
    }
    if (!best) return null;
    let { ux, uy, a0, a1, b0, b1 } = best;
    if (a1 - a0 < b1 - b0) { [ux, uy] = [uy, [-ux[0], -ux[1]]]; [a0, a1, b0, b1] = [b0, b1, -a1, -a0]; }   // ux = 긴 방향
    const cs = (a0 + a1) / 2, ct = (b0 + b1) / 2;
    return { c: [ux[0] * cs + uy[0] * ct, ux[1] * cs + uy[1] * ct], ux, uy, L: a1 - a0, W: b1 - b0, area: best.area };
  }

  /* ---------- 재질 (창문 그림은 캔버스로 직접 그림, 4×4 칸이 한 장) ---------- */
  const CELLS = 8;    // 한 장에 창문 칸 8×8 (반복 무늬가 덜 티 나게)
  const cellRand = (i, j) => { let h = Math.imul(i * 73856093 ^ j * 19349663, 2654435761) >>> 0; h ^= h >>> 13; return (Math.imul(h, 1274126177) >>> 0) / 4294967296; };
  function canvasTex(draw, size = 512, lit = false) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"); const k = size / CELLS;
    for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) { g.save(); g.translate(i * k, j * k); draw(g, k, lit, cellRand(i, j)); g.restore(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }
  // 창 하나 그리기 (낮: 어두운 유리, 밤: 일부만 노란 불빛)
  // 밤에 불 켜진 창 비율: config.js 의 detail.litShare (기본 1/7). 따뜻한 불빛 3 : 하얀 불빛 1
  const glass = (g, lit, seed, x, y, w, h, day = "#2b3540") => {
    const share = D().litShare ?? 1 / 7;
    g.fillStyle = lit ? (seed < share * 0.75 ? "#ffd58a" : seed < share ? "#dfe9ff" : "#000") : day; g.fillRect(x, y, w, h); };
  const wallFill = (g, k, lit, col = "#ffffff") => { g.fillStyle = lit ? "#000" : col; g.fillRect(0, 0, k, k); };
  // 칸 하나의 실제 크기(m) [가로, 세로] 와 그림
  const FACADES = {
    apt: { cell: [5.2, 2.8], draw: (g, k, lit, s) => { wallFill(g, k, lit); glass(g, lit, s, k * .22, k * .26, k * .56, k * .44, "#3a4652");
      if (!lit) { g.fillStyle = "#dde1e5"; g.fillRect(k * .18, k * .66, k * .64, k * .06); g.fillStyle = "#ccd0d5"; g.fillRect(0, k * .92, k, k * .08); } } },
    office: { cell: [2.8, 3.8], draw: (g, k, lit, s) => { if (lit) { glass(g, lit, s, k * .06, k * .05, k * .88, k * .72); return; }
      const gr = g.createLinearGradient(0, 0, k, k); gr.addColorStop(0, "#c8d6e2"); gr.addColorStop(1, "#7e93a6"); g.fillStyle = gr; g.fillRect(0, 0, k, k);
      g.fillStyle = "#5d6b78"; g.fillRect(0, k * .8, k, k * .2); g.fillStyle = "#e9eef2"; g.fillRect(0, 0, k * .05, k); g.fillRect(0, k * .78, k, k * .03); } },
    house: { cell: [6.5, 2.8], draw: (g, k, lit, s) => { wallFill(g, k, lit); if (!lit) { g.fillStyle = "#8d8a86"; g.fillRect(k * .31, k * .26, k * .38, k * .48); }
      glass(g, lit, s, k * .34, k * .3, k * .32, k * .4); } },
    shop: { cell: [5.0, 3.0], draw: (g, k, lit, s) => { wallFill(g, k, lit); glass(g, lit, s, k * .14, k * .24, k * .72, k * .5); if (!lit) { g.fillStyle = "#cfd2d4"; g.fillRect(k * .12, k * .74, k * .76, k * .05); } } },
    mall: { cell: [6, 5], draw: (g, k, lit, s) => { wallFill(g, k, lit); if (!lit) { g.strokeStyle = "#c9c9c6"; g.lineWidth = 2; g.strokeRect(1, 1, k - 2, k - 2); }
      glass(g, lit, s < 0.3 ? s : 1, 0, k * .1, k, k * .16, "#3b4a58"); } },
    brick: { cell: [5.0, 3.2], draw: (g, k, lit, s) => { if (lit) { g.fillStyle = "#000"; g.fillRect(0, 0, k, k); } else {
        g.fillStyle = "#8c5a4c"; g.fillRect(0, 0, k, k); g.fillStyle = "#a16d5e";
        for (let y = 0; y < k; y += k / 10) for (let x = ((y / (k / 10)) % 2) * k / 12; x < k; x += k / 6) g.fillRect(x + 1, y + 1, k / 6 - 2, k / 10 - 2); }
      glass(g, lit, s, k * .3, k * .25, k * .4, k * .45, "#2a3036"); if (!lit) { g.fillStyle = "#e8e2d6"; g.fillRect(k * .27, k * .7, k * .46, k * .05); } } },
    store: { cell: [4, 4], draw: (g, k, lit, s) => { if (lit) { g.fillStyle = "#000"; g.fillRect(0, 0, k, k); g.fillStyle = s < 0.6 ? "#ffe4b0" : "#000"; g.fillRect(k * .05, k * .32, k * .9, k * .64); g.fillStyle = "#ffffff"; g.fillRect(k * .04, k * .06, k * .92, k * .2); return; }
      g.fillStyle = "#e9e9e9"; g.fillRect(0, 0, k, k); g.fillStyle = "#ffffff"; g.fillRect(k * .04, k * .05, k * .92, k * .22);
      g.fillStyle = "#3a4652"; g.fillRect(k * .05, k * .32, k * .9, k * .68); g.fillStyle = "#cfd5da"; g.fillRect(k * .5, k * .32, k * .02, k * .68); } },
  };
  // 넓은 옥상: 패널 줄눈 + 군데군데 천창(유리)
  const panelTex = () => canvasTex((g, k, lit, s) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, k, k); g.strokeStyle = "#d4d6d8"; g.lineWidth = 2; g.strokeRect(0, 0, k, k);
    g.fillStyle = "#e7e8ea"; g.fillRect(k * .5, 0, 1, k); if (s < 0.25) { g.fillStyle = "#5a6b7a"; g.fillRect(k * .15, k * .2, k * .7, k * .25); } });
  const tileTex = () => canvasTex((g, k) => { g.fillStyle = "#ffffff"; g.fillRect(0, 0, k, k); g.fillStyle = "#c9c9c9"; for (let y = 0; y < k; y += k / 4) g.fillRect(0, y, k, k / 22);
    g.fillStyle = "#dedede"; for (let y = 0; y < k; y += k / 4) for (let x = ((y / (k / 4)) % 2) * k / 8; x < k; x += k / 4) g.fillRect(x, y, k / 40, k / 4); });

  function makeMaterials() {
    const lambert = (o) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
    const m = {};
    for (const [k, f] of Object.entries(FACADES)) {
      m[k] = lambert({ map: canvasTex(f.draw), emissiveMap: canvasTex(f.draw, 512, true), emissive: 0xffffff, emissiveIntensity: 0 });
      m[k].userData.cell = f.cell;
    }
    m.blank = lambert({});
    m.roof = lambert({});
    m.tile = lambert({ map: tileTex() });
    m.panel = lambert({ map: panelTex() });
    return m;
  }

  /* ---------- 모양 쌓기 (재질별로 삼각형을 모아 한 번에 그림) ---------- */
  class Buf {
    constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; }
    tri(a, b, c, nrm, ua, ub, uc, col) {
      // 원하는 바깥 방향(nrm)과 감는 방향을 맞춤
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
      let swap = cx * nrm[0] + cy * nrm[1] + cz * nrm[2] < 0; if (FLIP) swap = !swap;
      if (swap) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
      for (const [p, u] of [[a, ua], [b, ub], [c, uc]]) { this.p.push(p[0], p[1], p[2]); this.n.push(nrm[0], nrm[1], nrm[2]); this.uv.push(u[0], u[1]); this.c.push(col.r, col.g, col.b); }
    }
    quad(a, b, c, d, nrm, ua, ub, uc, ud, col) { this.tri(a, b, c, nrm, ua, ub, uc, col); this.tri(a, c, d, nrm, ua, uc, ud, col); }
  }
  let B = null;   // { 재질이름: Buf }
  const buf = (k) => (B[k] ??= new Buf());

  // 벽: 고리(ring)의 각 변을 z0~z1 높이로 세움. cell 크기로 창문 무늬 위치(uv)를 정함
  function walls(ring, z0, z1, matKey, col, opt = {}) {
    const cell = (M[matKey].userData.cell || [4, 3]);
    const sgn = Math.sign(areaOf(ring)) * (opt.hole ? -1 : 1);
    let run = opt.u0 || 0;
    for (let i = 0, n = ring.length; i < n; i++) {
      const a = ring[i], b = ring[(i + 1) % n]; const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); if (L < 0.05) continue;
      const nrm = [(dy / L) * sgn, (-dx / L) * sgn, 0];
      let key = matKey;
      if (opt.blankShort && L < opt.blankShort) key = "blank";      // 아파트 옆면: 창 없는 벽
      const cw = cell[0] * CELLS, ch = cell[1] * CELLS, v0 = (z0 - (opt.v0 || 0)) / ch, v1 = (z1 - (opt.v0 || 0)) / ch;
      const u0 = run / cw, u1 = (run + L) / cw; run += L;
      buf(key).quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], nrm, [u0, v0], [u1, v0], [u1, v1], [u0, v1], col);
    }
  }
  // 평평한 지붕
  function flat(outer, holes, z, key, col, uvs = 4) {
    const v2 = (r) => r.map((p) => new THREE.Vector2(p[0], p[1]));
    let faces; try { faces = THREE.ShapeUtils.triangulateShape(v2(outer), holes.map(v2)); } catch (e) { return; }
    const all = outer.concat(...holes);
    for (const f of faces) { const [a, b, c] = f.map((i) => [all[i][0], all[i][1], z]); buf(key).tri(a, b, c, [0, 0, 1], [a[0] / uvs, a[1] / uvs], [b[0] / uvs, b[1] / uvs], [c[0] / uvs, c[1] / uvs], col); }
  }
  // 상자 (옥탑·설비): 중심, 방향, 길이, 폭
  function box(c, ux, L, W, z0, z1, wallKey, roofKey, col, roofCol) {
    const uy = [-ux[1], ux[0]], h = (s, t) => [c[0] + ux[0] * s + uy[0] * t, c[1] + ux[1] * s + uy[1] * t];
    const r = [h(-L / 2, -W / 2), h(L / 2, -W / 2), h(L / 2, W / 2), h(-L / 2, W / 2)];
    walls(r, z0, z1, wallKey, col); flat(r, [], z1, roofKey, roofCol);
    return r;
  }
  // 경사 지붕: 맞배(gable) 또는 모임(hip). o = 사각형 정보, ze = 처마 높이, zr = 용마루 높이
  function pitched(o, ze, zr, hip, roofCol, wallCol) {
    const ov = 0.35, L = o.L / 2 + ov, W = o.W / 2 + ov, P = (s, t, z) => [o.c[0] + o.ux[0] * s + o.uy[0] * t, o.c[1] + o.ux[1] * s + o.uy[1] * t, z];
    const r = hip ? Math.max(0, o.L / 2 - o.W / 2) : L;    // 용마루 반 길이
    const slope = (sgn) => { const n = [o.uy[0] * sgn * (zr - ze), o.uy[1] * sgn * (zr - ze), W]; const l = Math.hypot(...n); return n.map((v) => v / l); };
    const sl = Math.hypot(W, zr - ze);
    for (const sg of [1, -1]) {
      buf("tile").quad(P(-L, sg * W, ze), P(L, sg * W, ze), P(r, 0, zr), P(-r, 0, zr), slope(sg), [0, 0], [2 * L / 2, 0], [(L + r) / 2, sl], [(L - r) / 2, sl], roofCol);
    }
    for (const sg of [1, -1]) {
      if (hip) {
        const n0 = [o.ux[0] * sg * (zr - ze), o.ux[1] * sg * (zr - ze), L - r]; const l = Math.hypot(...n0);
        buf("tile").tri(P(sg * L, -W, ze), P(sg * L, W, ze), P(sg * r, 0, zr), n0.map((v) => v / l), [0, 0], [W, 0], [W / 2, sl], roofCol);
      } else {
        const e = o.L / 2;     // 박공벽(삼각형 벽)은 벽 위치에
        buf("blank").tri(P(sg * e, -o.W / 2, ze), P(sg * e, o.W / 2, ze), P(sg * e, 0, zr), [o.ux[0] * sg, o.ux[1] * sg, 0], [0, 0], [1, 0], [.5, 1], wallCol);
      }
    }
  }
  // 위로 갈수록 좁아지는 타워
  function taper(ring, c, h, amount, key, col, roofCol) {
    const seg = 12, cell = M[key].userData.cell, cw = cell[0] * CELLS, ch = cell[1] * CELLS, sgn = Math.sign(areaOf(ring));
    let prev = ring, z0 = 0;
    for (let k = 1; k <= seg; k++) {
      const f = 1 - amount * Math.pow(k / seg, 1.6), z1 = (h * k) / seg, cur = scaleRing(ring, c, f);
      let run = 0;
      for (let i = 0, n = ring.length; i < n; i++) {
        const a0 = prev[i], b0 = prev[(i + 1) % n], a1 = cur[i], b1 = cur[(i + 1) % n];
        const dx = b0[0] - a0[0], dy = b0[1] - a0[1], L = Math.hypot(dx, dy); if (L < 0.05) continue;
        const nrm = [(dy / L) * sgn, (-dx / L) * sgn, 0.15];
        buf(key).quad([a0[0], a0[1], z0], [b0[0], b0[1], z0], [b1[0], b1[1], z1], [a1[0], a1[1], z1], nrm,
          [run / cw, z0 / ch], [(run + L) / cw, z0 / ch], [(run + L) / cw, z1 / ch], [run / cw, z1 / ch], col);
        run += L;
      }
      prev = cur; z0 = z1;
    }
    flat(prev, [], h, "roof", roofCol);
    return prev;
  }

  /* ---------- 건물 종류 정하기 ---------- */
  // 색 채도 줄이기: config.js 의 detail.saturation (1 = 원래 색, 0.6 = 차분하게, 0 = 흑백)
  const hsl = {};
  const color = (hex) => {
    const c = new THREE.Color(hex), k = D().saturation ?? 1;
    if (k !== 1) { c.getHSL(hsl); c.setHSL(hsl.h, hsl.s * k, hsl.l); }
    return c;
  };
  // 건축물대장 주용도 코드(앞 두 자리) → 건물 종류. 층 높이(m)도 종류마다 다르게
  const FLOOR_H = { house: 3.0, villa: 2.9, apt: 2.9, shop: 3.4, office: 3.8, mall: 4.5, school: 3.6 };
  function fromUse(b, P, r) {
    const v = b.vw, use = (v.use || "").slice(0, 2), f = v.floors;
    let t;
    if (use === "01") t = { kind: "house", facade: "house", tint: pickOf(P.house, r(1)), pitched: f <= 2 && b.o && b.area / b.o.area > 0.82 && b.o.W > 4 && r(2) < (D().pitchedShare ?? 0.45), hip: r(3) < 0.4 };
    else if (use === "02") t = f >= 6 ? { kind: "apt", facade: "apt", tint: pickOf(P.apt, r(1)) } : r(12) < 0.4   // 빌라·다세대: 40%는 붉은 벽돌, 나머지는 밝은 외벽 + 주택용 지붕색
        ? { kind: "shop", facade: "brick", tint: "#f4eee8", roof: pickOf(P.roofFlat, r(5)), villa: true }
        : { kind: "shop", facade: "shop", tint: pickOf(P.house, r(1)), roof: pickOf(P.roofFlat, r(5)), villa: true };
    else if (use === "03" || use === "04") t = { kind: "shop", facade: "shop", tint: pickOf(P.shop, r(1)), store: f >= 2 };
    else if (use === "07") t = b.area > 1500 ? { kind: "mall", facade: "mall", tint: pickOf(P.mall, r(1)) } : { kind: "shop", facade: "shop", tint: pickOf(P.shop, r(1)), store: true };
    else if (use === "14" || use === "15") t = f >= 6 ? { kind: "office", facade: "office", tint: pickOf(P.office, r(1)), crown: b.area > 300 } : { kind: "shop", facade: "shop", tint: pickOf(P.shop, r(1)), store: true };
    else if (use === "17" || use === "18") t = { kind: "mall", facade: "mall", tint: pickOf(P.mall, r(1)) };
    else if (use === "09" || use === "10" || use === "11") t = { kind: "shop", facade: "shop", tint: pickOf(P.mall, r(1)) };
    else return null;
    const fh = FLOOR_H[t.villa ? "villa" : t.kind] || 3.2;
    b.h = v.height > 2 ? v.height : Math.max(3, f * fh);
    return t;
  }

  function classify(b, ctx) {
    const P = CFG().palette || {};
    const { rid, area, o } = b;
    const r = (s) => rand(rid, s);
    const lm = ctx.landmarkOf(b);
    if (lm) return { ...lm, kind: "landmark" };
    // 실제 층수·용도 데이터(floors.js)가 있으면 그걸로 (위로 쌓인 타워 조각은 OSM 모양 유지)
    if (b.vw && b.vw.floors > 0 && b.minH < 0.5 && !b.stacked) {
      const t = fromUse(b, P, r);
      if (t) { b.hDefault = false; return t; }
      b.h = b.vw.height > 2 ? b.vw.height : Math.max(3, b.vw.floors * 3.2); b.hDefault = false;   // 용도를 모르면 높이만
    }
    const h = b.h;
    const res = ctx.residential(b.c);
    const rect = o ? area / o.area : 0, aspect = o ? o.L / Math.max(o.W, 1) : 1;
    // 공중에 뜬 부분(building:part — 위로 갈수록 들어가는 고층 타워, 구름다리 등): 높이에 맞는 벽
    if (b.minH > 0.5) return h >= 28 ? { kind: "part", facade: "office", tint: pickOf(P.office, r(1)) } : { kind: "part", facade: "shop", tint: pickOf(P.shop, r(1)) };
    if (h >= 28) {
      const apt = (res || (aspect > 2.2 && area < 2600) || area < 700) && area < 4000;
      return apt ? { kind: "apt", facade: "apt", tint: pickOf(P.apt, r(1)) }
                 : { kind: "office", facade: "office", tint: pickOf(P.office, r(1)), crown: area > 300 };
    }
    if (area > 2500 && h < 28) return { kind: "mall", facade: "mall", tint: pickOf(P.mall, r(1)) };
    if (h >= 11) return res && area > 250 ? { kind: "apt", facade: "apt", tint: pickOf(P.apt, r(1)) }
                                          : { kind: "shop", facade: "shop", tint: pickOf(P.shop, r(1)), store: !res };
    if (area < (D().houseMaxArea || 260)) {
      const pitch = rect > 0.82 && o && o.W > 4 && r(2) < (D().pitchedShare ?? 0.45);
      return { kind: "house", facade: "house", tint: pickOf(P.house, r(1)), pitched: pitch, hip: r(3) < 0.4 };
    }
    return { kind: "shop", facade: "shop", tint: pickOf(P.shop, r(1)), store: !res && r(4) < 0.7 };
  }

  /* ---------- 건물 하나 만들기 ---------- */
  function build(b, ctx) {
    const P = CFG().palette || {};
    const t = classify(b, ctx), r = (s) => rand(b.rid, s);
    const tint = color(t.tint || "#dddddd"), roofCol = color(t.roof || pickOf(t.kind === "house" ? P.roofFlat : P.roofTop, r(5)));
    let h = b.h;
    if (b.hDefault && t.kind === "house") h = 5.6 + Math.floor(r(6) * 3) * 2.8;    // 높이 정보 없는 집: 2~4층으로 다양하게
    const z0 = b.base, zTop = z0 + h, zMin = b.minH > 0.5 ? z0 + b.minH : (b.low ?? z0) - 0.5;   // 벽은 가장 낮은 땅까지 내려서 뜨지 않게
    const ring = b.outer, holes = b.holes;

    if (t.shape === "taper" && b.minH < 0.5 && !b.multi) {     // 한 덩어리 건물일 때만 (OSM 에 층별 조각이 있으면 그 실제 모양을 씀)
      const top = taper(ring.map((p) => p), b.c, h, t.taper ?? 0.45, t.facade || "office", tint, roofCol);
      // taper 는 0 높이에서 시작하므로 바닥 높이만큼 옮김
      shiftLast(z0);
      return;
    }
    const G = 4;   // 1층 가게 높이
    const key = t.facade || "shop";
    const blankShort = t.kind === "apt" && b.o && b.o.L / b.o.W > 1.6 && ring.length <= 8 && b.area / b.o.area > 0.85 ? b.o.W * 1.15 : 0;   // 직사각형 판상형 아파트의 옆면만
    if (t.store && h > G + 2) {
      walls(ring, zMin, z0 + G, "store", color(pickOf(P.sign, r(7))), { v0: z0 });
      walls(ring, z0 + G, zTop, key, tint, { v0: z0 + G });
    } else {
      walls(ring, zMin, zTop, key, tint, { v0: z0, blankShort });
    }
    for (const hole of holes) walls(hole, zMin, zTop, key, tint, { v0: z0, hole: true });
    if (t.band) walls(ring, zTop - 3.2, zTop - 0.6, "blank", color(t.band));

    if (t.pitched && b.o) {                         // 경사 지붕 집
      const rise = Math.min(3.2, b.o.W * 0.38);
      pitched(b.o, zTop, zTop + rise, t.hip, color(pickOf(P.roofTile, r(8))), tint);
      return;
    }
    // 평평한 지붕 + 옥상 구조물 (반경 밖 조각은 간단히). 넓은 옥상은 패널·천창 무늬
    if (b.area > 1500) flat(ring, holes, zTop, "panel", roofCol, 40); else flat(ring, holes, zTop, "roof", roofCol);
    if (!b.o || b.far) return;
    if (t.kind === "apt" && h > 14) {               // 아파트 옥탑(계단실·기계실): 지붕 없이 평평한 상자
      const L = Math.min(b.o.L * 0.32, 18), W = Math.min(b.o.W * 0.6, 9);
      box(b.o.c, b.o.ux, L, W, zTop, zTop + 3.5, "blank", "roof", tint, roofCol);
    } else if (t.kind === "office" && t.crown) {     // 오피스 꼭대기 유리 크라운
      const crown = scaleRing(ring, b.c, 0.82);
      walls(crown, zTop, zTop + 6, "office", tint, { v0: z0 }); flat(crown, [], zTop + 6, "roof", roofCol);
    } else if (t.kind === "house" || t.kind === "shop") {  // 옥탑방·물탱크
      if (r(10) < 0.6 && b.o.L > 6) {
        const s = b.o.L * 0.25;
        box([b.o.c[0] + b.o.ux[0] * s, b.o.c[1] + b.o.ux[1] * s], b.o.ux, Math.min(4, b.o.L * 0.3), Math.min(3.5, b.o.W * 0.5), zTop, zTop + 2.4, "house", "roof", tint, color(pickOf(P.roofFlat, r(11))));
      }
    } else if (t.kind === "mall" || t.kind === "landmark" || b.area > 1500) {   // 옥상 설비 (넓을수록 많이)
      const nBox = Math.min(12, 2 + Math.floor(b.area / 2500));
      for (let i = 0; i < nBox; i++) {
        const s = (r(20 + i) - 0.5) * b.o.L * 0.6, q = (r(30 + i) - 0.5) * b.o.W * 0.5;
        box([b.o.c[0] + b.o.ux[0] * s + b.o.uy[0] * q, b.o.c[1] + b.o.ux[1] * s + b.o.uy[1] * q], b.o.ux, 6, 4, zTop, zTop + 2.2, "blank", "roof", color("#b9bcc0"), color("#9a9ea3"));
      }
    }
  }
  let shiftFrom = {};
  function shiftLast(dz) { if (!dz) return; for (const [k, bf] of Object.entries(B)) { const from = shiftFrom[k] || 0; for (let i = from + 2; i < bf.p.length; i += 3) bf.p[i] += dz; } }
  const markShift = () => { shiftFrom = {}; for (const [k, bf] of Object.entries(B)) shiftFrom[k] = bf.p.length; };

  /* ---------- 지도에서 건물 모아 만들기 ---------- */
  function elev(lng, lat) {
    try { const t = map.terrain; if (!t) return 0; return t.getElevationForLngLatZoom(new maplibregl.LngLat(lng, lat), map.getZoom()) || 0; } catch (e) { return 0; }
  }
  function collect() {
    const ctr = map.getCenter(), O = merc(ctr.lng, ctr.lat);
    const s = 1 / (40075016.686 * Math.cos((ctr.lat * Math.PI) / 180));          // 1m 가 메르카토르에서 얼마인지
    const R = D().radius || 800;
    const toLocal = (c) => { const m = merc(c[0], c[1]); return [(m[0] - O[0]) / s, (m[1] - O[1]) / s]; };
    const fromLocal = (p) => { const x = O[0] + p[0] * s, y = O[1] + p[1] * s;
      return [x * 360 - 180, (360 / Math.PI) * Math.atan(Math.exp(((180 - y * 360) * Math.PI) / 180)) - 90]; };
    const feats = map.querySourceFeatures(srcId, { sourceLayer: "building" });
    // 같은 건물(id)이 여러 타일에 나뉘어 나오면 조각을 모두 모아서 씀 (똑같은 조각은 한 번만)
    // 줌 14 타일에서는 작은 집 수백 채가 한 feature 로 합쳐져 있기도 해요.
    const byId = new Map();
    for (const f of feats) {
      if (f.id == null || f.properties.hide_3d) continue;
      const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : null; if (!polys) continue;
      let e = byId.get(f.id); if (!e) byId.set(f.id, (e = { props: f.properties, polys: [] }));
      e.polys.push(...polys);
    }
    const feats2 = [];
    for (const [id, e] of byId) {
      const h0 = e.props.render_height, minH = e.props.render_min_height || 0;
      const parts = [], seenPart = new Set();
      let dmin = Infinity;
      for (const poly of e.polys) {
        const rings = poly.map((r) => { const l = r.map(toLocal); if (l.length > 1 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1]) l.pop(); return l; });
        if (rings[0].length < 3) continue;
        const outer = rings[0], area = Math.abs(areaOf(outer)); if (area < 8) continue;
        const c = centroid(outer), sig = Math.round(c[0] * 2) + ":" + Math.round(c[1] * 2) + ":" + Math.round(area);
        if (seenPart.has(sig)) continue; seenPart.add(sig);
        const d = Math.max(Math.abs(c[0]), Math.abs(c[1])), ll = fromLocal(c);
        dmin = Math.min(dmin, d);
        // 조각마다 다른 색이 나오게: 건물 id + 조각 위치로 고르는 번호
        const rid = (Math.floor(id / 10) + Math.round(ll[0] * 1e5) * 31 + Math.round(ll[1] * 1e5) * 17) * 10;
        // 넓은 건물은 모서리 몇 곳의 땅 높이도 재서 (경사지에서 지붕이 땅에 묻히지 않게)
        const samples = area > 400 ? outer.filter((_, i) => i % Math.max(1, Math.floor(outer.length / 6)) === 0).slice(0, 8).map(fromLocal) : null;
        parts.push({ id, rid, outer, holes: rings.slice(1), area, c, o: obb(outer), h: h0 ?? 6, hDefault: h0 == null || h0 === 5, minH,
                     lnglat: ll, samples, far: d > R });
      }
      if (parts.length > 1) for (const p of parts) p.multi = true;
      if (parts.length && dmin <= R && parts.length <= (D().maxPartsPerFeature || 4000)) feats2.push({ dmin, parts });
    }
    feats2.sort((a, b) => a.dmin - b.dmin);
    const list = [], cap = D().maxBuildings || 6000;
    for (const f of feats2) { if (list.length + f.parts.length > cap) continue; list.push(...f.parts); }
    // OSM 에 가끔 있는 '블록 전체를 감싼 건물 윤곽'(높이 정보 없음 + 안에 다른 건물이 있음)은 그리지 않음
    // (그리면 동네 전체를 덮는 거대한 납작 지붕이 생김)
    for (const big of list) {
      if (!big.hDefault || big.area < 2500) continue;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const q of big.outer) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
      let n = 0;
      for (const o of list) {
        if (o === big || o.area > big.area * 0.5) continue;
        const c = o.c; if (c[0] < x0 || c[0] > x1 || c[1] < y0 || c[1] > y1) continue;
        if (inside(c, big.outer) && ++n >= 2) { big.skip = true; break; }
      }
    }
    // 실제 층수 데이터 붙이기 + 위로 쌓인 조각(building:part)의 바닥 건물 표시
    const F = window.BuildingFloors;
    const lifted = list.filter((p) => p.minH > 0.5);
    for (const p of list) {
      if (F) p.vw = F.match(p.lnglat[0], p.lnglat[1]);
      if (lifted.length && p.minH < 0.5 && p.h > 20) p.stacked = lifted.some((q) => q.id !== p.id && inside(q.c, p.outer));
    }
    return { list, O, s, toLocal, ctr };
  }

  function context(toLocal) {
    // 주거지역(아파트 단지 등) 다각형
    const resPolys = [], areaPolys = [];      // 주거지역 · 캠퍼스/병원 등 부지
    const AREA = /university|college|school|hospital|commercial|retail/;
    for (const f of map.querySourceFeatures(srcId, { sourceLayer: "landuse" })) {
      const cls = f.properties.class || "";
      if (cls !== "residential" && !AREA.test(cls)) continue;
      const g = f.geometry, polys = g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
      for (const p of polys) { const r = p[0].map(toLocal); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const q of r) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
        (cls === "residential" ? resPolys : areaPolys).push({ r, x0, y0, x1, y1 }); }
    }
    const inPoly = (c, q) => c[0] >= q.x0 && c[0] <= q.x1 && c[1] >= q.y0 && c[1] <= q.y1 && inside(c, q.r);
    // 랜드마크: config 의 이름이 들어간 장소(POI) 위치
    const L = CFG().landmarks || [], marks = [];
    for (const lm of L) if (lm.at) marks.push({ lm, p: toLocal(lm.at) });          // 좌표로 지정한 랜드마크
    if (L.length) {
      for (const f of map.querySourceFeatures(srcId, { sourceLayer: "poi" })) {
        const nm = [f.properties.name, f.properties["name:ko"], f.properties["name:en"], f.properties["name:latin"]].filter(Boolean).join(" ");
        if (!nm || /bus|railway|station|subway|tram|parking|atm|bank/.test(f.properties.class || "") ) continue;
        for (const lm of L) {
          const names = [f.properties.name, f.properties["name:ko"], f.properties["name:en"]].filter(Boolean);
          if (!lm.names) continue;
          if (lm.exact ? !lm.names.some((n) => names.includes(n)) : !lm.names.some((n) => nm.includes(n))) continue;
          if (lm.exclude && lm.exclude.some((n) => nm.includes(n))) continue;
          const g = f.geometry; if (g.type !== "Point") continue;
          marks.push({ lm, p: toLocal(g.coordinates) });
        }
      }
    }
    // inArea: 랜드마크 위치를 품은 부지(캠퍼스 등) 안의 건물만
    for (const m of marks) if (m.lm.inArea) m.area = areaPolys.find((q) => inPoly(m.p, q)) || null;
    return {
      residential: (c) => resPolys.some((q) => inPoly(c, q)),
      landmarkOf: (b) => {
        for (const m of marks) {
          const near = inside(m.p, b.outer) || (m.area ? inPoly(b.c, m.area) : Math.hypot(m.p[0] - b.c[0], m.p[1] - b.c[1]) < (m.lm.radius || 60));
          if (near && b.h >= (m.lm.minHeight || 0) && b.area >= (m.lm.minArea || 0)) return m.lm.style;
        }
        return null;
      },
    };
  }

  function rebuild() {
    if (!map || !THREE || busy) return;
    const z = map.getZoom();
    if (!enabled || z < (D().fromZoom || 15)) { clear(); return; }
    const c = map.getCenter(), step = (D().radius || 800) / 4;
    const key = `${Math.round(c.lng * 111000 / step)}:${Math.round(c.lat * 111000 / step)}:${z > 16.5 ? 1 : 0}`;
    if (key === lastKey && group) return;
    if (!map.areTilesLoaded()) { schedule(400); return; }      // 타일이 다 올 때까지 기다렸다가
    // 실제 층수 데이터: 주변 칸을 받아오고, 새로 받으면 다시 그림 (처음엔 짐작한 높이로 먼저 보여줌)
    if (window.BuildingFloors && !floorsBusy) {
      floorsBusy = true;
      window.BuildingFloors.ensure(c.lng, c.lat, D().radius || 800)
        .then((n) => { floorsBusy = false; if (n > 0) { lastKey = ""; schedule(50); } })
        .catch(() => { floorsBusy = false; });
    }
    busy = true;
    try {
      const { list, O, s, toLocal } = collect();
      const ctx = context(toLocal);
      B = {};
      const terr = !!map.terrain, ids = new Set();
      for (const b of list) {
        b.base = b.low = terr ? elev(b.lnglat[0], b.lnglat[1]) : 0;
        if (terr && b.samples) for (const q of b.samples) { const e = elev(q[0], q[1]); if (e > b.base) b.base = e; if (e < b.low) b.low = e; }
        markShift();
        if (b.skip) { ids.add(b.id); continue; }           // 감싸는 윤곽: 블록도 숨기고 그리지도 않음
        try { build(b, ctx); ids.add(b.id); } catch (e) { /* 모양이 이상한 건물은 건너뜀 */ }
      }
      // three.js 메쉬로
      const g = new THREE.Group();
      for (const [k, bf] of Object.entries(B)) {
        if (!bf.p.length) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(bf.p, 3));
        geo.setAttribute("normal", new THREE.Float32BufferAttribute(bf.n, 3));
        geo.setAttribute("uv", new THREE.Float32BufferAttribute(bf.uv, 2));
        geo.setAttribute("color", new THREE.Float32BufferAttribute(bf.c, 3));
        const mesh = new THREE.Mesh(geo, M[k] || M.blank); mesh.frustumCulled = false; g.add(mesh);
      }
      if (group) { scene.remove(group); group.traverse((o) => o.geometry?.dispose()); }
      group = g; scene.add(g);
      origin = { x: O[0], y: O[1], s };
      // 원래 블록에서 이 건물들 숨기기 (feature-state)
      for (const id of shown) if (!ids.has(id)) try { map.setFeatureState({ source: srcId, sourceLayer: "building", id }, { d: false }); } catch (e) {}
      for (const id of ids) if (!shown.has(id)) try { map.setFeatureState({ source: srcId, sourceLayer: "building", id }, { d: true }); } catch (e) {}
      shown = ids; lastKey = key;
      map.triggerRepaint();
    } finally { busy = false; }
  }
  function clear() {
    for (const id of shown) try { map.setFeatureState({ source: srcId, sourceLayer: "building", id }, { d: false }); } catch (e) {}
    shown = new Set(); lastKey = "";
    if (group) { scene.remove(group); group.traverse((o) => o.geometry?.dispose()); group = null; map.triggerRepaint(); }
  }
  const schedule = (ms = 120) => { clearTimeout(timer); timer = setTimeout(rebuild, typeof ms === "number" ? ms : 120); };

  /* ---------- 낮/밤 ---------- */
  function applyTheme() {
    if (!M) return;
    const night = theme === "night";
    for (const [k, m] of Object.entries(M)) {
      m.color.setScalar(night ? 0.32 : 1);
      if (m.emissiveMap) m.emissiveIntensity = night ? 0.85 : 0;
    }
    if (lights) { lights.hemi.intensity = night ? 0.9 : 2.0; lights.sun.intensity = night ? 0.5 : 1.7; lights.sun.color.set(night ? "#a9b8ff" : "#fff4e0"); }
    map?.triggerRepaint();
  }

  /* ---------- 시작 ---------- */
  async function init(m, opts = {}) {
    if (map || !D().enabled) return;
    map = m; srcId = opts.srcId; theme = opts.theme || "day";
    try { THREE = await import(THREE_URL); } catch (e) { console.warn("상세 3D 건물: three.js 를 못 불러와 기본 블록만 보여요", e); map = null; return; }
    M = makeMaterials();
    scene = new THREE.Scene(); camera = new THREE.Camera();
    const hemi = new THREE.HemisphereLight(0xffffff, 0x7d838a, 2.0); hemi.position.set(0, 0, 1);
    const sun = new THREE.DirectionalLight(0xfff4e0, 1.7); sun.position.set(-0.45, 0.6, 1.0);
    scene.add(hemi, sun); lights = { hemi, sun };
    applyTheme();
    const before = (map.getStyle().layers.find((l) => l.type === "symbol") || {}).id;
    map.addLayer({
      id: LAYER_ID, type: "custom", renderingMode: "3d",
      onAdd(mm, gl) { renderer = new THREE.WebGLRenderer({ canvas: mm.getCanvas(), context: gl, antialias: true }); renderer.autoClear = false; },
      render(gl, matrix) {
        if (!group || !origin) return;
        const P = new THREE.Matrix4().fromArray(matrix);
        // 지형이 켜져 있으면 지도 카메라가 지형 높이만큼 올라가 있어서, 그만큼 내려 맞춤 (MapLibre 3D 층과 같은 기준)
        const e = map.terrain ? (map.transform?.elevation || 0) : 0;
        const T = new THREE.Matrix4().makeTranslation(origin.x, origin.y, 0).scale(new THREE.Vector3(origin.s, origin.s, origin.s))
          .multiply(new THREE.Matrix4().makeTranslation(0, 0, -e));
        camera.projectionMatrix = P.multiply(T);
        renderer.resetState(); renderer.render(scene, camera);
      },
    }, before);
    map.on("idle", schedule);
    map.on("zoomend", schedule);
    schedule();
  }
  function setTheme(name) { theme = name; applyTheme(); }
  function setEnabled(on) { enabled = !!on; if (!on) clear(); else { lastKey = ""; schedule(); } }
  return { init, setTheme, setEnabled, rebuild: () => { lastKey = ""; rebuild(); } };
})();
