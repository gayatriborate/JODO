import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import {
  getUser,
  logout as logoutRequest,
} from '../services/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Check logged-in user when application starts
  useEffect(() => {
    let isMounted = true;

    getUser()
      .then((response) => {
        if (isMounted) {
          setUser(response.data.user);
        }
      })
      .catch(() => {
        if (isMounted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    const onUnauthorized = () => {
      if (isMounted) {
        setUser(null);
      }
    };

    window.addEventListener('jodo:unauthorized', onUnauthorized);

    return () => {
      isMounted = false;
      window.removeEventListener(
        'jodo:unauthorized',
        onUnauthorized
      );
    };
  }, []);

  // Logout user safely
  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } catch (error) {
      // If session has already expired, treat user as logged out
      if (error.response?.status !== 401) {
        throw error;
      }
    } finally {
      setUser(null);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      loading,
      logout,
    }),
    [user, loading, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
