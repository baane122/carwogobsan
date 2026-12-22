# Carwo Gobsan

An English and Somali Next.js storefront and staff dashboard for a kitchenware shop in Hargeisa. The storefront, order APIs, tracking pages and Mission Control share one deployment. Run it with a Next.js server so authentication, checkout and tracking work.

## Development

Use Node 22.18 or later. Run `npm ci`, copy `.env.local.example` to `.env.local`, and fill in the project settings. Run `npm run dev` or `npm run build && npm start`. Keep the Supabase service key, tracking secret and provider secrets on the server. Store the CLI access token separately from the app environment.

## Mission Control

Use the search button or press Ctrl/Command + K to jump to a tool. The mobile workspace menu includes all eleven screens.

- **Products** supports manual entry, category management, duplication as a hidden draft, price and stock adjustments and confirmed bulk visibility changes. Use the filtered CSV export to review selections.
- **Product photos** lets staff upload several angles, choose existing media or paste an HTTPS image URL. Put the main photo first with **Make cover**. Save up to ten photos per item, including the cover. Removing a photo from the product leaves the file in the media library. Customers can swipe, choose thumbnails or open a full-screen image on the product page. The cover remains the photo in product listings, the cart and WhatsApp cards.
- **Bulk import** reads the first visible Excel worksheet, UTF-8 CSV/TSV/text, selectable text from up to 12 PDF pages, and pasted price lists. Download a template on the page. The optional `gallery` column holds extra image URLs in display order, one per line within a cell or as a JSON array. Keep the cover in `image`. Split uploads into at most 100 products, 5 MB per source file and 64 KiB per reviewed request. Replace formulas with values. Review each row before saving. Scanned pages need text extraction first. Imports create hidden drafts in one transaction. Correct placeholder photos, stock, prices and translations before publishing.
- **Media library** stores public shop images. Choose existing photos in the catalog, import review or campaign editor. Upload only images intended for public display.
- **Home & banners** manages four reorderable bilingual campaigns, product picks, notices and section visibility. **WhatsApp drafts** previews and edits the order and quote text in both languages. These are public settings. Never include credentials or customer information in a template.
- **Photo sharing** uses one WhatsApp action per selection. A quote is suggested for inquiries, unavailable stock and delivery rates that need confirmation. The message includes a link to a public, read-only selection with the latest catalog prices. The URL encodes only language, request type, product IDs and quantities. Keep the aliases in `src/lib/selection-code.ts` in their original order so old links continue to work. The JPEG shows up to four photos and the product subtotal before delivery. Customers can share or save it separately. Opening a draft does not create an order or send a message.
- **Analytics** compares paid sales, items, fulfillment and payment mix by order date in Hargeisa time. CSV sales totals exclude cancelled and unpaid orders. The current stock view reflects the catalog at refresh time.
- **Orders** includes quote and payment queues. **Delivery** previews changes across selected zones. Review any failures before retrying. The customer price checker and pickup options are together at `/cart#delivery`.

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
