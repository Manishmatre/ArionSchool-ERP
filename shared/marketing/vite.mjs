import fs from 'node:fs';
import path from 'node:path';
import { bySlug, slugFor, pathFor } from './pages.mjs';

export function marketing() {
  let image;
  return {
    name: 'arion-public-website',
    configResolved(config) {
      image = path.resolve(config.root, '../frontend/src/assets/school-morning.webp');
    },
    configureServer(server) {
      server.middlewares.use('/school-morning.webp', (_req, res) => {
        res.setHeader('Content-Type', 'image/webp');
        res.end(fs.readFileSync(image));
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'school-morning.webp', source: fs.readFileSync(image) });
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
