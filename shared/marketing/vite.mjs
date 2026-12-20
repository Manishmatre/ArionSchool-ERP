import fs from 'node:fs';
import path from 'node:path';
import { bySlug, slugFor, pathFor } from './pages.mjs';

export function marketing() {
  const images = ['arion-campuses.webp', 'arion-team.webp', 'arion-office.png', 'arion-register.png'];
  let assetDir;
  return {
    name: 'arion-public-website',
    configResolved(config) {
      assetDir = path.resolve(config.root, '../frontend/public');
    },
    configureServer(server) {
      for (const name of images) server.middlewares.use('/' + name, (_req, res) => {
        res.setHeader('Content-Type', name.endsWith('.png') ? 'image/png' : 'image/webp');
        res.end(fs.readFileSync(path.join(assetDir, name)));
      });
    },
    generateBundle() {
      for (const fileName of images) {
        this.emitFile({ type: 'asset', fileName, source: fs.readFileSync(path.join(assetDir, fileName)) });
      }
    },
    configurePreviewServer(server) {
      const dist = path.resolve(server.config.root, server.config.build.outDir);
      server.middlewares.use((req, res, next) => {
        const [pathname] = req.url.split('?');
        if (!['GET','HEAD'].includes(req.method) || pathname.startsWith('/api/') ||
          (/\.\w+$/.test(pathname) && !pathname.endsWith('.html'))) return next();
        const clean = pathname.replace(/\/index\.html$/, '/');
        const slug = slugFor(clean);
        const error = ['404', '500'].includes(slug);
        if (!error && Object.hasOwn(bySlug, slug) && pathFor(slug) !== pathname) {
          res.writeHead(301, { Location: pathFor(slug) + req.url.slice(pathname.length) });
          return res.end();
        }
        const file = error ? slug + '.html' : path.join(slug, 'index.html');
        fs.readFile(path.join(dist, file), (err, html) => {
          if (err) return next(err);
          res.writeHead(error ? Number(slug) : 200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(html);
        });
      });
    }
  };
}
