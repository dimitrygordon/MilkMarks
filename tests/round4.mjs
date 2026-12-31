import puppeteer from "puppeteer-core";

const BASE = process.env.MILKMARKS_URL || "http://127.0.0.1:8080";
const fails = [];
function fail(msg) {
  fails.push(msg);
  console.error("FAIL:", msg);
}

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: "new",
  args: ["--no-sandbox", "--disable-gpu"],
});

function overlaps(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function checkSalePanel(page, label) {
  const result = await page.evaluate(() => {
    const controls = [
      ...document.querySelectorAll(
        '[data-tender="cash"], [data-tender="card"], [data-tender="venmo"], #hold, #other, #clear, #discount, #bottles'
      ),
    ];
    const rows = [...document.querySelectorAll(".cart-table tbody tr")];
    const scroll = document.querySelector(".pos-cart-scroll").getBoundingClientRect();
    const problems = [];
    for (const control of controls) {
      const box = control.getBoundingClientRect();
      const name = control.id || control.dataset.tender || control.textContent.trim();
      if (box.width < 1 || box.height < 1) problems.push(name + " has no box");
      if (box.top < -1 || box.left < -1 || box.bottom > window.innerHeight + 1 || box.right > window.innerWidth + 1) {
        problems.push(name + " is outside the viewport");
      }
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (!hit || !(control === hit || control.contains(hit))) {
        problems.push(name + " is covered");
      }
      for (const row of rows) {
        const raw = row.getBoundingClientRect();
        const visible = {
          left: Math.max(raw.left, scroll.left, 0),
          right: Math.min(raw.right, scroll.right, window.innerWidth),
          top: Math.max(raw.top, scroll.top, 0),
          bottom: Math.min(raw.bottom, scroll.bottom, window.innerHeight),
        };
        if (visible.right <= visible.left || visible.bottom <= visible.top) continue;
        const overlap =
          box.left < visible.right &&
          box.right > visible.left &&
          box.top < visible.bottom &&
          box.bottom > visible.top;
        if (overlap) problems.push(name + " overlaps a line item");
      }
    }
    const dock = document.querySelector(".pos-pay-dock").getBoundingClientRect();
    if (dock.top < scroll.bottom - 1) problems.push("payment dock overlaps the item list");
    return { count: controls.length, lines: rows.length, problems };
  });
  if (result.count < 8) fail(label + " missing sale controls: " + result.count);
  if (result.lines !== 8) fail(label + " expected 8 lines, got " + result.lines);
  for (const problem of result.problems) fail(label + ": " + problem);
}

try {
  const pos = await browser.newPage();
  pos.on("pageerror", (err) => fail("pageerror " + err.message));
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1280, 800],
    [1440, 900],
  ]) {
    await pos.setViewport({ width, height });
    await pos.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
    await pos.evaluate(() => localStorage.clear());
    await pos.reload({ waitUntil: "networkidle0" });
    const ids = await pos.evaluate(async () => {
      const mod = await import("/js/catalog.js");
      return mod.PRODUCTS.filter((p) => !p.soldByWeight).slice(0, 8).map((p) => p.id);
    });
    for (const id of ids) {
      await pos.$eval('[data-add="' + id + '"]', (el) => el.click());
    }
    if (width < 900) {
      await pos.$eval("#view-sale", (el) => el.click());
      await pos.waitForSelector('.pos-register[data-open="true"]');
    }
    await checkSalePanel(pos, width + "x" + height);
  }

  for (const [width, height] of [
    [1280, 800],
    [1440, 900],
  ]) {
    for (const count of [1, 4]) {
      await pos.setViewport({ width, height });
      await pos.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
      await pos.evaluate(() => localStorage.clear());
      await pos.reload({ waitUntil: "networkidle0" });
      const ids = await pos.evaluate(async (n) => {
        const mod = await import("/js/catalog.js");
        return mod.PRODUCTS.filter((p) => !p.soldByWeight).slice(0, n).map((p) => p.id);
      }, count);
      for (const id of ids) await pos.$eval('[data-add="' + id + '"]', (el) => el.click());
      const missing = await pos.evaluate(() => {
        const names = ["cash", "card", "venmo"];
        const controls = [
          ...names.map((name) => document.querySelector('[data-tender="' + name + '"]')),
          document.getElementById("hold"),
          document.getElementById("other"),
          document.getElementById("clear"),
          document.getElementById("discount"),
          document.getElementById("bottles"),
        ];
        return controls
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.bottom > window.innerHeight + 1 || box.top < 0 || box.height < 1;
          })
          .map((el) => el.id || el.dataset.tender);
      });
      if (missing.length) fail(width + "x" + height + " with " + count + " lines hides " + missing.join(", "));
    }
  }

  await pos.setViewport({ width: 1280, height: 800 });
  await pos.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
  for (const view of ["orders", "inventory", "eod"]) {
    await pos.click('[data-view="' + view + '"]');
    await pos.waitForSelector(".pos-page");
    const reached = await pos.evaluate(() => {
      const page = document.querySelector(".pos-page");
      const last = page.lastElementChild;
      page.scrollTop = page.scrollHeight;
      const box = last.getBoundingClientRect();
      return {
        overflow: getComputedStyle(page).overflowY,
        canScroll: page.scrollHeight > page.clientHeight + 1,
        scrolled: page.scrollTop > 0 || page.scrollHeight <= page.clientHeight + 1,
        visible: box.top >= 0 && box.bottom <= window.innerHeight + 1 && box.height > 0,
        last: last.id || last.tagName,
      };
    });
    if (reached.overflow === "hidden") fail(view + " page overflow is hidden");
    if (!reached.visible) fail(view + " last element is not reachable: " + JSON.stringify(reached));
  }
  await pos.click("#settings-btn");
  await pos.waitForSelector("#settings-close");
  const settingsVisible = await pos.evaluate(() => {
    const close = document.getElementById("settings-close").getBoundingClientRect();
    return close.top >= 0 && close.bottom <= window.innerHeight + 1;
  });
  if (!settingsVisible) fail("settings close is not visible");
  await pos.keyboard.press("Escape");

  const shop = await browser.newPage();
  await shop.setViewport({ width: 390, height: 844 });
  await shop.goto(BASE + "/", { waitUntil: "networkidle0" });
  const targets = await shop.evaluate(() =>
    [...document.querySelectorAll(".nav-phone")].map((el) => {
      const box = el.getBoundingClientRect();
      return { text: el.textContent.trim(), w: box.width, h: box.height };
    })
  );
  for (const target of targets) {
    if (target.w < 44 || target.h < 44) fail(target.text + " target is " + Math.round(target.w) + "x" + Math.round(target.h));
  }
  await shop.click("#nav-menu-btn");
  const menu = await shop.evaluate(() => {
    const panel = document.getElementById("nav-menu");
    const box = panel.getBoundingClientRect();
    const links = [...panel.querySelectorAll("a")].map((a) => {
      const r = a.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return {
        text: a.textContent.trim(),
        visible: r.width > 0 && r.height >= 44 && r.top >= 0 && r.bottom <= window.innerHeight + 1 && r.left >= 0 && r.right <= window.innerWidth + 1,
        hit: !!(hit && (a === hit || a.contains(hit))),
      };
    });
    return {
      hidden: panel.hidden,
      display: getComputedStyle(panel).display,
      fullyVisible: box.top >= 0 && box.left >= 0 && box.bottom <= window.innerHeight + 1 && box.right <= window.innerWidth + 1 && box.height > 0,
      links,
    };
  });
  if (menu.hidden || menu.display === "none") fail("phone menu stayed hidden");
  if (!menu.fullyVisible) fail("phone menu is not fully visible");
  for (const link of menu.links) {
    if (!link.visible || !link.hit) fail("phone menu link not fully visible: " + link.text);
  }
  await shop.goto(BASE + "/#/ledger/eggs", { waitUntil: "networkidle0" });
  const eggNames = await shop.evaluate(() =>
    [...document.querySelectorAll(".product-card h3")].map((el) => Math.round(el.getBoundingClientRect().top))
  );
  if (eggNames.length >= 2 && Math.abs(eggNames[0] - eggNames[1]) > 2) {
    fail("egg card names are not aligned: " + eggNames.join(", "));
  }
  await shop.goto(BASE + "/#/item/raw-milk-half", { waitUntil: "networkidle0" });
  const sizes = await shop.evaluate(() =>
    [...document.querySelectorAll(".size-picker .chip")].map((el) => ({
      text: el.textContent.replace(/\s+/g, " ").trim().toLowerCase(),
      href: el.getAttribute("href"),
      current: el.getAttribute("aria-current") === "true",
      h: el.getBoundingClientRect().height,
    }))
  );
  if (sizes.length !== 3) fail("milk size picker expected 3 choices, got " + sizes.length);
  if (!sizes.some((size) => size.href === "#/item/raw-milk-quart" && size.text.includes("quart") && size.text.includes("$4.00"))) {
    fail("quart size is missing its price");
  }
  if (!sizes.some((size) => size.href === "#/item/raw-milk-gallon" && size.text.includes("gallon") && size.text.includes("$12.00"))) {
    fail("gallon size is missing its price");
  }
  if (!sizes.some((size) => size.current && size.text.includes("half gallon"))) fail("half gallon is not the current size");
  if (sizes.some((size) => size.h < 44)) fail("milk size chip is shorter than 44px");
  const sizeClear = await shop.evaluate(() => {
    const picker = document.querySelector(".size-picker").getBoundingClientRect();
    const add = document.getElementById("add").getBoundingClientRect();
    return picker.bottom <= add.top + 1 || picker.top >= add.bottom - 1;
  });
  if (!sizeClear) fail("milk size choices are covered by Add to Order");
  await shop.$eval('.size-picker a[href="#/item/raw-milk-quart"]', (el) => {
    el.scrollIntoView({ block: "center" });
    el.click();
  });
  await shop.waitForFunction(() => location.hash.includes("raw-milk-quart") && document.querySelector(".product-detail .price").textContent.includes("quart"));
  const quart = await shop.evaluate(() => ({
    price: document.querySelector(".product-detail .price").textContent,
    stock: document.querySelector(".product-detail .stock-note").textContent,
    current: document.querySelector('.size-picker [aria-current="true"]').textContent,
  }));
  if (!quart.price.includes("$4.00") || !quart.price.includes("quart")) fail("quart page did not show its price and unit");
  if (!quart.stock.includes("10")) fail("quart page did not show its own stock");
  if (!quart.current.toLowerCase().includes("quart")) fail("quart chip was not selected");
  await shop.click("#add");
  const cartHasQuart = await shop.evaluate(() => {
    const cart = JSON.parse(localStorage.getItem("milkmarks.cart.v1") || "{}");
    return (cart.lines || []).some((line) => line.id === "raw-milk-quart");
  });
  if (!cartHasQuart) fail("quart size did not enter the cart");

  await shop.setViewport({ width: 390, height: 844 });
  await shop.goto(BASE + "/", { waitUntil: "networkidle0" });
  await shop.click("#nav-menu-btn");
  await shop.keyboard.press("Escape");
  const menuClosed = await shop.evaluate(() => {
    const panel = document.getElementById("nav-menu");
    const btn = document.getElementById("nav-menu-btn");
    return {
      hidden: panel.hidden,
      expanded: btn.getAttribute("aria-expanded"),
      focus: document.activeElement && document.activeElement.id,
    };
  });
  if (!menuClosed.hidden || menuClosed.expanded !== "false") fail("Escape did not close the phone menu");
  if (menuClosed.focus !== "nav-menu-btn") fail("Escape did not return focus to the Menu button");

  await shop.evaluate(() => localStorage.removeItem("milkmarks.cart.v1"));
  await shop.goto(BASE + "/#/item/raw-milk-half", { waitUntil: "networkidle0" });
  await shop.click("#add");
  await shop.goto(BASE + "/#/settle", { waitUntil: "networkidle0" });
  await shop.waitForSelector("#checkout-form");
  await shop.type("#first", "Cora");
  await shop.type("#last", "Lee");
  await shop.type("#phone", "555-0100");
  await shop.click('#checkout-form button[type="submit"]');
  await shop.waitForFunction(() => location.hash.includes("/entry/") && document.body.innerText.includes("Thanks, Cora."));
  await shop.setViewport({ width: 1280, height: 800 });
  const receipt = await shop.evaluate(() => {
    const headers = [...document.querySelectorAll(".ledger-table--receipt thead th")].map((th) => th.textContent.trim());
    const item = document.querySelector(".ledger-table--receipt td.col-item");
    const unit = item.querySelector(".item-unit");
    const qty = document.querySelector(".ledger-table--receipt td.col-qty");
    return {
      headers,
      name: item.childNodes[0] ? item.childNodes[0].textContent.trim() : "",
      unit: unit ? unit.textContent.trim() : "",
      unitVisible: unit ? getComputedStyle(unit).display !== "none" : false,
      qty: qty ? qty.textContent.trim() : "",
    };
  });
  if (!receipt.headers.includes("Each") || receipt.headers.includes("Unit") || receipt.headers.includes("Price")) {
    fail("receipt price column is not labeled Each: " + receipt.headers.join(", "));
  }
  if (receipt.name !== "Raw Whole Milk") fail("receipt item name still includes the unit: " + receipt.name);
  if (receipt.unit !== "half gallon" || !receipt.unitVisible) fail("receipt unit is not on the item sub-line");
  if (receipt.qty !== "1") fail("receipt qty still repeats the unit: " + receipt.qty);

  const narrow = await browser.newPage();
  await narrow.setViewport({ width: 320, height: 568 });
  await narrow.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
  const headerHit = await narrow.evaluate(() => {
    const brand = document.querySelector(".pos-header .brand").getBoundingClientRect();
    const sync = document.querySelector(".pos-righthead .sync");
    const settings = document.getElementById("settings-btn-phone").getBoundingClientRect();
    const syncBox = sync && getComputedStyle(sync).display !== "none" ? sync.getBoundingClientRect() : null;
    return {
      brandSettings: brand.right > settings.left + 1,
      brandSync: !!(syncBox && brand.right > syncBox.left + 1),
    };
  });
  if (headerHit.brandSettings || headerHit.brandSync) fail("320px POS header overlaps");
  const overflow = await narrow.evaluate(() => ({
    inner: window.innerWidth,
    scroll: document.documentElement.scrollWidth,
    names: [...document.querySelectorAll(".tile-name")].filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).map((el) => el.textContent.trim()),
  }));
  if (overflow.scroll > overflow.inner + 1) fail("320px POS page is wider than the viewport: " + overflow.scroll);
  if (overflow.names.length) fail("320px POS names overflow: " + overflow.names.join(", "));
  const broken = await narrow.evaluate(() => {
    const problems = [];
    for (const tile of document.querySelectorAll(".tile-name")) {
      const node = [...tile.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
      if (!node) continue;
      const text = node.textContent;
      const re = /\S+/g;
      let match;
      while ((match = re.exec(text))) {
        const range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        const tops = [...range.getClientRects()].map((r) => Math.round(r.top));
        if (new Set(tops).size > 1) problems.push(match[0]);
      }
    }
    return problems;
  });
  if (broken.length) fail("POS tile broke a word: " + broken.join(", "));
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1280, 800],
    [1440, 900],
  ]) {
    await narrow.setViewport({ width, height });
    await narrow.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
    const wide = await narrow.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (wide) fail(width + "px POS page is wider than the viewport");
    const tileBreaks = await narrow.evaluate(() => {
      const problems = [];
      for (const tile of document.querySelectorAll(".tile-name")) {
        const node = [...tile.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim());
        if (!node) continue;
        const text = node.textContent;
        const re = /\S+/g;
        let match;
        while ((match = re.exec(text))) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          const tops = [...range.getClientRects()].map((r) => Math.round(r.top));
          if (new Set(tops).size > 1) problems.push(match[0]);
        }
      }
      return problems;
    });
    if (tileBreaks.length) fail(width + "px POS tile broke a word: " + tileBreaks.join(", "));
  }

  await narrow.setViewport({ width: 1280, height: 800 });
  await narrow.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
  await narrow.evaluate(() => localStorage.clear());
  await narrow.reload({ waitUntil: "networkidle0" });
  for (const id of ["raw-milk-half", "raw-milk-half", "raw-milk-quart", "raw-milk-quart", "raw-milk-quart", "raw-milk-gallon"]) {
    await narrow.$eval('[data-add="' + id + '"]', (el) => el.click());
  }
  await narrow.click('[data-tender="cash"]');
  await narrow.waitForSelector("#cash-ok");
  await narrow.click('[data-cash="exact"]');
  await narrow.click("#cash-ok");
  await narrow.waitForSelector("#new-sale");

  for (const [width, height] of [
    [320, 568],
    [390, 844],
  ]) {
    await narrow.setViewport({ width, height });
    await narrow.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
    await narrow.$eval('[data-view="eod"]', (el) => el.click());
    await narrow.waitForSelector("#eod-screen .eod-items");
    const overlaps = await narrow.evaluate(() => {
      const rows = [...document.querySelectorAll("#eod-screen .eod-items tbody tr")];
      const problems = [];
      for (const row of rows) {
        const qty = row.querySelector(".eod-qty") && getComputedStyle(row.querySelector(".eod-qty")).display !== "none"
          ? row.querySelector(".eod-qty")
          : row.querySelector(".eod-qty-col");
        const amount = row.querySelector("td:last-child");
        if (!qty || !amount) {
          problems.push("missing qty or amount");
          continue;
        }
        const a = qty.getBoundingClientRect();
        const b = amount.getBoundingClientRect();
        const hit = a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        if (hit) problems.push(qty.textContent.trim() + " overlaps " + amount.textContent.trim());
        if (a.right > b.left + 1 && a.left < b.right) problems.push(qty.textContent.trim() + " runs into the amount column");
      }
      return problems;
    });
    for (const problem of overlaps) fail(width + "px end of day: " + problem);
  }
  await narrow.close();

  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [768, 1024],
    [1280, 800],
    [1440, 900],
  ]) {
    await shop.setViewport({ width, height });
    for (const path of ["/", "/#/ledger", "/#/item/raw-milk-half", "/#/pickup", "/#/farm", "/#/settle"]) {
      await shop.goto(BASE + path, { waitUntil: "networkidle0" });
      const wide = await shop.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      if (wide) fail(width + "px storefront overflow on " + path);
    }
  }

  await shop.setViewport({ width: 1280, height: 800 });
  await shop.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
  await shop.evaluate(async () => {
    const store = await import("/js/store.js");
    store.setStock("duck-eggs", 0);
  });
  await shop.goto(BASE + "/#/item/duck-eggs", { waitUntil: "networkidle0" });
  const soldOutGap = await shop.evaluate(() => {
    const button = [...document.querySelectorAll("button")].find((el) => el.textContent.trim() === "Sold out");
    const desc = [...document.querySelectorAll(".product-detail p")].find((el) => el.textContent.includes("Bigger than a hen egg"));
    if (!button || !desc) return -1;
    return Math.round(desc.getBoundingClientRect().top - button.getBoundingClientRect().bottom);
  });
  if (soldOutGap < 24) fail("sold-out description gap is " + soldOutGap);
  await shop.close();

  async function freezeClock(page, isoDate) {
    await page.evaluateOnNewDocument((iso) => {
      const fixed = new Date(iso + "T12:00:00");
      const RealDate = Date;
      class FakeDate extends RealDate {
        constructor(...args) {
          if (args.length === 0) super(fixed.getTime());
          else super(...args);
        }
        static now() {
          return fixed.getTime();
        }
      }
      window.Date = FakeDate;
    }, isoDate);
  }

  function parseDayLabel(label) {
    const parsed = new Date(label);
    if (Number.isNaN(parsed.getTime())) return null;
    return parsed;
  }

  for (const iso of ["2026-12-31", "2027-01-02", "2027-01-06", "2027-01-07"]) {
    const dated = await browser.newPage();
    dated.on("pageerror", (err) => fail("dated checkout pageerror " + err.message));
    await freezeClock(dated, iso);
    await dated.setViewport({ width: 390, height: 844 });
    await dated.goto(BASE + "/", { waitUntil: "networkidle0" });
    await dated.evaluate(() => localStorage.clear());
    await dated.goto(BASE + "/#/item/raw-milk-half", { waitUntil: "networkidle0" });
    await dated.click("#add");
    await dated.goto(BASE + "/#/settle", { waitUntil: "networkidle0" });
    await dated.waitForSelector("#day-select");
    const today = new Date(iso + "T12:00:00");
    today.setHours(0, 0, 0, 0);
    for (const method of ["pickup", "market", "delivery"]) {
      await dated.click('input[name="method"][value="' + method + '"]');
      const days = await dated.$eval("#day-select", (el) => ({
        value: el.value,
        selected: el.selectedOptions[0] ? el.selectedOptions[0].textContent.trim() : "",
        options: [...el.options].map((opt) => opt.textContent.trim()),
      }));
      if (!days.value || !days.selected) fail(iso + " " + method + " default day is blank");
      const selected = parseDayLabel(days.selected);
      if (!selected) fail(iso + " " + method + " default day is not a date: " + days.selected);
      else {
        selected.setHours(0, 0, 0, 0);
        if (selected < today) fail(iso + " " + method + " default day is in the past: " + days.selected);
      }
      for (const label of days.options) {
        const optionDate = parseDayLabel(label);
        if (!optionDate) fail(iso + " " + method + " option is not a date: " + label);
        else {
          optionDate.setHours(0, 0, 0, 0);
          if (optionDate < today) fail(iso + " " + method + " offers a past day: " + label);
        }
      }
    }
    await dated.close();
  }

  const labeled = await browser.newPage();
  labeled.on("pageerror", (err) => fail("label pageerror " + err.message));
  await freezeClock(labeled, "2026-12-31");
  await labeled.setViewport({ width: 1280, height: 800 });
  await labeled.goto(BASE + "/", { waitUntil: "networkidle0" });
  await labeled.evaluate(() => localStorage.clear());
  const labels = await labeled.evaluate(() => ({
    nav: [...document.querySelectorAll(".nav-desktop a")].map((a) => a.textContent.trim()),
    notice: document.querySelector(".notice--compact p")?.textContent.trim() || "",
  }));
  if (labels.nav.join("|") !== "The shop|Fresh this week|Our farm|Pickup|Your page|Market register") {
    fail("desktop nav is not sentence case: " + labels.nav.join(", "));
  }
  if (labels.notice !== "Raw milk is not pasteurized. Keep it cold at 40°F or below. Rules vary by state.") {
    fail("compact raw milk notice text changed: " + labels.notice);
  }
  await labeled.goto(BASE + "/#/ledger", { waitUntil: "networkidle0" });
  const shopTitle = await labeled.$eval("h1", (el) => el.textContent.trim());
  if (shopTitle !== "The shop") fail("shop heading is " + shopTitle);
  await labeled.goto(BASE + "/#/item/raw-milk-half", { waitUntil: "networkidle0" });
  await labeled.click("#add");
  await labeled.goto(BASE + "/#/settle", { waitUntil: "networkidle0" });
  await labeled.waitForSelector("#checkout-form");
  await labeled.click('input[name="method"][value="market"]');
  const marketDay = await labeled.$eval("#day-select", (el) => el.selectedOptions[0].textContent.trim());
  await labeled.type("#first", "Ann");
  await labeled.type("#last", "Lee");
  await labeled.type("#phone", "555-0100");
  await labeled.click('#checkout-form button[type="submit"]');
  await labeled.waitForFunction(() => location.hash.includes("/entry/") && document.body.innerText.includes("Thanks, Ann."));
  const confirmText = await labeled.evaluate(() => document.body.innerText);
  if (!confirmText.includes("farmers market booth on " + marketDay)) {
    fail("confirmation did not keep the saved market day: " + marketDay);
  }
  await labeled.goto(BASE + "/#/page", { waitUntil: "networkidle0" });
  const history = await labeled.evaluate(() => document.body.innerText);
  if (!history.includes("Your page in the ledger")) fail("account heading is not sentence case");
  if (!history.includes(marketDay + " · Farmers market pickup")) {
    fail("past entries did not show the market method beside the date");
  }
  await labeled.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
  await labeled.click('[data-view="orders"]');
  await labeled.waitForSelector(".order-card");
  const orderText = await labeled.$eval(".order-card", (el) => el.textContent);
  if (!orderText.includes(marketDay + " · Farmers market pickup")) {
    fail("POS orders did not show the market method beside the date");
  }
  await labeled.close();

  const stale = await browser.newPage();
  stale.on("pageerror", (err) => fail("stale checkout pageerror " + err.message));
  await stale.evaluateOnNewDocument(() => {
    window.__now = new Date("2026-12-31T12:00:00").getTime();
    const RealDate = Date;
    class FakeDate extends RealDate {
      constructor(...args) {
        if (args.length === 0) super(window.__now);
        else super(...args);
      }
      static now() {
        return window.__now;
      }
    }
    window.Date = FakeDate;
  });
  await stale.setViewport({ width: 390, height: 844 });
  await stale.goto(BASE + "/", { waitUntil: "networkidle0" });
  await stale.evaluate(() => localStorage.clear());
  await stale.goto(BASE + "/#/item/raw-milk-half", { waitUntil: "networkidle0" });
  await stale.click("#add");
  await stale.goto(BASE + "/#/settle", { waitUntil: "networkidle0" });
  await stale.waitForSelector("#day-select");
  const openedDay = await stale.$eval("#day-select", (el) => el.selectedOptions[0].textContent.trim());
  await stale.type("#first", "Ann");
  await stale.type("#last", "Lee");
  await stale.type("#phone", "555-0100");
  await stale.evaluate(() => {
    window.__now = new Date("2027-01-03T12:00:00").getTime();
  });
  await stale.click('#checkout-form button[type="submit"]');
  await stale.waitForFunction(() => document.getElementById("checkout-error").textContent.includes("That day has passed"));
  const staleResult = await stale.evaluate(() => ({
    hash: location.hash,
    error: document.getElementById("checkout-error").textContent,
    orders: JSON.parse(localStorage.getItem("milkmarks.orders.v1") || "[]").length,
    day: document.getElementById("day-select").selectedOptions[0].textContent.trim(),
  }));
  if (!staleResult.hash.includes("/settle")) fail("stale checkout left the settle page");
  if (!staleResult.error.includes("That day has passed. Pick a new day.")) {
    fail("stale checkout did not ask for a new day: " + staleResult.error);
  }
  if (staleResult.orders !== 0) fail("stale checkout saved an order for " + openedDay);
  if (staleResult.day === openedDay) fail("stale checkout kept the passed day selected");
  await stale.close();

  const taxPage = await browser.newPage();
  taxPage.on("pageerror", (err) => fail("tax pageerror " + err.message));
  await taxPage.setViewport({ width: 1280, height: 800 });
  await taxPage.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
  await taxPage.evaluate(() => localStorage.clear());
  await taxPage.reload({ waitUntil: "networkidle0" });
  await taxPage.click('[data-view="inventory"]');
  await taxPage.waitForSelector("#tax-rate");
  await taxPage.$eval("#tax-rate", (el) => {
    el.value = "50";
    el.dispatchEvent(new Event("change"));
  });
  const warned = await taxPage.$eval("#tax-error", (el) => el.textContent);
  if (!warned.includes("0 to 20")) fail("out-of-range tax did not show a warning");
  await taxPage.$eval("#tax-rate", (el) => {
    el.value = "20";
    el.dispatchEvent(new Event("input"));
  });
  const cleared = await taxPage.$eval("#tax-error", (el) => el.textContent.trim());
  if (cleared) fail("tax warning stayed after a valid value was re-entered: " + cleared);
  await taxPage.close();

  const footerPage = await browser.newPage();
  await footerPage.goto(BASE + "/#/page", { waitUntil: "networkidle0" });
  const footer = await footerPage.$eval(".sample-label", (el) => el.textContent.trim());
  if (footer !== "Sample prices and dates") fail("footer sample label is " + footer);
  await footerPage.close();

  for (const width of [320, 390, 768, 1280]) {
    const fontPage = await browser.newPage();
    const fontUrls = [];
    fontPage.on("request", (req) => {
      if (req.resourceType() === "font" || req.url().includes(".woff")) fontUrls.push(req.url());
    });
    await fontPage.setViewport({ width, height: 900 });
    await fontPage.goto(BASE + "/", { waitUntil: "networkidle0" });
    await fontPage.evaluate(() => document.fonts.ready);
    const bad = fontUrls.filter((url) => url.includes("fonts.googleapis.com") || url.includes("fonts.gstatic.com") || !url.includes("/fonts/"));
    if (!fontUrls.length) fail("no self-hosted fonts loaded at " + width);
    if (bad.length) fail("font request was not a self-hosted path at " + width + ": " + bad.join(", "));
    await fontPage.close();
  }

  for (const width of [320, 390, 768]) {
    const tapePage = await browser.newPage();
    await tapePage.setViewport({ width, height: 980 });
    await tapePage.goto(BASE + "/#/ledger", { waitUntil: "networkidle0" });
    await tapePage.evaluate(() => document.fonts.ready);
    await new Promise((resolve) => setTimeout(resolve, 400));
    const tapeHits = await tapePage.evaluate(() => {
      const hits = [];
      const tapes = [...document.querySelectorAll(".product-card .tape")];
      const interactive = [...document.querySelectorAll("a, button, input, select, textarea")];
      for (const tape of tapes) {
        const card = tape.closest(".product-card");
        const t = tape.getBoundingClientRect();
        const c = card.getBoundingClientRect();
        const overlap = Math.max(0, Math.min(t.bottom, c.bottom) - Math.max(t.top, c.top));
        const ratio = overlap / t.height;
        if (ratio < 0.4 || ratio > 0.6) {
          hits.push((card.querySelector("h3")?.textContent || "card").trim() + " tape overlap " + ratio.toFixed(2));
        }
        for (const el of interactive) {
          if (card.contains(el)) continue;
          const b = el.getBoundingClientRect();
          if (b.width < 1 || b.height < 1) continue;
          if (t.left < b.right && t.right > b.left && t.top < b.bottom && t.bottom > b.top) {
            hits.push((card.querySelector("h3")?.textContent || "card").trim() + " / " + (el.textContent || el.tagName).trim().slice(0, 24));
          }
        }
      }
      return hits;
    });
    if (tapeHits.length) fail("tape overlapped an interactive element at " + width + ": " + tapeHits.slice(0, 4).join("; "));
    await tapePage.close();
  }
} catch (err) {
  fail(err.stack || err.message);
} finally {
  await browser.close();
}

if (fails.length) {
  console.log("FAILED " + fails.length);
  process.exit(1);
}
console.log("PASS");
