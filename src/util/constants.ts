import { resolveBrand } from './brand';
import { parseExpiryOptions, pickDefault } from './expiry';

export const brand = resolveBrand(import.meta.env);

export const bytebinUrl =
  import.meta.env.VITE_BYTEBIN_URL || 'https://api.pastes.dev/';
export const postUrl = bytebinUrl + 'post';
export const useQueryRouting =
  import.meta.env.VITE_USE_QUERY_ROUTING === 'true';

// per-paste expiry menu (needs a bytebin with Bytebin-Expiry support)
export const expiryOptions = parseExpiryOptions(
  import.meta.env.VITE_EXPIRY_OPTIONS
);
export const defaultExpiry = pickDefault(
  expiryOptions,
  import.meta.env.VITE_EXPIRY_DEFAULT
);

// end-to-end encryption toggle: 'default' (on), 'optional' (off), 'off' (hidden)
const e2eSetting = import.meta.env.VITE_E2E;
export const e2eMode: 'default' | 'optional' | 'off' =
  e2eSetting === 'default' || e2eSetting === 'off' ? e2eSetting : 'optional';
