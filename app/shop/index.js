/* 캐릭터 · 상점 시작점: 내 위치 마커에 캐릭터를 붙이고, 상점 화면과 지역 한정 캐릭터 추적을 시작한다
 * (index.html 은 그대로: shop/loader.js 가 이 파일을 불러 init(map, state) 를 부름) */
import * as wallet from "./wallet.js";
import { createAvatar, preload } from "./avatar.js";
import { createShopUI } from "./shop-ui.js";
import { startRegionTracking } from "./region.js";
import { CHARACTERS } from "./items.js";

/* 지도 위 내 위치(.me)에 캐릭터. 실패하면 기존 라임색 아이콘이 그대로 남아요 */
function mountMapAvatar(state) {
  const meEl = state?.meEl;
  if (!meEl) return null;
  const host = document.createElement("div");
  host.className = "cv-host";
  meEl.appendChild(host);
  const av = createAvatar(host, { mode: "map" });
  meEl.classList.add("has-avatar");
  const sync = () => av.setMoving(meEl.classList.contains("moving"));      // index.html 이 켜고 끄는 'moving' 을 따라감
  new MutationObserver(sync).observe(meEl, { attributes: true, attributeFilter: ["class"] });
  const look = (info) => {
    av.setChar(wallet.getShownId(), { pop: !!info });
    av.setLook(wallet.getAccLook(), { pop: !!info && String(info.type).startsWith("acc") });   // 소품 (자리별)
  };
  look(); sync();
  wallet.subscribe(look);
  setInterval(() => look(), 60000);                // 저녁 6시·새벽 5시가 지나면 야행성 ↔ 기본 캐릭터 자동 전환
  state.avatar = av;
  return av;
}

export function init(map, state) {
  createShopUI();
  mountMapAvatar(state);
  startRegionTracking(state);
  setTimeout(() => CHARACTERS.forEach((c) => wallet.isOwned(c.id) && preload(c.id)), 3000);   // 가진 캐릭터 그림은 미리 받아 둠
}

/* 밖에서 쓰는 함수 (거리 이벤트·미션·후기 보상이 씀): 무료 코인으로 들어가요 */
export const addCoins = wallet.addCoins;
export const getCoins = wallet.getCoins;
export const addPaidCoins = wallet.addPaidCoins;
