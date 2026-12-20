import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { pages, modules, guides, questions, bySlug, pathFor } from './pages.mjs';
import { siteConfig } from './config.mjs';

// Resolve the toolchain of the selected distribution (website or landing).
const require = createRequire(path.resolve('package.json'));
const { loadEnv } = await import(pathToFileURL(path.resolve('node_modules/vite/dist/node/index.js')));
const config = siteConfig(loadEnv('production', process.cwd(), 'VITE_'));
const { origin } = config;
const outfile = path.resolve('node_modules/.cache/marketing.cjs');
require('esbuild').buildSync({
  entryPoints: [path.resolve('../shared/marketing/render.jsx')],
  platform: 'node', format: 'cjs', bundle: true, outfile, nodePaths: [path.resolve('node_modules')],
  loader: { '.css': 'empty' }, define: { 'process.env.NODE_ENV': '"production"' }
});
const { render } = require(outfile);
const url = slug => origin + pathFor(slug);
const template = fs.readFileSync('dist/index.html', 'utf8');
if (!template.includes('<div id="root"></div>')) throw Error('Missing website root');
const esc = str => str.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const entries = [];
const redirects = [];

function schema(page) {
  const { slug, title, description } = page;
  const publisher = { '@id': origin + '/#publisher' };
  const graph = [{ ...publisher, '@type': 'Organization', name: 'ArionexTech', url: url('about') }];
  if (!slug) {
    graph.push({
      '@type': ['SoftwareApplication','Product'], name: 'ArionSchool ERP', description,
      applicationCategory: 'EducationalApplication', operatingSystem: 'Web', url: url(''),
      brand: publisher, publisher, image: origin + '/arionschool.svg'
    });
  } else {
    const group = modules.includes(page) ? 'features' : guides.includes(page) ? 'resources' : null;
    const crumbs = group ? ['', group, slug] : ['', slug];
    graph.push({
      '@type': 'BreadcrumbList', itemListElement: crumbs.map((key,i) => ({
        '@type': 'ListItem', position: i + 1, name: bySlug[key].name, item: url(key)
      }))
    });
    if (group === 'resources' || slug === 'blog') graph.push({ '@type': 'Article', headline: title, description, publisher, url: url(slug) });
    if (slug === 'features') graph.push({
      '@type': 'ItemList', name: 'School ERP modules',
      itemListElement: modules.map((m,i) => ({ '@type':'ListItem', position:i + 1, name:m.name, url:url(m.slug) }))
    });
    if (slug === 'faq') graph.push({
      '@type': 'FAQPage', mainEntity: questions.map(([name,text]) =>
        ({ '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text } }))
    });
  }
  return JSON.stringify({ '@context':'https://schema.org', '@graph': graph }).replaceAll('<', '\\u003c');
}

for (const page of pages) {
  const { slug } = page;
  const error = ['404','500'].includes(slug);
  const indexable = !error && slug !== 'login';
  const title = esc(page.title + (slug === 'about' ? '' : ' | ArionSchool ERP'));
  const description = esc(page.description);
  const image = origin + '/arion-campuses.webp';
  const head = `<title>${title}</title>
    <meta name="description" content="${description}">
    <meta name="robots" content="${indexable ? 'index,follow' : 'noindex,follow'}">
    ${error ? '' : `<link rel="canonical" href="${url(slug)}">`}
    <meta property="og:type" content="${guides.includes(page) || slug === 'blog' ? 'article' : 'website'}">
    <meta property="og:site_name" content="ArionSchool ERP">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${error ? origin + '/' + slug + '.html' : url(slug)}">
    <meta property="og:image" content="${image}">
    <meta property="og:image:width" content="1402">
    <meta property="og:image:height" content="1122">
    <meta name="twitter:image:alt" content="School leaders connecting two campuses">
    <meta property="og:image:alt" content="School leaders connecting two campuses">
    <meta name="twitter:card" content="summary">
    <meta name="twitter:title" content="${title}">
    <meta name="twitter:description" content="${description}">
    <meta name="twitter:image" content="${image}">
    ${indexable ? `<script type="application/ld+json">${schema(page)}</script>` : ''}
  </head>`;
  const html = template.replace('</head>', () => head)
    .replace('<div id="root"></div>', () => `<div id="root">${render({ slug, ...config })}</div>`);
  const file = error ? path.join('dist', slug + '.html') : path.join('dist', slug, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  if (indexable) entries.push(`  <url><loc>${url(slug)}</loc></url>`);
  if (!error && slug) redirects.push(`/${slug} /${slug}/ 301`);
}
fs.writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`);
fs.writeFileSync('dist/_redirects', [...redirects, '/* /404.html 404', ''].join('\n'));
fs.writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>\n`);
console.log(`Rendered ${pages.length} documents and ${entries.length} sitemap entries`);
