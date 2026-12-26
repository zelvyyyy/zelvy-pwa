# Zelvy V3 upgrade guide (existing V2 production site)

This release upgrades the storefront presentation and admin tools while preserving the existing customer checkout, COD and manual UPI verification workflows.

## What changed

- Modern responsive storefront with a full-width, auto-rotating hero carousel.
- Each carousel slide displays **Sumita Banerjee — Founder & Owner, Zelvy**.
- Floating WhatsApp contact button at the right-middle of the screen. Add the business number in Admin → Store settings to connect it to the correct account.
- Admin → Design studio: edit owner name, brand tagline, announcement bar, three slide headings/descriptions/images/CTA labels, story text and brand colours. Banner images can be uploaded to Supabase Storage.
- Product editor: admin-maintained sold-count label per product. Category filters display the sum of the current product sold-count labels. Set this to the verified historic quantity for each product; it is a storefront label, not inferred from private customer orders.
- Admin → Reports: actual report data derived from orders. Verified units/category and product rankings count orders only when status is Delivered and payment status is Paid or Collected. Verified revenue includes Paid/Collected non-cancelled orders. It queries at most the latest 10,000 orders.
- Mobile layout improvements for navigation, banner, product cards, admin tabs, reports, design editor and floating WhatsApp control.

## Existing V2 Supabase project: run one migration only

1. Open Supabase Dashboard → your existing Zelvy project → SQL Editor.
2. Click New query.
3. Open `supabase/migrations/202612260002_zelvy_storefront_analytics_v3.sql` from this ZIP in Notepad.
4. Copy the complete SQL and paste it into SQL Editor.
5. Click Run once.
6. Confirm `Success. No rows returned` or otherwise inspect the SQL error before proceeding.

Do **not** rerun the V1 or V2 migrations on an existing V2 production database.

## Deploy V3 from GitHub to Cloudflare Pages

1. Extract this ZIP.
2. Open your existing local GitHub repository folder (the folder where `package.json` is directly visible).
3. Back up the current repo or create a new Git branch.
4. Copy the V3 project files from the extracted `zelvy-pwa` folder over the existing repository files. Allow replacement.
5. Do not copy `.env.local`, `node_modules`, or `dist`. The `.gitignore` excludes local secrets/build files.
6. In GitHub Desktop, review changes and confirm `.env.local` is not listed.
7. Commit with message `Zelvy V3 storefront and reporting upgrade`.
8. Push to the same production branch connected to Cloudflare Pages (usually `main`).
9. Cloudflare should automatically start a new deployment. Confirm its build status is **Success**.
10. Keep the existing Cloudflare Build variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. No new secret is required for V3.

Build settings remain: framework preset Vite, build command `npm run build`, output directory `dist`, root directory blank if `package.json` is at repository root.

## Configure the new design

1. Open the live Zelvy site and sign in through Admin.
2. Open **Store settings** and enter the WhatsApp number in international digits, India example `91XXXXXXXXXX` (no plus, spaces or punctuation). Save.
3. Open **Design studio**. Set the owner name (pre-filled as Sumita Banerjee), tagline, announcement bar, primary/accent colours and homepage story.
4. Edit the three hero slides. Paste an image URL or upload a JPG/PNG/WebP image (max 5 MB).
5. Click **Save & publish storefront design**.
6. Open the customer storefront on a phone and verify banner, owner credit, theme colours and WhatsApp button.

## Set product sold-count labels

1. Open Admin → Products.
2. Edit a product.
3. Enter its verified historic sold quantity in **Sold count to display on storefront**.
4. Save. The product card and its category filter will show the updated quantity.

The sold-count label is deliberately admin-editable so the business can include sales that happened before online orders began. Keep it truthful and update it as stock is sold.

## Reports interpretation

- **Verified revenue:** paid UPI and collected COD orders, excluding cancelled orders.
- **Delivered orders/units:** only delivered orders where payment is `paid` or `collected`.
- **Category and product sales:** joined through current product/variant records. Old line items with a deleted variant may be grouped as Other / use the order-time product name.
- **Monthly revenue:** grouped by the order creation month, not payout settlement date.
- **Record limit:** latest 10,000 order rows, requested in pages.

## Important

- V3 does not add a payment gateway or automated bank verification. Existing manual UPI review and COD flows remain unchanged.
- The WhatsApp button is visible on all storefront views. It will open the business chat directly once a valid support WhatsApp number is set in Store settings.
- Run `npm install` and `npm run build` locally if you have Node.js 22 installed. The ZIP's source syntax was checked, but package installation in the build environment timed out, so a completed production bundle has not been verified here. Cloudflare's build result is the final deployment verification.
