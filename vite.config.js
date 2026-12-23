import { defineConfig } from 'vite';
import { homepage } from './package.json' with { type: 'json' };

// The address of the site, for the picture and the link a pasted address shows. Write it once, as "homepage" in package.json. While that is empty, a
// build on Vercel uses the address Vercel gives the project.
const own = process.env.VERCEL_PROJECT_PRODUCTION_URL,
  site = (homepage || (own ? `https://${own}` : '')).replace(/\/*$/, '/');

const share = {
  name: 'share',
  transformIndexHtml: () => {
    const at = site === '/' ? './' : site,
      meta = (property, content) => ({ tag: 'meta', attrs: { property, content }, injectTo: 'head' });
    return [
      meta('og:image', `${at}share.jpg`),
      ...(at === './'
        ? []
        : [meta('og:url', at), { tag: 'link', attrs: { rel: 'canonical', href: at }, injectTo: 'head' }]),
    ];
  },
};

export default defineConfig({
  base: './', // so the build runs from any folder of any site
  plugins: [share],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 800 },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
