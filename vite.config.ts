import { fileURLToPath } from 'node:url';

import mdx from '@mdx-js/rollup';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

import { resolveBrand } from './src/util/brand.ts';

// fills the %BRAND_*% placeholders in index.html (see src/util/brand.ts)
function brandHtml(env: Record<string, string>): Plugin {
  const brand = resolveBrand(env);
  const esc = (value: string) =>
    value
      .replace(/&/g, '&amp;')
      .replace(/"/g, '&quot;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  // absolute URLs for link previews only make sense when we know our origin
  const siteMeta = brand.siteUrl
    ? [
        `<meta property="og:url" content="${esc(brand.siteUrl)}" />`,
        `<meta property="og:image" content="${esc(brand.siteUrl)}/assets/logo256.png" />`,
        `<meta name="twitter:image" content="${esc(brand.siteUrl)}/assets/logo256.png" />`,
      ].join('\n    ')
    : '';

  return {
    name: 'brand-html',
    transformIndexHtml: html =>
      html
        .replace('<!-- %BRAND_SITE_META% -->', siteMeta)
        .replaceAll('%BRAND_NAME%', esc(brand.name))
        .replaceAll('%BRAND_DESCRIPTION%', esc(brand.description))
        .replaceAll('%BRAND_THEME_COLOR%', esc(brand.accent ?? '#d2a8ff')),
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd());
  return {
    // a brand can ship its own favicon/logos (see brands/)
    publicDir: env.VITE_BRAND_PUBLIC_DIR || 'public',
    plugins: [
      { enforce: 'pre', ...mdx({ include: /\.md$/ }) },
      react(),
      brandHtml(env),
    ],
    resolve: {
      alias: {
        'monaco-themes/themes': fileURLToPath(
          new URL('./node_modules/monaco-themes/themes', import.meta.url)
        ),
      },
    },
  };
});
