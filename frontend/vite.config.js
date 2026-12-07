import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, normalizePath } from 'vite';
import { access, copyFile, cp, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { localizePublicPath, publicPagePaths } from './src/i18n/localizedRoutes.js';
import { getNewsRouteSlug, slugify } from './src/utils/slugify.js';

const snapshotPrefix = 'preview-data/';

function previewSnapshot() {
  let config;
  let snapshot;
  return {
    name: 'public-cms-preview',
    configResolved(resolved) {
      config = resolved;
      snapshot = resolve(config.root, 'preview-data');
    },
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const prefix = config.base + snapshotPrefix;
        if (request.url?.startsWith(prefix)) {
          request.url = config.base + '@fs/' + normalizePath(snapshot) + '/' + request.url.slice(prefix.length);
        }
        next();
      });
    },
    async writeBundle() {
      await access(resolve(snapshot, 'shared/poems.json'));
      const output = resolve(config.root, config.build.outDir);
      await cp(snapshot, resolve(output, 'preview-data'), { recursive: true });
      const index = resolve(output, 'index.html');
      await copyFile(index, resolve(output, '404.html'));

      const readCollection = async (file) => JSON.parse(await readFile(resolve(snapshot, file), 'utf8'));
      const poems = await readCollection('shared/poems.json');
      for (const language of ['en', 'sq']) {
        const [news, awards, videos] = await Promise.all(
          ['news', 'awards', 'videoPoetry'].map((name) => readCollection(`${language}/${name}.json`)),
        );
        const paths = [
          ...publicPagePaths,
          ...poems.map(({ slug }) => `/poetry/${slug}`),
          ...awards.map(({ slug, title }) => `/awards/${slug || slugify(title)}`),
          ...videos.map(({ slug }) => `/poetry/video/${slug}`),
          ...news.filter(({ isExternal }) => !isExternal).map((article) => `/news/${getNewsRouteSlug(article, language)}`),
        ];
        for (const path of new Set(paths.map((route) => localizePublicPath(route, language)))) {
          if (!/^\/[a-z0-9/-]+$/i.test(path) || path.split('/').includes('..')) continue;
          const directory = resolve(output, path.slice(1));
          await mkdir(directory, { recursive: true });
          await copyFile(index, resolve(directory, 'index.html'));
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const contentMode = env.VITE_CONTENT_MODE || 'production';
  if (contentMode !== 'preview' && contentMode !== 'production') {
    throw new Error('VITE_CONTENT_MODE must be preview or production.');
  }

  if (env.VITE_API_BASE_URL) {
    const api = new URL(env.VITE_API_BASE_URL);
    if (!['http:', 'https:'].includes(api.protocol) || api.username || api.password || api.search || api.hash) {
      throw new Error('VITE_API_BASE_URL must be a public HTTP(S) URL without credentials, a query, or a fragment.');
    }
  }

  return {
    plugins: [react(), ...(contentMode === 'preview' ? [previewSnapshot()] : [])],
    base: env.VITE_BASE_PATH || '/Lulzim_Tafa/',
  };
});
