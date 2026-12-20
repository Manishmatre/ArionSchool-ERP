import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import Site from './Site';
import { siteConfig } from './config.mjs';
import { bySlug, slugFor } from './pages.mjs';

const root = document.getElementById('root');
const slug = slugFor(location.pathname);
const app = <Site {...siteConfig(import.meta.env, import.meta.env.DEV)} slug={slug} />;
if (root.hasChildNodes()) {
  hydrateRoot(root, app);
} else {
  document.title = bySlug[slug].title + ' | ArionSchool ERP';
  createRoot(root).render(app);
}
