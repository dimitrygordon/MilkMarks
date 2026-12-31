# Milk Marks

Demo farm market storefront and booth point of sale for Milk Marks. This branch rebuilds the old dairy inspection archive into a static proof of concept. `main` is unchanged and still serves the previous site.

The shop sells raw milk first, then eggs, meat, hive goods, pantry jars, garden goods, and soap. The storefront and the booth register share one catalog and one inventory in the browser.

## Run locally

No build step. ES modules need a local server:

```bash
python3 -m http.server 8080
```

Then open:

- Storefront: http://localhost:8080/
- Booth register: http://localhost:8080/pos.html

GitHub Pages can serve the same files. Keep `CNAME` as `milkmarks.com`. Do not merge this branch until you want the live domain to change.

## What works in demo mode

- Browse, search, and filter the ledger
- Product pages with placeholder ink-stamp art
- Your Tab cart drawer, bottle deposit, and bottle return credit
- Settle Up checkout: farm stand, farmers market, or local delivery
- Order confirmation receipt
- Booth register: tap to add, weight entry, discounts, tax, cash change, card stub, Venmo/other
- Shared inventory in `localStorage`
- Online orders list for the booth
- End of day ledger: sales by category, by tender, and item counts

Prices, days, places, and stock counts are sample values in `js/catalog.js`. Site copy lives in `js/copy.js`. Visual tokens and components live in `css/milkmarks.css`, with a small `css/app.css` overlay for this demo.

## Payments

No real payment processor is connected. Card flows use `js/payments.js`:

- `createPaymentIntent`
- `capture`
- `refund`

The mock provider waits briefly, then approves or declines. The UI labels every card attempt **Demo mode, no real charge**. Check **Simulate card decline** to see a refused card.

To plug in Stripe or Square later:

1. Keep the same three methods on a new adapter in `js/payments.js`.
2. Point `getPaymentProvider()` at that adapter.
3. Create PaymentIntents or Square payments on a server you control. Do not put secret keys in this static site.
4. Leave cash and pay-at-pickup as they are.

## Demo notes

- Raw milk notice is neutral and stays visible near raw milk and checkout. State rules still need a real legal review before launch.
- Goat Milk & Honey Soap assumes a goat milk source. Rename it if that is not true.
- Inventory, orders, and sales live in this browser only.

The previous dairy inspection archive was removed from this branch. Git history still has those files.
