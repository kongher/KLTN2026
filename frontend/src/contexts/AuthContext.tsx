import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { AuthUser, ProfileUser } from "../types/auth";
import { clearStoredToken, getStoredToken } from "../services/api";
import {
  fetchMe,
  loginRequest,
  logoutRequest,
  registerRequest,
  verifyEmailOtpRequest,
} from "../services/authService";
import { AuthContext } from "./authContextStore";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ProfileUser | AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(getStoredToken());
  const [loading, setLoading] = useState(true);

  const refreshUser = useCallback(async () => {
    const stored = getStoredToken();
    if (!stored) {
      setUser(null);
      setToken(null);
      return;
    }

    const profile = await fetchMe();
    setUser(profile);
    setToken(stored);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        if (getStoredToken()) {
          await refreshUser();
        }
      } catch {
        clearStoredToken();
        if (!cancelled) {
          setUser(null);
          setToken(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [refreshUser]);

  useEffect(() => {
    function onUnauthorized() {
      setUser(null);
      setToken(null);
    }

    window.addEventListener("auth:unauthorized", onUnauthorized);
    return () => window.removeEventListener("auth:unauthorized", onUnauthorized);
  }, []);

  const login = useCallback(async (identifier: string, password: string) => {
    const data = await loginRequest(identifier, password);
    setUser(data.user);
    setToken(getStoredToken());
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      phone: string;
      password: string;
      dateOfBirth: string;
      gender: "MALE" | "FEMALE" | "OTHER";
    }) => registerRequest(payload),
    []
  );

  const acceptSession = useCallback((nextUser: AuthUser) => {
    setUser(nextUser);
    setToken(getStoredToken());
  }, []);

  const verifyEmailOtp = useCallback(async (payload: { email: string; otp: string }) => {
    const data = await verifyEmailOtpRequest(payload);
    acceptSession(data.user);
    return data.user;
  }, [acceptSession]);

  const logout = useCallback(async () => {
    await logoutRequest();
    setUser(null);
    setToken(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      verifyEmailOtp,
      acceptSession,
      logout,
      refreshUser,
      setUser,
    }),
    [user, token, loading, login, register, verifyEmailOtp, acceptSession, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
