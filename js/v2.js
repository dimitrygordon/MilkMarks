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

export function washStyle(category, productId) {
  const shape = WASH_SHAPES[decorHash(productId) % WASH_SHAPES.length];
  return "--wash:var(--wash-" + category + "-" + shape + ")";
}

export function armPosWashes() {
  const ready = () => document.body.classList.add("washes-ready");
  if (window.requestIdleCallback) window.requestIdleCallback(ready, { timeout: 1500 });
  else window.setTimeout(ready, 500);
}
