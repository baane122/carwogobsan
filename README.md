# Carwo Gobsan

An English and Somali Next.js storefront and staff dashboard for a kitchenware shop in Hargeisa. The storefront, order APIs, tracking pages and Mission Control share one deployment. Run it with a Next.js server so authentication, checkout and tracking work.

## Development

Use Node 22.18 or later. Run `npm ci`, copy `.env.local.example` to `.env.local`, and fill in the project settings. Run `npm run dev` or `npm run build && npm start`. Keep the Supabase service key, tracking secret and provider secrets on the server. Store the CLI access token separately from the app environment.

## Operations

- See [Supabase setup](supabase/README.md) for migration and administrator access. Signing up alone does not grant staff access.
- Manage inventory, published prices, categories, orders, destinations, home page content and health checks at `/admin`. The health report requires a signed-in staff account.
- The original browser-based admin did not share data between devices. If legacy records are present in the same browser profile, staff can export a local copy from Settings for reconciliation. The database import includes the repository catalog and the additional Facebook offers. It excludes unrelated example users and orders.
- Review active inventory and prices before confirming orders. [Facebook sources](supabase/facebook-sources.md) record advertised prices. Product illustrations are representative. Each Facebook offer starts with one reservation until the store enters its stock count. Unmatched original listings are held inactive.
- A delivery fee of zero means free delivery. An empty fee requests a quote. Staff enter the fee before confirming a quoted order. Confirm acceptance with the customer.
- Cash, ZAAD and eDahab are collected at handoff by default. Only enter verified payment numbers in Settings. When a number is set, confirm the receipt in the actual merchant account before marking it paid. The store phone is not used as a payment account.
- Hosted Stripe checkout is optional and disabled by default. Before enabling it, configure provider credentials and a signing secret for `/api/payments/webhook` with `checkout.session.completed` and `checkout.session.expired`. Verify test-mode events in a separate test environment.
- In Orders, open a delivery, issue a private rider link and provide it only to that rider. The rider must opt in and keep the page open for updates. A separate customer link is available from the receipt or dashboard. Do not forward it publicly. Stop or revoke location sharing after use. Reassigning a rider revokes the old link. Tracking coordinates are removed on delivery or cancellation.
- Check `/manifest.webmanifest` and `/sw.js` after releases. The service worker excludes account, order and location data. Increment the cache name when replacing static assets.
