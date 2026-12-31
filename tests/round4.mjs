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
    [390, 844],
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
