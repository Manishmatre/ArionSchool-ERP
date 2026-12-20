function publicUrl(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw Error('Expected a public HTTP(S) address');
  }
  return url;
}

export function siteConfig(env, dev = false) {
  const origin = publicUrl(env.VITE_SITE_URL || 'https://arionschool.com').origin;
  const portal = publicUrl(env.VITE_LMS_BASE_URL || (dev ? 'http://localhost:3000' : 'https://app.arionschool.com'));
  if (portal.pathname === '/') portal.pathname = '/login';
  const api = (env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');
  if (!/^\/(?!\/)/.test(api)) publicUrl(api);
  return { origin, portal: portal.href, api, email: env.VITE_SUPPORT_EMAIL, phone: env.VITE_SUPPORT_PHONE };
}
