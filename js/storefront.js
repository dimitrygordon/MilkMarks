import {
  CATEGORIES,
  FRESH_BOARD,
  FRESH_BOARD_NOTE,
  SHOP,
  getCategory,
  getProduct,
  hasRawMilk,
  milkVariants,
  searchProducts,
  upcomingPickupDays,
  visualCategory,
} from "./catalog.js";
import {
  COPY,
  aboutParagraph,
  aboutParagraphs,
  confirmBody,
  confirmSmallLine,
  deliveryExplainer,
  depositCartLine,
  depositExplainer,
  enteredLedgerFooter,
  lowStockLine,
  pickupExplainer,
  rawMilkNotice,
} from "./copy.js";
import { SPRITE, VISUAL, iconSvg, productLabel, visualMeta } from "./art.js";
import { armStorefrontDecor, tapeMarkup, varyAdjacentTapes, washStyle, watchCardWashes } from "./v2.js";
import { escapeHtml, formatDate, formatDayDate, formatQty, money, qtyLabel, setError, stockCountLabel, todayISO } from "./format.js";
import { getPaymentProvider } from "./payments.js";
import { openDialog } from "./a11y.js";
import {
  addToCart,
  cartCount,
  getCart,
  getOrder,
  getOrders,
  getStock,
  placeOnlineOrder,
  setBottlesReturned,
  setCartQty,
  summarizeCart,
} from "./store.js";

const main = document.getElementById("main");
const cartRoot = document.getElementById("cart-root");
const toastEl = document.getElementById("toast");
const liveEl = document.getElementById("live");

document.getElementById("sprite-root").innerHTML = SPRITE;
function syncDemoBanner() {
  document.getElementById("demo-banner").textContent =
    window.matchMedia("(max-width: 599px)").matches
      ? "Demo farm · Sample prices and dates"
      : "Demo farm. Prices, days, times, and places are sample data.";
}
syncDemoBanner();
window.matchMedia("(max-width: 599px)").addEventListener("change", syncDemoBanner);

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove("hidden");
  liveEl.textContent = msg;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toastEl.classList.add("hidden"), 2400);
}

function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  if (hash === "main") return { hash: "/", parts: [] };
  return { hash, parts: hash.split("/").filter(Boolean) };
}

function stockNote(product) {
  const stock = getStock(product.id);
  if (stock <= 0) return COPY.soldOut;
  if (stock <= 4) return lowStockLine(stock, product.soldByWeight ? "lb" : stockCountLabel(stock, product.unit).replace(/^[0-9.]+ /, ""));
  return "On the shelf: " + stockCountLabel(stock, product.soldByWeight ? "lb" : product.unit);
}

function rawMilkBlock(compact) {
  if (compact) {
    return (
      '<aside class="notice notice--compact" role="note"><span class="notice-icon" aria-hidden="true">i</span><p>Raw milk is not pasteurized. Keep it cold at 40°F or below. Rules vary by state.</p></aside>'
    );
  }
  return (
    '<aside class="notice" role="note"><strong>' +
    COPY.rawMilkTitle +
    "</strong><p>" +
    escapeHtml(rawMilkNotice(SHOP)) +
    "</p></aside>"
  );
}

function formatStockLeft(stock) {
  const n = Number(stock) || 0;
  return (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100)) + " left";
}

function dayLabel(day) {
  if (!day) return "";
  if (day.date) return formatDayDate(day.date);
  return day.label || "";
}

function fulfillmentMethodLabel(method) {
  if (method === "market") return "Farmers market pickup";
  if (method === "delivery") return "Local delivery";
  if (method === "pickup") return "Farm stand pickup";
  return "";
}

function orderDateLabel(order) {
  const stored = order && order.pickupDay;
  if (order && order.pickupDate) return formatDayDate(order.pickupDate);
  if (stored && /^[A-Z][a-z]{2}, /.test(stored)) return stored;
  return stored || "";
}

function orderDayLabel(order) {
  const stored = order && order.pickupDay;
  const date = orderDateLabel(order);
  const method = fulfillmentMethodLabel(order && order.fulfillment);
  if (date && method && /^[A-Z][a-z]{2}, /.test(date)) return date + " · " + method;
  return stored || date;
}

function filterChips(active) {
  const items = [{ id: "all", label: "All" }].concat(
    CATEGORIES.map((c) => ({ id: c.id, label: c.name }))
  );
  return (
    '<div class="category-scroll" role="group" aria-label="Filter categories">' +
    items
      .map(
        (item) =>
          '<button class="chip" type="button" data-cat="' +
          item.id +
          '" aria-pressed="' +
          (active === item.id ? "true" : "false") +
          '">' +
          escapeHtml(item.label) +
          "</button>"
      )
      .join("") +
    "</div>"
  );
}

function productCard(product) {
  const stock = getStock(product.id);
  const soldOut = stock <= 0;
  return (
    '<article class="product-card" data-category="' +
    visualCategory(product) +
    '" data-stock="' +
    (soldOut ? "sold-out" : "ok") +
    '">' +
    productLabel(product, washStyle(visualCategory(product), product.id)) +
    '<div class="product-info">' +
    '<div class="stamp-row">' +
    (soldOut
      ? '<span class="stamp stamp--sold-out">SOLD OUT</span>'
      : product.rawMilk
        ? '<span class="stamp stamp--raw">RAW</span>'
        : product.fresh
          ? '<span class="stamp stamp--fresh">Fresh</span>'
          : "") +
    "</div>" +
    '<h3><a href="#/item/' +
    product.id +
    '">' +
    escapeHtml(product.name) +
    "</a></h3>" +
    '<p class="product-unit">' +
    escapeHtml(product.unit) +
    "</p>" +
    '<p class="stock-note' +
    (stock > 0 && stock <= 4 ? " low-stock" : "") +
    '">' +
    escapeHtml(stockNote(product)) +
    "</p>" +
    '<div class="product-bottom"><span class="price">' +
    money(product.price) +
    (product.soldByWeight ? " / lb" : "") +
    "</span>" +
    (soldOut
      ? '<button class="btn btn--secondary" type="button" disabled>Sold out</button>'
      : '<button class="btn btn--secondary" type="button" data-add="' +
        product.id +
        '" aria-label="Add to order ' +
        escapeHtml(product.name) +
        '">Add to order</button>') +
    "</div></div>" +
    tapeMarkup(product.id) +
    "</article>"
  );
}

function bindAdds(root) {
  root.querySelectorAll("[data-add]").forEach((btn) => {
    btn.addEventListener("click", () => {
      addToCart(btn.dataset.add, 1);
      updateCartCount();
      toast("Entered on your tab.");
    });
  });
}

function bindFilters(active, term) {
  main.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.cat;
      location.hash = id === "all" ? "#/ledger" : "#/ledger/" + id;
    });
  });
  bindScrollCues();
  const search = document.getElementById("shop-search");
  if (search) {
    search.addEventListener("input", () => {
      const next = search.value;
      const path = active === "all" ? "#/ledger" : "#/ledger/" + active;
      history.replaceState(null, "", path + (next ? "?q=" + encodeURIComponent(next) : ""));
      renderLedger(active, next);
      const box = document.getElementById("shop-search");
      box.focus();
      box.setSelectionRange(next.length, next.length);
    });
  }
}

function featuredMilk() {
  const product = getProduct("raw-milk-half");
  const stock = getStock(product.id);
  return (
    '<section class="featured" aria-label="Featured raw milk">' +
    '<span class="tape tape--featured" aria-hidden="true"></span>' +
    "<div><h2>" +
    escapeHtml(product.name) +
    ' <span class="stamp stamp--raw">RAW</span></h2>' +
    '<div class="meta">' +
    escapeHtml(product.unit) +
    " · Glass bottle · " +
    escapeHtml(stockNote(product)) +
    "</div></div>" +
    '<div class="buy"><span class="price">' +
    money(product.price) +
    "</span>" +
        (stock > 0
      ? '<button class="btn" type="button" data-add="' +
        product.id +
        '" aria-label="Add to order raw whole milk">Add to order</button>'
      : '<button class="btn" type="button" disabled>Sold out</button>') +
    "</div></section>"
  );
}

function placeHeroTape() {
  const hero = document.querySelector(".hero");
  const art = document.querySelector(".hero-art");
  const tape = document.querySelector(".tape--hero");
  if (!hero || !art || !tape) return;
  if (!window.matchMedia("(min-width: 768px)").matches) {
    tape.style.left = "";
    tape.style.top = "";
    tape.style.right = "";
    return;
  }
  const heroBox = hero.getBoundingClientRect();
  const artBox = art.getBoundingClientRect();
  tape.style.left = Math.round(artBox.left - heroBox.left - 14) + "px";
  tape.style.top = Math.round(artBox.top - heroBox.top - 14) + "px";
  tape.style.right = "auto";
}

let heroTapeObserver = null;
function watchHeroTape() {
  if (heroTapeObserver) heroTapeObserver.disconnect();
  const hero = document.querySelector(".hero");
  const art = document.querySelector(".hero-art");
  if (!hero || !art || !window.ResizeObserver) return;
  heroTapeObserver = new ResizeObserver(() => placeHeroTape());
  heroTapeObserver.observe(hero);
  heroTapeObserver.observe(art);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placeHeroTape());
}

function freshBoardHtml(asPage) {
  const rows = FRESH_BOARD.map(
    (row) => {
      const low = row.status === "4 left";
      return (
        '<div class="fresh-row"><span>' +
        escapeHtml(row.item) +
        '</span><span class="fresh-leader" aria-hidden="true"></span><span' +
        (low ? ' class="low-stock"' : "") +
        ">" +
        escapeHtml(low ? "! Low stock · 4 left" : row.status) +
        "</span></div>"
      );
    }
  ).join("");
  return (
    '<section class="ledger-page fresh-board" aria-label="Fresh this week">' +
    (asPage ? '<span class="coffee coffee--fresh" aria-hidden="true"></span>' : "") +
    (asPage ? "<h1>" : "<h2>") +
    COPY.freshTitle +
    (asPage ? "</h1>" : "</h2>") +
    '<p class="sample-label">Sample board</p>' +
    '<div class="fresh-row fresh-row--head"><strong>Week of Dec 28, 2026</strong><span class="fresh-leader" aria-hidden="true"></span><strong>On hand</strong></div>' +
    rows +
    '<div class="board-note">' +
    '<span class="board-tape board-tape--a" aria-hidden="true"></span>' +
    '<span class="board-tape board-tape--b" aria-hidden="true"></span>' +
    '<p class="deckle-bottom">NOTE: ' +
    escapeHtml(FRESH_BOARD_NOTE) +
    "</p></div>" +
    "<p>" +
    COPY.freshBoardFooterPrefix +
    " " +
    escapeHtml(SHOP.boardUpdatedDay) +
    " " +
    COPY.freshBoardFooterSuffix +
    "</p></section>"
  );
}

function renderHome() {
  const goods = searchProducts("", "all").slice(0, 8);
  main.innerHTML =
    '<section class="hero">' +
    '<div class="hero-main">' +
    '<div class="eyebrow">From the farm ledger</div>' +
    "<h1>Fresh off the farm<br><em>and on the books.</em></h1>" +
    "<p>" +
    (window.matchMedia("(max-width: 599px)").matches ? COPY.heroSubheadPhone : COPY.heroSubhead) +
    "</p>" +
    "</div>" +
    '<div class="hero-art deckle-bottom" aria-hidden="true"><div class="top">MILK MARKS DAIRY</div>' +
    iconSvg("#milk", "") +
    '<div class="bottom">Whole Milk</div></div>' +
    '<span class="tape tape--hero" aria-hidden="true"></span>' +
    '<div class="hero-actions"><a class="btn" href="#/ledger">' +
    COPY.heroPrimary +
    " " +
    iconSvg("#arrow") +
    "</a>" +
    '<a class="btn btn--secondary" href="#/fresh">' +
    COPY.heroSecondary +
    "</a></div>" +
    "</section>" +
    featuredMilk() +
    rawMilkBlock(true) +
    '<div class="section-head" id="shop"><h2>This week\'s goods</h2><a href="#/ledger">View all</a><span class="coffee coffee--home" aria-hidden="true"></span></div>' +
    filterChips("all") +
    '<section class="product-grid" style="margin-top:6px">' +
    goods.map(productCard).join("") +
    "</section>" +
    freshBoardHtml() +
    '<p class="stock-note" style="text-align:center;margin-top:1rem">Demo catalog. Prices are sample data.</p>';
  bindAdds(main);
  bindFilters("all", "");
  placeHeroTape();
}

function renderLedger(categoryId, term) {
  const cat = categoryId || "all";
  const q = term || "";
  const products = searchProducts(q, cat);
  const stall = getCategory(cat);
  main.innerHTML =
    '<p class="breadcrumb"><a class="text-link home-link" href="#/">Home</a></p>' +
    '<div class="section-head"><h1>' +
    (stall ? escapeHtml(stall.name) : "The shop") +
    "</h1></div>" +
    (stall ? "<p>" + escapeHtml(stall.blurb) + "</p>" : "") +
    (cat === "dairy" || cat === "shares" || cat === "all" ? rawMilkBlock(true) : "") +
    '<div class="field"><label for="shop-search">Search products</label>' +
    '<input class="input" id="shop-search" type="search" placeholder="Milk, eggs, honey" value="' +
    escapeHtml(q) +
    '"></div>' +
    filterChips(cat) +
    (products.length
      ? '<section class="product-grid">' + products.map(productCard).join("") + "</section>"
      : "<p>No entries match that search.</p>");
  bindAdds(main);
  bindFilters(cat, q);
}

function milkSizePicker(product) {
  if (!product.rawMilk || product.id === "milk-share-box") return "";
  const sizes = milkVariants();
  if (!sizes.some((item) => item.id === product.id)) return "";
  return (
    '<div class="size-picker" role="group" aria-label="Milk size">' +
    sizes
      .map((item) => {
        const current = item.id === product.id;
        const stock = getStock(item.id);
        return (
          '<a class="chip' +
          (stock <= 0 ? " chip--soldout" : "") +
          '" href="#/item/' +
          item.id +
          '"' +
          (current ? ' aria-current="true" aria-selected="true"' : "") +
          "><span>" +
          escapeHtml(item.unit.charAt(0).toUpperCase() + item.unit.slice(1)) +
          "</span><span>" +
          money(item.price) +
          "</span><span>" +
          (stock <= 0 ? "! Sold out" : escapeHtml(formatStockLeft(stock))) +
          "</span></a>"
        );
      })
      .join("") +
    "</div>"
  );
}

function renderProduct(id) {
  const product = getProduct(id);
  if (!product) {
    renderNotFound();
    return;
  }
  const stock = getStock(product.id);
  const step = product.soldByWeight ? 0.5 : 1;
  main.innerHTML =
    '<p><a class="back-link" href="#/ledger">Back to the shop</a></p>' +
    '<article class="product-detail" data-category="' +
    visualCategory(product) +
    '">' +
    productLabel(product, washStyle(visualCategory(product), product.id)) +
    "<div>" +
    '<p class="eyebrow product-kicker">' +
    visualMeta(product).label +
    " · " +
    visualMeta(product).num +
    "</p>" +
    "<h1>" +
    escapeHtml(product.name) +
    "</h1>" +
    (product.rawMilk ? '<p><span class="stamp stamp--raw">RAW</span></p>' : "") +
    '<p class="price">' +
    money(product.price) +
    (product.soldByWeight ? " / lb" : "") +
    " · " +
    escapeHtml(product.unit) +
    "</p>" +
    milkSizePicker(product) +
    '<p class="stock-note' +
    (stock > 0 && stock <= 4 ? " low-stock" : "") +
    '">' +
    escapeHtml(stockNote(product)) +
    "</p>" +
    (stock > 0
      ? '<div class="detail-actions"><div class="stepper" role="group" aria-label="Quantity of ' +
        escapeHtml(product.name) +
        '"><button type="button" id="qty-dec" aria-label="Decrease quantity of ' +
        escapeHtml(product.name) +
        '">−</button><input id="qty" inputmode="decimal" value="' +
        step +
        '" aria-label="Quantity"><button type="button" id="qty-inc" aria-label="Increase quantity of ' +
        escapeHtml(product.name) +
        '">+</button></div>' +
        '<button class="btn btn--block" id="add" type="button">' +
        COPY.addToOrder +
        "</button></div>"
      : '<div class="detail-actions"><button class="btn" type="button" disabled>Sold out</button></div>') +
    "<p>" +
    escapeHtml(product.description) +
    "</p>" +
    (product.glassBottle ? "<p>" + escapeHtml(depositCartLine(SHOP)) + "</p>" : "") +
    (product.rawMilk ? rawMilkBlock() : "") +
    "</div></article>";

  const qty = document.getElementById("qty");
  if (qty) {
    document.getElementById("qty-dec").onclick = () => {
      qty.value = String(Math.max(step, Number(qty.value) - step));
    };
    document.getElementById("qty-inc").onclick = () => {
      qty.value = String(Math.min(stock, Number(qty.value) + step));
    };
    document.getElementById("add").onclick = () => {
      addToCart(product.id, Number(qty.value) || step);
      updateCartCount();
      toast("Entered on your tab.");
      openCart();
    };
  }
}

function stepperHtml(line) {
  const product = getProduct(line.id);
  return (
    '<div class="stepper" role="group" aria-label="Quantity of ' +
    escapeHtml(product.name) +
    '"><button type="button" data-qty="' +
    line.id +
    '" data-delta="-1" aria-label="Decrease quantity of ' +
    escapeHtml(product.name) +
    '">-</button><output>' +
    line.qty +
    '</output><button type="button" data-qty="' +
    line.id +
    '" data-delta="1" aria-label="Increase quantity of ' +
    escapeHtml(product.name) +
    '">+</button></div>'
  );
}

function cartTable(summary, editable) {
  if (!summary.lines.length) return "<p>" + COPY.emptyCart + "</p>";
  return (
    '<table class="ledger-table cart-lines"><thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col" class="numeric">Amount</th></tr></thead><tbody>' +
    summary.lines
      .map(
        (line) =>
          "<tr><td>" +
          escapeHtml(line.name) +
          "<br><span class=\"stock-note\">" +
          escapeHtml(line.unit) +
          "</span></td><td>" +
          (editable ? stepperHtml(line) : line.qty) +
          '</td><td class="numeric amount">' +
          money(line.amount) +
          "</td></tr>"
      )
      .join("") +
    "</tbody></table>"
  );
}

function totalsHtml(summary) {
  return (
    '<dl class="totals">' +
    "<div><dt>Subtotal</dt><dd>" +
    money(summary.subtotal) +
    "</dd></div>" +
    (summary.deposit ? "<div><dt>Bottle deposits</dt><dd>" + money(summary.deposit) + "</dd></div>" : "") +
    (summary.bottleCredit
      ? "<div><dt>Bottle return credit</dt><dd>-" + money(summary.bottleCredit) + "</dd></div>"
      : "") +
    (summary.deliveryFee ? "<div><dt>Delivery</dt><dd>" + money(summary.deliveryFee) + "</dd></div>" : "") +
    "<div><dt>Tax</dt><dd>" +
    money(summary.tax) +
    "</dd></div>" +
    '<div class="grand"><dt>Total</dt><dd>' +
    money(summary.total) +
    "</dd></div></dl>"
  );
}

function openCart() {
  if (cartCleanup) {
    cartCleanup();
    cartCleanup = null;
  }
  const cart = getCart();
  const summary = summarizeCart(cart);
  cartRoot.innerHTML =
    '<div class="cart-drawer" id="cart-drawer">' +
    '<div class="cart-backdrop" data-close="1"></div>' +
    '<aside class="cart-panel" role="dialog" aria-modal="true" aria-labelledby="cart-title" id="cart-dialog">' +
    '<div class="cart-head"><h2 id="cart-title">' +
    COPY.cartTitle +
    '</h2><button class="btn btn--secondary" type="button" data-close="1">Close</button></div>' +
    cartTable(summary, true) +
    (summary.lines.length
      ? '<div class="field"><label for="bottles-back">Bottles returned</label><input class="input" id="bottles-back" type="number" min="0" value="' +
        (cart.bottlesReturned || 0) +
        '"></div><p class="stock-note">' +
        escapeHtml(depositCartLine(SHOP)) +
        "</p>" +
        totalsHtml(summary) +
        (hasRawMilk(summary.lines) ? rawMilkBlock() : "") +
        '<p><a class="btn btn--block" href="#/settle">' +
        COPY.checkoutButton +
        "</a></p>"
      : "") +
    "</aside></div>";

  cartRoot.querySelectorAll("[data-close]").forEach((el) => el.addEventListener("click", closeCart));
  cartRoot.querySelectorAll("[data-qty]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const line = getCart().lines.find((l) => l.id === btn.dataset.qty);
      const step = getProduct(btn.dataset.qty).soldByWeight ? 0.5 : 1;
      setCartQty(btn.dataset.qty, (line ? line.qty : 0) + Number(btn.dataset.delta) * step);
      updateCartCount();
      openCart();
    });
  });
  const bottles = document.getElementById("bottles-back");
  if (bottles) {
    bottles.addEventListener("change", () => {
      setBottlesReturned(bottles.value);
      openCart();
    });
  }
  const dialog = document.getElementById("cart-dialog");
  if (dialog) cartCleanup = openDialog(dialog, closeCart);
}

function closeCart() {
  const wasOpen = !!document.getElementById("cart-dialog");
  if (cartCleanup) {
    cartCleanup();
    cartCleanup = null;
  }
  cartRoot.innerHTML = "";
  if (wasOpen) {
    const trigger = document.getElementById("btn-cart");
    if (trigger) trigger.focus();
  }
}

function updateCartCount() {
  const n = cartCount(getCart());
  document.getElementById("cart-count").textContent = String(n);
  document.getElementById("btn-cart").setAttribute("aria-label", "Your tab, " + n + " items");
}

function bindCheckoutSummaryQty() {
  const summaryHost = document.getElementById("checkout-summary");
  const form = document.getElementById("checkout-form");
  if (!summaryHost || !form) return;
  summaryHost.querySelectorAll("[data-qty]").forEach((btn) => {
    btn.addEventListener("click", () => {
      captureCheckoutDraft();
      const line = getCart().lines.find((l) => l.id === btn.dataset.qty);
      const step = getProduct(btn.dataset.qty).soldByWeight ? 0.5 : 1;
      setCartQty(btn.dataset.qty, (line ? line.qty : 0) + Number(btn.dataset.delta) * step);
      updateCartCount();
      if (!getCart().lines.length) {
        renderCheckout();
        return;
      }
      const fee = deliveryFeeFor(form.method.value, summarizeCart(getCart()).subtotal);
      const summary = summarizeCart(getCart(), { deliveryFee: fee });
      summaryHost.innerHTML = cartTable(summary, true) + totalsHtml(summary);
      bindCheckoutSummaryQty();
    });
  });
}

function deliveryFeeFor(method, subtotal) {
  if (method !== "delivery") return 0;
  return subtotal >= SHOP.deliveryFreeOver ? 0 : SHOP.deliveryFee;
}

let checkoutBusy = false;
let cartCleanup = null;
const emptyCheckoutDraft = {
  method: "pickup",
  day: "",
  first: "",
  last: "",
  phone: "",
  email: "",
  street: "",
  city: "",
  state: "",
  zip: "",
  driverNote: "",
  pay: "pickup",
  decline: false,
};
let checkoutDraft = { ...emptyCheckoutDraft };

function captureCheckoutDraft() {
  const form = document.getElementById("checkout-form");
  if (!form) return;
  checkoutDraft = {
    method: form.method.value,
    day: form.day.value,
    first: form.first.value,
    last: form.last.value,
    phone: form.phone.value,
    email: form.email.value,
    street: form.street ? form.street.value : "",
    city: form.city ? form.city.value : "",
    state: form.state ? form.state.value : "",
    zip: form.zip ? form.zip.value : "",
    driverNote: form.driverNote ? form.driverNote.value : "",
    pay: form.pay.value,
    decline: form.decline.checked,
  };
}

function restoreCheckoutDraft(form) {
  if (checkoutDraft.method) form.method.value = checkoutDraft.method;
  form.first.value = checkoutDraft.first || "";
  form.last.value = checkoutDraft.last || "";
  form.phone.value = checkoutDraft.phone || "";
  form.email.value = checkoutDraft.email || "";
  if (form.street) form.street.value = checkoutDraft.street || "";
  if (form.city) form.city.value = checkoutDraft.city || "";
  if (form.state) form.state.value = checkoutDraft.state || "";
  if (form.zip) form.zip.value = checkoutDraft.zip || "";
  if (form.driverNote) form.driverNote.value = checkoutDraft.driverNote || "";
  if (checkoutDraft.pay) form.pay.value = checkoutDraft.pay;
  form.decline.checked = !!checkoutDraft.decline;
}

function renderCheckout() {
  const cart = getCart();
  const base = summarizeCart(cart);
  if (!base.lines.length) {
    main.innerHTML = "<h1>" + COPY.checkoutButton + "</h1><p>" + COPY.emptyCart + "</p>";
    return;
  }
  main.innerHTML =
    '<p class="eyebrow">Enter your order</p><h1>' +
    COPY.checkoutButton +
    "</h1>" +
    '<div class="checkout-grid"><form class="sheet-block" id="checkout-form">' +
    "<h2>Pickup or delivery</h2>" +
    '<label class="choice"><input type="radio" name="method" value="pickup" checked><span class="choice-copy"><strong>Farm stand pickup</strong><small>Wednesday or Saturday, 8am to 1pm</small></span><span class="selected-mark">✓ Selected</span></label>' +
    '<label class="choice"><input type="radio" name="method" value="market"><span class="choice-copy"><strong>Farmers market pickup</strong><small>Check off your name on the clipboard</small></span><span class="selected-mark">✓ Selected</span></label>' +
    '<label class="choice"><input type="radio" name="method" value="delivery"><span class="choice-copy"><strong>Local delivery</strong><small>Thursday route through Willow Creek</small></span><span class="selected-mark">✓ Selected</span></label>' +
    '<div class="field"><label for="day-select">Day</label><select class="input" name="day" id="day-select"></select></div>' +
    '<div class="name-row"><div class="field"><label for="first">First name</label><input class="input" id="first" name="first" required autocomplete="given-name"></div>' +
    '<div class="field"><label for="last">Last name</label><input class="input" id="last" name="last" required autocomplete="family-name"></div></div>' +
    '<div class="field"><label for="phone">Phone</label><input class="input" id="phone" name="phone" required autocomplete="tel"></div>' +
    '<div class="field"><label for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email"></div>' +
    '<div id="address-field">' +
    '<div class="field"><label for="street">Street address</label><input class="input" id="street" name="street" autocomplete="street-address"></div>' +
    '<div class="name-row"><div class="field"><label for="city">City</label><input class="input" id="city" name="city" autocomplete="address-level2"></div>' +
    '<div class="field"><label for="state">State</label><input class="input" id="state" name="state" autocomplete="address-level1"></div></div>' +
    '<div class="field"><label for="zip">ZIP</label><input class="input" id="zip" name="zip" inputmode="numeric" autocomplete="postal-code"></div>' +
    "</div>" +
    '<div class="field" id="note-field"><label for="driver-note">Note for the driver (optional)</label><textarea class="input" id="driver-note" name="driverNote" rows="2"></textarea></div>' +
    "<h2>How you'll pay</h2>" +
    "<p>This is a demo. Nobody gets charged.</p>" +
    '<label class="choice"><input type="radio" name="pay" value="pickup" checked><span class="choice-copy"><strong id="pay-pickup-label">Pay when you pick up</strong><small>Pay at the stand or to the driver</small></span><span class="selected-mark">✓ Selected</span></label>' +
    '<label class="choice"><input type="radio" name="pay" value="card"><span class="choice-copy"><strong>Demo card</strong><small>Nobody gets charged</small></span><span class="selected-mark">✓ Selected</span></label>' +
    '<label class="choice"><input type="checkbox" name="decline" id="decline"><span class="choice-copy">Try a declined card</span></label>' +
    (hasRawMilk(base.lines) ? rawMilkBlock() : "") +
    '<p class="field-error" id="checkout-error" role="alert"></p>' +
    '<button class="btn btn--block" type="submit">' +
    COPY.checkoutButton +
    "</button></form>" +
    '<aside class="sheet-block"><h2>' +
    COPY.cartTitle +
    '</h2><div id="checkout-summary"></div></aside></div>';

  const form = document.getElementById("checkout-form");
  const daySelect = document.getElementById("day-select");
  checkoutBusy = false;
  restoreCheckoutDraft(form);

  function fillDays() {
    const method = form.method.value;
    const days = upcomingPickupDays(method);
    daySelect.innerHTML = days
      .map((d) => '<option value="' + d.id + '" data-date="' + d.date + '">' + escapeHtml(dayLabel(d)) + "</option>")
      .join("");
    const addressField = document.getElementById("address-field");
    addressField.style.display = method === "delivery" ? "grid" : "none";
    const noteField = document.getElementById("note-field");
    if (noteField) noteField.style.display = method === "delivery" ? "grid" : "none";
    ["street", "city", "state", "zip"].forEach((id) => {
      if (form[id]) form[id].required = method === "delivery";
    });
    daySelect.required = true;
    const payLabel = document.getElementById("pay-pickup-label");
    if (payLabel) payLabel.textContent = method === "delivery" ? "Pay the driver" : "Pay when you pick up";
    document.querySelectorAll(".choice .selected-mark").forEach((el) => {
      const input = el.parentElement.querySelector("input");
      el.hidden = !(input && input.checked);
    });
    if (checkoutDraft.day && [...daySelect.options].some((opt) => opt.value === checkoutDraft.day)) {
      daySelect.value = checkoutDraft.day;
    } else if (daySelect.options.length) {
      daySelect.selectedIndex = 0;
    }
    refreshSummary();
  }

  function bindCheckoutQty() {
    document.querySelectorAll("#checkout-summary [data-qty]").forEach((btn) => {
      btn.addEventListener("click", () => {
        captureCheckoutDraft();
        const line = getCart().lines.find((l) => l.id === btn.dataset.qty);
        const step = getProduct(btn.dataset.qty).soldByWeight ? 0.5 : 1;
        setCartQty(btn.dataset.qty, (line ? line.qty : 0) + Number(btn.dataset.delta) * step);
        updateCartCount();
        if (!getCart().lines.length) renderCheckout();
        else refreshSummary();
      });
    });
  }

  function refreshSummary() {
    const fee = deliveryFeeFor(form.method.value, summarizeCart(getCart()).subtotal);
    const summary = summarizeCart(getCart(), { deliveryFee: fee });
    document.getElementById("checkout-summary").innerHTML = cartTable(summary, true) + totalsHtml(summary);
    bindCheckoutQty();
  }

  form.querySelectorAll('input[name="method"]').forEach((el) => el.addEventListener("change", () => {
    captureCheckoutDraft();
    fillDays();
  }));
  fillDays();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (checkoutBusy) return;
    checkoutBusy = true;
    const submit = form.querySelector('button[type="submit"]');
    if (submit) submit.disabled = true;
    const err = document.getElementById("checkout-error");
    setError(err, "");
    const method = form.method.value;
    const selected = daySelect.selectedOptions[0];
    const shownDate = selected ? selected.getAttribute("data-date") : "";
    if (shownDate && shownDate < todayISO()) {
      setError(err, "That day has passed. Pick a new day.");
      checkoutBusy = false;
      if (submit) submit.disabled = false;
      fillDays();
      daySelect.focus();
      return;
    }
    const chosen = upcomingPickupDays(method).find((d) => d.id === form.day.value && d.date === shownDate);
    if (!form.day.value || !chosen || chosen.date < todayISO()) {
      setError(err, "Choose a pickup or delivery day.");
      checkoutBusy = false;
      if (submit) submit.disabled = false;
      fillDays();
      return;
    }
    if (method === "delivery") {
      const street = form.street.value.trim();
      const city = form.city.value.trim();
      const region = form.state.value.trim();
      const zip = form.zip.value.trim();
      if (!street || !city || !region || !/^\d{5}$/.test(zip)) {
        setError(err, "Enter a street, city, state, and 5-digit ZIP.");
        checkoutBusy = false;
        if (submit) submit.disabled = false;
        return;
      }
    }
    const fee = deliveryFeeFor(method, summarizeCart(getCart()).subtotal);
    const summary = summarizeCart(getCart(), { deliveryFee: fee });
    let payment = { method: "pay_at_pickup", status: "due", demo: true, label: "Payment pending" };

    if (form.pay.value === "card") {
      const provider = getPaymentProvider();
      const intent = await provider.createPaymentIntent({
        amount: summary.total,
        currency: "usd",
        method: "card",
        metadata: { simulateDecline: form.decline.checked, source: "storefront" },
      });
      if (intent.status === "declined") {
        setError(
          err,
          method === "delivery"
            ? "Card declined. Your tab is still here. Try again or pay the driver."
            : "Card declined. Your tab is still here. Try again or pay at pickup."
        );
        checkoutBusy = false;
        if (submit) submit.disabled = false;
        return;
      }
      const captured = await provider.capture(intent.id);
      payment = {
        method: "card",
        status: captured.status,
        demo: true,
        intentId: intent.id,
        label: provider.label,
      };
    }

    try {
      const day = chosen;
      const order = placeOnlineOrder({
        customer: {
          first: form.first.value.trim(),
          last: form.last.value.trim(),
          phone: form.phone.value.trim(),
          email: form.email.value.trim(),
          address:
            method === "delivery"
              ? [form.street.value, form.city.value, form.state.value, form.zip.value]
                  .map((part) => part.trim())
                  .filter(Boolean)
                  .join(", ")
              : "",
        note: form.driverNote ? form.driverNote.value.trim() : "",
        },
        fulfillment: method,
        pickupDay: dayLabel({ date: shownDate }),
        pickupDayId: day.id,
        pickupDate: shownDate,
        notes: form.driverNote ? form.driverNote.value.trim() : "",
        payment,
        deliveryFee: fee,
      });
      updateCartCount();
      checkoutBusy = false;
      checkoutDraft = { ...emptyCheckoutDraft };
      location.hash = "#/entry/" + order.id;
      render();
    } catch (ex) {
      setError(err, "Error: " + ex.message);
      checkoutBusy = false;
      if (submit) submit.disabled = false;
    }
  });
}

function receiptTable(summary, dateLabel) {
  let running = 0;
  const rows = summary.lines
    .map((line) => {
      running += line.amount;
      return (
        "<tr><td class=\"col-date\" data-label=\"Date\">" +
        dateLabel +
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
  const depositRow = summary.deposit
    ? "<tr><td class=\"col-date\" data-label=\"Date\">" +
      dateLabel +
      '</td><td class="col-item" data-label="Item">Glass bottle deposit</td><td class="col-qty numeric" data-label="Qty">' +
      summary.bottlesOut +
      '</td><td class="col-unit numeric" data-label="Each">' +
      money(SHOP.bottleDeposit) +
      '</td><td class="col-amount numeric" data-label="Amount">' +
      money(summary.deposit) +
      "</td></tr>"
    : "";
  return (
    '<table class="ledger-table ledger-table--receipt"><caption class="sr-only">Receipt entries</caption>' +
    '<colgroup><col class="col-date"><col class="col-item"><col class="col-qty"><col class="col-unit"><col class="col-amount"></colgroup>' +
    "<thead><tr><th scope=\"col\">Date</th><th scope=\"col\">Item</th><th scope=\"col\" class=\"numeric\">Qty</th><th scope=\"col\" class=\"numeric\">Each</th><th scope=\"col\" class=\"numeric\">Amount</th></tr></thead><tbody>" +
    rows +
    depositRow +
    "</tbody></table>"
  );
}

function renderConfirm(id) {
  const order = getOrder(id);
  if (!order) {
    renderNotFound();
    return;
  }
  const created = new Date(order.createdAt);
  const method = order.fulfillment;
  const paid = order.payment.status === "succeeded";
  const weekday = orderDateLabel(order);
  const dueLine =
    order.fulfillment === "delivery"
      ? money(order.summary.total) + " to pay the driver"
      : money(order.summary.total) + " to pay at pickup";
  main.innerHTML =
    '<section class="ledger-page receipt-screen deckle-bottom" id="order-receipt">' +
    '<span class="coffee coffee--receipt" aria-hidden="true"></span>' +
    "<header><h1>Milk Marks</h1>" +
    '<p class="num receipt-meta">Receipt ' +
    escapeHtml(order.number) +
    "</p>" +
    '<p class="num receipt-meta">' +
    formatDate(created) +
    " · Online</p></header>" +
    "<h2>" +
    COPY.confirmHeadline +
    "</h2>" +
    "<p>" +
    escapeHtml(confirmBody(order.customer.first, method, weekday)) +
    "</p>" +
    '<p class="stock-note">' +
    escapeHtml(confirmSmallLine(order.number, formatDate(created), created.toLocaleDateString("en-US", { month: "long" }))) +
    "</p>" +
    receiptTable(order.summary, created.toLocaleDateString("en-US", { month: "short", day: "numeric" })) +
    totalsHtml(order.summary) +
    (paid
      ? '<p style="margin-top:1.5rem"><span class="stamp stamp--paid">PAID</span></p>'
      : '<p style="margin-top:1.5rem"><span class="stamp">PAYMENT PENDING</span></p>') +
    "<p>" +
    escapeHtml(paid ? "Payment: Demo card, no charge" : dueLine) +
    "</p>" +
    '<div class="signature">Customer signature</div>' +
    '<footer class="receipt-footer"><p>' +
    (paid
      ? COPY.storeReceipts[0]
      : order.fulfillment === "delivery"
        ? "Pay the driver. Thank you kindly."
        : "Pay at pickup. Thank you kindly.") +
    "</p><p>" +
    enteredLedgerFooter(formatDate(created)) +
    "</p></footer>" +
    '<p><a class="btn btn--secondary" href="#/ledger">Back to the shop</a></p></section>';
}

function renderPage() {
  const orders = getOrders();
  main.innerHTML =
    '<p class="eyebrow">Account</p><h1>' +
    COPY.accountTitle +
    "</h1><h2>" +
    COPY.orderHistory +
    "</h2>" +
    (orders.length
      ? '<table class="ledger-table store-orders"><thead><tr><th scope="col">Order</th><th scope="col">Day</th><th scope="col" class="numeric">Total</th></tr></thead><tbody>' +
        orders
          .map(
            (o) =>
              '<tr><td><a class="text-link" href="#/entry/' +
              o.id +
              '">No. ' +
              o.number +
              "</a><br>" +
              escapeHtml(o.customer.first + " " + o.customer.last) +
              "</td><td>" +
              escapeHtml(orderDayLabel(o)) +
              '</td><td class="numeric">' +
              money(o.summary.total) +
              "</td></tr>"
          )
          .join("") +
        '</tbody></table><div class="store-order-cards">' +
        orders
          .map(
            (o) =>
              '<article class="store-order-card"><p><a class="text-link" href="#/entry/' +
              o.id +
              '">No. ' +
              o.number +
              "</a><strong>" +
              money(o.summary.total) +
              "</strong></p><p>" +
              escapeHtml(o.customer.first + " " + o.customer.last) +
              "</p><p>" +
              escapeHtml(orderDayLabel(o)) +
              "</p></article>"
          )
          .join("") +
        "</div>"
      : "<p>" + COPY.emptyCart + "</p>");
}

function renderFarm() {
  main.innerHTML =
    '<section class="ledger-page ruled-page farm-page"><p class="eyebrow">Our farm</p><h1>' +
    COPY.aboutTitle +
    "</h1>" +
    '<div class="farm-intro">' +
    '<div class="farm-copy">' +
    aboutParagraphs(SHOP).map((p) => "<p>" + escapeHtml(p) + "</p>").join("") +
    "</div>" +
    '<div class="farm-art" aria-hidden="true">' +
    iconSvg("#milk", "farm-bottle") +
    "</div></div>" +
    '<div class="farm-cats">' +
    CATEGORIES.map((c) => {
      const icons = { dairy: "#milk", eggs: "#egg", meat: "#steer", hive: "#honey", pantry: "#jar", garden: "#basket", wash: "#jar", shares: "#milk" };
      const icon = icons[c.id] || "#basket";
      return (
        '<a class="farm-cat" href="#/ledger/' +
        c.id +
        '">' +
        iconSvg(icon, "farm-cat-icon") +
        "<span><strong>" +
        escapeHtml(c.name) +
        "</strong><span>" +
        escapeHtml(c.blurb) +
        "</span></span></a>"
      );
    }).join("") +
    "</div></section>";
}

function renderPickup() {
  main.innerHTML =
    '<section class="pickup-layout ledger-page ruled-page">' +
    '<div class="pickup-copy"><h1>Pickup and delivery</h1>' +
    "<h2>" +
    COPY.pickupTitle +
    "</h2><p>" +
    escapeHtml(pickupExplainer(SHOP)) +
    "</p><h2>" +
    COPY.deliveryTitle +
    "</h2><p>" +
    escapeHtml(deliveryExplainer(SHOP)) +
    "</p><h2>" +
    COPY.depositTitle +
    "</h2><p>" +
    escapeHtml(depositExplainer(SHOP)) +
    "</p>" +
    rawMilkBlock() +
    "</div>" +
    '<aside class="pickup-facts"><h2>Stand facts</h2><dl>' +
    "<div><dt>Pickup days</dt><dd>" +
    escapeHtml(SHOP.pickupDaysHours) +
    "</dd></div>" +
    "<div><dt>Delivery day</dt><dd>" +
    escapeHtml(SHOP.deliveryDay) +
    "</dd></div>" +
    "<div><dt>Delivery fee</dt><dd>$" +
    SHOP.deliveryFee.toFixed(0) +
    "</dd></div>" +
    "<div><dt>Free delivery</dt><dd>$" +
    SHOP.deliveryFreeOver.toFixed(0) +
    " or more</dd></div>" +
    "<div><dt>Bottle deposit</dt><dd>$" +
    SHOP.bottleDeposit.toFixed(0) +
    "</dd></div>" +
    "</dl></aside></section>";
}

function renderFresh() {
  main.innerHTML = freshBoardHtml(true) + rawMilkBlock(true);
}

function renderNotFound() {
  main.innerHTML =
    '<section class="ledger-page ruled-page notfound-page">' +
    iconSvg("#milk", "farm-bottle") +
    "<h1>Not in the ledger</h1><p>" +
    COPY.notFound +
    '</p><div class="notfound-actions"><a class="btn" href="#/">' +
    COPY.heroPrimary +
    '</a><a class="btn btn--secondary" href="#/ledger">Shop</a></div></section>';
}

function render() {
  toastEl.classList.add("hidden");
  closeCart();
  window.scrollTo(0, 0);
  const { hash, parts } = route();
  const query = hash.includes("?") ? hash.split("?")[1] : "";
  const params = new URLSearchParams(query);
  const cleanParts = parts.map((p) => p.split("?")[0]);

  if (!cleanParts.length) renderHome();
  else if (cleanParts[0] === "fresh") renderFresh();
  else if (cleanParts[0] === "farm") renderFarm();
  else if (cleanParts[0] === "pickup") renderPickup();
  else if (cleanParts[0] === "ledger") renderLedger(cleanParts[1] || "all", params.get("q") || "");
  else if (cleanParts[0] === "item") renderProduct(cleanParts[1]);
  else if (cleanParts[0] === "settle") renderCheckout();
  else if (cleanParts[0] === "entry") renderConfirm(cleanParts[1]);
  else if (cleanParts[0] === "page") renderPage();
  else renderNotFound();

  updateCartCount();
  const path = location.hash.replace(/^#/, "") || "/";
  document.querySelectorAll(".nav-mini a").forEach((a) => {
    const href = a.getAttribute("href") || "";
    const current =
      (href === "#/ledger" && path.startsWith("/ledger")) ||
      (href === "#/fresh" && path.startsWith("/fresh")) ||
      (href === "#/farm" && path.startsWith("/farm")) ||
      (href === "#/pickup" && path.startsWith("/pickup")) ||
      (href === "#/page" && path.startsWith("/page"));
    if (current) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  main.focus({ preventScroll: true });
  bindScrollCues();
  watchCardWashes(main);
  varyAdjacentTapes(main);
  watchHeroTape();
}

function bindScrollCues() {
  document.querySelectorAll(".category-scroll, .pos-tabs").forEach((row) => {
    const sync = () => {
      const more = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
      row.classList.toggle("has-more", more);
    };
    row.addEventListener("scroll", sync, { passive: true });
    sync();
  });
}

const navMenuBtn = document.getElementById("nav-menu-btn");
const navMenu = document.getElementById("nav-menu");
function closeNavMenu(restoreFocus) {
  if (!navMenuBtn || !navMenu || navMenu.hasAttribute("hidden")) return;
  navMenu.setAttribute("hidden", "");
  navMenuBtn.setAttribute("aria-expanded", "false");
  if (restoreFocus) navMenuBtn.focus();
}
if (navMenuBtn && navMenu) {
  navMenuBtn.addEventListener("click", () => {
    const open = navMenu.hasAttribute("hidden");
    if (open) navMenu.removeAttribute("hidden");
    else navMenu.setAttribute("hidden", "");
    navMenuBtn.setAttribute("aria-expanded", open ? "true" : "false");
  });
  navMenu.querySelectorAll("a").forEach((a) => {
    a.addEventListener("click", () => closeNavMenu(false));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || navMenu.hasAttribute("hidden")) return;
    e.preventDefault();
    closeNavMenu(true);
  });
}
document.getElementById("btn-cart").addEventListener("click", openCart);
document.getElementById("skip-link").addEventListener("click", (e) => {
  e.preventDefault();
  main.focus({ preventScroll: true });
});
window.addEventListener("hashchange", render);
window.addEventListener("resize", placeHeroTape);
window.addEventListener("storage", () => {
  updateCartCount();
  const hash = location.hash.replace(/^#/, "");
  if (hash.startsWith("/settle") && document.getElementById("checkout-form")) {
    captureCheckoutDraft();
    const summaryHost = document.getElementById("checkout-summary");
    if (summaryHost) {
      const form = document.getElementById("checkout-form");
      const fee = deliveryFeeFor(form.method.value, summarizeCart(getCart()).subtotal);
      const summary = summarizeCart(getCart(), { deliveryFee: fee });
      summaryHost.innerHTML = cartTable(summary, true) + totalsHtml(summary);
      bindCheckoutSummaryQty();
    }
    return;
  }
  if (hash.startsWith("/item/") || hash.startsWith("/ledger") || !hash || hash === "/") {
    render();
  }
});
render();
armStorefrontDecor();
