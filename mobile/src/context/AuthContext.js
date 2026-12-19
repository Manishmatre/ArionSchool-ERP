import React, { createContext, useState, useEffect, useContext } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, {
  STORAGE_KEY_TOKEN,
  STORAGE_KEY_USER,
  initApiUrl,
  getHostUrl,
  setCustomApiHost
} from '../config/api';

const STORAGE_KEY_SELECTED_CHILD = '@ses_selected_child_id';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [student, setStudent] = useState(null);
  const [parentChildren, setParentChildren] = useState([]);
  const [selectedChild, setSelectedChild] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentHost, setCurrentHost] = useState('');

  // Fetch children for parent role
  const fetchParentChildren = async (currentUser) => {
    if (!currentUser || currentUser.role !== 'parent') {
      setParentChildren([]);
      setSelectedChild(null);
      return [];
    }

    try {
      const res = await api.get('/students');
      if (res.data && res.data.success && Array.isArray(res.data.data)) {
        const kids = res.data.data;
        setParentChildren(kids);

        const savedChildId = await AsyncStorage.getItem(STORAGE_KEY_SELECTED_CHILD);
        const matched = savedChildId ? kids.find(k => k._id === savedChildId) : null;
        const active = matched || kids[0] || null;

        setSelectedChild(active);
        setStudent(active);
        return kids;
      }
    } catch (err) {
      console.warn('Could not load parent children:', err?.message);
    }
    return [];
  };

  const switchChild = async (child) => {
    if (!child) return;
    setSelectedChild(child);
    setStudent(child);
    if (child._id) {
      await AsyncStorage.setItem(STORAGE_KEY_SELECTED_CHILD, child._id);
    }
  };

  // Initial authentication check on app mount
  useEffect(() => {
    const bootstrapAsync = async () => {
      try {
        await initApiUrl();
        setCurrentHost(getHostUrl());

        const savedToken = await AsyncStorage.getItem(STORAGE_KEY_TOKEN);
        const savedUserStr = await AsyncStorage.getItem(STORAGE_KEY_USER);

        if (savedToken && savedUserStr) {
          const parsedUser = JSON.parse(savedUserStr);
          setToken(savedToken);
          setUser(parsedUser);
          setStudent(parsedUser.studentDetails || null);

          // If parent, load children
          if (parsedUser.role === 'parent') {
            await fetchParentChildren(parsedUser);
          }

          // Verify with backend silently
          try {
            const res = await api.get('/auth/me');
            if (res.data && res.data.success) {
              const freshUser = res.data.user;
              setUser(freshUser);
              setStudent(freshUser.studentDetails || null);
              await AsyncStorage.setItem(STORAGE_KEY_USER, JSON.stringify(freshUser));

              if (freshUser.role === 'parent') {
                await fetchParentChildren(freshUser);
              }
            }
          } catch (verifyErr) {
            console.warn('Could not re-verify token, using cached session:', verifyErr?.message);
          }
        }
      } catch (err) {
        console.error('Failed to restore session:', err);
      } finally {
        setLoading(false);
      }
    };

    bootstrapAsync();
  }, []);

  const login = async (identifier, password) => {
    try {
      const res = await api.post('/auth/login', { identifier, password });
      if (res.data && res.data.success) {
        const { token: receivedToken, user: receivedUser } = res.data;

        await AsyncStorage.setItem(STORAGE_KEY_TOKEN, receivedToken);
        await AsyncStorage.setItem(STORAGE_KEY_USER, JSON.stringify(receivedUser));

        setToken(receivedToken);
        setUser(receivedUser);
        setStudent(receivedUser.studentDetails || null);

        if (receivedUser.role === 'parent') {
          await fetchParentChildren(receivedUser);
        }

        return { success: true, user: receivedUser };
      } else {
        return {
          success: false,
          message: res.data?.message || 'Login failed. Please check credentials.',
        };
      }
    } catch (err) {
      console.error('Login error:', err);
      const message =
        err.response?.data?.message ||
        err.message ||
        'Unable to connect to server. Check your network or server URL.';
      return { success: false, message };
    }
  };

  const googleLogin = async (credentialOrToken) => {
    try {
      const res = await api.post('/auth/google', {
        credential: credentialOrToken,
        idToken: credentialOrToken,
      });

      if (res.data && res.data.success) {
        const { token: receivedToken, user: receivedUser } = res.data;

        await AsyncStorage.setItem(STORAGE_KEY_TOKEN, receivedToken);
        await AsyncStorage.setItem(STORAGE_KEY_USER, JSON.stringify(receivedUser));

        setToken(receivedToken);
        setUser(receivedUser);
        setStudent(receivedUser.studentDetails || null);

        if (receivedUser.role === 'parent') {
          await fetchParentChildren(receivedUser);
        }

        return { success: true, user: receivedUser };
      } else {
        return {
          success: false,
          message: res.data?.message || 'Google Sign-In failed',
        };
      }
    } catch (err) {
      console.error('Google Sign-In error:', err);
      const message =
        err.response?.data?.message ||
        err.message ||
        'Google authentication failed. Please try again.';
      return { success: false, message };
    }
  };

  const logout = async ({ revoked = false } = {}) => {
    if (!revoked && token) {
      await api.post('/auth/logout', {}, { timeout: 5000 }).catch(() => {});
    }
    try {
      await AsyncStorage.removeItem(STORAGE_KEY_TOKEN);
      await AsyncStorage.removeItem(STORAGE_KEY_USER);
      await AsyncStorage.removeItem(STORAGE_KEY_SELECTED_CHILD);
    } catch (e) {
      console.warn('Error clearing credentials:', e);
    }
    setToken(null);
    setUser(null);
    setStudent(null);
    setParentChildren([]);
    setSelectedChild(null);
  };

  const refreshProfile = async () => {
    try {
      const res = await api.get('/auth/me');
      if (res.data && res.data.success) {
        const freshUser = res.data.user;
        setUser(freshUser);
        setStudent(freshUser.studentDetails || null);
        await AsyncStorage.setItem(STORAGE_KEY_USER, JSON.stringify(freshUser));

        if (freshUser.role === 'parent') {
          await fetchParentChildren(freshUser);
        }
        return freshUser;
      }
    } catch (err) {
      console.warn('Could not refresh profile:', err);
    }
    return null;
  };

  const updateApiHost = async (newHost) => {
    await setCustomApiHost(newHost);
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
