import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { api, TOKEN_KEY } from "../api/client.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(token));

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setAuthLoading(false);
  }, []);

  // Validate an existing token on page load / refresh.
  useEffect(() => {
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return undefined;
    }

    let active = true;
    setAuthLoading(true);

    api
      .getMe()
      .then((response) => {
        if (active) setUser(response.user);
      })
      .catch((error) => {
        if (active && error.status === 401) clearSession();
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, clearSession]);

  // The API client fires this event when a protected call returns 401.
  useEffect(() => {
    window.addEventListener("phishguard:unauthorized", clearSession);
    return () =>
      window.removeEventListener("phishguard:unauthorized", clearSession);
  }, [clearSession]);

  const login = useCallback(async (email, password) => {
    const response = await api.login({ email, password });
    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const response = await api.register({ name, email, password });
    localStorage.setItem(TOKEN_KEY, response.token);
    setToken(response.token);
    setUser(response.user);
    return response.user;
  }, []);

  const value = useMemo(
    () => ({
      token,
      user,
      authLoading,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout: clearSession
    }),
    [token, user, authLoading, login, register, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside an AuthProvider");
  }
  return context;
}
