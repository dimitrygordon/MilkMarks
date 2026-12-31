export function money(n) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n) || 0);
}

const UNIT_PLURALS = {
  "half gallon": "half gallons",
  gallon: "gallons",
  quart: "quarts",
  pint: "pints",
  "half pound": "half pounds",
  "half pint": "half pints",
  "half dozen": "half dozens",
  wedge: "wedges",
  loaf: "loaves",
  bar: "bars",
  tin: "tins",
  pair: "pairs",
  bunch: "bunches",
  basket: "baskets",
  box: "boxes",
  bag: "bags",
  each: "each",
  dozen: "dozen",
  "1 lb": "1 lb",
  "1 lb jar": "1 lb jars",
  "8 oz": "8 oz",
  "set of 3": "sets of 3",
  "18 count": "18 count",
};

export function formatQty(qty) {
  const n = Number(qty) || 0;
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
}

export function unitForCount(count, unit) {
  if (unit === "lb") return "lb";
  if (Number(count) === 1) return unit;
  return UNIT_PLURALS[unit] || unit;
}

export function qtyLabel(qty, unit) {
  if (unit === "lb") return formatQty(qty) + " lb";
  return formatQty(qty) + " × " + unit;
}

export function stockCountLabel(count, unit) {
  if (unit === "lb") return formatQty(count) + " lb";
  return formatQty(count) + " " + unitForCount(count, unit);
}

export function setError(el, message) {
  if (!el) return;
  if (!message) {
    el.textContent = "";
    return;
  }
  el.innerHTML =
    '<span class="error-icon" aria-hidden="true">!</span><span>' + escapeHtml(message) + "</span>";
}

export function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

export function taxPercentLabel(rate) {
  const pct = (Number(rate) || 0) * 100;
  const rounded = Math.round(pct * 1e6) / 1e6;
  return String(rounded);
}

export function todayISO(d) {
  const x = d || new Date();
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return x.getFullYear() + "-" + m + "-" + day;
}

export function parseLocalDate(d) {
  if (d instanceof Date) return d;
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const parts = d.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }
  return new Date(d);
}

export function formatDate(d) {
  return parseLocalDate(d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDayDate(d) {
  return parseLocalDate(d).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateLong(d) {
  return formatDate(d);
}

export function monthName(d) {
  const x = d instanceof Date ? d : new Date(d);
  return x.toLocaleDateString("en-US", { month: "long" });
}

export function uid(prefix) {
  return (prefix || "id") + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

export function roundMoney(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}
