import React, { createContext, useCallback, useState, useEffect, useContext, useRef } from 'react';
import { Alert } from 'react-native';
import api, { session, initApiUrl, getHostUrl, onExpired, setCustomApiHost } from '../config/api';
import { account } from '../services/schoolSession.mjs';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [student, setStudent] = useState(null);
  const [parentChildren, setParentChildren] = useState([]);
  const [selectedChild, setSelectedChild] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentHost, setCurrentHost] = useState('');
  const signingIn = useRef(false);
  const activeSession = useRef(null);

  const reset = useCallback(() => {
    activeSession.current = null;
    setToken(null);
    setUser(null);
    setStudent(null);
    setParentChildren([]);
    setSelectedChild(null);
  }, []);

  const fetchParentChildren = useCallback(async currentUser => {
    const entry = session.read();
    if (!entry || currentUser?.role !== 'parent' || account(currentUser) !== entry.account) return [];
    try {
      const { data } = await api.get('/students');
      if (!data.success || !Array.isArray(data.data) || session.read() !== entry) return [];
      const kids = data.data;
      const selected = kids.find(k => k._id === entry.child) || kids[0] || null;
      setParentChildren(kids);
      setSelectedChild(selected);
      setStudent(selected);
      return kids;
    } catch {
      if (session.read() === entry) {
        setParentChildren([]);
        setSelectedChild(null);
        setStudent(null);
        Alert.alert('Cannot load linked children', 'Check your connection and refresh the dashboard.');
      }
      return [];
    }
  }, []);

  const switchChild = async child => {
    const linked = parentChildren.find(kid => kid._id === child?._id);
    const entry = session.read();
    if (!linked || !entry || entry !== activeSession.current) return;
    try {
      await session.select(entry, linked._id);
      if (session.read() === entry) {
        setSelectedChild(linked);
        setStudent(linked);
      }
    } catch {
      Alert.alert('Could not switch child', 'Please try again.');
    }
  };

  const publish = useCallback(async (entry, fresh) => {
    if (!entry || session.read() !== entry) return null;
    let valid = false;
    try { valid = account(fresh) === entry.account; } catch { /* Access changed. */ }
    if (!valid) {
      reset();
      await session.clear(entry);
      return null;
    }
    activeSession.current = entry;
    if (fresh.role === 'parent') await fetchParentChildren(fresh);
    else setStudent(fresh.studentDetails || null);
    if (entry !== session.read()) return null;
    setUser(fresh);
    setToken(entry.token);
    return fresh;
  }, [fetchParentChildren, reset]);

  const refreshProfile = useCallback(async () => {
    const entry = session.read();
    if (!entry) return null;
    try {
      const { data } = await api.get('/auth/me');
      if (data?.success) return await publish(entry, data.user);
    } catch {
      if (entry === session.read() && !activeSession.current) {
        Alert.alert('Sign-in check unavailable', 'Check your connection. Sign in again or reopen the app to retry.');
      }
    }
    return null;
  }, [publish]);

  useEffect(() => {
    const unsubscribe = onExpired(entry => {
      if (!activeSession.current || activeSession.current === entry) {
        reset();
        Alert.alert('Session expired', 'Please sign in again.');
      }
    });
    const restore = async () => {
      try {
        await initApiUrl();
        setCurrentHost(getHostUrl());
        if (await session.restore(getHostUrl())) await refreshProfile();
      } catch {
        reset();
        Alert.alert('Sign in again', 'The saved session could not be opened.');
      } finally { setLoading(false); }
    };
    restore();
    return unsubscribe;
  }, [refreshProfile, reset]);

  const signIn = async (route, credentials) => {
    if (signingIn.current) return { success: false, message: 'Sign-in in progress.' };
    signingIn.current = true;
    const host = getHostUrl();
    try {
      const { data } = await api.post(route, credentials);
      if (!data?.success || host !== getHostUrl()) return { success: false, message: 'Please sign in again.' };
      const entry = await session.save(host, data.token, data.user);
      const fresh = await publish(entry, data.user);
      return fresh ? { success: true, user: fresh } : { success: false, message: 'Please sign in again.' };
    } catch (err) {
      return { success: false, message: err.response?.data?.message ||
        (err.isAxiosError ? 'Unable to contact the school server. Check your connection.' : err.message) };
    } finally { signingIn.current = false; }
  };
  const login = (identifier, password) => signIn('/auth/login', { identifier, password });
  const googleLogin = credential => signIn('/auth/google', { credential, idToken: credential });

  const logout = async ({ revoked = false } = {}) => {
    const entry = session.read();
    const revoke = entry && !revoked ? api.post('/auth/logout', {}, { timeout: 5000 }).catch(() => {}) : null;
    reset();
    try { await session.clear(entry); } catch {
      Alert.alert('Could not remove saved session', 'Clear this app’s local storage before handing over this device.');
    }
    await revoke;
  };

  const updateApiHost = async newHost => {
    if (signingIn.current) throw new Error('Finish sign-in before changing schools.');
    await setCustomApiHost(newHost);
    if (!session.read()) reset();
    setCurrentHost(getHostUrl());
  };

  // Helper flags
  const role = user?.role || 'student';
  const isStudent = role === 'student';
  const isParent = role === 'parent';
  const isTeacher = ['teacher', 'class_teacher'].includes(role);
  const isAdmin = [
    'school_admin',
    'school_owner',
    'principal',
    'vice_principal',
    'franchise_admin',
    'super_admin'
  ].includes(role);
  const isStaff = !['student', 'parent'].includes(role);

  return (
    <AuthContext.Provider
      value={{
        user,
        student,
        parentChildren,
        selectedChild,
        switchChild,
        fetchParentChildren,
        token,
        loading,
        currentHost,
        role,
        isStudent,
        isParent,
        isTeacher,
        isAdmin,
        isStaff,
        login,
        googleLogin,
        logout,
        refreshProfile,
        updateApiHost,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
