import { SHOP, getCategory, getProduct, searchProducts, visualCategory } from "./catalog.js";
import { COPY, bottlesOutFooter, lowStockLine, rawMilkNotice } from "./copy.js";
import { SPRITE, VISUAL, iconHref, iconSvg, visualMeta } from "./art.js";
import { escapeHtml, formatDate, formatDayDate, formatQty, money, qtyLabel, setError, stockCountLabel, taxPercentLabel, todayISO } from "./format.js";
import { getPaymentProvider } from "./payments.js";
import {
  endOfDaySummary,
  getInventory,
  getOrders,
  getSettings,
  getSales,
  getStock,
  getPosTicket,
  recordPosSale,
  resetInventory,
  savePosTicket,
  saveSettings,
  setStock,
  summarizeLines,
  updateOrderStatus,
} from "./store.js";
import { openDialog } from "./a11y.js";
import { armPosWashes } from "./v2.js";

const root = document.getElementById("pos-main");
const modalRoot = document.getElementById("modal-root");
const printRoot = document.getElementById("print-root");
const toastEl = document.getElementById("toast");
const liveEl = document.getElementById("live");

document.getElementById("sprite-root").innerHTML = SPRITE;
document.getElementById("demo-banner").textContent = "Demo register · No real charge";

const state = {
  view: "register",
  category: "all",
  query: "",
  lines: [],
  discount: 0,
  bottlesReturned: 0,
  tender: "cash",
  lastSale: null,
  decline: false,
  cartOpen: false,
  saleNo: "2001",
  held: null,
  leftHanded: false,
  paying: false,
  dialogCleanup: null,
  dialogReturnFocus: null,
};

function persistTicket() {
  savePosTicket({
    lines: state.lines,
    discount: state.discount,
    bottlesReturned: state.bottlesReturned,
    held: state.held,
  });
}

function restoreTicket() {
  const saved = getPosTicket();
  if (!saved) return;
  state.lines = saved.lines || [];
  state.discount = saved.discount || 0;
  state.bottlesReturned = saved.bottlesReturned || 0;
  state.held = saved.held || null;
}

function nextSaleNo() {
  return String(2000 + getSales().length + 1);
}

function toast(msg) {
  const ok = !String(msg).startsWith("Error:");
  toastEl.innerHTML = ok
    ? '<span class="check-icon" aria-hidden="true">✓</span><span>' + escapeHtml(msg) + "</span>"
    : escapeHtml(msg);
  toastEl.classList.remove("hidden");
  liveEl.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}

function ticketSummary() {
  return summarizeLines(state.lines, {
    discount: state.discount,
    bottlesReturned: state.bottlesReturned,
  });
}

function lineQty(id) {
  const line = state.lines.find((l) => l.id === id);
  return line ? line.qty : 0;
}

function addLine(product, qty) {
  const stock = getStock(product.id);
  const existing = state.lines.find((l) => l.id === product.id);
  const next = (existing ? existing.qty : 0) + qty;
  if (next > stock) {
    toast(stock <= 0 ? COPY.soldOut : lowStockLine(stock, product.unit));
    return;
  }
  if (existing) existing.qty = next;
  else state.lines.push({ id: product.id, qty });
  persistTicket();
  render();
}

function setLineQty(id, qty) {
  const line = state.lines.find((l) => l.id === id);
  const stock = line && line.custom ? 99 : getStock(id);
  const next = Math.max(0, Math.min(Number(qty) || 0, stock));
  state.lines = state.lines
    .map((l) => (l.id === id ? { ...l, qty: next } : l))
    .filter((l) => l.qty > 0);
  persistTicket();
  render();
}

function closeModal() {
  const returnFocus = state.dialogReturnFocus;
  state.dialogReturnFocus = null;
  if (state.dialogCleanup) {
    state.dialogCleanup();
    state.dialogCleanup = null;
  }
  modalRoot.innerHTML = "";
  const target = returnFocus && document.getElementById(returnFocus);
  if (target) target.focus();
}

function armDialog(selector) {
  const dialog = modalRoot.querySelector(selector) || root.querySelector(selector);
  if (!dialog) return;
  if (state.dialogCleanup) state.dialogCleanup();
  state.dialogCleanup = openDialog(dialog, () => {
    if (modalRoot.contains(dialog)) {
      closeModal();
      return;
    }
    if (state.cartOpen) {
      state.cartOpen = false;
      render();
    }
  });
}

function printDocument(mode) {
  document.documentElement.dataset.print = mode;
  window.addEventListener(
    "afterprint",
    () => {
      delete document.documentElement.dataset.print;
    },
    { once: true }
  );
  window.print();
}

function headerHtml() {
  const date = formatDate(new Date());
  return (
    '<header class="pos-header dark no-print">' +
    '<div class="pos-lefthead"><a class="brand" href="index.html" style="text-decoration:none">Milk Marks</a>' +
    '<span class="mode">Market register</span></div>' +
    '<div class="pos-righthead"><span class="sync">Books up to date</span>' +
    '<span class="mode">' +
    date +
    " · Booth 01</span>" +
    '<a class="btn btn--secondary" href="index.html">Storefront</a>' +
    '<button class="btn btn--secondary pos-settings-phone" type="button" id="settings-btn-phone" aria-label="Settings">Settings</button></div></header>' +
    '<div class="pos-tabs no-print" role="group" aria-label="Register pages">' +
    tabBtn("register", "Register") +
    tabBtn("orders", "Orders") +
    tabBtn("inventory", "Inventory") +
    tabBtn("eod", "End of day") +
    '<button class="chip" type="button" id="settings-btn">Settings</button></div>'
  );
}

function tabBtn(id, label) {
  return (
    '<button class="chip" type="button" data-view="' +
    id +
    '" aria-pressed="' +
    (state.view === id || (state.view === "receipt" && id === "register") ? "true" : "false") +
    '">' +
    label +
    "</button>"
  );
}

function filterChips() {
  const items = [{ id: "all", label: "All" }].concat(
    Object.values(VISUAL).map((v) => ({ id: v.key, label: v.label }))
  );
  return (
    '<div class="category-scroll" role="group" aria-label="Filter categories">' +
    items
      .map(
        (item) =>
          '<button class="chip" type="button" data-cat="' +
          item.id +
          '" aria-pressed="' +
          (state.category === item.id ? "true" : "false") +
          '">' +
          escapeHtml(item.label) +
          "</button>"
      )
      .join("") +
    "</div>"
  );
}

function tileHtml(product) {
  const stock = getStock(product.id);
  const qty = lineQty(product.id);
  const meta = visualMeta(product);
  const soldOut = stock <= 0;
  return (
    '<button class="pos-tile" type="button" data-category="' +
    visualCategory(product) +
    '" data-add="' +
    product.id +
    '" data-in-cart="' +
    (qty ? "true" : "false") +
    '"' +
    (soldOut ? " disabled" : "") +
    ">" +
    '<span class="tile-top"><span class="tile-cat">' +
    escapeHtml(meta.label) +
    "</span>" +
    (qty ? '<span class="in-cart">' + qty + " added</span>" : "") +
    (soldOut ? '<span class="in-cart">SOLD OUT</span>' : "") +
    "</span>" +
    '<span class="tile-mid">' +
    '<span class="tile-wash" aria-hidden="true"></span>' +
    iconSvg(iconHref(product), "tile-art") +
    '<span class="tile-name">' +
    escapeHtml(product.name) +
    "<small>" +
    escapeHtml(product.unit) +
    "</small></span></span>" +
    '<span class="tile-bottom"><span class="price">' +
    money(product.price) +
    (product.soldByWeight ? "/lb" : "") +
    '</span><span class="tile-plus">' +
    iconSvg("#plus") +
    "</span></span></button>"
  );
}

function cartPanel(summary) {
  const rows = summary.lines
    .map((line) => {
      return (
        "<tr><td><div class=\"item\">" +
        escapeHtml(line.name) +
        (line.custom ? "<small>Custom item. Does not change inventory.</small>" : "") +
        '<small class="line-price">' +
        money(line.price) +
        " / " +
        escapeHtml(line.unit) +
        "</small></div></td><td>" +
        (line.soldByWeight
          ? '<button class="btn btn--secondary weight-btn" type="button" data-weigh="' +
            line.id +
            '">' +
            escapeHtml(line.qty + " lb") +
            "</button>"
          : '<div class="stepper" role="group" aria-label="Quantity of ' +
            escapeHtml(line.name) +
            '"><button type="button" data-dec="' +
            line.id +
            '" aria-label="Decrease ' +
            escapeHtml(line.name) +
            '">−</button><output>' +
            line.qty +
            '</output><button type="button" data-inc="' +
            line.id +
            '" aria-label="Increase ' +
            escapeHtml(line.name) +
            '">+</button></div>') +
        '</td><td class="right">' +
        money(line.amount) +
        "</td></tr>"
      );
    })
    .join("");
  const itemCount = summary.lines.length;
  return (
    '<aside class="pos-register" data-open="' +
    (state.cartOpen ? "true" : "false") +
    '" aria-label="Current sale">' +
    '<div class="pos-cart">' +
    '<div class="cart-head-pos">' +
    (state.cartOpen
      ? '<button class="btn btn--secondary" type="button" id="back-products" aria-label="Back to products">Back</button>'
      : "") +
    "<h1>Current sale</h1><span class=\"sale-no\">No. " +
    nextSaleNo() +
    "</span></div>" +
    '<div class="pos-cart-scroll">' +
    (summary.lines.length
      ? '<table class="cart-table"><thead><tr><th>Item</th><th style="text-align:center">Qty</th><th class="right">Amount</th></tr></thead><tbody>' +
        rows +
        "</tbody></table>"
      : "<p>" + COPY.emptyCart + "</p>") +
    (summary.lines.some((l) => getProduct(l.id) && getProduct(l.id).rawMilk)
      ? '<aside class="notice"><strong>' +
        COPY.rawMilkTitle +
        "</strong><p>" +
        escapeHtml(rawMilkNotice(SHOP)) +
        "</p></aside>"
      : "") +
    "</div>" +
    '<div class="pos-pay-dock">' +
    '<div class="field-group"><div class="field"><label for="discount">Discount $</label><input class="input" id="discount" type="number" min="0" step="0.25" value="' +
    state.discount +
    '"></div>' +
    '<div class="field"><label for="bottles">Bottles returned</label><input class="input" id="bottles" type="number" min="0" value="' +
    state.bottlesReturned +
    '"></div></div>' +
    '<dl class="totals">' +
    "<div><dt>Subtotal</dt><dd>" +
    money(summary.subtotal) +
    "</dd></div>" +
    "<div><dt>Bottle deposits</dt><dd>" +
    money(summary.deposit) +
    "</dd></div>" +
    (summary.bottleCredit
      ? "<div><dt>Bottle credit</dt><dd>-" + money(summary.bottleCredit) + "</dd></div>"
      : "") +
    (summary.discount ? "<div><dt>Discount</dt><dd>-" + money(summary.discount) + "</dd></div>" : "") +
    "<div><dt>Tax</dt><dd>" +
    money(summary.tax) +
    "</dd></div>" +
    '<div class="grand"><dt>Total</dt><dd>' +
    money(summary.total) +
    "</dd></div></dl>" +
    '<p class="field-error" id="pos-error" role="alert"></p>' +
    '<div class="pay-title"><span>Take payment</span><span>' +
    money(summary.total) +
    "</span></div>" +
    '<div class="payment-grid" role="group" aria-label="Take payment of ' +
    money(summary.total) +
    '">' +
    '<button class="btn" type="button" data-tender="cash">' +
    iconSvg("#icon-cash") +
    "Cash</button>" +
    '<button class="btn btn--secondary" type="button" data-tender="card">' +
    iconSvg("#icon-card") +
    "Card</button>" +
    '<button class="btn btn--secondary" type="button" data-tender="venmo">' +
    iconSvg("#icon-phone") +
    "Venmo</button></div>" +
    '<div class="cart-actions">' +
    '<button class="btn btn--secondary" type="button" id="hold" aria-label="Hold sale">Hold</button>' +
    '<button class="btn btn--secondary" type="button" id="other" aria-label="Other payment">Other</button>' +
    '<button class="btn btn--secondary" type="button" id="clear" aria-label="Clear sale">Clear</button></div>' +
    (state.held
      ? '<p style="margin-top:.75rem"><button class="btn" type="button" id="resume">Resume held sale</button></p>'
      : "") +
    "</div></div></aside>"
  );
}

function renderRegister() {
  const products = searchProducts(state.query, state.category);
  const summary = ticketSummary();
  const itemCount = summary.lines.length;
  root.innerHTML =
    headerHtml() +
    '<main class="pos-layout" id="pos-layout"' +
    (state.leftHanded ? ' style="direction:rtl"' : "") +
    ">" +
    '<section class="pos-catalog" aria-label="Products"' +
    (state.leftHanded ? ' style="direction:ltr"' : "") +
    ">" +
    '<div class="searchbar"><label class="searchwrap"><span class="sr-only">Search products</span>' +
    iconSvg("#icon-search") +
    '<input class="input" id="pos-search" type="search" placeholder="Find goods" value="' +
    escapeHtml(state.query) +
    '"></label>' +
    '<button class="btn btn--secondary" type="button" id="custom">Custom item</button></div>' +
    filterChips() +
    '<div class="pos-grid-scroll"><div class="pos-grid">' +
    products.map(tileHtml).join("") +
    "</div></div>" +
    '<div class="catalog-foot"><span>' +
    products.length +
    " products shown · Sample prices</span><span>Tap a product to add one</span></div></section>" +
    cartPanel(summary).replace(
      'aria-label="Current sale"',
      'aria-label="Current sale"' + (state.leftHanded ? ' style="direction:ltr"' : "")
    ) +
    "</main>" +
    '<div class="pos-phone-bar no-print"><button class="btn btn--block" type="button" id="view-sale">View sale · ' +
    money(summary.total) +
    "</button></div>";
  bindRegister();
  bindPosScrollCues();
}

function bindPosScrollCues() {
  document.querySelectorAll(".category-scroll, .pos-tabs, .pos-cart-scroll").forEach((row) => {
    const sync = () => {
      if (row.classList.contains("pos-cart-scroll")) {
        const dock = document.querySelector(".pos-pay-dock");
        if (dock) dock.classList.toggle("is-end", row.scrollTop + row.clientHeight >= row.scrollHeight - 2);
        return;
      }
      const more = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
      row.classList.toggle("has-more", more);
    };
    row.addEventListener("scroll", sync, { passive: true });
    sync();
  });
}

function bindRegister() {
  root.querySelectorAll("[data-view]").forEach((btn) => {
    btn.onclick = () => {
      state.view = btn.dataset.view;
      state.cartOpen = false;
      render();
    };
  });
  const settingsBtn = document.getElementById("settings-btn");
  if (settingsBtn) {
    settingsBtn.onclick = openSettings;
  }
  const settingsPhone = document.getElementById("settings-btn-phone");
  if (settingsPhone) {
    settingsPhone.onclick = openSettings;
  }
  root.querySelectorAll("[data-weigh]").forEach((btn) => {
    btn.onclick = () => openWeightModal(getProduct(btn.dataset.weigh), lineQty(btn.dataset.weigh));
  });
  root.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.onclick = () => {
      state.category = btn.dataset.cat;
      render();
    };
  });
  root.querySelectorAll("[data-add]").forEach((btn) => {
    btn.onclick = () => {
      const product = getProduct(btn.dataset.add);
      if (product.soldByWeight) openWeightModal(product);
      else addLine(product, 1);
    };
  });
  root.querySelectorAll("[data-inc]").forEach((btn) => {
    btn.onclick = () => {
      const line = state.lines.find((l) => l.id === btn.dataset.inc);
      const custom = state.lines.find((l) => l.id === btn.dataset.inc && l.custom);
      const product = getProduct(btn.dataset.inc);
      const step = custom ? 1 : product && product.soldByWeight ? 0.25 : 1;
      setLineQty(btn.dataset.inc, line.qty + step);
    };
  });
  root.querySelectorAll("[data-dec]").forEach((btn) => {
    btn.onclick = () => {
      const line = state.lines.find((l) => l.id === btn.dataset.dec);
      const custom = state.lines.find((l) => l.id === btn.dataset.dec && l.custom);
      const product = getProduct(btn.dataset.dec);
      const step = custom ? 1 : product && product.soldByWeight ? 0.25 : 1;
      setLineQty(btn.dataset.dec, line.qty - step);
    };
  });
  const search = document.getElementById("pos-search");
  if (search) {
    search.oninput = () => {
      state.query = search.value;
      render();
      const box = document.getElementById("pos-search");
      box.focus();
      box.setSelectionRange(state.query.length, state.query.length);
    };
  }
  const discount = document.getElementById("discount");
  if (discount) {
    discount.onchange = () => {
      state.discount = Math.max(0, Number(discount.value) || 0);
      persistTicket();
      render();
    };
  }
  const bottles = document.getElementById("bottles");
  if (bottles) {
    bottles.onchange = () => {
      state.bottlesReturned = Math.max(0, Math.floor(Number(bottles.value) || 0));
      state.bottlesReturned = ticketSummary().bottlesReturned;
      persistTicket();
      render();
    };
  }
  root.querySelectorAll("[data-tender]").forEach((btn) => {
    btn.onclick = () => startTender(btn.dataset.tender);
  });
  const viewSale = document.getElementById("view-sale");
  if (viewSale) {
    viewSale.onclick = () => {
      state.cartOpen = true;
      render();
    };
  }
  const back = document.getElementById("back-products");
  if (back) {
    back.onclick = () => {
      state.cartOpen = false;
      render();
    };
  }
  document.getElementById("clear").onclick = () => {
    if (!state.lines.length) return;
    if (!confirm("Clear this sale?")) return;
    state.lines = [];
    state.discount = 0;
    state.bottlesReturned = 0;
    persistTicket();
    render();
  };
  document.getElementById("hold").onclick = () => {
    if (!state.lines.length) return;
    if (state.held && !confirm("Replace the sale already on hold?")) return;
    state.held = { lines: state.lines.slice(), discount: state.discount, bottlesReturned: state.bottlesReturned };
    state.lines = [];
    state.discount = 0;
    state.bottlesReturned = 0;
    persistTicket();
    toast("Sale held.");
    render();
  };
  const resume = document.getElementById("resume");
  if (resume) {
    resume.onclick = () => {
      if (!state.held) return;
      if (state.lines.length && !confirm("Replace the current sale with the held sale?")) return;
      state.lines = state.held.lines.slice();
      state.discount = state.held.discount || 0;
      state.bottlesReturned = state.held.bottlesReturned || 0;
      state.held = null;
      persistTicket();
      render();
    };
  }
  document.getElementById("other").onclick = () => startTender("other");
  document.getElementById("custom").onclick = openCustomModal;
  if (state.cartOpen) armDialog(".pos-register");
}

function syncLeftySwitch() {
  const btn = document.getElementById("lefty");
  if (!btn) return;
  btn.setAttribute("aria-checked", state.leftHanded ? "true" : "false");
  btn.querySelector(".lefty-label").textContent = state.leftHanded ? "✓ On" : "Off";
}

function openSettings() {
  const opener = document.activeElement;
  state.dialogReturnFocus =
    opener && (opener.id === "settings-btn" || opener.id === "settings-btn-phone")
      ? opener.id
      : window.matchMedia("(max-width: 699px)").matches
        ? "settings-btn-phone"
        : "settings-btn";
  modalRoot.innerHTML =
    '<div class="modal" role="dialog" aria-labelledby="settings-title"><div class="modal-card settings-panel">' +
    '<h2 id="settings-title">Settings</h2>' +
    '<p>' +
    formatDate(new Date()) +
    " · Booth 01</p>" +
    '<p><a class="btn btn--secondary" href="index.html">Storefront</a></p>' +
    '<button class="lefty-row" type="button" id="lefty" role="switch" aria-checked="' +
    (state.leftHanded ? "true" : "false") +
    '"><span>Left-handed layout</span><span class="lefty-state"><span class="lefty-switch" aria-hidden="true"></span><span class="lefty-label">' +
    (state.leftHanded ? "✓ On" : "Off") +
    "</span></span></button>" +
    '<button class="btn" type="button" id="settings-close">Close</button>' +
    "</div></div>";
  document.getElementById("settings-close").onclick = closeModal;
  document.getElementById("lefty").onclick = () => {
    state.leftHanded = !state.leftHanded;
    syncLeftySwitch();
    render();
    const btn = document.getElementById("lefty");
    if (btn) btn.focus();
  };
  armDialog(".modal");
}

function openWeightModal(product, currentQty) {
  modalRoot.innerHTML =
    '<div class="modal" role="dialog" aria-labelledby="weight-title"><div class="modal-card">' +
    '<h2 id="weight-title">Weigh ' +
    escapeHtml(product.name) +
    "</h2><p>" +
    money(product.price) +
    " / lb · on hand " +
    getStock(product.id) +
    " lb</p>" +
    '<div class="field"><label for="weight-input">Pounds</label>' +
    '<input class="input" id="weight-input" type="number" min="0.1" step="0.05" value="' +
    (currentQty || "1.00") +
    '" inputmode="decimal"></div>' +
    '<div class="cart-actions"><button class="btn" id="weight-ok" type="button">Enter weight</button>' +
    '<button class="btn btn--secondary" id="weight-cancel" type="button">Cancel</button></div></div></div>';
  document.getElementById("weight-cancel").onclick = closeModal;
  document.getElementById("weight-ok").onclick = () => {
    const qty = Number(document.getElementById("weight-input").value);
    closeModal();
    if (qty > 0) {
      if (currentQty) setLineQty(product.id, qty);
      else addLine(product, qty);
    }
  };
  armDialog(".modal");
}

function openCustomModal() {
  modalRoot.innerHTML =
    '<div class="modal" role="dialog" aria-labelledby="custom-title"><div class="modal-card">' +
    '<h2 id="custom-title">Custom item</h2>' +
    '<p>Custom items do not change shared inventory.</p>' +
    '<div class="field"><label for="custom-name">Name</label><input class="input" id="custom-name" value="Market extra"></div>' +
    '<div class="field"><label for="custom-price">Price</label><input class="input" id="custom-price" type="number" min="0" step="0.25" value="1.00"></div>' +
    '<p class="field-error" id="custom-error" role="alert"></p>' +
    '<div class="cart-actions"><button class="btn" id="custom-ok" type="button">Add item</button>' +
    '<button class="btn btn--secondary" id="custom-cancel" type="button">Cancel</button></div></div></div>';
  document.getElementById("custom-cancel").onclick = closeModal;
  document.getElementById("custom-ok").onclick = () => {
    const name = document.getElementById("custom-name").value.trim();
    const price = Number(document.getElementById("custom-price").value);
    if (!name || !(price >= 0)) {
      setError(document.getElementById("custom-error"), "Error: enter a name and a price of zero or more.");
      return;
    }
    state.lines.push({
      id: "custom-" + Date.now().toString(36),
      custom: true,
      name,
      price,
      unit: "each",
      qty: 1,
    });
    persistTicket();
    closeModal();
    toast("Custom item added. It does not change inventory.");
    render();
  };
  armDialog(".modal");
}

function startTender(tender) {
  const summary = ticketSummary();
  const errHost = document.getElementById("pos-error");
    setError(errHost, "");
  if (!summary.lines.length) {
    setError(errHost, "Error: " + COPY.emptyCart);
    return;
  }
  state.tender = tender;
  if (tender === "cash") openCashModal(summary);
  else if (tender === "card") openCardModal(summary);
  else openConfirmModal(summary, tender);
}

function openCashModal(summary) {
  modalRoot.innerHTML =
    '<div class="modal" role="dialog" aria-labelledby="cash-title"><div class="modal-card">' +
    '<h2 id="cash-title">Cash</h2><p class="cash-due"><span>Amount due</span><span>' +
    money(summary.total) +
    "</span></p>" +
    '<div class="quick-cash">' +
    '<button class="btn btn--secondary" type="button" data-cash="exact">Exact</button>' +
    '<button class="btn btn--secondary" type="button" data-cash="20"' +
    (summary.total > 20 ? " disabled" : "") +
    ">$20</button>" +
    '<button class="btn btn--secondary" type="button" data-cash="40"' +
    (summary.total > 40 ? " disabled" : "") +
    ">$40</button>" +
    '<button class="btn btn--secondary" type="button" data-cash="100"' +
    (summary.total > 100 ? " disabled" : "") +
    ">$100</button>" +
    "</div>" +
    '<div class="field"><label for="cash">Amount tendered</label>' +
    '<input class="input" id="cash" type="number" min="0" step="0.01" inputmode="decimal"></div>' +
    '<p class="field-error" id="cash-error" role="alert"></p>' +
    '<p class="cash-change" id="change-due">Change due: ' +
    money(0) +
    "</p>" +
    '<div class="cart-actions"><button class="btn" id="cash-ok" type="button">Confirm cash</button>' +
    '<button class="btn btn--secondary" id="cash-cancel" type="button">Cancel</button></div></div></div>';
  const cash = document.getElementById("cash");
  const showChange = () => {
    const given = Number(cash.value) || 0;
    const change = Math.max(0, given - summary.total);
    document.getElementById("change-due").textContent = "Change due: " + money(change);
    if (given >= summary.total) {
      cash.removeAttribute("aria-invalid");
      setError(document.getElementById("cash-error"), "");
    }
  };
  cash.oninput = showChange;
  modalRoot.querySelectorAll("[data-cash]").forEach((btn) => {
    btn.onclick = () => {
      cash.value = btn.dataset.cash === "exact" ? String(summary.total) : btn.dataset.cash;
      showChange();
      cash.focus();
    };
  });
  document.getElementById("cash-cancel").onclick = closeModal;
  armDialog(".modal");
  document.getElementById("cash-ok").onclick = () => {
    const live = document.getElementById("cash");
    finishSale(summary, "cash", { cashGiven: Number(live && live.value) || 0 });
  };
}

function openCardModal(summary) {
  modalRoot.innerHTML =
    '<div class="modal" role="dialog" aria-labelledby="card-title"><div class="modal-card">' +
    '<h2 id="card-title">Card payment</h2>' +
    "<p>Demo card. Nobody gets charged.</p>" +
    '<label class="choice"><input type="checkbox" id="decline"' +
    (state.decline ? " checked" : "") +
    '><span class="choice-copy">Try a declined card</span></label>' +
    '<p class="field-error" id="card-error" role="alert"></p>' +
    '<div class="cart-actions" id="card-actions"><button class="btn" id="card-ok" type="button">Confirm card</button>' +
    '<button class="btn btn--secondary" id="card-cancel" type="button">Cancel</button></div></div></div>';
  document.getElementById("card-cancel").onclick = closeModal;
  document.getElementById("card-ok").onclick = async () => {
    state.decline = document.getElementById("decline").checked;
    await finishSale(summary, "card");
  };
  armDialog(".modal");
}

function showCardDecline(summary) {
  const err = document.getElementById("card-error");
  setError(err, "Card declined. No charge was made.");
  const actions = document.getElementById("card-actions");
  if (!actions) return;
  actions.innerHTML =
    '<button class="btn" id="card-retry" type="button">Retry card</button>' +
    '<button class="btn btn--secondary" id="card-cash" type="button">Take cash</button>';
  const cancel = document.createElement("button");
  cancel.className = "btn btn--text";
  cancel.type = "button";
  cancel.id = "card-cancel";
  cancel.textContent = "Cancel";
  actions.parentElement.appendChild(cancel);
  document.getElementById("card-retry").onclick = async () => {
    state.decline = document.getElementById("decline").checked;
    await finishSale(summary, "card");
  };
  document.getElementById("card-cash").onclick = () => openCashModal(summary);
  cancel.onclick = closeModal;
  document.getElementById("card-retry").focus();
}

function openConfirmModal(summary, tender) {
  const label = tender === "venmo" ? "Venmo" : "Other payment";
  modalRoot.innerHTML =
    '<div class="modal" role="dialog" aria-labelledby="confirm-title"><div class="modal-card">' +
    '<h2 id="confirm-title">' +
    label +
    "</h2><p>Confirm that " +
    money(summary.total) +
    " was received. Demo mode, no real charge.</p>" +
    '<div class="cart-actions"><button class="btn" id="confirm-ok" type="button">Payment received</button>' +
    '<button class="btn btn--secondary" id="confirm-cancel" type="button">Cancel</button></div></div></div>';
  document.getElementById("confirm-cancel").onclick = closeModal;
  document.getElementById("confirm-ok").onclick = () => finishSale(summary, tender);
  armDialog(".modal");
}

async function finishSale(summary, tender, extra) {
  if (state.paying) return;
  state.paying = true;
  const payment = { method: tender, status: "succeeded", demo: true, label: "Demo mode, no real charge" };
  if (tender === "cash") {
    const given = extra && extra.cashGiven ? extra.cashGiven : 0;
    if (given < summary.total) {
      const box = document.getElementById("cash");
      if (box) box.setAttribute("aria-invalid", "true");
      const short = Math.max(0, summary.total - given);
      setError(document.getElementById("cash-error"), "Error: cash tendered is short by " + money(short) + ".");
      state.paying = false;
      return;
    }
    payment.cashGiven = given;
    payment.change = Math.round((given - summary.total) * 100) / 100;
  } else if (tender === "card") {
    const provider = getPaymentProvider();
    const intent = await provider.createPaymentIntent({
      amount: summary.total,
      currency: "usd",
      method: "card",
      metadata: { simulateDecline: state.decline, source: "pos" },
    });
    if (intent.status === "declined") {
      showCardDecline(summary);
      state.paying = false;
      return;
    }
    const captured = await provider.capture(intent.id);
    payment.status = captured.status;
    payment.intentId = intent.id;
    payment.label = provider.label;
  }

  try {
    const sale = recordPosSale({
      lines: summary.lines,
      summary,
      tender,
      payment,
    });
    closeModal();
    state.lastSale = sale;
    state.lines = [];
    state.discount = 0;
    state.bottlesReturned = 0;
    state.cartOpen = false;
    state.paying = false;
    persistTicket();
    state.view = "receipt";
    render();
  } catch (ex) {
    state.paying = false;
    toast("Error: " + ex.message);
  }
}

function receiptMarkup(sale) {
  const created = new Date(sale.createdAt);
  const dateShort = created.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  let running = 0;
  const rows = sale.summary.lines
    .map((line) => {
      running += line.amount;
      return (
        '<tr><td class="col-date" data-label="Date">' +
        dateShort +
        '</td><td class="col-item" data-label="Item">' +
        escapeHtml(line.name) +
        '<small class="item-unit">' +
        escapeHtml(line.unit) +
        "</small><small class=\"item-line\">" +
        escapeHtml(qtyLabel(line.qty, line.unit)) +
        " at " +
        money(line.price) +
        (line.unit === "lb" ? " / lb" : "") +
        "</small>" +
        '</td><td class="col-qty numeric" data-label="Qty">' +
        escapeHtml(formatQty(line.qty)) +
        '</td><td class="col-unit numeric" data-label="Each">' +
        money(line.price) +
        '</td><td class="col-amount numeric" data-label="Amount">' +
        money(line.amount) +
        "</td></tr>"
      );
    })
    .join("");
  const deposit = sale.summary.deposit
    ? '<tr><td class="col-date" data-label="Date">' +
      dateShort +
      '</td><td class="col-item" data-label="Item">Glass bottle deposit</td><td class="col-qty numeric" data-label="Qty">' +
      sale.summary.bottlesOut +
      '</td><td class="col-unit numeric" data-label="Each">' +
      money(SHOP.bottleDeposit) +
      '</td><td class="col-amount numeric" data-label="Amount">' +
      money(sale.summary.deposit) +
      "</td></tr>"
    : "";
  const credit = sale.summary.bottleCredit
    ? '<tr><td class="col-date" data-label="Date">' +
      dateShort +
      '</td><td class="col-item" data-label="Item">Bottle return credit</td><td class="col-qty numeric" data-label="Qty">' +
      sale.summary.bottlesReturned +
      '</td><td class="col-unit numeric" data-label="Each">-' +
      money(SHOP.bottleDeposit) +
      '</td><td class="col-amount numeric" data-label="Amount">-' +
      money(sale.summary.bottleCredit) +
      "</td></tr>"
    : "";
  const discount = sale.summary.discount
    ? '<tr><td class="col-date" data-label="Date">' +
      dateShort +
      '</td><td class="col-item" data-label="Item">Discount</td><td class="col-qty numeric" data-label="Qty">1</td><td class="col-unit numeric" data-label="Each">-' +
      money(sale.summary.discount) +
      '</td><td class="col-amount numeric" data-label="Amount">-' +
      money(sale.summary.discount) +
      "</td></tr>"
    : "";
  return (
    '<section class="ledger-page receipt-screen deckle-bottom" id="print-receipt">' +
    '<span class="coffee coffee--receipt" aria-hidden="true"></span>' +
    "<header><h1>Milk Marks</h1>" +
    '<p class="num receipt-meta">Receipt ' +
    sale.number +
    "</p>" +
    '<p class="num receipt-meta">' +
    formatDate(created) +
    " · Booth</p>" +
    "<p>" +
    escapeHtml(SHOP.location) +
    "</p></header>" +
    '<table class="ledger-table ledger-table--receipt"><caption class="sr-only">Receipt entries</caption>' +
    '<colgroup><col class="col-date"><col class="col-item"><col class="col-qty"><col class="col-unit"><col class="col-amount"></colgroup>' +
    "<thead><tr><th scope=\"col\">Date</th><th scope=\"col\">Item</th><th scope=\"col\" class=\"numeric\">Qty</th><th scope=\"col\" class=\"numeric\">Each</th><th scope=\"col\" class=\"numeric\">Amount</th></tr></thead><tbody>" +
    rows +
    deposit +
    credit +
    discount +
    "</tbody></table>" +
    '<dl class="totals"><div><dt>Subtotal</dt><dd>' +
    money(sale.summary.subtotal) +
    "</dd></div>" +
    (sale.summary.discount ? "<div><dt>Discount</dt><dd>-" + money(sale.summary.discount) + "</dd></div>" : "") +
    "<div><dt>Deposits</dt><dd>" +
    money(sale.summary.deposit) +
    "</dd></div>" +
    (sale.summary.bottleCredit ? "<div><dt>Bottle credit</dt><dd>-" + money(sale.summary.bottleCredit) + "</dd></div>" : "") +
    "<div><dt>Tax</dt><dd>" +
    money(sale.summary.tax) +
    '</dd></div><div class="grand"><dt>Total</dt><dd>' +
    money(sale.summary.total) +
    "</dd></div></dl>" +
    '<p style="margin-top:1.5rem"><span class="stamp stamp--paid">PAID</span></p>' +
    (sale.tender === "card"
      ? '<p class="pay-success"><span class="check-icon" aria-hidden="true">✓</span> Card approved</p>'
      : "") +
    "<p>Payment: " +
    escapeHtml(sale.tender === "card" ? "Card" : sale.tender) +
    "</p>" +
    (sale.payment && sale.payment.cashGiven != null
      ? "<p>Amount tendered: " + money(sale.payment.cashGiven) + "</p><p>Change: " + money(sale.payment.change) + "</p>"
      : "") +
    "<p>Demo mode, no real charge</p>" +
    '<div class="signature">Customer signature</div>' +
    '<footer class="receipt-footer"><p>' +
    COPY.posReceiptPaid +
    "</p>" +
    (sale.summary.bottlesOut ? "<p>" + bottlesOutFooter(sale.summary.bottlesOut) + "</p>" : "") +
    "</footer></section>"
  );
}

function renderReceipt() {
  toastEl.classList.add("hidden");
  if (!state.lastSale) {
    state.view = "register";
    render();
    return;
  }
  const markup = receiptMarkup(state.lastSale);
  root.innerHTML =
    headerHtml() +
    '<div class="pos-page receipt-screen">' +
    markup.replace('id="print-receipt"', 'id="screen-receipt"') +
    '<div class="receipt-actions no-print">' +
    '<button class="btn" id="print-58" type="button">Print 58mm</button>' +
    '<button class="btn btn--secondary" id="print-80" type="button">Print 80mm</button>' +
    '<button class="btn btn--secondary" id="new-sale" type="button">New sale</button></div></div>';
  printRoot.innerHTML = markup;
  document.getElementById("print-58").onclick = () => printDocument("58");
  document.getElementById("print-80").onclick = () => printDocument("80");
  document.getElementById("new-sale").onclick = () => {
    state.view = "register";
    render();
  };
  bindTabs();
}

function fulfillmentMethodLabel(method) {
  if (method === "market") return "Farmers market pickup";
  if (method === "delivery") return "Local delivery";
  if (method === "pickup") return "Farm stand pickup";
  return "";
}

function orderWhenLabel(order) {
  const stored = order && order.pickupDay;
  const date = order && order.pickupDate
    ? formatDayDate(order.pickupDate)
    : stored && /^[A-Z][a-z]{2}, /.test(stored)
      ? stored
      : stored || "";
  const method = fulfillmentMethodLabel(order && order.fulfillment);
  if (date && method && /^[A-Z][a-z]{2}, /.test(date)) return date + " · " + method;
  return stored || date;
}

function renderOrders() {
  const orders = getOrders();
  root.innerHTML =
    headerHtml() +
    '<div class="pos-page"><h1>Orders to pack</h1>' +
    (orders.length
      ? '<div class="orders-grid">' +
        orders
          .map((o) => {
            const items = o.summary.lines
              .map((l) => escapeHtml(l.name + " · " + stockCountLabel(l.qty, l.unit)))
              .join("<br>");
            const status = o.status === "packed" ? "Packed" : o.status === "fulfilled" ? "Done" : "New";
            const dayLabel = orderWhenLabel(o);
            return (
              '<article class="order-card">' +
              "<h2>No. " +
              escapeHtml(o.number) +
              ' <span class="order-status">' +
              (status === "New" ? "" : "✓ ") +
              escapeHtml(status) +
              "</span></h2>" +
              "<p>" +
              escapeHtml(o.customer.first + " " + o.customer.last) +
              " · " +
              escapeHtml(o.customer.phone || "") +
              "</p>" +
              "<p>" +
              escapeHtml(dayLabel) +
              "</p>" +
              (o.customer.address ? "<p>Address: " + escapeHtml(o.customer.address) + "</p>" : "") +
              (o.notes ? "<p>Note: " + escapeHtml(o.notes) + "</p>" : "") +
              "<p>" +
              items +
              "</p>" +
              "<p>Total " +
              money(o.summary.total) +
              "</p>" +
              '<div class="cart-actions"><button class="btn btn--secondary" data-status="' +
              o.id +
              '" data-to="packed">Packed</button>' +
              '<button class="btn btn--secondary" data-status="' +
              o.id +
              '" data-to="fulfilled">Done</button></div></article>'
            );
          })
          .join("") +
        "</div>"
      : "<p>No online orders in this browser yet.</p>") +
    "</div>";
  root.querySelectorAll("[data-status]").forEach((btn) => {
    btn.onclick = () => {
      updateOrderStatus(btn.dataset.status, btn.dataset.to);
      render();
    };
  });
  bindTabs();
}

function renderInventory() {
  const inv = getInventory();
  const rows = Object.keys(inv)
    .map((id) => {
      const p = getProduct(id);
      if (!p) return "";
      return (
        "<tr><td>" +
        escapeHtml(p.name) +
        "<br><span class=\"stock-note\">" +
        escapeHtml(p.unit) +
        "</span></td><td>" +
        escapeHtml(stockCountLabel(inv[id], p.unit)) +
        '</td><td><label class="sr-only" for="stock-' +
        id +
        '">Set stock for ' +
        escapeHtml(p.name) +
        '</label><input class="input" id="stock-' +
        id +
        '" data-stock="' +
        id +
        '" type="number" min="0" step="0.1" value="' +
        inv[id] +
        '"></td></tr>'
      );
    })
    .join("");
  root.innerHTML =
    headerHtml() +
    '<div class="pos-page inventory-page"><h1>Shared inventory</h1>' +
    "<p>Counts are shared with the storefront in this browser.</p>" +
    '<div class="field inventory-tax"><label for="tax-rate">Sales tax (%)</label><input class="input" id="tax-rate" type="number" min="0" max="20" step="any" value="' +
    taxPercentLabel(getSettings().taxRate) +
    '"><p class="field-error" id="tax-error" role="alert"></p></div>' +
    '<p class="inventory-status" id="inventory-status" role="status"></p>' +
    '<table class="ledger-table"><thead><tr><th>Item</th><th>On hand</th><th>Set</th></tr></thead><tbody>' +
    rows +
    "</tbody></table>" +
    '<p><button class="btn btn--secondary" id="reset-inv" type="button">Reset demo stock</button></p></div>';
  document.getElementById("tax-rate").oninput = (e) => {
    const raw = String(e.target.value).trim();
    const entered = raw === "" ? 0 : Number(raw);
    if (Number.isFinite(entered) && entered >= 0 && entered <= 20) {
      setError(document.getElementById("tax-error"), "");
    }
  };
  document.getElementById("tax-rate").onchange = (e) => {
    const status = document.getElementById("inventory-status");
    const error = document.getElementById("tax-error");
    const raw = String(e.target.value).trim();
    const entered = raw === "" ? 0 : Number(raw);
    if (!Number.isFinite(entered)) {
      setError(error, "Enter a tax rate from 0 to 20.");
      if (status) status.textContent = "";
      e.target.value = taxPercentLabel(getSettings().taxRate);
      return;
    }
    const clamped = Math.min(20, Math.max(0, entered));
    e.target.value = taxPercentLabel(clamped / 100);
    saveSettings({ taxRate: clamped / 100 });
    if (clamped !== entered) {
      setError(error, "Tax rate must be from 0 to 20. Saved " + taxPercentLabel(clamped / 100) + "%.");
      if (status) status.textContent = "";
      return;
    }
    setError(error, "");
    if (status) status.textContent = "✓ Saved. Tax rate written down.";
  };
  root.querySelectorAll("[data-stock]").forEach((input) => {
    input.onchange = () => setStock(input.dataset.stock, input.value);
  });
  document.getElementById("reset-inv").onclick = () => {
    resetInventory();
    render();
  };
  bindTabs();
}

function renderEod() {
  const eod = endOfDaySummary(todayISO());
  const catRows = ["dairy", "eggs", "meat", "hive", "market"]
    .map((key) => {
      const amount = Object.keys(eod.byCategory).reduce((sum, cat) => {
        const visual = cat === "dairy" || cat === "eggs" || cat === "meat" || cat === "hive" ? cat : "market";
        return visual === key ? sum + eod.byCategory[cat] : sum;
      }, 0);
      return (
        "<tr><td>" +
        escapeHtml(VISUAL[key].label) +
        '</td><td class="numeric">' +
        money(amount) +
        "</td></tr>"
      );
    })
    .join("");
  const tenderRows = ["cash", "card", "venmo", "other"]
    .map(
      (t) =>
        "<tr><td>" +
        t.charAt(0).toUpperCase() +
        t.slice(1) +
        '</td><td class="numeric">' +
        money(eod.byTender[t] || 0) +
        "</td></tr>"
    )
    .join("");
  const itemRows = eod.items
    .map(
      (item) =>
        "<tr><td>" +
        escapeHtml(item.name) +
        '<small class="eod-qty">' +
        escapeHtml(qtyLabel(item.qty, item.unit)) +
        "</small></td>" +
        '<td class="numeric eod-qty-col">' +
        escapeHtml(qtyLabel(item.qty, item.unit)) +
        '</td><td class="numeric">' +
        money(item.amount) +
        "</td></tr>"
    )
    .join("");
  const markup =
    '<section class="ledger-page day-summary" id="eod-screen">' +
    '<span class="coffee coffee--eod" aria-hidden="true"></span>' +
    '<div class="eod-head">' +
    '<p class="eyebrow">Milk Marks</p>' +
    '<h1 class="eod-title">Daily ledger</h1>' +
    '<p class="num">Business date ' +
        formatDate(eod.date) +
    " · Booth 01 · Cashier demo</p></div>" +
    '<div class="eod-stats"><div class="eod-stat"><span>Tickets</span><strong>' +
    eod.tickets +
    '</strong></div><div class="eod-stat"><span>Gross</span><strong>' +
    money(eod.gross) +
    "</strong></div></div>" +
    '<p class="eod-note">Booth tickets only. Online orders today, not in this booth tally: ' +
    eod.onlineOrders +
    "</p>" +
    "<h2>Sales entries</h2>" +
    '<table class="ledger-table eod-items"><colgroup><col><col><col></colgroup><thead><tr><th>Item</th><th class="numeric">Qty</th><th class="numeric">Amount</th></tr></thead><tbody>' +
    (itemRows || "<tr><td colspan=3>No booth sales yet today.</td></tr>") +
    "</tbody></table>" +
    "<h2>Tally by category</h2>" +
    '<table class="ledger-table"><thead><tr><th>Category</th><th class="numeric">Sales amount</th></tr></thead><tbody>' +
    catRows +
    "</tbody></table>" +
    "<h2>Tally by payment type</h2>" +
    '<table class="ledger-table"><thead><tr><th>Payment type</th><th class="numeric">Amount collected</th></tr></thead><tbody>' +
    tenderRows +
    "</tbody></table>" +
    "<h2>Reconciliation</h2>" +
    '<dl class="totals">' +
    "<div><dt>Category sales</dt><dd>" +
    money(eod.categorySales) +
    "</dd></div>" +
    "<div><dt>Discounts</dt><dd>" +
    (eod.discounts ? "-" + money(eod.discounts) : money(0)) +
    "</dd></div>" +
    "<div><dt>Tax</dt><dd>" +
    money(eod.tax) +
    "</dd></div>" +
    "<div><dt>Bottle deposits</dt><dd>" +
    money(eod.deposits) +
    "</dd></div>" +
    "<div><dt>Bottle credits</dt><dd>" +
    (eod.bottleCredit ? "-" + money(eod.bottleCredit) : money(0)) +
    "</dd></div>" +
    '<div class="grand"><dt>Gross collected</dt><dd>' +
    money(eod.gross) +
    "</dd></div></dl>" +
    '<div class="signature">Cashier signature</div>' +
    '<div class="signature">Reviewer signature</div></section>';
  root.innerHTML =
    headerHtml() +
    '<div class="pos-page">' +
    markup +
    '<p class="no-print eod-print"><button class="btn" id="print-eod" type="button">Print ledger page</button></p></div>';
  printRoot.innerHTML = markup.replace('id="eod-screen"', 'id="eod-page"');
  printRoot.classList.add("day-summary");
  document.getElementById("print-eod").onclick = () => printDocument("day");
  bindTabs();
}

function bindTabs() {
  root.querySelectorAll("[data-view]").forEach((btn) => {
    btn.onclick = () => {
      state.view = btn.dataset.view;
      render();
    };
  });
  const settingsBtn = document.getElementById("settings-btn");
  if (settingsBtn) {
    settingsBtn.onclick = openSettings;
  }
  const settingsPhone = document.getElementById("settings-btn-phone");
  if (settingsPhone) {
    settingsPhone.onclick = openSettings;
  }
  root.querySelectorAll("[data-weigh]").forEach((btn) => {
    btn.onclick = () => openWeightModal(getProduct(btn.dataset.weigh), lineQty(btn.dataset.weigh));
  });
  revealActiveTab();
}

function revealActiveTab() {
  const tabs = root.querySelector(".pos-tabs");
  const activeTab = root.querySelector('.pos-tabs [aria-pressed="true"]');
  if (!tabs || !activeTab) return;
  const left = activeTab.offsetLeft;
  const right = left + activeTab.offsetWidth;
  if (left < tabs.scrollLeft) tabs.scrollLeft = Math.max(0, left - 8);
  else if (right > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = right - tabs.clientWidth + 8;
}

function render() {
  if (state.view === "register") renderRegister();
  else if (state.view === "receipt") renderReceipt();
  else if (state.view === "orders") renderOrders();
  else if (state.view === "inventory") renderInventory();
  else if (state.view === "eod") renderEod();
  revealActiveTab();
  bindPosScrollCues();
}

window.addEventListener("storage", () => {
  if (modalRoot.innerHTML) return;
  if (state.view === "register" || state.view === "inventory" || state.view === "orders") render();
});
document.querySelector(".skip-link").addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById("pos-main").focus();
});
restoreTicket();
render();
armPosWashes();
