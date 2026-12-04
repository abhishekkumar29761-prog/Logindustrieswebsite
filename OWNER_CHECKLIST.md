# Owner checklist — things only you can do

The code for the store is finished and pushed. These steps need your own accounts
(Supabase, Google, hosting), so they could not be done from the code side.
Until they are done, the features listed under "Needs this" will not work.

## 0. Run these two migrations first  (≈ 2 minutes)
**Needs this:** product reviews, tagline, FAQs, Coming soon / Sold out, and add-ons.

In Supabase → **SQL Editor**, run each file once, in this order:

1. `api/supabase/migrations/202611210001_product_reviews.sql`
2. `api/supabase/migrations/202612040001_product_tagline_faqs.sql`
3. `api/supabase/migrations/202612040002_product_availability_addon.sql` (also redeploy API and web together)

A customer can review a product only after their order for it is marked **Delivered**,
and the review appears on the product page after you approve it under Admin → Reviews.

## Turn on "Continue with Google"  (≈ 10 minutes)
**Needs this:** the Google button on the customer sign-in page.

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) → set up the OAuth consent screen
   (External, app name "LOG Industries", then **Publish app**).
2. **Create credentials → OAuth client ID → Web application**. Under *Authorised redirect URIs* add
   `https://kjsajbdkafuvqylpziii.supabase.co/auth/v1/callback`.
3. Supabase → **Authentication → Sign In / Providers → Google** → enable, paste the Client ID and Client secret, Save.
4. Supabase → **Authentication → URL Configuration → Redirect URLs**, add:
   - `https://www.logindustries.com/user`
   - `https://logindustries.com/user`
   - `http://localhost:3000/user` (local testing)

## 1. Run the database migration  (≈ 1 minute)
**Needs this:** admin order notes, the "Cancelled by customer" tag, the enquiry inbox.

1. Open Supabase → your project → **SQL Editor** → New query.
2. Paste the contents of `api/supabase/migrations/202611300001_store_operations.sql`.
3. Click **Run**. You should see "Success. No rows returned".

## 2. Allow the password-reset link  (≈ 1 minute)
**Needs this:** "Forgot password?" for customers and admin.

1. Supabase → **Authentication → URL Configuration → Redirect URLs**.
2. Add `https://www.logindustries.com/user/reset-password`
   (and `http://localhost:3000/user/reset-password` if you test locally).
3. Save.

## 3. Set up email  (≈ 5 minutes)
**Needs this:** new-order emails to you, order confirmation / shipped / delivered
emails to customers, enquiry emails, password-reset emails are sent by Supabase itself.

1. Google Account → Security → turn on **2-Step Verification**.
2. Open https://myaccount.google.com/apppasswords and create an app password
   (name it "LOG Industries store"). Copy the 16-letter password.
3. Put these in `api/.env` **and** in your hosting provider's environment variables:

   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=industrieslog@gmail.com
   SMTP_PASS=<the 16-letter app password>
   SITE_URL=https://www.logindustries.com
   ```
4. Redeploy / restart the API.

Never share the app password in chat or commit it to git (`.env` is already ignored).

## 4. Decide the phone number
The site shows two numbers:
- **+91 99102 52510**  (footer "call", home page, emails)
- **+91 99102 52540**  (footer WhatsApp; privacy and refund policy say "Phone")

The Contact page now lists both. Tell me which is the main number (or if both stay)
and I'll make every page consistent.

## 5. Optional settings (add to `api/.env` and hosting when you want them)
| Setting | What it does | Default |
|---|---|---|
| `DELIVERY_FEE` | Flat home-delivery charge in ₹ | 0 (free) |
| `FREE_DELIVERY_ABOVE` | Waive the fee at this order value | 0 (never) |
| `MIN_ORDER_VALUE` | Smallest order accepted | 0 |
| `SERVICE_PIN_PREFIXES` | PIN code prefixes you deliver to, e.g. `110,122` | everywhere |
| `GOOGLE_PLACES_API_KEY` + `GOOGLE_PLACE_ID` | Show the live Google rating instead of "5.0 · 23" | static |
| `ADMIN_NOTIFY_EMAIL` | Where new-order emails go | industrieslog@gmail.com |

## 6. Run the end-to-end test once  (after steps 1–3)
This creates two temporary accounts in the live database, places and cancels one
test order, then deletes everything it created:

```
cd api
node scripts/smoke-order-flow.js --yes
```
Every line should say PASS. If anything says FAIL, send me the output.

## 7. After deploying, quickly check by hand
- Place a real small order from your phone, confirm you receive the emails.
- In admin, move it Confirm → Packing → Send for delivery → Delivered.
- Try "Forgot password?" on both `/user` and `/admin/login`.
