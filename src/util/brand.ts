// Instance branding, set at build time through VITE_BRAND_* variables
// (see .env.example). Shared by the app and vite.config.ts (for index.html),
// so it must not touch browser APIs.

export interface Brand {
  /** Short name, used in titles and the about panel. */
  name: string;
  /** Big logo text in the about panel. */
  banner: string;
  /** Image used instead of the banner text, e.g. /brand/logo-white.svg */
  logo?: string;
  /** Variant of the logo for light themes (falls back to logo). */
  logoLight?: string;
  /** Completes "<name> is ...". */
  tagline: string;
  /** Replaces the whole about-panel intro (name + tagline + pastebin comparison). */
  intro?: string;
  /** Meta/OpenGraph description. */
  description: string;
  /** Public URL of this instance, e.g. https://paste.example.com */
  siteUrl?: string;
  /** Where this instance's source code lives, e.g. your fork on GitHub. */
  sourceUrl?: string;
  /** Who runs this instance (shown next to the upstream copyright). */
  owner?: string;
  /** Accent colour for the logo, links and browser theme-color. */
  accent?: string;
  /** Theme used until the visitor picks one. */
  defaultTheme?: string;
  abuseEmail?: string;
  termsUrl?: string;
  privacyUrl?: string;
}

type Env = Record<string, string | boolean | undefined>;

export function resolveBrand(env: Env): Brand {
  const get = (key: string) => {
    const value = env[`VITE_BRAND_${key}`];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
  };

  const name = get('NAME') ?? 'paste';
  return {
    name,
    banner: get('BANNER') ?? `{${name}}`,
    logo: get('LOGO'),
    logoLight: get('LOGO_LIGHT'),
    tagline: get('TAGLINE') ?? 'a simple web app for writing & sharing code',
    intro: get('INTRO'),
    description: get('DESCRIPTION') ?? 'a simple pastebin.',
    siteUrl: get('URL')?.replace(/\/+$/, ''),
    sourceUrl: get('SOURCE_URL'),
    owner: get('OWNER'),
    // .env files treat an unquoted # as a comment, so accept bare hex too
    accent: get('ACCENT')?.replace(/^([0-9a-f]{3,8})$/i, '#$1'),
    defaultTheme: get('DEFAULT_THEME'),
    abuseEmail: get('ABUSE_EMAIL'),
    termsUrl: get('TERMS_URL'),
    privacyUrl: get('PRIVACY_URL'),
  };
}

export const UPSTREAM = {
  name: 'paste',
  repo: 'https://github.com/lucko/paste',
  site: 'https://pastes.dev',
  author: 'lucko',
  authorUrl: 'https://github.com/lucko',
};
