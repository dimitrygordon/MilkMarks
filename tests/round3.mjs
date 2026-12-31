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

async function addMilk(page) {
  await page.goto(BASE + "/#/item/raw-milk-half", { waitUntil: "networkidle0" });
  await page.click("#add");
}

async function placePickup(page, first) {
  await page.goto(BASE + "/#/settle", { waitUntil: "networkidle0" });
  await page.waitForSelector("#checkout-form");
  const day = await page.$eval("#day-select", (el) => el.value);
  if (!day) fail("checkout day was blank before submit");
  await page.$eval("#first", (el) => {
    el.value = "";
  });
  await page.type("#first", first);
  await page.type("#last", "Lee");
  await page.type("#phone", "555-0100");
  await page.click('#checkout-form button[type="submit"]');
  await page.waitForFunction(
    (name) => location.hash.includes("/entry/") && document.body.innerText.includes("Thanks, " + name + "."),
    { timeout: 4000 },
    first
  ).catch(() => {});
  return page.evaluate(() => ({
    hash: location.hash,
    text: document.body.innerText,
    orders: JSON.parse(localStorage.getItem("milkmarks.orders.v1") || "[]").length,
  }));
}

try {
  const page = await browser.newPage();
  page.on("pageerror", (err) => fail("pageerror " + err.message));
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(BASE + "/", { waitUntil: "networkidle0" });
  await page.evaluate(() => localStorage.clear());

  await addMilk(page);
  const first = await placePickup(page, "Ann");
  if (!first.hash.includes("/entry/") || first.orders !== 1 || !first.text.includes("Thanks, Ann.")) {
    fail("first order did not confirm");
  }

  await addMilk(page);
  const second = await placePickup(page, "Bea");
  if (!second.hash.includes("/entry/") || second.orders !== 2 || !second.text.includes("Thanks, Bea.")) {
    fail("second order in the same session did not confirm");
  }

  await addMilk(page);
  await page.goto(BASE + "/#/settle", { waitUntil: "networkidle0" });
  await page.waitForSelector("#day-select");
  for (const method of ["delivery", "market", "pickup", "delivery"]) {
    await page.click('input[name="method"][value="' + method + '"]');
    const day = await page.$eval("#day-select", (el) => ({
      value: el.value,
      required: el.required,
      label: el.selectedOptions[0] ? el.selectedOptions[0].textContent : "",
    }));
    if (!day.value || !day.label) fail("day blank after switching to " + method);
    if (!day.required) fail("day select is not required");
  }
  const fields = await page.evaluate(() =>
    ["street", "city", "state", "zip"].every((id) => document.getElementById(id))
  );
  if (!fields) fail("delivery address is not split into street, city, state, and ZIP");

  const pos = await browser.newPage();
  pos.on("pageerror", (err) => fail("pos pageerror " + err.message));
  for (const [width, height] of [
    [1280, 800],
    [1440, 900],
  ]) {
    await pos.setViewport({ width, height });
    await pos.goto(BASE + "/pos.html", { waitUntil: "networkidle0" });
    await pos.evaluate(() => localStorage.clear());
    await pos.reload({ waitUntil: "networkidle0" });
    const ids = await pos.evaluate(async () => {
      const mod = await import("/js/catalog.js");
      return mod.PRODUCTS.filter((p) => !p.soldByWeight).slice(0, 6).map((p) => p.id);
    });
    for (const id of ids) await pos.click('[data-add="' + id + '"]');
    const layout = await pos.evaluate(() => {
      const scroll = document.querySelector(".pos-cart-scroll");
      const rows = [...document.querySelectorAll(".cart-table tbody tr")];
      const cash = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cash");
      const box = scroll.getBoundingClientRect();
      const visible = rows.filter((row) => {
        const r = row.getBoundingClientRect();
        const fullyInside = r.top >= box.top - 1 && r.bottom <= box.bottom + 1;
        const hit = document.elementFromPoint(r.left + 12, r.top + 8);
        return fullyInside && hit && row.contains(hit);
      }).length;
      const cashBox = cash.getBoundingClientRect();
      return {
        height: Math.round(box.height),
        visible,
        cashVisible: cashBox.top >= 0 && cashBox.bottom <= window.innerHeight + 1,
      };
    });
    if (layout.visible < 4) fail(width + "x" + height + " shows " + layout.visible + " sale rows");
    if (!layout.cashVisible) fail(width + "x" + height + " cash button is off screen");
  }

  await pos.setViewport({ width: 1280, height: 800 });
  await pos.click('[data-tender="cash"]');
  await pos.waitForSelector("[data-cash]");
  const shortcuts = await pos.$$eval("[data-cash]", (els) => els.map((el) => el.textContent.trim()));
  if (shortcuts.join(",") !== "Exact,$20,$40,$100") fail("cash shortcuts " + shortcuts.join(","));
  await pos.click('[data-cash="exact"]');
  const tendered = await pos.$eval("#cash", (el) => el.value);
  if (!tendered) fail("Exact did not fill the cash amount");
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
