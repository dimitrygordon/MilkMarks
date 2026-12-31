/* Milk Marks catalog and demo config. One source of truth for storefront and POS. */

export const SHOP = {
  name: "Milk Marks",
  tagline: "Farm goods, written down plain.",
  location: "Willow Creek, on County Road 12",
  town: "Willow Creek",
  phone: "555-0148",
  email: "stand@milkmarks.farm",
  orderBy: "Tuesday at 6pm",
  pickupDaysHours: "Wednesday and Saturday, 8am to 1pm",
  deliveryDay: "Thursday",
  deliveryArea: "Willow Creek and the nearby 47401 to 47408 roads",
  deliveryFreeOver: 40,
  deliveryFee: 6,
  bottleDeposit: 2,
  taxRate: 0,
  rawMilkDays: 7,
  bakeDay: "Saturday",
  boardUpdatedDay: "Thursday",
  weekOf: "December 28, 2026",
  stateRule: "demo farm-direct pickup, state rule still to confirm",
  pickupDays: [
    { id: "wed-stand", weekday: 3, label: "Wednesday, farm stand", detail: "8am to 1pm, County Road 12" },
    { id: "sat-stand", weekday: 6, label: "Saturday, farm stand", detail: "8am to 1pm, County Road 12" },
    { id: "thu-delivery", weekday: 4, label: "Thursday, local delivery", detail: "Willow Creek route" },
    { id: "sat-market", weekday: 6, label: "Saturday, farmers market", detail: "Town square booth" },
  ],
};

function localISO(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return date.getFullYear() + "-" + month + "-" + day;
}

export function nextWeekdayDate(weekday, from) {
  const start = from ? new Date(from) : new Date();
  const day = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const delta = (Number(weekday) - day.getDay() + 7) % 7;
  day.setDate(day.getDate() + delta);
  return localISO(day);
}

export function upcomingPickupDays(method, from) {
  const ids =
    method === "delivery"
      ? ["thu-delivery"]
      : method === "market"
        ? ["sat-market"]
        : ["wed-stand", "sat-stand"];
  return SHOP.pickupDays
    .filter((day) => ids.includes(day.id))
    .map((day) => ({ ...day, date: nextWeekdayDate(day.weekday, from) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export const CATEGORIES = [
  {
    id: "dairy",
    name: "The Dairy",
    stamp: "MILK",
    blurb:
      "Raw whole milk, cream, butter, kefir, yogurt, and cheese from our own cows. Bottled in glass and kept cold until you take it home.",
  },
  {
    id: "eggs",
    name: "The Hen House",
    stamp: "NEST",
    blurb:
      "Eggs from hens that spend their days outside scratching at things. Brown, cream, and the odd green one. Shell colors vary. The hens don't take requests.",
  },
  {
    id: "meat",
    name: "The Butcher Block",
    stamp: "BLOCK",
    blurb:
      "Grass-fed beef, pastured pork, and chicken, cut and frozen. Bones, tallow, and lard for the folks who cook the old way.",
  },
  {
    id: "hive",
    name: "The Hive",
    stamp: "HIVE",
    blurb:
      "Raw honey by the jar and beeswax made into candles, balm, and food wraps. The bees did most of the work.",
  },
  {
    id: "pantry",
    name: "The Pantry",
    stamp: "JAR",
    blurb:
      "Sourdough on bake days, jam in season, and a few other things somebody here was too stubborn to buy at the store.",
  },
  {
    id: "garden",
    name: "The Garden & Fence Row",
    stamp: "ROW",
    blurb:
      "Produce as it comes in and cut flowers when they're blooming. If it's not on the board, it's not ripe yet.",
  },
  {
    id: "wash",
    name: "The Wash Shelf",
    stamp: "SOAP",
    blurb: "Tallow and goat milk soap, cut by hand. Plain bars that work.",
  },
  {
    id: "shares",
    name: "Milk Share",
    stamp: "SHARE",
    blurb: "A weekly box: milk, eggs, and butter, written down as one entry.",
  },
];

export const FRESH_BOARD = [
  { item: "Raw whole milk, half gallon", status: "plenty" },
  { item: "Cream, pint", status: "12 jars" },
  { item: "Butter, salted", status: "8 pounds" },
  { item: "Eggs, dozen", status: "30 dozen" },
  { item: "Ground beef", status: "plenty" },
  { item: "Ribeye", status: "4 left" },
  { item: "Honey, spring", status: "going fast" },
  { item: "Sourdough (Saturday bake)", status: "order by Fri" },
  { item: "Tomatoes", status: "first of the year" },
  { item: "Zinnias, bunch", status: "10 bunches" },
];

export const FRESH_BOARD_NOTE = "Hens slowed down with the cold. Get your eggs early.";

export const PRODUCTS = [
  {
    id: "raw-milk-half",
    name: "Raw Whole Milk",
    category: "dairy",
    unit: "half gallon",
    price: 7,
    stock: 22,
    featured: true,
    fresh: true,
    glassBottle: true,
    rawMilk: true,
    art: "milk-bottle",
    description:
      "Straight from our cows, cooled, and bottled in glass. The cream rises to the top, so give it a shake or skim it off.",
  },
  {
    id: "raw-milk-gallon",
    name: "Raw Whole Milk",
    category: "dairy",
    unit: "gallon",
    price: 12,
    stock: 16,
    featured: true,
    fresh: true,
    glassBottle: true,
    rawMilk: true,
    art: "milk-bottle",
    description:
      "Straight from our cows, cooled, and bottled in glass. The cream rises to the top, so give it a shake or skim it off.",
  },
  {
    id: "raw-milk-quart",
    name: "Raw Whole Milk",
    category: "dairy",
    unit: "quart",
    price: 4,
    stock: 10,
    featured: false,
    fresh: true,
    glassBottle: true,
    rawMilk: true,
    art: "milk-bottle",
    description:
      "Straight from our cows, cooled, and bottled in glass. The cream rises to the top, so give it a shake or skim it off.",
  },
  {
    id: "cream-pint",
    name: "Cream",
    category: "dairy",
    unit: "pint",
    price: 6,
    stock: 12,
    featured: true,
    fresh: true,
    glassBottle: true,
    art: "cream-jar",
    description: "Skimmed off the top of the milk. Thick enough to stand a spoon in on a good week.",
  },
  {
    id: "butter-salted",
    name: "Butter",
    category: "dairy",
    unit: "half pound",
    price: 7.5,
    stock: 16,
    featured: true,
    art: "butter",
    description:
      "Churned from our cream and salted a little. Yellower in summer when the cows are on fresh grass.",
  },
  {
    id: "butter-unsalted",
    name: "Unsalted Butter",
    category: "dairy",
    unit: "half pound",
    price: 7.5,
    stock: 10,
    art: "butter",
    description: "Same butter, no salt. For bakers and people who like to decide for themselves.",
  },
  {
    id: "kefir-quart",
    name: "Kefir",
    category: "dairy",
    unit: "quart",
    price: 6.5,
    stock: 11,
    glassBottle: true,
    art: "cream-jar",
    description:
      "Milk cultured with kefir grains until it's tangy and a little fizzy. Drink it plain or put it in a smoothie.",
  },
  {
    id: "yogurt-quart",
    name: "Yogurt",
    category: "dairy",
    unit: "quart",
    price: 6,
    stock: 13,
    glassBottle: true,
    art: "cream-jar",
    description: "Thick, plain, and tart. No sugar added. Add your own honey from the Hive shelf.",
  },
  {
    id: "farmhouse-cheese",
    name: "Farmhouse Cheese",
    category: "dairy",
    unit: "wedge",
    price: 9,
    stock: 9,
    art: "cheese",
    description: "A simple aged cheese made in small batches. Ask what's in the cave this week.",
  },
  {
    id: "cheese-curds",
    name: "Fresh Cheese Curds",
    category: "dairy",
    unit: "half pound",
    price: 6.5,
    stock: 8,
    fresh: true,
    art: "cheese",
    description: "Squeaky the day they're made. They don't stay squeaky long, so eat them in the truck.",
  },
  {
    id: "pasture-eggs",
    name: "Pasture Eggs",
    category: "eggs",
    unit: "dozen",
    price: 6.5,
    stock: 30,
    featured: true,
    fresh: true,
    art: "eggs",
    description:
      "From hens that live outside and eat bugs, grass, and our kitchen scraps. Colors vary. Yolks run orange.",
  },
  {
    id: "duck-eggs",
    name: "Duck Eggs",
    category: "eggs",
    unit: "half dozen",
    price: 7,
    stock: 8,
    art: "eggs",
    description: "Bigger than a hen egg, richer yolk, thicker shell. Bakers love them.",
  },
  {
    id: "ground-beef",
    name: "Ground Beef",
    category: "meat",
    unit: "1 lb",
    price: 9.5,
    stock: 18,
    featured: true,
    fresh: true,
    art: "beef",
    description: "Grass-fed, 80/20, frozen flat so it thaws fast. The workhorse of the freezer.",
  },
  {
    id: "ribeye",
    name: "Ribeye Steak",
    category: "meat",
    unit: "lb",
    price: 22,
    stock: 4.2,
    soldByWeight: true,
    art: "beef",
    description: "Well marbled and cut thick. Salt, a hot pan, and leave it alone.",
  },
  {
    id: "sirloin",
    name: "Sirloin Steak",
    category: "meat",
    unit: "lb",
    price: 16,
    stock: 6.5,
    soldByWeight: true,
    art: "beef",
    description: "Leaner than a ribeye, cheaper too, and plenty of flavor. A good weeknight steak.",
  },
  {
    id: "chuck-roast",
    name: "Chuck Roast",
    category: "meat",
    unit: "lb",
    price: 12,
    stock: 7.8,
    soldByWeight: true,
    art: "beef",
    description: "Low and slow on a Sunday. Comes out falling apart.",
  },
  {
    id: "soup-bones",
    name: "Soup Bones",
    category: "meat",
    unit: "lb",
    price: 4.5,
    stock: 14,
    soldByWeight: true,
    art: "bone",
    description:
      "Marrow and knuckle bones for broth. Roast them first and your kitchen will smell like your grandmother's.",
  },
  {
    id: "beef-tallow",
    name: "Beef Tallow",
    category: "meat",
    unit: "pint",
    price: 8,
    stock: 12,
    art: "fat-jar",
    description:
      "Rendered from our grass-fed beef fat. For frying potatoes, seasoning cast iron, or making soap.",
  },
  {
    id: "pork-chops",
    name: "Pastured Pork Chops",
    category: "meat",
    unit: "lb",
    price: 10.5,
    stock: 8.6,
    soldByWeight: true,
    art: "pork",
    description: "Thick cut from pigs raised outside. Don't cook them gray.",
  },
  {
    id: "bacon",
    name: "Bacon",
    category: "meat",
    unit: "1 lb",
    price: 12,
    stock: 7,
    featured: true,
    art: "pork",
    description: "Smoked and sliced. Sells out first, every time.",
  },
  {
    id: "leaf-lard",
    name: "Leaf Lard",
    category: "meat",
    unit: "pint",
    price: 7.5,
    stock: 10,
    art: "fat-jar",
    description:
      "Rendered from the fat around the kidneys, the cleanest lard there is. The old secret to flaky pie crust.",
  },
  {
    id: "whole-chicken",
    name: "Whole Chicken",
    category: "meat",
    unit: "each",
    price: 18,
    stock: 9,
    art: "chicken",
    description: "Pasture raised, dressed, and frozen. Roast it, then make stock from what's left.",
  },
  {
    id: "lamb-shoulder",
    name: "Lamb Shoulder",
    category: "meat",
    unit: "lb",
    price: 13.5,
    stock: 5.4,
    soldByWeight: true,
    art: "lamb",
    description: "Shoulder from the spring lambs, cut for a slow roast. Weighed at the block and priced by the pound.",
  },
  {
    id: "raw-honey",
    name: "Raw Honey",
    category: "hive",
    unit: "1 lb jar",
    price: 12,
    stock: 14,
    featured: true,
    art: "honey",
    description:
      "Spun from our hives and strained, never heated. It'll crystallize eventually. Set the jar in warm water and it comes right back.",
  },
  {
    id: "comb-honey",
    name: "Comb Honey",
    category: "hive",
    unit: "8 oz",
    price: 13,
    stock: 6,
    fresh: true,
    art: "honey",
    description: "A square of honeycomb just as the bees built it. Chew the wax or spread the whole thing on toast.",
  },
  {
    id: "taper-candles",
    name: "Beeswax Taper Candles",
    category: "hive",
    unit: "pair",
    price: 9,
    stock: 14,
    art: "candle",
    description: "Hand dipped. They burn slow, drip little, and smell faintly of honey.",
  },
  {
    id: "beeswax-balm",
    name: "Beeswax Balm",
    category: "hive",
    unit: "tin",
    price: 4.5,
    stock: 20,
    art: "balm",
    description: "Beeswax, tallow, and oil for chapped hands. Made for farm winters.",
  },
  {
    id: "beeswax-wraps",
    name: "Beeswax Food Wraps",
    category: "hive",
    unit: "set of 3",
    price: 16,
    stock: 9,
    art: "wrap",
    description:
      "Cotton coated in beeswax. Warm it with your hands and fold it over a bowl or a half a lemon. Rinse in cool water.",
  },
  {
    id: "sourdough",
    name: "Sourdough Loaf",
    category: "pantry",
    unit: "loaf",
    price: 8,
    stock: 12,
    featured: true,
    fresh: true,
    art: "bread",
    description:
      "Flour, water, salt, and a starter older than some of the hens. Baked Saturday. Order ahead.",
  },
  {
    id: "seasonal-jam",
    name: "Seasonal Jam",
    category: "pantry",
    unit: "half pint",
    price: 7,
    stock: 15,
    art: "jam",
    description: "Whatever was ripe and plentiful: strawberry in spring, blackberry in summer, apple butter in fall.",
  },
  {
    id: "cider-half",
    name: "Sweet Cider",
    category: "pantry",
    unit: "half gallon",
    price: 7,
    stock: 10,
    glassBottle: true,
    art: "cider",
    description: "Pressed from fall apples and bottled in glass. Sweet cider, not hard. Deposit applies.",
  },
  {
    id: "produce-basket",
    name: "Produce Basket",
    category: "garden",
    unit: "basket",
    price: 18,
    stock: 8,
    featured: true,
    fresh: true,
    art: "greens",
    description: "A mix of what came in this week. You don't pick, the garden does. Check the board for what's in it.",
  },
  {
    id: "flower-bunch",
    name: "Cut Flower Bunch",
    category: "garden",
    unit: "bunch",
    price: 12,
    stock: 10,
    fresh: true,
    art: "flowers",
    description: "Zinnias, sunflowers, and whatever else is blooming along the fence. Wrapped in brown paper.",
  },
  {
    id: "heirloom-tomatoes",
    name: "Heirloom Tomatoes",
    category: "garden",
    unit: "lb",
    price: 4.5,
    stock: 6.5,
    soldByWeight: true,
    fresh: true,
    art: "tomato",
    description: "First of the year, mixed colors, priced by the pound. If they are on the board, they are ripe.",
  },
  {
    id: "tallow-soap",
    name: "Tallow Soap",
    category: "wash",
    unit: "bar",
    price: 6.5,
    stock: 18,
    art: "soap",
    description: "Made with our beef tallow and lye, cured six weeks. Hard bar, good lather, lasts.",
  },
  {
    id: "goat-honey-soap",
    name: "Goat Milk & Honey Soap",
    category: "wash",
    unit: "bar",
    price: 7,
    stock: 16,
    art: "soap",
    description:
      "A gentle bar for faces and little kids.",
  },
  {
    id: "milk-share-box",
    name: "Weekly Milk Share",
    category: "shares",
    unit: "box",
    price: 28,
    stock: 8,
    featured: true,
    glassBottle: true,
    rawMilk: true,
    art: "share",
    description:
      "One gallon of raw milk, one dozen pasture eggs, and a half pound of butter. Pickup on your stand day. Glass gallon deposit applies.",
  },
];

export function getProduct(id) {
  return PRODUCTS.find((p) => p.id === id) || null;
}

export const MILK_SIZES = ["raw-milk-quart", "raw-milk-half", "raw-milk-gallon"];

export function milkVariants() {
  return MILK_SIZES.map((id) => getProduct(id)).filter(Boolean);
}

export function getCategory(id) {
  return CATEGORIES.find((c) => c.id === id) || null;
}

export function productsInCategory(categoryId) {
  if (!categoryId || categoryId === "all") return PRODUCTS.slice();
  return PRODUCTS.filter((p) => p.category === categoryId);
}

export function featuredProducts() {
  return PRODUCTS.filter((p) => p.featured);
}

export function visualCategory(product) {
  if (product.category === "dairy" || product.category === "eggs" || product.category === "meat" || product.category === "hive") {
    return product.category;
  }
  return "market";
}

export function searchProducts(term, categoryId) {
  const q = (term || "").trim().toLowerCase();
  return PRODUCTS.filter((p) => {
    if (categoryId && categoryId !== "all") {
      if (categoryId === "market") {
        if (visualCategory(p) !== "market") return false;
      } else if (p.category !== categoryId && visualCategory(p) !== categoryId) {
        return false;
      }
    }
    if (!q) return true;
    const hay = [p.name, p.unit, p.description, p.category, p.id].join(" ").toLowerCase();
    return hay.includes(q);
  }).sort((a, b) => {
    const order = { dairy: 0, eggs: 1, meat: 2, hive: 3, market: 4 };
    return (order[visualCategory(a)] - order[visualCategory(b)]) || a.name.localeCompare(b.name);
  });
}

export function hasRawMilk(items) {
  return (items || []).some((line) => {
    const p = getProduct(line.id || line.productId);
    return p && p.rawMilk;
  });
}
