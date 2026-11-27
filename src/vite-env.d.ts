/// <reference types="vite/client" />
/// <reference types="mdx" />

interface ImportMetaEnv {
  readonly VITE_BYTEBIN_URL?: string;
  readonly VITE_USE_QUERY_ROUTING?: string;
  readonly VITE_E2E?: string;
  readonly VITE_EXPIRY_OPTIONS?: string;
  readonly VITE_EXPIRY_DEFAULT?: string;
  readonly VITE_BRAND_NAME?: string;
  readonly VITE_BRAND_BANNER?: string;
  readonly VITE_BRAND_LOGO?: string;
  readonly VITE_BRAND_LOGO_LIGHT?: string;
  readonly VITE_BRAND_PUBLIC_DIR?: string;
  readonly VITE_BRAND_TAGLINE?: string;
  readonly VITE_BRAND_INTRO?: string;
  readonly VITE_BRAND_DESCRIPTION?: string;
  readonly VITE_BRAND_URL?: string;
  readonly VITE_BRAND_SOURCE_URL?: string;
  readonly VITE_BRAND_OWNER?: string;
  readonly VITE_BRAND_ACCENT?: string;
  readonly VITE_BRAND_DEFAULT_THEME?: string;
  readonly VITE_BRAND_ABUSE_EMAIL?: string;
  readonly VITE_BRAND_TERMS_URL?: string;
  readonly VITE_BRAND_PRIVACY_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
