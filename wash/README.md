# Water Works Wash and Cleaning Service (`/wash/`)

Short display name: **Water Works**. Full legal / waiver name: **Water Works Wash and Cleaning Service**.

Public portal: `/wash/`  
Booking: `/wash/book.html`  
Account: `/wash/account.html`  
Admin: `/wash/admin/`  
Field reference (admin tab): **Pressure washing for dummies** — SH mix calculator, Gulfport suppliers, nozzles, D.B. Smith Field King 4-gal backpack sprayer care.
Terms & waiver: `/wash/terms.html`

Until Supabase and Stripe are connected, both pages run in **local demo mode** (`?demo=1` or the admin “Open demo mode” button). Demo data stays in the browser.

## Payment model

Customers stay on `/wash/`. There is no Stripe Checkout redirect.

1. The portal creates a Stripe **SetupIntent** (`pw-setup-intent`) and collects the card with Stripe Elements.
2. Only `stripe_customer_id`, `stripe_payment_method_id`, `card_brand`, `card_last4`, `card_exp_month`, and `card_exp_year` are stored. PAN/CVC never go to Supabase.
3. We charge on-site from `/wash/admin/` through `pw-charge-onsite`: $25 deposit / no-show, 50% upfront, remaining balance, full amount, or refund.
4. Cash jobs still require 50% cash upfront on arrival. First-time customers still pay the $25 First-Visit Deposit online with Card, Apple Pay, or Google Pay, even when the remaining balance is paid in cash.

## Booking waiver

A booking cannot be submitted until the customer checks the Terms box and types a full-name electronic signature. The job stores `tos_signature_name`, `tos_accepted_at`, and `tos_version` (`2026-12-18-v1`). Accepting the Terms constitutes signing the Release and Liability Waiver.

## Supabase setup

1. In the existing project (`kjdubkeowcyuoazvpoyt`), open the SQL editor and run `wash/supabase/schema.sql` (or apply `supabase/migrations/20261219050000_pw_schema.sql`).
2. Deploy the Edge Functions from `supabase/functions/` (copies also live in `wash/supabase/functions/`):
   - `pw-portal`
   - `pw-setup-intent`
   - `pw-charge-onsite`
   - `pw-sms`
   - `pw-geo`
   - `pw-property-lookup`
   - `pw-account`
3. Set function secrets:
   - `PW_STRIPE_SECRET_KEY` (or `STRIPE_SECRET_KEY`)
   - `PW_STRIPE_PUBLISHABLE_KEY`
   - optional: `PW_OWNER_EMAIL`, `RESEND_API_KEY`, `PW_OWNER_ALERT_WEBHOOK`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`
4. Put the Stripe publishable key in `wash/config.js` as `STRIPE_PUBLISHABLE_KEY`.
5. Confirm `admin_me` / `paige_private.need` still gate admin RPCs. Non-admins must receive `42501`.

## Local check

```bash
python3 -m http.server 8080
# open http://127.0.0.1:8080/wash/
# open http://127.0.0.1:8080/wash/book.html?demo=1
# open http://127.0.0.1:8080/wash/account.html?demo=1
# open http://127.0.0.1:8080/wash/admin/?demo=1
node --test tests/pw_*.test.mjs
```
