/* SAFLO 화면 다듬기 (담당: 서민영) — 디자인 통일 · 하단 탭 · 시작 화면 · 처음 소개
 *  - 이모지 아이콘을 같은 스타일의 선 아이콘(SVG)으로 바꾸고, 지도 위 시설 아이콘(화장실·음수대·경찰·신호·AED)도 그림으로 다시 그림
 *  - 홈 정보창의 기능을 하단 탭 4개(지도·코스·커뮤니티·내 정보)로 나눔. 조원 파일이 나중에 만드는 줄도 자동으로 제 탭으로 감
 *  - 앱을 켜면 SAFLO 시작 화면 → 처음 온 사람에게만 소개 3장 (주소에 ?intro=1 을 붙이면 항상 보임: 발표용)
 *  - 모양은 theme.css. 다른 파일의 기능 코드는 건드리지 않음 (이 파일·theme.css 를 빼면 원래 화면으로 돌아감)
 * index.html: <body> 바로 아래에서 이 파일을 불러오고(시작 화면을 바로 띄우려고), 지도 준비 후 init(map, state) 를 부름
 */
window.UiShell = (() => {
  const $ = (id) => document.getElementById(id);
  const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
               set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const T0 = performance.now();
  const WIDE = matchMedia("(min-width: 820px)");

  // ---------- 아이콘: 24칸 격자 · 선 굵기 1.8 (f = 채운 그림) ----------
  const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
  const LINE = {
    map: ["M9 4.5 3.5 6.8v12.7L9 17.2l6 2.3 5.5-2.3V4.5L15 6.8z", "M9 4.5v12.7M15 6.8v12.7"],
    route: [circ(6, 18, 2.2), circ(18, 6, 2.2), "M8.2 18h6.3a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7h6.3"],
    compass: [circ(12, 12, 8.5), "m15.4 8.6-2.1 4.7-4.7 2.1 2.1-4.7z"],
    flag: ["M5.5 21V4", "M5.5 4.5h11.5l-2.4 4 2.4 4H5.5"],
    watch: ["M9.7 6.5h4.6a3.2 3.2 0 0 1 3.2 3.2v4.6a3.2 3.2 0 0 1-3.2 3.2H9.7a3.2 3.2 0 0 1-3.2-3.2V9.7a3.2 3.2 0 0 1 3.2-3.2z",
            "m8.8 6.5.7-3h5l.7 3M8.8 17.5l.7 3h5l.7-3M12 9.6V12l1.6 1.2"],
    chat: ["M20 11.5a7.5 7.5 0 0 1-11 6.6L4.5 19.5l1.4-4.3A7.5 7.5 0 1 1 20 11.5z", "M8.8 11.5h.01M12.3 11.5h.01M15.8 11.5h.01"],
    art: ["M4 17.5c2.5-5.5 4.5 1.5 7.5-3.5s4.5 1.5 8.5-5", circ(4, 17.5, 1.6), circ(20, 9, 1.6)],
    trophy: ["M8 4h8v5.5a4 4 0 0 1-8 0z", "M8 6H5.2a3.2 3.2 0 0 0 3.2 4.2M16 6h2.8a3.2 3.2 0 0 1-3.2 4.2M12 13.5V17M8.5 20.5h7M10 17h4"],
    speaker: ["M4.5 9.8v4.4h3.8l4.7 3.8V6L8.3 9.8z", "M16.2 9.2a4 4 0 0 1 0 5.6M18.8 6.6a7.6 7.6 0 0 1 0 10.8"],
    locate: [circ(12, 12, 7), circ(12, 12, 2.6), "M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5"],
    shieldMoon: ["M12 3 19 6v5.6c0 4.4-3 7.9-7 9.4-4-1.5-7-5-7-9.4V6z", "M14.6 10.8a3.1 3.1 0 1 1-3.2-3.1 2.4 2.4 0 0 0 3.2 3.1z"],
    coin: [circ(12, 12, 8.5), "m12 7.6 1.3 2.7 3 .4-2.2 2.1.5 2.9-2.6-1.4-2.7 1.4.5-2.9-2.2-2.1 3-.4z"],
    user: [circ(12, 8.3, 3.7), "M4.8 20a7.2 7.2 0 0 1 14.4 0"],
    users: [circ(9.2, 8.8, 3.2), "M3.3 19.5a5.9 5.9 0 0 1 11.8 0M15.6 5.9a3.1 3.1 0 0 1 0 5.9M17.4 13.8a5.6 5.6 0 0 1 3.3 5.7"],
    chevron: ["m9.5 6 6 6-6 6"], back: ["m14.5 6-6 6 6 6"],
    pin: ["M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z", circ(12, 10, 2.4)],
    shoe: ["M3.5 16.5V9.8c1.6.2 3.2-.3 4-1.8l1.6 1.4c1.6 1.4 3.7 2.1 5.9 2.1h.7c2.6 0 4.8 1.9 4.8 4.4v.6z", "M3.5 16.5h17M9.3 10.8l1.3-1.3M11.7 12l1.2-1.4"],
    forward: ["M4 6.5v11l7-5.5zM12.5 6.5v11l7-5.5z"],
    distance: ["M3.5 12h17M7 8.5 3.5 12 7 15.5M17 8.5l3.5 3.5-3.5 3.5"],
    flat: ["M3 18.5h18M3.5 15.5l4.5-5 3.5 3.5 2.5-2.5 6.5 4"],
    contrast: [circ(12, 12, 8.5)], stop: [], sparkle: ["M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6 6l2.6 2.6M15.4 15.4 18 18M6 18l2.6-2.6M15.4 8.6 18 6"],
  };
  // 채운 그림 (지도 아이콘·시설 버튼): evenodd 로 구멍(별·번개·신호등 불빛)을 뚫음
  const FILL = {
    toiletF: [circ(7.2, 4.9, 2), "M4.9 8.3h4.6l.6 6.3H8.8v5.7H5.6v-5.7H4.3z", circ(16.8, 4.9, 2), "M16.8 8l3.6 7.6h-2.1v4.7h-3v-4.7h-2.1z"],
    dropF: ["M12 2.8c3.7 4.5 6.3 7.8 6.3 11.2a6.3 6.3 0 0 1-12.6 0c0-3.4 2.6-6.7 6.3-11.2z"],
    policeF: ["M12 2.6 19.4 5.8v5.9c0 4.7-3.2 8.3-7.4 9.8-4.2-1.5-7.4-5.1-7.4-9.8V5.8z" +
              "M12 7.5 12.94 10.106 15.709 10.195 13.522 11.894 14.292 14.555 12 13 9.708 14.555 10.478 11.894 8.291 10.195 11.06 10.106z"],
    signalF: ["M9 2.5h6a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3v-13a3 3 0 0 1 3-3z" + circ(12, 7, 1.9) + circ(12, 12, 1.9) + circ(12, 17, 1.9)],
    bellF: ["M12 3.2a6 6 0 0 0-6 6v4.6l-1.6 2.4v1.1h15.2v-1.1L18 13.8V9.2a6 6 0 0 0-6-6z", "M9.8 18.6h4.4a2.2 2.2 0 0 1-4.4 0z"],
    walkF: ["M4 5h2.4v14H4zM8.53 5h2.4v14H8.53zM13.07 5h2.4v14h-2.4zM17.6 5H20v14h-2.4z"],
    aedF: ["M12 20.6S3.6 15.6 3.6 9.5A4.5 4.5 0 0 1 12 7.2a4.5 4.5 0 0 1 8.4 2.3c0 6.1-8.4 11.1-8.4 11.1z" + "M13 9.1 9.7 13.6h2.6l-1.3 3.9 3.4-4.7h-2.6z"],
    stopF: ["M8.5 6.5h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z"],
    contrastF: ["M12 3.5a8.5 8.5 0 0 1 0 17z"],
  };
  const COLOR = { toiletF: "#3ddc97", dropF: "#4dabf7", policeF: "#b197fc", signalF: "#ff6b6b", walkF: "#4dabf7", bellF: "#ffa94d", aedF: "#ff4d5e" };
  function svg(name, cls = "") {
    if (FILL[name]) return `<svg class="ux-i f ${cls}" viewBox="0 0 24 24" aria-hidden="true">${FILL[name].map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join("")}</svg>`;
    if (name === "contrast") return `<svg class="ux-i ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${circ(12, 12, 8.5)}"/><path class="f" d="${FILL.contrastF[0]}"/></svg>`;
    return `<svg class="ux-i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${(LINE[name] || []).map((d) => `<path d="${d}"/>`).join("")}</svg>`;
  }
  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstElementChild; };

  // ---------- 시작 화면 (파일을 읽자마자 띄움) ----------
  let splash = null, splashDone = false;
  function mountSplash() {
    if (splash || !document.body) return;
    splash = el(`<div id="uxSplash" role="status" aria-live="polite"><div class="ux-splash-in">
        <div class="ux-logo">${svg("route")}</div>
        <div class="ux-word">SAFLO</div>
        <div class="ux-tag">밤에도 안심하고 달리는 러닝 지도</div>
        <div class="ux-bar"><i></i></div>
        <div class="ux-status" id="uxStatus">지도를 준비하는 중…</div>
      </div></div>`);
    document.body.appendChild(splash);
  }
  const status = (t) => { const s = $("uxStatus"); if (s && s.textContent !== t) s.textContent = t; };
  function hideSplash() {
    if (splashDone) return;
    splashDone = true;
    if (splash) { splash.classList.add("out"); setTimeout(() => splash && splash.remove(), 600); }
    maybeIntro();
  }
  if (document.body) mountSplash(); else document.addEventListener("DOMContentLoaded", mountSplash);
  setTimeout(hideSplash, 12000);                     // 무슨 일이 있어도 12초 뒤엔 걷힘

  // ---------- 처음 소개 3장 ----------
  const ART = {
    route: `<svg viewBox="0 0 250 200" aria-hidden="true">
      <rect x="6" y="6" width="238" height="188" rx="30" fill="#17191c" stroke="#26292d"/>
      <path d="M6 66h238M6 128h238M86 6v188M168 6v188" stroke="#202327" stroke-width="2"/>
      <path d="M6 150c42-12 70 12 112-4s74-38 126-22" stroke="#173246" stroke-width="16" fill="none" stroke-linecap="round"/>
      <path d="M52 156c10-38 42-32 58-60s52-40 92-48" stroke="#c8f25b" stroke-width="16" fill="none" stroke-linecap="round" opacity=".16"/>
      <path d="M52 156c10-38 42-32 58-60s52-40 92-48" stroke="#c8f25b" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="52" cy="156" r="8" fill="#c8f25b" stroke="#0e0f11" stroke-width="3"/>
      <path d="M200 48V24" stroke="#f3f4f5" stroke-width="3" stroke-linecap="round"/><path d="M200 25h20l-5 7 5 7h-20" fill="#f3f4f5"/>
      <g transform="translate(118 74)"><circle r="15" fill="#17191c" stroke="#3ddc97" stroke-width="3"/>
        <g transform="translate(-8 -8) scale(.667)" fill="#3ddc97">${FILL.toiletF.map((d) => `<path d="${d}"/>`).join("")}</g></g>
      <g font-family="Pretendard Variable, sans-serif" font-weight="800"><rect x="140" y="132" width="86" height="34" rx="17" fill="#0e0f11" stroke="#2e3237"/>
        <text x="183" y="154" fill="#c8f25b" font-size="15" text-anchor="middle">5.2 km</text></g></svg>`,
    safe: `<svg viewBox="0 0 250 200" aria-hidden="true">
      <rect x="6" y="6" width="238" height="188" rx="30" fill="#121418" stroke="#26292d"/>
      <g fill="#f3f4f5" opacity=".5"><circle cx="40" cy="38" r="1.6"/><circle cx="208" cy="30" r="1.3"/><circle cx="222" cy="92" r="1.6"/><circle cx="30" cy="120" r="1.2"/><circle cx="70" cy="170" r="1.4"/></g>
      <path d="M125 30 170 48v34c0 28-19 50-45 59-26-9-45-31-45-59V48z" fill="#1b2015" stroke="#c8f25b" stroke-width="4" stroke-linejoin="round"/>
      <path d="M139 80a17 17 0 1 1-17.5-17 13 13 0 0 0 17.5 17z" fill="#c8f25b"/>
      ${[["#3ddc97", "toiletF", 52, 150], ["#ff4d5e", "aedF", 125, 166], ["#b197fc", "policeF", 198, 150]].map(([c, g, x, y]) =>
        `<g transform="translate(${x} ${y})"><circle r="21" fill="#17191c" stroke="${c}" stroke-width="3.5"/><g transform="translate(-12 -12)" fill="${c}">${FILL[g].map((d) => `<path fill-rule="evenodd" d="${d}"/>`).join("")}</g></g>`).join("")}</svg>`,
    together: `<svg viewBox="0 0 250 200" aria-hidden="true">
      <rect x="6" y="6" width="238" height="188" rx="30" fill="#17191c" stroke="#26292d"/>
      <rect x="40" y="118" width="50" height="50" rx="10" fill="#24272b"/><rect x="100" y="92" width="50" height="76" rx="10" fill="#c8f25b"/><rect x="160" y="132" width="50" height="36" rx="10" fill="#24272b"/>
      <g font-family="Pretendard Variable, sans-serif" font-weight="900" text-anchor="middle"><text x="65" y="150" fill="#9aa0a6" font-size="20">2</text><text x="125" y="140" fill="#10120a" font-size="24">1</text><text x="185" y="157" fill="#9aa0a6" font-size="18">3</text></g>
      <circle cx="65" cy="98" r="14" fill="#4dabf7"/><circle cx="125" cy="68" r="16" fill="#f3f4f5"/><circle cx="185" cy="112" r="13" fill="#ffa94d"/>
      <g transform="translate(196 52)"><circle r="17" fill="#f5c542"/><path d="m0 -8 2.6 5.4 6 .9-4.4 4.2 1 5.9L0 5.6l-5.2 2.8 1-5.9-4.4-4.2 6-.9z" fill="#8a6500"/></g>
      <g transform="translate(46 34)"><path d="M0 8a8 8 0 0 1 8-8h34a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8H16l-9 7v-7H8a8 8 0 0 1-8-8z" fill="#24272b"/><path d="M13 15h.01M25 15h.01M37 15h.01" stroke="#c8f25b" stroke-width="4" stroke-linecap="round"/></g></svg>`,
  };
  const SLIDES = [
    { art: "route", kicker: "전국 5,734개 러닝 코스", title: "오늘 달릴 코스를<br>바로 골라요",
      text: "거리·평지·화장실 간격·밤 안전까지 원하는 조건을 고르면 지금 있는 곳 주변 코스를 추천해요." },
    { art: "safe", kicker: "공중화장실 5만 곳 · AED 6만 대", title: "달리다 급할 때도<br>안심하고",
      text: "앞쪽 화장실을 미리 알려 주고, 밤에는 안심모드로 문 연 화장실과 경찰·CCTV를 보여 줘요." },
    { art: "together", kicker: "랭킹 · 미션 · 캐릭터", title: "함께 달리면<br>더 오래 달려요",
      text: "지역 러너들과 이야기하고, 달린 만큼 코인을 모아 나만의 캐릭터를 꾸며요." },
  ];
  function maybeIntro() {
    const force = new URLSearchParams(location.search).get("intro") === "1";
    if (!force && ls.get("saflo-intro-1")) return;
    let i = 0;
    const box = el(`<div id="uxIntro" role="dialog" aria-modal="true" aria-label="SAFLO 소개">
        <button class="skip" type="button">건너뛰기</button>
        <div class="track">${SLIDES.map((s) => `<section class="slide"><div class="art">${ART[s.art]}</div>
          <div class="kicker">${s.kicker}</div><h2>${s.title}</h2><p>${s.text}</p></section>`).join("")}</div>
        <div class="foot"><div class="dots">${SLIDES.map(() => "<i></i>").join("")}</div>
          <button class="ux-btn primary next" type="button">다음</button></div></div>`);
    document.body.appendChild(box);
    const slides = box.querySelectorAll(".slide"), dots = box.querySelectorAll(".dots i"), next = box.querySelector(".next");
    const go = (n) => {
      i = Math.max(0, Math.min(SLIDES.length - 1, n));
      slides.forEach((s) => (s.style.transform = `translateX(${-100 * i}%)`));
      dots.forEach((d, k) => d.classList.toggle("on", k === i));
      next.textContent = i === SLIDES.length - 1 ? "시작하기" : "다음";
    };
    const close = () => { ls.set("saflo-intro-1", "1"); box.classList.add("out"); setTimeout(() => box.remove(), 400); };
    next.onclick = () => (i === SLIDES.length - 1 ? close() : go(i + 1));
    box.querySelector(".skip").onclick = close;
    let x0 = null;
    const track = box.querySelector(".track");
    track.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
    track.addEventListener("pointerup", (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); });
    document.addEventListener("keydown", function key(e) {
      if (!box.isConnected) return document.removeEventListener("keydown", key);
      if (e.key === "ArrowRight") go(i + 1); else if (e.key === "ArrowLeft") go(i - 1); else if (e.key === "Escape") close();
    });
    go(0);
  }

  // ---------- 이모지 → 선 아이콘 ----------
  const ROW_IC = { courseRow: "route", routeRow: "compass", rgRow: "flag", watchRow: "watch", cmRow: "chat", raRow: "art",
                   rkRow: "trophy", gpsRow: "locate", "vc-row": "speaker", "sf-row": "shieldMoon" };
  const EMOJI = { "🚻": "toiletF", "👮": "policeF", "🔔": "bellF", "🚦": "signalF", "🚸": "walkF", "🏁": "flag", "📍": "pin", "🪙": "coin",
                  "👟": "shoe", "⏩": "forward", "📊": "map", "🛡": "shieldMoon", "💧": "dropF", "❤": "aedF", "🔊": "speaker", "💬": "chat",
                  "🏆": "trophy", "🎨": "art", "🧭": "compass", "⌚": "watch", "🌙": "shieldMoon" };
  const PICTO = /(\p{Extended_Pictographic})️?\s?/gu, HAS = /\p{Extended_Pictographic}/u;
  // 정해 둔 화면 요소 안의 글자에서만 이모지를 아이콘으로 (사람들이 쓴 글에는 손대지 않음). 짝이 없는 이모지는 지움
  function swapEmoji(node) {
    if (!node) return;
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) if (HAS.test(walker.currentNode.nodeValue)) texts.push(walker.currentNode);
    for (const t of texts) {
      const frag = document.createDocumentFragment();
      let last = 0, m;
      const s = t.nodeValue;
      PICTO.lastIndex = 0;
      while ((m = PICTO.exec(s))) {
        if (m.index > last) frag.append(s.slice(last, m.index));
        const g = EMOJI[m[1]];
        if (g) { const i = el(svg(g)); if (COLOR[g]) i.style.color = COLOR[g]; i.style.marginRight = ".3em"; frag.append(i); }
        last = m.index + m[0].length;
      }
      if (last < s.length) frag.append(s.slice(last));
      t.replaceWith(frag);
    }
  }
  function iconRow(r) {
    if (r.dataset.uxIc) return;
    const key = r.id && ROW_IC[r.id] ? r.id : [...r.classList].find((c) => ROW_IC[c]);
    const ic = r.querySelector(":scope > .ic");
    if (key && ic && !ic.querySelector("img")) ic.innerHTML = svg(ROW_IC[key]);
    const go = r.querySelector(":scope > .go");
    if (go) go.innerHTML = svg("chevron");
    r.dataset.uxIc = "1";
  }
  const CHIP = [["화장실", "toilet", "toiletF"], ["음수대", "water", "dropF"], ["경찰", "police", "policeF"], ["신호", "signal", "signalF"], ["AED", "aed", "aedF"]];
  function iconChips() {
    document.querySelectorAll(".pf-chip").forEach((b) => {
      if (b.dataset.k) return;
      const c = CHIP.find(([name]) => b.textContent.includes(name));
      const sp = b.querySelector("span");
      if (!c || !sp) return;
      b.dataset.k = c[1]; sp.innerHTML = svg(c[2]);
    });
  }
  // 패널은 조원 파일이 늦게 만들기도 해서, 생기는 대로 지켜봄
  const watched = new WeakSet();
  let tPanel = null;
  function watchPanels() {
    ["rgPanel", "shopPanel", "modeSheet", "perm", "done", "raPanel"].forEach((id) => {
      const n = $(id);
      if (!n || watched.has(n)) return;
      watched.add(n);
      new MutationObserver(() => { clearTimeout(tPanel); tPanel = setTimeout(iconScreens, 60); }).observe(n, { childList: true, subtree: true });
    });
  }
  function iconScreens() {
    watchPanels();
    const icos = document.querySelectorAll("#course .cc .ico");
    [["distance"], ["flat"], ["toiletF"]].forEach(([g], k) => { if (icos[k] && !icos[k].querySelector("svg")) icos[k].innerHTML = svg(g); });
    const mode = $("btnMode"); if (mode && !mode.querySelector("svg")) mode.innerHTML = svg("contrast");
    const stop = $("btnStop"); if (stop && !stop.querySelector("svg")) stop.innerHTML = svg("stopF");
    document.querySelectorAll(".iconbtn").forEach((b) => { if (b.textContent.trim() === "‹") b.innerHTML = svg("back"); });
    ["modeSheet", "perm", "stepLine"].forEach((id) => swapEmoji($(id)));
    document.querySelectorAll(".sf-missions > summary, .sf-legend").forEach(swapEmoji);
    document.querySelectorAll("#rgPanel .rg-tabs button, #shopPanel button, #shopPanel [role=tab], .side-btn, #done .bigbtn, #raPanel button").forEach(swapEmoji);
  }

  // ---------- 지도 위 시설 아이콘 다시 그리기 (원래 크기 그대로, 이모지 대신 그림) ----------
  const MARKERS = [["poi-toilet", "toiletF", "#3ddc97"], ["poi-water", "dropF", "#4dabf7"], ["poi-police", "policeF", "#b197fc"],
    ["toilet-night-초록", "toiletF", "#2fbf71"], ["toilet-night-노랑", "toiletF", "#f5b700"], ["toilet-night-빨강", "toiletF", "#ff5c5c"],
    ["toilet-night-osm", "toiletF", "#8a949c"], ["sf-police", "policeF", "#b197fc"], ["sf-police_day", "policeF", "#7c838a"],
    ["sf-signal", "signalF", "#ff6b6b"], ["sf-crosswalk", "walkF", "#4dabf7"], ["sf-bell", "bellF", "#ffa94d"], ["poi-aed", "aedF", "#ff4d5e"]];
  const painted = new Set();
  function marker(w, h, pr, color, glyph) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), size = Math.min(w, h) / pr;
    g.scale(pr, pr);
    const ring = Math.max(2, size * .085);
    g.beginPath(); g.arc(size / 2, size / 2, size / 2 - ring / 2 - .5, 0, Math.PI * 2);
    g.fillStyle = "#15171a"; g.fill(); g.lineWidth = ring; g.strokeStyle = color; g.stroke();
    const k = size * .6 / 24;
    g.translate(size / 2 - 12 * k, size / 2 - 12 * k); g.scale(k, k);
    g.fillStyle = color;
    for (const d of FILL[glyph]) g.fill(new Path2D(d), "evenodd");
    return g.getImageData(0, 0, w, h);
  }
  function repaintMarkers(map) {
    for (const [id, glyph, color] of MARKERS) {
      if (painted.has(id)) continue;
      try {
        const im = map.style && map.style.getImage && map.style.getImage(id);
        if (!im || !im.data) continue;
        map.updateImage(id, marker(im.data.width, im.data.height, im.pixelRatio || 2, color, glyph));
        painted.add(id);
      } catch (e) { painted.add(id); console.warn("아이콘 다시 그리기 건너뜀", id, e.message); }
    }
  }

  // ---------- 하단 탭 ----------
  const TABS = [
    { k: "map", name: "지도", ic: "map" },
    { k: "course", name: "코스", ic: "route", title: "코스", sub: "추천 코스를 고르거나, 길을 찾거나, 대회를 확인해요" },
    { k: "social", name: "커뮤니티", ic: "users", title: "커뮤니티", sub: "같은 지역 러너들과 이야기하고 이번 주 기록을 겨뤄요" },
    { k: "me", name: "내 정보", ic: "user", title: "내 정보", sub: "코인·미션·캐릭터와 내가 달린 기록" },
  ];
  // 줄 → [탭, 칸, 순서]
  const HOME = { courseRow: ["course", "a", 1], routeRow: ["course", "a", 2], rgRow: ["course", "a", 3], gpsRow: ["course", "a", 4],
    cmRow: ["social", "a", 1], rkRow: ["social", "a", 2],
    shopRow: ["me", "a", 1], raRow: ["me", "a", 2], "vc-row": ["me", "b", 1], watchRow: ["me", "b", 2] };
  const S = { map: null, state: null, tab: "map", panes: {}, slots: {}, built: false };
  const keyOf = (r) => (r.id && HOME[r.id] ? r.id : [...r.classList].find((c) => HOME[c]));

  function buildTabs() {
    const body = $("sheetBody"), home = $("home");
    if (!body || !home) return false;
    for (const t of TABS) {
      const p = el(`<div class="ux-pane" data-tab="${t.k}" role="tabpanel"></div>`);
      if (t.title) p.append(el(`<div class="ux-head"><h2>${t.title}</h2><p>${t.sub}</p></div>`));
      S.panes[t.k] = p; body.appendChild(p);
    }
    // 지도 탭: 지역 러닝 환경 + 오늘의 추천 코스 + 밤 안심모드 (원래 줄을 그대로 옮김)
    const mp = S.panes.map, kids = [...body.children];
    const qg = $("quickGrid"), secs = kids.filter((k) => k.classList.contains("sec"));
    for (const k of kids) {
      if (k === qg || k.classList.contains("ux-pane") || k.classList.contains("sf-missions")) continue;
      if (k.classList.contains("sec") && k.nextElementSibling === qg) { k.classList.add("ux-gone"); continue; }   // '오늘의 코스' 제목
      mp.appendChild(k);
    }
    qg && qg.classList.add("ux-gone");
    const hero = el(`<div class="ux-hero">
        <div class="eyebrow">${svg("sparkle")}오늘의 추천 코스</div>
        <b id="uxHeroName">추천 코스</b><small id="uxHeroInfo">지도에서 지역을 고르면 추천 코스가 나와요</small>
        <div class="acts"><button class="ux-btn primary" id="uxHeroGo" type="button">${svg("route")}코스 보기</button>
          <button class="ux-btn" id="uxHeroGps" type="button" aria-label="지금 내 위치에서 달리기">${svg("locate")}내 위치</button></div></div>`);
    const legend = $("legend");
    if (legend && legend.parentElement === mp) legend.after(hero); else mp.appendChild(hero);
    $("uxHeroGo").onclick = () => $("courseRow") && !$("courseRow").disabled && $("courseRow").click();
    $("uxHeroGps").onclick = () => $("gpsRow") && $("gpsRow").click();
    // 다른 탭의 칸
    for (const t of ["course", "social", "me"]) {
      const a = el(`<div class="ux-slot"></div>`);
      if (t === "me") {
        const w = el(`<button class="ux-wallet" type="button" id="uxWallet"><span class="coin">${svg("coin")}</span>
          <span class="tx"><small>내 러닝코인</small><b id="uxCoins">–</b></span><span class="go">상점${svg("chevron")}</span></button>`);
        w.onclick = () => $("shopRow") && $("shopRow").click();
        S.panes.me.append(w);
        const ms = body.querySelector(":scope > .sf-missions, .ux-pane[data-tab=map] .sf-missions");
        if (ms) S.panes.me.append(ms);
        S.panes.me.append(el(`<div class="ux-label">꾸미기 · 기록</div>`));
      }
      S.panes[t].append(a); S.slots[t + "a"] = a;
      if (t === "me") { S.panes.me.append(el(`<div class="ux-label">러닝 설정</div>`)); const b = el(`<div class="ux-slot"></div>`); S.panes.me.append(b); S.slots.meb = b; }
    }
    // 탭 버튼
    const bar = el(`<nav class="ux-tabs" role="tablist" aria-label="메뉴">${TABS.map((t) =>
      `<button type="button" role="tab" data-tab="${t.k}" aria-selected="false"><span class="tic">${svg(t.ic)}</span>${t.name}<i class="dot"></i></button>`).join("")}</nav>`);
    bar.addEventListener("click", (e) => { const b = e.target.closest("button[data-tab]"); if (b) setTab(b.dataset.tab, true); });
    home.appendChild(bar);
    S.bar = bar;
    S.built = true;
    return true;
  }

  function badgeOf(r) {                               // 대회 D-day, 지금 달리는 사람 수
    const sm = r.querySelector(".t small"), txt = sm ? sm.textContent : "";
    const m = txt.match(/D-(\d+)/) || txt.match(/(\d+)명 달리는 중/);
    return m ? (m[0].startsWith("D-") ? m[0] : `${m[1]}명`) : "";
  }
  function place() {
    if (!S.built) return;
    const body = $("sheetBody");
    body.querySelectorAll(".row").forEach((r) => {
      if (r.classList.contains("sf-row")) { iconRow(r); return; }
      const key = keyOf(r);
      const where = key ? HOME[key] : r.closest(".ux-pane") ? null : ["me", "a", 9];
      if (where) {
        const slot = S.slots[where[0] + where[1]];
        if (slot && r.parentElement !== slot) {
          r.dataset.uxOrder = where[2];
          const after = [...slot.children].find((x) => +x.dataset.uxOrder > where[2]);
          slot.insertBefore(r, after || null);
        }
      }
      iconRow(r);
      if (r.closest(".ux-pane")) {                     // 원래 아이콘 칸에서 하던 배지를 여기서도 갱신
        const v = badgeOf(r);
        let qb = r.querySelector(":scope > .qb");
        if (v && !qb) { qb = document.createElement("i"); qb.className = "qb"; r.appendChild(qb); }
        if (qb && qb.textContent !== v) qb.textContent = v;
      }
    });
    const cm = $("cmRow"), dot = S.bar && S.bar.querySelector('[data-tab="social"] .dot');
    if (dot) { const m = cm && badgeOf(cm).match(/^(\d+)명$/); const v = m ? m[1] : ""; if (dot.textContent !== v) dot.textContent = v; }
    syncHero();
    iconChips();
    document.querySelectorAll("#sheetBody .sf-legend").forEach(swapEmoji);
  }
  function syncHero() {
    const row = $("courseRow"), n = $("courseName"), i = $("courseInfo"), go = $("uxHeroGo");
    if (!row || !go) return;
    const name = n ? n.textContent.trim() : "", info = i ? i.textContent.trim() : "";
    if ($("uxHeroName").textContent !== name) $("uxHeroName").textContent = name;
    if ($("uxHeroInfo").textContent !== info) $("uxHeroInfo").textContent = info;
    go.disabled = row.disabled;
  }
  function setTab(k, byUser) {
    if (!S.panes[k]) return;
    S.tab = k;
    for (const [t, p] of Object.entries(S.panes)) p.classList.toggle("on", t === k);
    S.bar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === k)));
    if (!byUser) return;
    const sh = $("homeSheet");
    if (WIDE.matches) { if (!sh.classList.contains("open")) $("sideBtn") && $("sideBtn").click(); }
    else if (sh.classList.contains("collapsed")) {
      sh.classList.remove("collapsed"); sh.style.transform = "";
      $("sheetGrip") && $("sheetGrip").setAttribute("aria-expanded", "true");
      setTimeout(() => window.dispatchEvent(new Event("resize")), 340);      // 지도 여백 다시 계산
    }
    $("sheetBody").scrollTop = 0;
    if (k === "me") coins();
  }
  function coins() {
    const v = window.Shop?.getCoins?.(), b = $("uxCoins");
    if (b) b.textContent = Number.isFinite(v) ? `${v.toLocaleString()} 코인` : "–";
  }

  // ---------- 시작 ----------
  function init(map, state) {
    S.map = map; S.state = state;
    try {
      const h1 = document.querySelector(".home-top h1");
      if (h1 && !h1.querySelector(".ux-mark")) h1.prepend(el(`<span class="ux-mark" aria-hidden="true">${svg("route")}</span>`));
      buildTabs(); setTab("map"); place(); iconScreens();
      let t = null;
      new MutationObserver(() => { clearTimeout(t); t = setTimeout(place, 40); })
        .observe($("sheetBody"), { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["disabled"] });
      const pf = document.querySelector(".home-top");
      pf && new MutationObserver(() => iconChips()).observe(pf, { childList: true, subtree: true });
      // 패널은 열 때 내용이 생기기도 해서, 버튼 글자 이모지만 지켜보며 바꿈
      let t2 = null;
      new MutationObserver(() => { clearTimeout(t2); t2 = setTimeout(iconScreens, 60); }).observe(document.body, { childList: true, subtree: false });
      const nn = $("nextName");                       // 달리는 중 위쪽 안내의 🚻 도 아이콘으로 (글자가 바뀔 때마다)
      nn && new MutationObserver(() => swapEmoji(nn)).observe(nn, { childList: true, characterData: true, subtree: true });
      setInterval(() => { if (S.tab === "me" && !$("home").hidden) coins(); }, 4000);
    } catch (e) { console.error("화면 다듬기", e); }
    // 지도 아이콘: 조원 파일이 아이콘을 늦게 등록하기도 해서 몇 번 나눠 시도
    const paint = () => { try { repaintMarkers(map); } catch (e) {} };
    paint(); [800, 2500, 6000, 12000].forEach((ms) => setTimeout(paint, ms));
    map.on("styleimagemissing", () => setTimeout(paint, 50));
    // 시작 화면: 첫 지역 길까지 받으면 걷어냄 (최소 1.1초, 지도 준비 뒤 최대 6초)
    const t1 = performance.now();
    const tick = () => {
      if (splashDone) return;
      const cur = state.cur, lb = cur && state.byCode[cur] ? state.byCode[cur].label : "";
      if (lb) status(`${lb} 러닝 길을 불러오는 중…`); else status("전국 러닝 지도를 그리는 중…");
      const ready = (!cur || state.loaded.has(cur)) && performance.now() - T0 > 1100;
      if (ready || performance.now() - t1 > 6000) setTimeout(hideSplash, 250); else setTimeout(tick, 150);
    };
    setTimeout(tick, 120);
  }

  return { init, svg, setTab };
})();
