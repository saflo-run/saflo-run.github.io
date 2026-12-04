// Korea calendar days are integer day numbers. Monday starts a new reward week.
(() => {
  'use strict';
  const prefix = 'saflo.missions.v1/';
  const dayMs = 86400000;
  const offset = 9 * 3600000;
  const dayAt = ms => Math.floor((ms + offset) / dayMs);
  const monday = day => day - (day + 3) % 7;
  const panels = document.querySelectorAll('[data-sf-missions]');
  let run = null;
  let warning = '';
  let processing = false;
  let again = false;

  function guarded(action) {
    try { return action(); }
    catch { warning = '미션 기록을 저장하거나 읽을 수 없어요. 브라우저 저장 공간을 확인해 주세요.'; }
  }

  // Test distance to line segments in a local metre projection.
  function nearRoute(point, route) {
    if (!point || !route) return false;
    const xScale = 111320 * Math.cos(point[1] * Math.PI / 180);
    for (let i = 1; i < route.length; i++) {
      const a = route[i-1], b = route[i];
      const x = (a[0]-point[0])*xScale, y = (a[1]-point[1])*111320;
      const dx = (b[0]-a[0])*xScale, dy = (b[1]-a[1])*111320;
      const length2 = dx*dx + dy*dy;
      const t = length2 ? Math.max(0, Math.min(1, -(x*dx+y*dy)/length2)) : 0;
      if (Math.hypot(x+t*dx, y+t*dy) <= 50) return true;
    }
    return false;
  }

  function save() {
    const r = run.row;
    localStorage.setItem(prefix+'run/'+r.day+'/'+r.id, JSON.stringify(r));
  }
  function advance(now, elapsed) {
    const day = dayAt(now);
    const seconds = Math.max(0, (elapsed || 0) - run.elapsed);
    run.elapsed = elapsed || 0;
    if (run.row?.day === day) { run.row.seconds += seconds; return; }
    const todaySeconds = Math.min(seconds, (now + offset - day*dayMs)/1000);
    if (run.row) { run.row.seconds += seconds - todaySeconds; save(); }
    run.row = {id:run.id, start:run.start, day, meters:0, course:0, seconds:todaySeconds};
  }
  function start(kind, id, route) {
    run = null;
    if (kind !== 'gps') return;
    const start = Date.now();
    run = {id, route, start, elapsed:0, row:null};
    guarded(() => { advance(start, 0); save(); });
  }
  function move(delta, previousPoint, point, now, elapsed) {
    if (!run) return;
    guarded(() => {
      advance(now, elapsed);
      run.row.meters += delta;
      if (nearRoute(point, run.route) && nearRoute(previousPoint, run.route)) run.row.course += delta;
      save();
    });
  }

  function readDays() {
    const days = new Map();
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix+'run/')) continue;
      const r = JSON.parse(localStorage.getItem(key));
      if (!days.has(r.day)) days.set(r.day, []);
      days.get(r.day).push(r);
    }
    return days;
  }
  const sum = (rows, field) => rows.reduce((n,r) => n+r[field], 0);
  function goals(day, days, receipts) {
    const rows = days.get(day) || [];
    const meters = sum(rows, 'meters');
    const ids = new Set(rows.map(r => r.id));
    const count = receipts.filter(r => dayAt(r.time) === day && ids.has(r.session)).length;
    const first = rows.slice().sort((a,b) => a.start-b.start || a.id.localeCompare(b.id))[0];
    const timed = Math.max(0, ...rows.map(r => Math.min(r.seconds/600, r.meters/500)));
    const options = [
      ['첫 러닝 1km',10,first?.meters || 0,1000,'m'],
      ['한 번에 10분 · 500m',15,timed*100,100,'%'],
      ['하루 누적 2km',20,meters,2000,'m'],
      ['거리 보상 2회 받기',10,count,2,'회'],
      ['추천 코스에서 GPS로 1km',20,Math.max(0,...rows.map(r=>r.course)),1000,'m']
    ];
    const week = monday(day);
    const weekMeters = Array.from({length:7}, (_,i) => sum(days.get(week+i) || [], 'meters'));
    return [
      ['d/'+day, '일일', ...options[day % 5]],
      ['w/'+week+'/days','주간','서로 다른 3일에 각 1km',60,weekMeters.filter(m=>m>=1000).length,3,'일'],
      ['w/'+week+'/meters','주간','누적 7km',40,weekMeters.reduce((a,b)=>a+b,0),7000,'m']
    ];
  }
  function receiptKey(goal) { return prefix+'paid/'+goal[0]; }
  function pay(goal) {
    const key = receiptKey(goal);
    if (localStorage.getItem(key) !== null) return;
    const shop = window.Shop;
    const before = shop?.getCoins?.();
    if (!Number.isSafeInteger(before) || before < 0 || typeof shop?.addCoins !== 'function')
      throw Error('상점 준비 후 미션을 다시 열면 보상이 지급돼요.');
    const amount = goal[3];
    if (Number(localStorage.getItem('saflo_coins') || 0) !== before)
      throw Error('상점 잔액 확인 후 미션을 다시 열어 주세요.');
    // The shop API has no idempotency token. Keep ambiguous writes for review.
    localStorage.setItem(key,'pending');
    if (shop.addCoins(amount) !== true || shop.getCoins() !== before+amount ||
        Number(localStorage.getItem('saflo_coins')) !== before+amount)
      throw Error('미션 지급 확인이 필요해요.');
    localStorage.setItem(key,'done');
    window.dispatchEvent(new Event('sf-mission-paid'));
  }
  function render(goalsNow) {
    for (const panel of panels) {
      panel.replaceChildren();
      for (const goal of goalsNow) {
        const [,period,name,amount,progress,target,unit] = goal;
        const status = localStorage.getItem(receiptKey(goal));
        const row = document.createElement('p');
        const progressText = Math.floor(Math.min(progress,target))+'/'+target+unit;
        row.textContent = period+' · '+name+' · '+progressText+' · 🪙 +'+amount+' C'+
          (status === 'done' ? ' · 지급 완료' : status === 'pending' ? ' · 지급 확인 필요' : '');
        if (status === 'done') row.className = 'paid';
        panel.append(row);
      }
      const note = document.createElement('small');
      note.textContent = warning || '실제 GPS 러닝 종료 후 자동 지급 · 한국 시간 기준, 주간은 월요일 시작';
      panel.append(note);
    }
  }
  async function settle() {
    if (processing) { again = true; return; }
    processing = true;
    try {
      const days = readDays();
      const receipts = window.SafloDistanceWallet?.read('gps') || [];
      const due = new Map();
      for (const day of days.keys()) {
        for (const g of goals(day, days, receipts)) {
          if (g[4] >= g[5] && !localStorage.getItem(receiptKey(g))) due.set(g[0],g);
        }
      }
      warning = '';
      if (due.size) {
        if (!navigator.locks) throw Error('자동 지급을 위해 최신 브라우저에서 HTTPS로 열어 주세요.');
        await navigator.locks.request(prefix+'pay', () => { for (const g of due.values()) pay(g); });
      }
      render(goals(dayAt(Date.now()), days, receipts));
    } catch (e) {
      warning = e.message || '미션 기록을 확인해 주세요.';
      for (const panel of panels) panel.textContent = warning;
    } finally {
      processing = false;
      if (again) { again = false; void settle(); }
    }
  }
  function finish(elapsed) {
    if (!run) return;
    guarded(() => { advance(Date.now(),elapsed); save(); });
    run = null;
    void settle();
  }
  window.SafloMissions = Object.freeze({start, move, finish, refresh:settle});
  for (const panel of panels)
    panel.parentElement.addEventListener('toggle', () => { if (panel.parentElement.open) void settle(); });
  window.addEventListener('pageshow',settle);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !run) void settle(); });
  window.addEventListener('storage', e => { if (e.key?.startsWith(prefix+'paid/')) void settle(); });
  setInterval(() => { if (!document.hidden && !run && [...panels].some(p=>p.parentElement.open)) void settle(); },60000);
})();
