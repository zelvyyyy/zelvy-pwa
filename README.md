# Zelvy Achar Store — PWA v3

A mobile-first storefront and single-admin store management app built with React, Vite, TypeScript and Supabase. Customers shop as guests. Checkout supports Cash on Delivery and manual UPI transfer (paid outside the website, then manually verified by the administrator).

## What is included

### Customer storefront
- Responsive, installable PWA storefront with product catalogue, categories, search, product details and cart.
- Guest checkout; no customer account required.
- Indian address form with 10-digit mobile and 6-digit PIN validation.
- COD checkout and manual UPI checkout. No payment gateway is included.
- UPI ID, optional QR image and UPI deep link in the payment instructions screen.
- Customer enters a UPI UTR/reference after transferring money. This moves the payment to `submitted` — it does NOT mark it paid.
- Order tracking using order number + checkout mobile number. The customer lookup RPC returns limited order details only.

### Admin control room
- Supabase email/password admin login checked against protected `app_metadata.role = admin`.
- Overview metrics, recent orders and a payment-review queue.
- Add/edit/hide products, upload product photos, add additional jar-size variants.
- Inventory quantities editable per product variant.
- Search/filter orders, update fulfilment status, review UPI references, mark paid or reject with a note.
- Store settings: UPI ID/name/QR, enable UPI/COD, flat shipping charge, free-shipping threshold and WhatsApp support number.
- V3 Design Studio: editable announcement bar, three hero carousel slides, banner image uploads, owner name, homepage story copy/image, catalogue heading/subtitle, tagline and primary/accent colours.
- Owner (Sumita Banerjee) is prominently displayed in every hero slide and in the footer.
- Admin-managed product sold-count labels; category filter sold totals are calculated from these product labels.
- Reports tab: verified revenue, delivered order/unit counts, category-wise units sold, top products, monthly collections and operations snapshot. Reports are computed from recorded orders; sold units count delivered orders with payment marked paid/collected.
- UPI orders cannot be packed/dispatched until an administrator marks the payment paid.
- COD orders are marked collected when the administrator marks them delivered.

### Database safety
- Atomic order placement with server-side price and stock checks.
- Customer-facing order lookup requires both order number and matching phone number, and reveals no delivery address/email.
- Customer UTR submission never changes the payment to `paid`.
- Only the admin RPC can approve/reject a submitted manual UPI payment.
- Existing RLS policies keep order details and payment events admin-only.
- Service-role/secret keys are never used in browser code.

## Important payment model

Zelvy v2 uses **manual UPI verification**, not an integrated payment gateway. The customer sends money externally using their UPI app/QR, then submits the UTR/reference. The admin must check the incoming credit in the store's own UPI/bank app and click **Mark as paid**. A customer-submitted UTR is not proof of credit. Do not dispatch UPI orders until they are marked paid.

Payment states:
- `pending`: order created; no UTR submitted yet.
- `submitted`: customer says they paid and has submitted a UTR; admin review required.
- `paid`: administrator independently verified the incoming payment.
- `rejected`: reference could not be verified; customer can submit a corrected reference.
- `collected`: COD money collected at delivery.
- `refunded`: reserved for future refund workflow.

## 1. Requirements
- Node.js 22.12+ (LTS recommended).
- A Supabase project; choose Mumbai (`ap-south-1`) for Indian operations.
- GitHub and Cloudflare accounts for deployment.

## 2. Configure Supabase (new project)
1. Create the Supabase project.
2. In SQL Editor, run `supabase/migrations/202612190001_init_zelvy.sql`.
3. In a **separate** SQL Editor query, run `supabase/migrations/202612260001_zelvy_payment_workflow_v2.sql`.
4. In a **separate** SQL Editor query, run `supabase/migrations/202612260002_zelvy_storefront_analytics_v3.sql`.
5. Create your administrator in Authentication → Users → Add user.
6. Replace the email in `supabase/setup-admin.sql` with the exact administrator email; run that SQL. It sets `raw_app_meta_data.role = admin`. Do not put admin role in user-editable metadata.
7. Copy the Project URL and **publishable** key (not a secret/service-role key).
8. Copy `.env.example` to `.env.local` and fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
9. In Authentication → URL Configuration set the production Site URL and add `http://localhost:5173/**` and your production URL with `/**` to Redirect URLs.
10. In Data API settings ensure the `public` schema is listed under Exposed schemas. Current Supabase projects no longer automatically expose new public tables: this project migration includes explicit GRANT statements for the required tables and RPC functions, with RLS policies layered on top.

### Existing project already running Zelvy v2
Do **not** rerun V1 or V2. Run only `202612260002_zelvy_storefront_analytics_v3.sql` in Supabase SQL Editor. This adds the editable design fields and product sold-count value.

### Existing project already running Zelvy v1
Run V2 first (`202612260001_zelvy_payment_workflow_v2.sql`), then run V3 (`202612260002_zelvy_storefront_analytics_v3.sql`). Do not rerun V1.

## 3. Update an existing Cloudflare deployment
1. Back up your GitHub repository or create a branch before replacing files.
2. Copy the updated V3 source files into the repository root, preserving `.gitignore` and `.env.example`. Do not upload `.env.local`.
3. Commit and push to the production branch in GitHub Desktop.
4. Cloudflare Pages will build automatically. Confirm the V3 build succeeds.
5. Run the V3 SQL migration in Supabase before or alongside the website code update; V3 code queries the new `products.display_sold_count` and `store_settings` design columns.
6. After deployment, sign in as admin, open **Design studio**, set the WhatsApp number under **Store settings**, update banner photos/text and save.

## 4. Configure the payment settings
1. Sign in to the app using the admin account.
2. Open Admin → Store settings.
3. Enter the business UPI ID and the UPI account display name.
4. Optionally add a public UPI QR image URL or upload a QR image.
5. Enable manual UPI payments only after checking the UPI ID/QR is correct.
6. Keep COD enabled or disable it depending on your delivery operations.
7. Enter shipping charges and optional free-shipping threshold, then save.
8. Place a small test order and verify the complete payment review process before launch.

## 5. Run locally
```bash
npm install
npm run dev
```
Open `http://localhost:5173`.

## 6. Verify production build
```bash
npm run build
npm run preview
```

## 7. Deploy to Cloudflare Pages
- Push this folder to a GitHub repository.
- Create a Cloudflare Pages project connected to that repository.
- Framework preset: **Vite**.
- Build command: `npm run build`.
- Build output directory: `dist`.
- Add build environment variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
- After deployment, add the production website URL to Supabase Auth URL Configuration.

## 8. Important launch limitations
- UPI is paid outside the website. There is no Razorpay/Cashfree/PayU/UPI payment gateway and no automatic bank confirmation/webhook.
- Admin verification is manual. The administrator must inspect their actual UPI/bank account and then mark the payment paid.
- A submitted UTR can be false or mistyped. Never trust the customer's button alone.
- Shipping is a configurable flat fee/free-shipping threshold; courier API, live shipping rates and PIN-code serviceability are not integrated.
- No automated WhatsApp/SMS/email notifications, courier tracking integration, tax invoices, refund payouts or payment gateway are included.
- Public guest checkout needs production abuse controls/rate limiting and operational monitoring before large-scale marketing.
- Configure product ingredients, allergens, net quantity, shelf-life, business details and applicable FSSAI/packaged-food compliance before selling.
- Supabase Free projects can pause after inactivity and do not provide automatic backups. Keep independent database backups and test restoring them.
