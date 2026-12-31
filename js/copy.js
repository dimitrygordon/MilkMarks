/* Site copy from the Milk Marks writer draft. UI strings live here. */

export const COPY = {
  demoBanner: "Demo site. Prices, days, and places are sample values, not a live farm listing.",
  tagline: "Farm goods, written down plain.",
  heroHeadline: "Fresh off the farm and on the books.",
  heroSubhead:
    "Raw milk, pastured eggs, grass-fed beef, honey, and whatever came in from the garden this week. Order online, pick it up at the farm stand, and bring your bottles back.",
  heroPrimary: "Open the ledger",
  heroSecondary: "See what's fresh",
  heroSubheadPhone: "Raw milk, eggs, beef, honey, and garden goods.",
  aboutTitle: "About the farm",
  freshTitle: "What's fresh this week",
  freshBoardFooterPrefix: "Updated",
  freshBoardFooterSuffix: "mornings, after chores.",
  pickupTitle: "Pickup",
  deliveryTitle: "Delivery",
  depositTitle: "The bottle deposit",
  rawMilkTitle: "Raw milk notice",
  cartTitle: "Your tab",
  checkoutButton: "Settle up",
  addToOrder: "Add to order",
  emptyCart: "Nothing on the books yet.",
  soldOut: "All gone this week. Check back Monday.",
  accountTitle: "Your Page in the Ledger",
  orderHistory: "Past entries",
  notFound: "This page isn't in the ledger. Somebody tore it out or never wrote it.",
  confirmHeadline: "You're on the books.",
  confirmAlt: "Entered and accounted for.",
  posTitle: "Booth Register",
  posReceiptPaid: "Milk Marks · Paid in full · Thank you",
  storeReceipts: [
    "Paid in full. Thank you kindly.",
    "Bring the bottles back. They miss us.",
    "Kept cold. Carried home. Much obliged.",
    "The hens thank you. The cows are unbothered.",
  ],
};

export function lowStockLine(count, unit) {
  const n = Number(count);
  const label = Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100);
  const unitBit = unit ? " " + unit : "";
  return "Only " + label + unitBit + " left on the shelf.";
}

export function aboutParagraph(shop) {
  return (
    aboutParagraphs(shop).join(" ")
  );
}

export function aboutParagraphs(shop) {
  return [
    "We keep a ledger. Every pail, every dozen, every jar of honey goes in it, the same way stores did it when a family's account ran from spring planting to harvest.",
    "It started as a way to keep track of what the cows were giving. Now it's how we run the whole place. When you order from Milk Marks, your name goes in the book next to what you took home, and we know whose bottles are out and whose eggs to set aside on Thursday.",
    "We're a small farm in Willow Creek, on County Road 12. The cows are on grass when there's grass, the hens are out when the sun's up, and the bees go where they please. We'd be glad to have you on the books.",
  ];
}

export function pickupExplainer(shop) {
  return (
    "Order by " +
    shop.orderBy +
    " and pick up at the farm stand on " +
    shop.pickupDaysHours +
    ". Your order will be bagged with your name on it in the cooler by the door. Check off your name on the clipboard when you grab it."
  );
}

export function deliveryExplainer(shop) {
  return (
    "We drive a route on " +
    shop.deliveryDay +
    " through Willow Creek and the 47401 to 47408 zip codes. Orders of $" +
    shop.deliveryFreeOver.toFixed(0) +
    " or more ride free. Under that, delivery is $" +
    shop.deliveryFee.toFixed(0) +
    ". Leave a cooler on the porch if you won't be home, and we'll leave it in the shade."
  );
}

export function depositExplainer(shop) {
  const d = "$" + shop.bottleDeposit.toFixed(0);
  return (
    "Whatever we sell in returnable glass carries a " +
    d +
    " deposit for each item, and it shows on your receipt as its own line. Bring the bottle back rinsed and we'll take the deposit off your next order. Chipped or cracked bottles get recycled and the deposit stays put. We keep track of whose bottles are out, so you don't have to."
  );
}

export function depositCartLine(shop) {
  return (
    "Glass bottle deposit: $" +
    shop.bottleDeposit.toFixed(0) +
    " each. Bring it back rinsed and we'll credit you."
  );
}

export function rawMilkNotice(shop) {
  return (
    "Raw milk is not pasteurized. Keep it cold, at 40°F or below, and use it within " +
    shop.rawMilkDays +
    " days. Raw milk rules are different in every state, so read up on what applies where you live."
  );
}

export function confirmBody(firstName, method, day) {
  let place = "at the farm stand";
  if (method === "market") place = "at our farmers market booth";
  if (method === "delivery") {
    return (
      "Thanks, " +
      firstName +
      ". We wrote your order down and we'll have it ready for delivery on " +
      day +
      ". If something runs short, we'll call before we swap anything."
    );
  }
  return (
    "Thanks, " +
    firstName +
    ". We wrote your order down and we'll have it ready " +
    place +
    " on " +
    day +
    ". If something runs short, we'll call before we swap anything."
  );
}

export function confirmSmallLine(orderNo, dateLabel, monthName) {
  return "Entered in the " + (monthName || "December") + " ledger";
}

export function bottlesOutFooter(count) {
  return "Bottles out: " + count + " · Bring 'em back";
}

export function enteredLedgerFooter(dateLabel) {
  return "Entered in the ledger, " + dateLabel + ". Come see us again.";
}

export function bottlesDepositFooter(count, amountLabel) {
  return "Bottles out: " + count + ". Deposit held: " + amountLabel + ".";
}
