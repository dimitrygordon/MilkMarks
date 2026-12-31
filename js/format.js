export function money(n) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n) || 0);
}

export function qtyLabel(qty, unit) {
  const n = Number(qty);
  const shown = Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, "");
  return shown + " " + unit;
}

export function escapeHtml(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

export function todayISO(d) {
  const x = d || new Date();
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return x.getFullYear() + "-" + m + "-" + day;
}

export function formatDateLong(d) {
  const x = d instanceof Date ? d : new Date(d);
  return x.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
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
