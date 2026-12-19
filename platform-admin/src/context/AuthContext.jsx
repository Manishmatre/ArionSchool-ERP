import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/platformApi';

const AuthContext = createContext(null);
const grants = { '/': 'overview', '/reports': 'reports', '/support': 'support', '/sales': 'sales', '/billing': 'finance', '/finance': 'finance', '/health': 'health' };
export const can = (user, permission) => user?.role === 'super_admin' || !!user?.permissions?.includes(permission);
export const accessible = (user, path) => user?.customer ? path === '/help' : !!user && path !== '/help' && can(user, grants[path] || 'admin');
export const home = user => user?.customer ? '/help' : Object.keys(grants).find(path => accessible(user, path)) || '/login';
const schoolRoles = ['school_owner','school_admin','principal','vice_principal','franchise_admin'];
function clear() {
  localStorage.removeItem('arion_platform_token');
  localStorage.removeItem('arion_platform_user');
  localStorage.removeItem('arion_support_session');
}
async function session(customer) {
  const result = await api.get(customer ? '/auth/me' : '/platform-admin/session');
  const user = result.data.user;
  if (customer && !schoolRoles.includes(user?.role)) throw new Error('School administrator account required.');
  return { ...user, customer };
}
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let live = true;
    const token = localStorage.getItem('arion_platform_token');
    if (!token) setLoading(false);
    else session(localStorage.getItem('arion_support_session') === '1')
      .then(u => { if (live) setUser(u); })
      .catch(() => { if (live) clear(); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, []);
  const login = async (email, password, customer = false) => {
    const result = await api.post('/auth/login', { identifier: email, password, portal: customer ? 'help' : 'company' });
    if (customer && !schoolRoles.includes(result.data.user.role)) throw new Error('School administrator account required.');
    clear();
    localStorage.setItem('arion_platform_token', result.data.token);
    if (customer) localStorage.setItem('arion_support_session', '1');
    try {
      const current = await session(customer);
      setUser(current);
      return current;
    } catch (error) { clear(); throw error; }
  };
  const logout = async () => {
    try { await api.post('/auth/logout'); }
    catch { /* Always clear this browser, including offline sessions. */ }
    finally { clear(); setUser(null); }
  };
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
};
export const useAuth = () => useContext(AuthContext);
