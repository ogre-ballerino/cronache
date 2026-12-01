import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rehypeHeadingIds, unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import { cardStyle } from './lib/card-style.mjs';
import { enabledCollections } from './lib/collections.mjs';
import { resolveConfig } from './config.mjs';
import rehypeHeadingLinks from './lib/rehype-heading-links.mjs';
import remarkWikilinks from './lib/remark-wikilinks.mjs';
import { findImageProblems } from './lib/image-budget.mjs';
import { findUnresolvedLinks } from './lib/wikilinks.mjs';

export { defineCampaign } from './config.mjs';

function routes({ features, discord }) {
  const pages = enabledCollections(features).flatMap(({ section, single }) =>
    single
      ? [[`/${section}`, `${section}.astro`]]
      : [
          [`/${section}`, `${section}/index.astro`],
          [`/${section}/[id]`, `${section}/[id].astro`],
        ]
  );
  const sheets = features.schede
    ? [
        ['/personaggi/[id]/scheda', 'personaggi/scheda.astro'],
        ['/personaggi/[id]/scheda/[snapshot].pdf', 'personaggi/scheda-pdf.ts'],
      ]
    : [];
  const bot = discord ? [['/bot.json', 'bot.json.ts']] : [];
  return [
    ...pages,
    ...sheets,
    ...bot,
    ['/cerca', 'cerca.astro'],
    ['/anteprime.json', 'anteprime.json.ts'],
    ['/anteprime/[section]/[id].png', 'anteprima.png.ts'],
  ];
}

function virtualModules(config, { root, contentDir, publicDir, sheetTemplate, coreDir }) {
  const require = createRequire(path.join(root, 'package.json'));
  // Relative paths are the site's own files; anything else is a package (fonts).
  const isOwn = (spec) => spec.startsWith('.');
  const resolveCss = (spec) => (isOwn(spec) ? path.resolve(root, spec) : require.resolve(spec));
  const card = cardStyle({
    fonts: config.css.filter((spec) => !isOwn(spec)).map(resolveCss),
    themes: config.css.filter(isOwn).map(resolveCss),
  });
  const modules = {
    'virtual:cronache/config': `export default ${JSON.stringify(config)};`,
    'virtual:cronache/paths': [
      `export const contentDir = ${JSON.stringify(contentDir)};`,
      `export const publicDir = ${JSON.stringify(publicDir)};`,
      `export const sheetTemplate = ${JSON.stringify(sheetTemplate)};`,
      `export const coreDir = ${JSON.stringify(coreDir)};`,
    ].join('\n'),
    'virtual:cronache/card': `export default ${JSON.stringify(card)};`,
    'virtual:cronache/styles': config.css.map((spec) => `import ${JSON.stringify(resolveCss(spec))};`).join('\n'),
  };
  return {
    name: 'cronache:virtual',
    resolveId: (id) => (id in modules ? `\0${id}` : undefined),
    load: (id) => (id.startsWith('\0') ? modules[id.slice(1)] : undefined),
  };
}

// A broken link renders as plain text and only warns while writing; a build
// must not publish it.
function assertLinksResolve(contentDir) {
  const unresolved = findUnresolvedLinks(contentDir);
  if (unresolved.length === 0) return;
  const list = unresolved.map(({ file, target }) => `  ${path.relative(contentDir, file)}: [[${target}]]`).join('\n');
  throw new Error(`[wikilinks] ${unresolved.length} unresolved link(s):\n${list}`);
}

function assertImagesFit(imagesDir) {
  const problems = findImageProblems(imagesDir);
  if (problems.length === 0) return;
  throw new Error(`[images] ${problems.length} image(s) to shrink:\n${problems.map((p) => `  ${p}`).join('\n')}`);
}

/** @param {import('./config.mjs').CampaignConfig} userConfig */
export default function cronache(userConfig) {
  const config = resolveConfig(userConfig);
  return {
    name: '@cronache/core',
    hooks: {
      'astro:config:setup': ({ command, config: astroConfig, updateConfig, injectRoute }) => {
        const root = fileURLToPath(astroConfig.root);
        const paths = {
          root,
          contentDir: path.join(root, 'src', 'content'),
          publicDir: fileURLToPath(astroConfig.publicDir),
          coreDir: fileURLToPath(new URL('.', import.meta.url)),
          sheetTemplate: config.features.schede
            ? fileURLToPath(new URL(`./assets/scheda-${config.features.schede}.pdf`, import.meta.url))
            : '',
        };
        if (command === 'build') {
          assertLinksResolve(paths.contentDir);
          assertImagesFit(path.join(paths.publicDir, 'images'));
        }

        updateConfig({
          trailingSlash: 'always',
          integrations: [sitemap()],
          markdown: {
            processor: unified({
              remarkPlugins: [[remarkWikilinks, { contentDir: paths.contentDir }]],
              rehypePlugins: [rehypeHeadingIds, rehypeHeadingLinks],
            }),
          },
          vite: { plugins: [virtualModules(config, paths)] },
        });
        for (const [pattern, page] of routes(config)) {
          injectRoute({ pattern, entrypoint: `@cronache/core/pages/${page}` });
        }
      },
    },
  };
}
