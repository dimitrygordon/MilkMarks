const TAPES = [
  "var(--tape-gingham)",
  "var(--tape-florals)",
  "var(--tape-ledger)",
  "var(--tape-kraft)",
  "var(--tape-sage)",
  "var(--tape-margin)",
];
const SIDES = ["tape--left", "tape--right", "tape--center"];
const WASH_SHAPES = ["bloom", "stroke", "blot", "bloom-flip", "blot-turn"];

export function decorHash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function tapeMarkup(productId) {
  const h = decorHash(productId);
  const tape = TAPES[(h >>> 3) % TAPES.length];
  const side = SIDES[h % 3];
  const deg = (2 + ((h >>> 7) % 5)) * ((h >>> 11) & 1 ? 1 : -1);
  return (
    '<span class="tape ' +
    side +
    '" aria-hidden="true" style="--tape:' +
    tape +
    ";--tape-rot:" +
    deg +
    'deg"></span>'
  );
}

export function varyAdjacentTapes(root) {
  const tapes = [...(root || document).querySelectorAll(".product-card .tape")];
  for (let i = 1; i < tapes.length; i++) {
    const prev = tapes[i - 1].style.getPropertyValue("--tape");
    const cur = tapes[i].style.getPropertyValue("--tape");
    if (prev && prev === cur) {
      const next = TAPES[(TAPES.indexOf(cur) + 1) % TAPES.length];
      tapes[i].style.setProperty("--tape", next);
    }
  }
}

export function washStyle(category, productId) {
  const shape = WASH_SHAPES[decorHash(productId) % WASH_SHAPES.length];
  return category + "-" + shape;
}

function afterFirstPaint(fn) {
  requestAnimationFrame(() => requestAnimationFrame(fn));
}

function whenIdle(fn) {
  if (window.requestIdleCallback) window.requestIdleCallback(fn, { timeout: 1600 });
  else window.setTimeout(fn, 400);
}

let washObserver = null;

export function watchCardWashes(root) {
  if (!document.body.classList.contains("decor-ready")) return;
  const scope = root || document;
  if (!washObserver) {
    washObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("wash-ready");
          entry.target.classList.add("tape-ready");
          const art = entry.target.querySelector(".product-art");
          if (art && art.dataset.wash) art.style.setProperty("--wash", "var(--wash-" + art.dataset.wash + ")");
          washObserver.unobserve(entry.target);
        }
      },
      { rootMargin: "80px 0px" }
    );
  }
  scope.querySelectorAll(".product-card, .product-detail").forEach((el) => {
    if (!el.classList.contains("wash-ready")) washObserver.observe(el);
  });
}

export function armStorefrontDecor() {
  afterFirstPaint(() => {
    document.body.classList.add("decor-ready");
    watchCardWashes(document);
  });
}

let posWashObserver = null;

function markVisiblePosWashes() {
  if (!document.body.classList.contains("decor-ready")) return;
  const scroller = document.querySelector(".pos-grid-scroll");
  const root = scroller && scroller.scrollHeight > scroller.clientHeight + 1 ? scroller : null;
  if (posWashObserver && posWashObserver.root !== root) {
    posWashObserver.disconnect();
    posWashObserver = null;
  }
  if (!posWashObserver && window.IntersectionObserver) {
    posWashObserver = new IntersectionObserver(
      (entries) => {
        if (!document.body.classList.contains("decor-ready")) return;
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const cat = entry.target.dataset.category;
          if (cat) document.body.classList.add("wash-" + cat);
        }
      },
      { root, rootMargin: "400px 0px", threshold: 0.01 }
    );
  }
  document.querySelectorAll(".pos-tile").forEach((tile) => {
    if (posWashObserver) posWashObserver.observe(tile);
    const box = tile.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight || box.height < 1) return;
    const cat = tile.dataset.category;
    if (cat) document.body.classList.add("wash-" + cat);
  });
}

export function armPosWashes() {
  whenIdle(() => {
    document.body.classList.add("decor-ready");
    markVisiblePosWashes();
  });
  const refresh = () => markVisiblePosWashes();
  window.addEventListener("scroll", refresh, { passive: true });
  window.addEventListener("resize", refresh);
  const grid = document.getElementById("pos-main");
  if (grid) grid.addEventListener("scroll", refresh, { passive: true, capture: true });
  const host = document.getElementById("pos-main");
  if (host && window.MutationObserver) {
    new MutationObserver(refresh).observe(host, { childList: true, subtree: true });
  }
  document.addEventListener("click", refresh);
}
