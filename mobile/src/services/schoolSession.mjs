const vaultKey = 'arion.school.session.v1';
const markerKey = '@arion/session';
const legacyKeys = ['@ses_auth_token', '@ses_auth_user', '@ses_selected_child_id'];

export function hostOrigin(value, development = false) {
  const url = new URL(value.trim());
  if (url.username || url.password || url.search || url.hash ||
      !/^\/(api\/?)?$/.test(url.pathname) ||
      (url.protocol !== 'https:' && !(development && url.protocol === 'http:'))) {
    throw new Error('Enter a secure school server address.');
  }
  return url.origin;
}

export function account(user) {
  const id = user?._id || user?.id;
  const school = user?.franchise?._id || user?.franchise || user?.studentDetails?.franchise?._id || '';
  if (!id || !user.role || user.workspaceDenied || ['super_admin','company_employee'].includes(user.role)) {
    throw new Error(user?.workspaceDenied?.message || 'Use an active school account to sign in.');
  }
  return [id, school, user.role].join('/');
}

// A separate non-secret marker prevents an orphaned keychain item surviving reinstall or logout.
export function createSession({ vault, prefs, nonce }) {
  let current = null;
  /** @type {Promise<unknown>} */
  let pending = Promise.resolve();
  /** @template T @param {() => Promise<T>} fn @returns {Promise<T>} */
  const serial = fn => {
    const work = pending.then(fn);
    pending = work.catch(() => {});
    return work;
  };
  async function erase() {
    current = null;
    const results = await Promise.allSettled([prefs.removeItem(markerKey), vault.remove(vaultKey)]);
    if (results.every(r => r.status === 'rejected')) throw new Error('Unable to clear saved sign-in.');
  }
  return {
    read: () => current,
    restore: host => serial(async () => {
      current = null;
      await prefs.multiRemove(legacyKeys);
      const marker = await prefs.getItem(markerKey);
      if (!marker) { await vault.remove(vaultKey); return null; }
      let saved;
      const raw = await vault.get(vaultKey);
      try { saved = JSON.parse(raw || 'null'); } catch { /* Clear invalid storage below. */ }
      if (saved?.marker !== marker || saved?.host !== host || !saved.account ||
          typeof saved.token !== 'string' || !saved.token) {
        await erase();
        return null;
      }
      current = saved;
      return saved;
    }),
    save: (host, token, user) => serial(async () => {
      if (!token || typeof token !== 'string') throw new Error('Missing sign-in credentials.');
      const entry = { host, token, account: account(user), marker: nonce() };
      await erase();
      await vault.set(vaultKey, JSON.stringify(entry));
      await prefs.setItem(markerKey, entry.marker);
      current = entry;
      return entry;
    }),
    select: (entry, id) => serial(async () => {
      if (!entry || current !== entry) return;
      await vault.set(vaultKey, JSON.stringify({ ...entry, child: id }));
      entry.child = id;
    }),
    clear: expected => serial(async () => {
      if (!expected || current === expected) await erase();
    })
  };
}

export function bindSession(api, session, expire) {
  // Resolve the token at dispatch. Never forward it to an absolute URL or a previous school.
  api.interceptors.request.use(config => {
    const entry = session.read();
    if (!/^\/(?![\\/])/.test(config.url) || config.baseURL !== api.defaults.baseURL) {
      throw new Error('Use the configured school API.');
    }
    if (entry && entry.host + '/api' === config.baseURL && !/^\/auth\/(login|google)$/.test(config.url)) {
      config.headers.Authorization = 'Bearer ' + entry.token;
      config.sessionMarker = entry.marker;
    }
    return config;
  }, error => { throw error; }, { synchronous: true });
  const active = config => config?.sessionMarker && config.sessionMarker === session.read()?.marker;
  let checking;
  api.interceptors.response.use(response => {
    if (response.config.sessionMarker && !active(response.config)) throw new Error('School session changed.');
    return response;
  }, async error => {
    const config = error.config;
    if (error.response?.status === 401 && active(config)) {
      const entry = session.read();
      if (config.url === '/auth/me') {
        try { await session.clear(entry); } finally { expire(entry); }
      } else if (config.url !== '/auth/logout') {
        // Provider failures also use 401. Only the identity endpoint can end a session.
        if (checking?.entry !== entry) {
          const task = api.get('/auth/me').catch(() => {}).finally(() => {
            if (checking?.entry === entry) checking = null;
          });
          checking = { entry, task };
        }
        await checking.task;
      }
    }
    throw error;
  });
}
