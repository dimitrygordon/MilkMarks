import { PRODUCTS, SHOP, getProduct } from "./catalog.js";
import { roundMoney, todayISO, uid } from "./format.js";

const KEYS = {
  inventory: "milkmarks.inventory.v1",
  cart: "milkmarks.cart.v1",
  orders: "milkmarks.orders.v1",
  sales: "milkmarks.sales.v1",
  settings: "milkmarks.settings.v1",
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (err) {
    return fallback;
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function defaultInventory() {
  const inv = {};
  PRODUCTS.forEach((p) => {
    inv[p.id] = p.stock;
  });
  return inv;
}

export function getInventory() {
  const stored = read(KEYS.inventory, null);
  if (!stored) {
    const fresh = defaultInventory();
    write(KEYS.inventory, fresh);
    return fresh;
  }
  const merged = defaultInventory();
  Object.keys(stored).forEach((id) => {
    merged[id] = stored[id];
  });
  return merged;
}

export function getStock(id) {
  const inv = getInventory();
  return Number(inv[id] || 0);
}

export function setStock(id, qty) {
  const inv = getInventory();
  inv[id] = Math.max(0, roundMoney(qty));
  write(KEYS.inventory, inv);
  return inv[id];
}

export function adjustStock(id, delta) {
  return setStock(id, getStock(id) + delta);
}

export function resetInventory() {
  const fresh = defaultInventory();
  write(KEYS.inventory, fresh);
  return fresh;
}

export function getSettings() {
  const stored = read(KEYS.settings, {});
  return {
    taxRate: stored.taxRate == null ? SHOP.taxRate : Number(stored.taxRate),
  };
}

export function saveSettings( partial ) {
  const next = { ...getSettings(), ...partial };
  write(KEYS.settings, next);
  return next;
}

export function getCart() {
  return read(KEYS.cart, { lines: [], bottlesReturned: 0 });
}

export function saveCart(cart) {
  write(KEYS.cart, cart);
  return cart;
}

export function cartCount(cart) {
  return (cart.lines || []).reduce((sum, line) => sum + Number(line.qty || 0), 0);
}

export function addToCart(productId, qty) {
  const product = getProduct(productId);
  if (!product) return getCart();
  const cart = getCart();
  const addQty = Number(qty) || 1;
  const existing = cart.lines.find((l) => l.id === productId);
  const nextQty = (existing ? existing.qty : 0) + addQty;
  const stock = getStock(productId);
  const capped = Math.min(nextQty, stock);
  if (capped <= 0) return cart;
  if (existing) existing.qty = capped;
  else cart.lines.push({ id: productId, qty: capped });
  return saveCart(cart);
}

export function setCartQty(productId, qty) {
  const cart = getCart();
  const stock = getStock(productId);
  const next = Math.max(0, Math.min(Number(qty) || 0, stock));
  cart.lines = cart.lines
    .map((l) => (l.id === productId ? { ...l, qty: next } : l))
    .filter((l) => l.qty > 0);
  return saveCart(cart);
}

export function setBottlesReturned(n) {
  const cart = getCart();
  cart.bottlesReturned = Math.max(0, Number(n) || 0);
  return saveCart(cart);
}

export function clearCart() {
  return saveCart({ lines: [], bottlesReturned: 0 });
}

export function lineAmount(product, qty) {
  return roundMoney(product.price * qty);
}

export function summarizeLines(lines, extras) {
  const settings = getSettings();
  const bottlesReturned = extras && extras.bottlesReturned ? Number(extras.bottlesReturned) : 0;
  const discount = extras && extras.discount ? Number(extras.discount) : 0;
  let subtotal = 0;
  let bottlesOut = 0;
  const detailed = [];

  (lines || []).forEach((line) => {
    const product = getProduct(line.id);
    if (!product) return;
    const qty = Number(line.qty) || 0;
    const amount = lineAmount(product, qty);
    subtotal += amount;
    if (product.glassBottle) bottlesOut += qty;
    detailed.push({
      id: product.id,
      name: product.name,
      unit: product.unit,
      qty,
      price: product.price,
      amount,
      category: product.category,
      glassBottle: !!product.glassBottle,
      soldByWeight: !!product.soldByWeight,
    });
  });

  const deposit = roundMoney(bottlesOut * SHOP.bottleDeposit);
  const credit = roundMoney(Math.min(bottlesReturned, 99) * SHOP.bottleDeposit);
  const afterDiscount = Math.max(0, roundMoney(subtotal - discount));
  const tax = roundMoney(afterDiscount * (settings.taxRate || 0));
  const deliveryFee = extras && extras.deliveryFee ? Number(extras.deliveryFee) : 0;
  const total = roundMoney(afterDiscount + tax + deposit - credit + deliveryFee);

  return {
    lines: detailed,
    subtotal: roundMoney(subtotal),
    discount: roundMoney(discount),
    tax,
    taxRate: settings.taxRate || 0,
    bottlesOut,
    bottlesReturned,
    deposit,
    bottleCredit: credit,
    deliveryFee: roundMoney(deliveryFee),
    total,
  };
}

export function summarizeCart(cart, extras) {
  return summarizeLines(cart.lines, {
    bottlesReturned: cart.bottlesReturned,
    ...(extras || {}),
  });
}

function takeStock(lines) {
  lines.forEach((line) => {
    adjustStock(line.id, -Number(line.qty));
  });
}

export function getOrders() {
  return read(KEYS.orders, []);
}

export function getOrder(id) {
  return getOrders().find((o) => o.id === id) || null;
}

export function placeOnlineOrder(payload) {
  const cart = getCart();
  const summary = summarizeCart(cart, {
    deliveryFee: payload.deliveryFee || 0,
  });
  if (!summary.lines.length) {
    throw new Error("Cart is empty.");
  }
  summary.lines.forEach((line) => {
    if (line.qty > getStock(line.id)) {
      throw new Error(line.name + " does not have enough on the shelf.");
    }
  });
  takeStock(summary.lines);
  const order = {
    id: uid("ord"),
    number: String(1000 + getOrders().length + 1),
    createdAt: new Date().toISOString(),
    channel: "online",
    status: "new",
    customer: payload.customer,
    fulfillment: payload.fulfillment,
    pickupDay: payload.pickupDay,
    notes: payload.notes || "",
    payment: payload.payment,
    summary,
  };
  const orders = getOrders();
  orders.unshift(order);
  write(KEYS.orders, orders);
  clearCart();
  return order;
}

export function updateOrderStatus(id, status) {
  const orders = getOrders().map((o) => (o.id === id ? { ...o, status } : o));
  write(KEYS.orders, orders);
  return orders;
}

export function getSales() {
  return read(KEYS.sales, []);
}

export function recordPosSale(payload) {
  payload.lines.forEach((line) => {
    if (line.qty > getStock(line.id)) {
      throw new Error(line.name + " does not have enough on the shelf.");
    }
  });
  takeStock(payload.lines);
  const sale = {
    id: uid("sale"),
    number: String(2000 + getSales().length + 1),
    createdAt: new Date().toISOString(),
    channel: "pos",
    ...payload,
  };
  const sales = getSales();
  sales.unshift(sale);
  write(KEYS.sales, sales);
  return sale;
}

export function salesForDay(isoDate) {
  const day = isoDate || todayISO();
  return getSales().filter((s) => todayISO(new Date(s.createdAt)) === day);
}

export function endOfDaySummary(isoDate) {
  const sales = salesForDay(isoDate);
  const byCategory = {};
  const byTender = {};
  const itemCounts = {};
  let gross = 0;
  let tickets = sales.length;

  sales.forEach((sale) => {
    gross += sale.summary.total;
    const tender = sale.tender || "other";
    byTender[tender] = roundMoney((byTender[tender] || 0) + sale.summary.total);
    sale.summary.lines.forEach((line) => {
      byCategory[line.category] = roundMoney((byCategory[line.category] || 0) + line.amount);
      if (!itemCounts[line.id]) {
        itemCounts[line.id] = { name: line.name, unit: line.unit, qty: 0, amount: 0 };
      }
      itemCounts[line.id].qty = roundMoney(itemCounts[line.id].qty + line.qty);
      itemCounts[line.id].amount = roundMoney(itemCounts[line.id].amount + line.amount);
    });
  });

  return {
    date: isoDate || todayISO(),
    tickets,
    gross: roundMoney(gross),
    byCategory,
    byTender,
    items: Object.values(itemCounts).sort((a, b) => b.amount - a.amount),
    sales,
  };
}
