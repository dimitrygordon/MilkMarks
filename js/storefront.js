import {
  CATEGORIES,
  FRESH_BOARD,
  FRESH_BOARD_NOTE,
  SHOP,
  getCategory,
  getProduct,
  hasRawMilk,
  searchProducts,
  visualCategory,
} from "./catalog.js";
import {
  COPY,
  aboutParagraph,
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
import { escapeHtml, formatDateLong, money, monthName } from "./format.js";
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
document.getElementById("demo-banner").textContent = "FARM & MARKET  ·  SAMPLE CATALOG  ·  DEMO";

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
  if (stock <= 4) return lowStockLine(stock, product.unit);
  return stock + " " + product.unit + " on the shelf";
}

function rawMilkBlock() {
  return (
    '<aside class="notice" role="note"><strong>' +
    COPY.rawMilkTitle +
    "</strong><p>" +
    escapeHtml(rawMilkNotice(SHOP)) +
    "</p></aside>"
  );
}

function filterChips(active) {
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
    productLabel(product) +
    '<div class="product-info">' +
    (soldOut
      ? '<span class="stamp stamp--sold-out">SOLD OUT</span>'
      : product.rawMilk
        ? '<span class="stamp stamp--raw">RAW</span>'
        : product.fresh
          ? '<span class="stamp stamp--fresh">FRESH TODAY</span>'
          : "") +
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
        '" aria-label="Add ' +
        escapeHtml(product.name) +
        '">Add</button>') +
    "</div></div></article>"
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
        '" aria-label="Add raw whole milk">' +
        iconSvg("#plus") +
        "</button>"
      : '<button class="btn" type="button" disabled>Sold out</button>') +
    "</div></section>"
  );
}

function freshBoardHtml() {
  const rows = FRESH_BOARD.map(
    (row) => "<p>" + escapeHtml(row.item) + " · " + escapeHtml(row.status) + "</p>"
  ).join("");
  return (
    '<section class="ledger-paper" aria-label="Fresh this week" style="margin-top:1.5rem;padding-top:.5rem;padding-bottom:.75rem">' +
    "<h2>" +
    COPY.freshTitle +
    "</h2>" +
    '<p class="num">WEEK OF ' +
    escapeHtml(SHOP.weekOf) +
    " · ON HAND</p>" +
    rows +
    "<p>NOTE: " +
    escapeHtml(FRESH_BOARD_NOTE) +
    "</p>" +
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
    '<div class="eyebrow">From the farm ledger</div>' +
    "<h1>Fresh off the farm<br><em>and on the books.</em></h1>" +
    '<div class="hero-lower"><div>' +
    "<p>" +
    COPY.heroSubhead +
    "</p>" +
    '<a class="btn" href="#/ledger">' +
    COPY.heroPrimary +
    " " +
    iconSvg("#arrow") +
    "</a> " +
    '<a class="btn btn--secondary" href="#/fresh">' +
    COPY.heroSecondary +
    "</a>" +
    "</div>" +
    '<div class="hero-art" aria-hidden="true"><div class="top">MILK MARKS DAIRY</div>' +
    iconSvg("#milk", "") +
    '<div class="bottom">Whole Milk</div></div></div>' +
    "</section>" +
    featuredMilk() +
    rawMilkBlock() +
    '<div class="section-head" id="shop"><h2>This week\'s goods</h2><a href="#/ledger">View all</a></div>' +
    filterChips("all") +
    '<section class="product-grid" style="margin-top:6px">' +
    goods.map(productCard).join("") +
    "</section>" +
    freshBoardHtml() +
    '<p class="stock-note" style="text-align:center;margin-top:1rem">Demo catalog. Prices are sample data.</p>';
  bindAdds(main);
  bindFilters("all", "");
}

function renderLedger(categoryId, term) {
  const cat = categoryId || "all";
  const q = term || "";
  const products = searchProducts(q, cat);
  const stall = getCategory(cat);
  main.innerHTML =
    '<div class="section-head"><h1>' +
    (stall ? escapeHtml(stall.name) : "The Shop") +
    '</h1><a class="text-link" href="#/">Home</a></div>' +
    (stall ? "<p>" + escapeHtml(stall.blurb) + "</p>" : "") +
    (cat === "dairy" || cat === "shares" || cat === "all" ? rawMilkBlock() : "") +
    '<div class="field"><label for="shop-search">Search products</label>' +
    '<input class="input" id="shop-search" type="search" placeholder="Milk, eggs, honey" value="' +
    escapeHtml(q) +
    '"></div>' +
    filterChips(["dairy", "eggs", "meat", "hive", "market"].includes(cat) ? cat : cat === "all" ? "all" : "market") +
    (products.length
      ? '<section class="product-grid">' + products.map(productCard).join("") + "</section>"
      : "<p>No entries match that search.</p>");
  bindAdds(main);
  bindFilters(cat, q);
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
    productLabel(product) +
    "<div>" +
    '<p class="eyebrow">' +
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
    "<p>" +
    escapeHtml(product.description) +
    "</p>" +
    '<p class="stock-note' +
    (stock > 0 && stock <= 4 ? " low-stock" : "") +
    '">' +
    escapeHtml(stockNote(product)) +
    "</p>" +
    (product.glassBottle ? "<p>" + escapeHtml(depositCartLine(SHOP)) + "</p>" : "") +
    (product.rawMilk ? rawMilkBlock() : "") +
    (stock > 0
      ? '<div class="detail-actions"><div class="stepper" role="group" aria-label="Quantity of ' +
        escapeHtml(product.name) +
        '"><button type="button" id="qty-dec" aria-label="Decrease quantity of ' +
        escapeHtml(product.name) +
        '">-</button><input id="qty" inputmode="decimal" value="' +
        step +
        '" aria-label="Quantity"><button type="button" id="qty-inc" aria-label="Increase quantity of ' +
        escapeHtml(product.name) +
        '">+</button></div>' +
        '<button class="btn btn--block" id="add" type="button">' +
        COPY.addToOrder +
        "</button></div>"
      : '<button class="btn" type="button" disabled>Sold out</button>') +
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
    '<table class="ledger-table"><thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col" class="numeric">Amount</th></tr></thead><tbody>' +
    summary.lines
      .map(
        (line) =>
          "<tr><td>" +
          escapeHtml(line.name) +
          "<br><span class=\"stock-note\">" +
          escapeHtml(line.unit) +
          "</span></td><td>" +
          (editable ? stepperHtml(line) : line.qty) +
          '</td><td class="numeric">' +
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
  if (dialog) openDialog(dialog, closeCart);
}

function closeCart() {
  cartRoot.innerHTML = "";
}

function updateCartCount() {
  const n = cartCount(getCart());
  document.getElementById("cart-count").textContent = String(n);
  document.getElementById("btn-cart").setAttribute("aria-label", "Your Tab, " + n + " items");
}

function deliveryFeeFor(method, subtotal) {
  if (method !== "delivery") return 0;
  return subtotal >= SHOP.deliveryFreeOver ? 0 : SHOP.deliveryFee;
}

let checkoutBusy = false;
let checkoutDraft = {
  method: "pickup",
  day: "",
  first: "",
  last: "",
  phone: "",
  email: "",
  address: "",
  pay: "pickup",
  decline: false,
};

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
    address: form.address.value,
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
  form.address.value = checkoutDraft.address || "";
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
    '<p class="eyebrow">Checkout</p><h1>' +
    COPY.checkoutButton +
    "</h1>" +
    '<div class="checkout-grid"><form class="sheet-block" id="checkout-form">' +
    "<h2>How you take it home</h2>" +
    '<label class="choice"><input type="radio" name="method" value="pickup" checked> Pickup at the farm stand</label>' +
    '<label class="choice"><input type="radio" name="method" value="market"> Pickup at the farmers market clipboard</label>' +
    '<label class="choice"><input type="radio" name="method" value="delivery"> Local delivery</label>' +
    '<div class="field"><label for="day-select">Day</label><select class="input" name="day" id="day-select"></select></div>' +
    '<div class="field"><label for="first">First name</label><input class="input" id="first" name="first" required autocomplete="given-name"></div>' +
    '<div class="field"><label for="last">Last name</label><input class="input" id="last" name="last" required autocomplete="family-name"></div>' +
    '<div class="field"><label for="phone">Phone</label><input class="input" id="phone" name="phone" required autocomplete="tel"></div>' +
    '<div class="field"><label for="email">Email</label><input class="input" id="email" name="email" type="email" autocomplete="email"></div>' +
    '<div class="field" id="address-field"><label for="address">Delivery address</label><textarea class="input" id="address" name="address" rows="3"></textarea></div>' +
    "<h2>Payment</h2>" +
    "<p>Demo mode, no real charge. Pay at pickup, or try the mock card.</p>" +
    '<label class="choice"><input type="radio" name="pay" value="pickup" checked> Pay when you pick up</label>' +
    '<label class="choice"><input type="radio" name="pay" value="card"> Demo card (mock)</label>' +
    '<label class="choice"><input type="checkbox" name="decline" id="decline"> Simulate card decline</label>' +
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
  restoreCheckoutDraft(form);

  function fillDays() {
    const method = form.method.value;
    const days =
      method === "delivery"
        ? SHOP.pickupDays.filter((d) => d.id === "thu-delivery")
        : method === "market"
          ? SHOP.pickupDays.filter((d) => d.id === "sat-market")
          : SHOP.pickupDays.filter((d) => d.id === "wed-stand" || d.id === "sat-stand");
    daySelect.innerHTML = days
      .map((d) => '<option value="' + d.id + '">' + escapeHtml(d.label) + "</option>")
      .join("");
    const addressField = document.getElementById("address-field");
    addressField.style.display = method === "delivery" ? "grid" : "none";
    form.address.required = method === "delivery";
    if (checkoutDraft.day) daySelect.value = checkoutDraft.day;
    refreshSummary();
  }

  function refreshSummary() {
    const fee = deliveryFeeFor(form.method.value, summarizeCart(getCart()).subtotal);
    const summary = summarizeCart(getCart(), { deliveryFee: fee });
    document.getElementById("checkout-summary").innerHTML = cartTable(summary, true) + totalsHtml(summary);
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
    err.textContent = "";
    const method = form.method.value;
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
        err.textContent = "Error: " + intent.message;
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
      const day = SHOP.pickupDays.find((d) => d.id === form.day.value) || { label: form.day.value };
      const order = placeOnlineOrder({
        customer: {
          first: form.first.value.trim(),
          last: form.last.value.trim(),
          phone: form.phone.value.trim(),
          email: form.email.value.trim(),
          address: form.address.value.trim(),
        },
        fulfillment: method,
        pickupDay: day.label,
        notes: form.address.value.trim(),
        payment,
        deliveryFee: fee,
      });
      updateCartCount();
      location.hash = "#/entry/" + order.id;
    } catch (ex) {
      err.textContent = "Error: " + ex.message;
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
        ", " +
        escapeHtml(line.unit) +
        '</td><td class="col-qty numeric" data-label="Qty">' +
        line.qty +
        '</td><td class="col-unit numeric" data-label="Unit">' +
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
      '</td><td class="col-unit numeric" data-label="Unit">' +
      money(SHOP.bottleDeposit) +
      '</td><td class="col-amount numeric" data-label="Amount">' +
      money(summary.deposit) +
      "</td></tr>"
    : "";
  return (
    '<table class="ledger-table ledger-table--receipt"><caption class="sr-only">Receipt entries</caption>' +
    "<thead><tr><th scope=\"col\">Date</th><th scope=\"col\">Item</th><th scope=\"col\" class=\"numeric\">Qty</th><th scope=\"col\" class=\"numeric\">Unit</th><th scope=\"col\" class=\"numeric\">Amount</th></tr></thead><tbody>" +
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
  const method = order.fulfillment === "delivery" ? "delivery" : "pickup";
  const paid = order.payment.status === "succeeded";
  main.innerHTML =
    '<section class="paper receipt-screen" id="order-receipt">' +
    "<header><h1>Milk Marks</h1>" +
    '<p class="num">Receipt ' +
    escapeHtml(order.number) +
    " · " +
    formatDateLong(created) +
    " · Online</p></header>" +
    "<h2>" +
    COPY.confirmHeadline +
    "</h2>" +
    "<p>" +
    escapeHtml(confirmBody(order.customer.first, method, order.pickupDay)) +
    "</p>" +
    '<p class="stock-note">' +
    escapeHtml(confirmSmallLine(order.number, formatDateLong(created), monthName(created))) +
    "</p>" +
    receiptTable(order.summary, created.toLocaleDateString("en-US", { month: "short", day: "numeric" })) +
    '<p class="num">Running total: ' +
    money(order.summary.total) +
    "</p>" +
    totalsHtml(order.summary) +
    (paid
      ? '<p style="margin-top:1.5rem"><span class="stamp stamp--paid">PAID</span></p>'
      : "<p>Payment pending</p>") +
    "<p>Payment: " +
    escapeHtml(paid ? order.payment.label || "Demo mode, no real charge" : "Pay at pickup") +
    "</p>" +
    '<div class="signature">Customer signature</div>' +
    '<footer class="receipt-footer"><p>' +
    (paid ? COPY.storeReceipts[0] : "Entered in the ledger. Pay when you pick up.") +
    "</p><p>" +
    enteredLedgerFooter(formatDateLong(created)) +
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
      ? '<table class="ledger-table"><thead><tr><th scope="col">Order</th><th scope="col">Day</th><th scope="col" class="numeric">Total</th></tr></thead><tbody>' +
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
              escapeHtml(o.pickupDay) +
              '</td><td class="numeric">' +
              money(o.summary.total) +
              "</td></tr>"
          )
          .join("") +
        "</tbody></table>"
      : "<p>" + COPY.emptyCart + "</p>");
}

function renderFarm() {
  main.innerHTML =
    '<p class="eyebrow">Our Farm</p><h1>' +
    COPY.aboutTitle +
    "</h1><p>" +
    escapeHtml(aboutParagraph(SHOP)) +
    "</p>" +
    CATEGORIES.map((c) => "<h2>" + escapeHtml(c.name) + "</h2><p>" + escapeHtml(c.blurb) + "</p>").join("");
}

function renderPickup() {
  main.innerHTML =
    '<p class="eyebrow">Pickup</p><h1>Pickup and delivery</h1>' +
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
    rawMilkBlock();
}

function renderFresh() {
  main.innerHTML = "<h1>" + COPY.freshTitle + "</h1>" + freshBoardHtml() + rawMilkBlock();
}

function renderNotFound() {
  main.innerHTML =
    "<h1>Not in the ledger</h1><p>" +
    COPY.notFound +
    '</p><p><a class="btn" href="#/">' +
    COPY.heroPrimary +
    "</a></p>";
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
}

document.getElementById("btn-cart").addEventListener("click", openCart);
document.getElementById("skip-link").addEventListener("click", (e) => {
  e.preventDefault();
  main.focus();
});
window.addEventListener("hashchange", render);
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
    }
    return;
  }
  if (hash.startsWith("/item/") || hash.startsWith("/ledger") || !hash || hash === "/") {
    render();
  }
});
render();
