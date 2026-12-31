/* Canonical placeholder labels and icon sprite from the Milk Marks design spec. */

export const SPRITE = `
<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
<defs>
<symbol id="milk" viewBox="0 0 120 140">
<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M44 13h32v12H44z" fill="var(--icon-fill, transparent)"/>
<path d="M46 25v15c0 8-15 13-17 25-1 5-1 10-1 16v43c0 5 4 8 9 8h46c5 0 9-3 9-8V81c0-6 0-11-1-16-2-12-17-17-17-25V25" fill="var(--icon-fill, transparent)"/>
<path d="M36 63c2-8 10-12 14-18" stroke-width="1.6"/>
<path d="M48 19h3m6 0h6m6 0h3"/>
<path d="M28 70c20 4 44 4 64 0M28 116c20 4 44 4 64 0"/>
<path d="M30 77l60 1M30 110l60 1" stroke-width="1"/>
<path d="M60 80l12 13-12 13-12-13z"/>
<path d="M60 85c-2 4-5 6-5 9a5 5 0 0 0 10 0c0-3-3-5-5-9z" fill="currentColor" stroke-width="1"/>
<path d="M36 84v19m4-19v19m40-19v19m4-19v19M35 60c-3 3-4 5-4 7M37 124h46"/>
<path d="M82 58l5 10m-3-6 5 10M33 124v-3" stroke-width="1.4"/>
</g></symbol>
<symbol id="egg" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M67 12c-20 0-35 33-35 55 0 23 15 39 35 39s35-16 35-39c0-22-15-55-35-55z" fill="var(--icon-fill, transparent)"/>
<path d="M39 35C20 38 10 70 13 88c3 17 20 24 37 18" fill="var(--icon-fill, transparent)"/>
<path d="M42 35c-19 4-32 35-29 53 3 17 20 24 37 18" fill="var(--icon-fill, transparent)"/>
<path d="M62 27c-10 6-17 19-19 31" stroke-width="1.8"/>
<path d="M87 43l8 12m-5-3 6 14m-9-8 8 17m-8-9 7 16m-10-8 6 13m-12-5 5 10m-13-3 4 8" stroke-width="1.5"/>
<path d="M23 77l-2 12m7-9-1 12m7-9 1 10" stroke-width="1.5"/>
<circle cx="60" cy="65" r="1.4" fill="currentColor"/><circle cx="73" cy="55" r="1.2" fill="currentColor"/><circle cx="70" cy="77" r="1.3" fill="currentColor"/>
<path d="M15 110h92" stroke-width="1.5"/>
</g></symbol>
<symbol id="steer" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
<path d="M40 38C22 39 12 28 12 15c10 12 21 10 32 14m36 9c18 1 28-10 28-23-10 12-21 10-32 14"/>
<path d="M39 40 17 43c3 13 12 17 23 15m41-18 22 3c-3 13-12 17-23 15"/>
<path d="M39 39c12-12 30-12 42 0l5 25-9 17-4 21c-5 10-21 10-26 0l-4-21-9-17z" fill="var(--icon-fill, transparent)"/>
<path d="M47 29l6-10 7 7 7-7 6 10M48 38l12-7 12 7"/>
<path d="M42 59l10 3m26-3-10 3"/>
<circle cx="48" cy="63" r="1.5" fill="currentColor"/><circle cx="72" cy="63" r="1.5" fill="currentColor"/>
<path d="M47 84c8-5 18-5 26 0 8 7 5 17-3 20H50c-8-3-11-13-3-20z"/>
<ellipse cx="52" cy="92" rx="1.8" ry="2.5" fill="currentColor"/><ellipse cx="68" cy="92" rx="1.8" ry="2.5" fill="currentColor"/>
<path d="M60 36v35m-12-5 4 16m20-16-4 16" stroke-width="1.4"/>
</g></symbol>
<symbol id="honey" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="m60 10 17 10v20L60 50 43 40V20z" fill="var(--icon-fill, transparent)"/>
<path d="m26 30 17 10v20L26 70 9 60V40z" fill="var(--icon-fill, transparent)"/>
<path d="m60 50 17 10v20L60 90 43 80V60z" fill="var(--icon-fill, transparent)"/>
<path d="m94 30 17 10v20L94 70 77 60V40z" fill="var(--icon-fill, transparent)"/>
<path d="m26 70 17 10v20L26 110 9 100V80z" fill="var(--icon-fill, transparent)"/>
<path d="m94 70 17 10v20L94 110 77 100V80z" fill="var(--icon-fill, transparent)"/>
<path d="m60 90 17 10-17 10-17-10z"/>
<path d="m60 18 10 6v12l-10 6-10-6V24z" stroke-width="1.2"/>
<path d="m60 58 10 6v12l-10 6-10-6V64z" fill="currentColor" stroke-width="1.2"/>
</g></symbol>
<symbol id="bee" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M53 49C25 12 8 35 28 51c8 7 18 8 25 7m14-9c28-37 45-14 25 2-8 7-18 8-25 7"/>
<path d="M49 60C20 51 15 77 35 81c10 2 17-5 20-10m16-11c29-9 34 17 14 21-10 2-17-5-20-10"/>
<ellipse cx="60" cy="66" rx="18" ry="32" fill="var(--icon-fill, transparent)"/>
<path d="M44 53h32M42 66h36M45 80h30M60 98v9M54 36l-6-12m18 12 6-12"/>
</g></symbol>
<symbol id="basket" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M32 53c0-48 56-48 56 0"/>
<path d="M39 51c0-36 42-36 42 0" stroke-width="1.3"/>
<path d="M22 48c-3-16 12-27 26-20 13-10 28 1 27 20" fill="var(--icon-fill, transparent)"/>
<path d="M30 34l9 5m5-13 9 5m5-1 8 5"/>
<path d="M76 51c-2-20 10-29 22-24 10 5 10 17 5 25" fill="var(--icon-fill, transparent)"/>
<path d="M91 27c-2-9 3-15 9-17 1 10-2 15-9 17z"/>
<path d="M18 55h84l-10 52H28z" fill="var(--icon-fill, transparent)"/>
<rect x="13" y="48" width="94" height="13" rx="2" fill="var(--icon-fill, transparent)"/>
<path d="M23 75h74m-71 16h68M41 61l2 46m17-46v46m20-46-2 46"/>
<path d="M30 83h10m15-16h5m15 16h12"/>
</g></symbol>
<symbol id="jar" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M34 18h52v15H34zM35 33c-12 4-14 12-14 23v47c0 5 4 8 9 8h60c5 0 9-3 9-8V56c0-11-2-19-14-23" fill="var(--icon-fill, transparent)"/>
<path d="M30 55h60v43H30zM23 44h74"/>
<path d="m60 61 13 7v15l-13 8-13-8V68z"/>
<path d="M44 20v11m10-11v11m12-11v11m10-11v11"/>
</g></symbol>
<symbol id="butter" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<rect x="22" y="38" width="76" height="46" rx="3" fill="var(--icon-fill, transparent)"/>
<path d="M22 54h76M38 38v46"/>
<path d="M50 62h28" stroke-width="1.5"/>
</g></symbol>
<symbol id="cream" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M40 28h40v12l10 12v48H30V52l10-12z" fill="var(--icon-fill, transparent)"/>
<path d="M34 68c12 8 40 8 52 0" stroke-width="1.5"/>
</g></symbol>
<symbol id="cheese" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M22 82 L60 28 L102 82 Z" fill="var(--icon-fill, transparent)"/>
<circle cx="58" cy="68" r="5"/>
<circle cx="76" cy="74" r="3.5"/>
</g></symbol>
<symbol id="curds" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M24 58c0 24 16 38 36 38s36-14 36-38" fill="var(--icon-fill, transparent)"/>
<path d="M24 58h72"/>
<circle cx="46" cy="74" r="6"/><circle cx="64" cy="80" r="5"/><circle cx="76" cy="70" r="4.5"/>
</g></symbol>
<symbol id="kefir" viewBox="0 0 120 120">
<g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
<path d="M42 22h36v14H42z"/>
<path d="M38 36h44v62c0 6-4 10-10 10H48c-6 0-10-4-10-10z" fill="var(--icon-fill, transparent)"/>
<path d="M46 58h28M46 72h28" stroke-width="1.5"/>
</g></symbol>
<symbol id="check" viewBox="0 0 24 24"><path d="M5 12.5 10 17.5 19 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="cart" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h16l-1 13H5zM8 9V6a4 4 0 0 1 8 0v3"/></g></symbol>
<symbol id="icon-search" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></g></symbol>
<symbol id="plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.2"/></symbol>
<symbol id="icon-cash" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="5" width="20" height="14" rx="1"/><circle cx="12" cy="12" r="3"/><path d="M5 9v6m14-6v6"/></g></symbol>
<symbol id="icon-card" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2" y="5" width="20" height="14" rx="1"/><path d="M2 10h20M6 15h4"/></g></symbol>
<symbol id="icon-phone" viewBox="0 0 24 24"><g fill="none" stroke="currentColor" stroke-width="1.8"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/></g></symbol>
<symbol id="arrow" viewBox="0 0 24 24"><path d="M4 12h15m-6-6 6 6-6 6" fill="none" stroke="currentColor" stroke-width="2"/></symbol>
</defs>
</svg>`;

export const VISUAL = {
  dairy: { key: "dairy", label: "Dairy", short: "DAIRY", num: "01", icon: "milk" },
  eggs: { key: "eggs", label: "Eggs", short: "HEN HOUSE", num: "02", icon: "egg" },
  meat: { key: "meat", label: "Meat", short: "MEAT", num: "03", icon: "steer" },
  hive: { key: "hive", label: "Honey & Wax", short: "THE HIVE", num: "04", icon: "honey" },
  market: { key: "market", label: "Market", short: "MARKET", num: "05", icon: "basket" },
};

export function visualKey(productOrCategory) {
  const cat = typeof productOrCategory === "string" ? productOrCategory : productOrCategory.category;
  if (cat === "dairy" || cat === "eggs" || cat === "meat" || cat === "hive") return cat;
  return "market";
}

export function visualMeta(productOrCategory) {
  return VISUAL[visualKey(productOrCategory)];
}

export function iconHref(product) {
  if (!product) return "#milk";
  if (product.category === "dairy") {
    if (product.art === "butter") return "#butter";
    if (product.art === "cream-jar" && /cream/i.test(product.name)) return "#cream";
    if (product.art === "cheese" && /curd/i.test(product.name)) return "#curds";
    if (product.art === "cheese") return "#cheese";
    if (/kefir|yogurt/i.test(product.name)) return "#kefir";
    return "#milk";
  }
  if (product.category === "hive") {
    return product.art === "honey" ? "#honey" : "#bee";
  }
  if (product.category === "pantry" && (product.art === "jam" || product.art === "cider")) return "#jar";
  return "#" + visualMeta(product).icon;
}

export function artBottom(product) {
  if (product.glassBottle) return "Returnable glass";
  if (product.id === "duck-eggs") return "By the half dozen";
  if (product.category === "eggs") return "By the dozen";
  if (product.category === "hive") return "From the hive";
  if (product.soldByWeight) return "By the pound";
  return product.unit;
}

export function productLabel(product, wash) {
  const meta = visualMeta(product);
  return (
    '<div class="product-art" aria-hidden="true"' +
    (wash ? ' data-wash="' + wash + '"' : "") +
    ">" +
    '<div class="art-top"><span>' +
    meta.short +
    "</span><span>" +
    meta.num +
    "</span></div>" +
    '<div class="art-oval"><svg aria-hidden="true"><use href="' +
    iconHref(product) +
    '"/></svg></div>' +
    '<div class="art-bottom">' +
    artBottom(product) +
    "</div></div>"
  );
}

export function iconSvg(href, className) {
  return (
    '<svg class="' +
    (className || "icon") +
    '" aria-hidden="true"><use href="' +
    href +
    '"/></svg>'
  );
}
