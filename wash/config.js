// Public client config only. Never put a Stripe secret or Supabase service-role key here.
export const SUPABASE_URL = 'https://kjdubkeowcyuoazvpoyt.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_NZC6vzmXDYRLnRh2vDHWAg_VCDi3FQc';
export const FUNCTIONS_BASE = `${SUPABASE_URL}/functions/v1`;
// Set this to the Stripe publishable key (pk_live_… or pk_test_…) after creating it in Stripe.
// Leave empty to use the local demo card-on-file form.
export const STRIPE_PUBLISHABLE_KEY = '';
export const BUSINESS_NAME = 'Water Works Wash and Cleaning Service';
export const BUSINESS_SHORT_NAME = 'Water Works';
export const SLOGAN = 'Because your home is the center of your universe.';
export const TOS_VERSION = '2026-12-18-v1';

