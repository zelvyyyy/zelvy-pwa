# Zelvy V3 — deploy the storefront upgrade

This guide assumes the current Zelvy V2 site is already deployed and working with Supabase + GitHub + Cloudflare Pages. V3 keeps the current checkout, COD and manual UPI verification flow; it adds the redesigned storefront and admin features.

## What V3 adds

- Full-width auto-rotating homepage banner carousel with slide controls.
- Sumita Banerjee is displayed on every banner as **Founder & Owner · Zelvy**.
- Floating WhatsApp contact button fixed to the side of the screen.
- Modern responsive shop, product cards, category filters, admin screens and mobile layouts.
- Admin → **Design studio** for editing banner text/images, owner name, brand tagline, announcement bar, homepage story text/image, shop heading/subtitle and primary/accent colours.
- Admin → **Products** field for the admin-maintained sold count displayed on each product; category filters total those product counts.
- Admin → **Reports** for verified collections, delivered orders/units, category-wise sales, best-selling products, monthly verified revenue and CSV export.

## Part 1 — update the existing Supabase project

Because your current production site is Zelvy V2, run **only the V3 migration**. Do not re-run V1 or V2.

1. Open the Supabase Dashboard and select your existing Zelvy project.
2. Open **SQL Editor** → **New query**.
3. On your computer, open `supabase/migrations/202612260002_zelvy_storefront_analytics_v3.sql` in Notepad.
4. Press `Ctrl+A`, then `Ctrl+C`.
5. Paste the whole file into the Supabase SQL Editor.
6. Click **Run** once.
7. A successful run should report success. If a red error appears, stop and copy the full error; do not repeatedly rerun the migration.
8. Optional: run `supabase/verify-v3.sql` as a separate query. It checks that the new fields exist and shows the current admin-entered sold-count totals.

The migration adds `products.display_sold_count` and new editable homepage fields to the existing `store_settings` row. Product and store-settings write access remains subject to the existing admin RLS policies.

## Part 2 — replace the GitHub repository files

1. Download and extract the V3 ZIP.
2. Open your existing local GitHub repository folder (the folder where `package.json` is directly visible).
3. Back up the current repository or create a separate Git branch before replacing files.
4. Open the extracted ZIP's `zelvy-pwa` folder.
5. Copy all its contents into your existing GitHub repository folder. Allow Windows to replace matching files.
6. Do **not** copy `.env.local`, `node_modules` or `dist` from your old folder. Do not upload any Supabase secret/service-role key. Keep `.env.local` only on your PC.
7. Open GitHub Desktop and inspect the Changes list. Confirm `.env.local` is not listed.
8. Commit with message `Zelvy V3 storefront and analytics upgrade`.
9. Push to the same branch connected to Cloudflare Pages (usually `main`).

## Part 3 — confirm Cloudflare deployment

No new Cloudflare environment variables are required. Keep the two existing **Build** variables:

- `VITE_SUPABASE_URL` — your existing Supabase project URL.
- `VITE_SUPABASE_PUBLISHABLE_KEY` — your existing Supabase publishable key.

Cloudflare Pages should start a build after the GitHub push. The build settings remain:

- Framework preset: Vite
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: blank, if `package.json` is at repository root

Open Cloudflare → Workers & Pages → your Zelvy Pages project → Deployments. Wait for the newest deployment to show **Success**. Open the Pages domain and refresh the site. The service-worker cache was versioned to help clients load the new assets.

## Part 4 — configure the new customer-facing design

1. Open the live Zelvy website.
2. Choose Admin and sign in with the existing authorised admin account.
3. Open **Store settings** and enter your WhatsApp Business number as digits only, including India's country code, e.g. `91XXXXXXXXXX`. Do not include `+`, spaces or hyphens. Save settings.
4. Open **Design studio**.
5. Confirm the owner name is **Sumita Banerjee**. It is prefilled, but the admin can edit it.
6. Edit the announcement bar, brand tagline, brand colours, homepage story text/image, shop heading and subtitle.
7. Edit the three carousel slides. You can edit the eyebrow, title, description and CTA label; paste an image URL or upload a JPG/PNG/WebP banner image (maximum 5 MB).
8. Click **Save & publish storefront design**.
9. Open the customer website in a fresh browser tab and verify the banner and owner credit.

The WhatsApp button remains visible on customer pages. It will open a direct chat to the configured business number after you save it in Store settings.

## Part 5 — update product sold-count labels

The sold count on customer product cards is an admin-maintained storefront label. It is useful for including verified sales that happened before online orders started.

1. Open Admin → **Products**.
2. Choose Edit on a product.
3. Enter the verified lifetime quantity in **Sold count to display on storefront**.
4. Save changes.
5. Repeat for each product. The customer product card shows the value, and each category filter shows the sum of the sold-count labels for its products.

Do not inflate these figures; keep them aligned with your actual sales records.

## Part 6 — use the Reports tab

Open Admin → **Reports**. The report includes:

- Recorded order count.
- Delivered, payment-verified order count.
- Verified revenue (paid UPI + collected COD, excluding cancellations).
- Units sold (delivered orders where payment is `paid` or `collected`).
- Category-wise sold units and best-selling products.
- Monthly verified collections.
- Cancelled orders and pending/review payments.
- CSV export for the loaded order line items.

For analytics, the app loads up to the latest 10,000 order records in pages. Category/product analysis uses the current product category linked through the order's variant. If a variant was deleted and its reference is null, the line may appear under `Other`.

## Part 7 — final mobile checks

On an Android phone, open the Pages website in Chrome and check:

1. Banner carousel fits the screen and controls work.
2. Sumita Banerjee owner credit is readable on each slide.
3. The WhatsApp button is visible at the side and opens your business chat.
4. Product cards remain readable in two columns.
5. Cart, checkout, UPI instructions and order tracking are usable without horizontal scrolling.
6. Admin tabs can scroll horizontally; Design studio and Reports remain usable on a narrow screen.

## Important limitations

- Manual UPI remains manual. Customers submit a UTR; the admin still verifies actual money receipt in the bank/UPI app before marking it paid. No payment gateway or automatic bank webhook has been introduced.
- The displayed product sold-count is manually set by the admin; the Reports tab separately derives actual verified delivered quantities from recorded orders.
- Report data is capped at the 10,000 most recent orders.
- WhatsApp is a `wa.me` contact link, not an automated WhatsApp API notification system.
- No courier API, live shipping calculator or PIN-code serviceability validation has been added.
- Package installation in the build environment timed out during this preparation, so a complete production bundle could not be built here. TypeScript source syntax and the V3 JSON migration default were checked; Cloudflare's deployment build is still the final build verification.
