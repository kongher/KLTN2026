import { createContext } from "react";
import type { AuthUser, ProfileUser } from "../types/auth";
import type { RegisterOtpPending } from "../services/authService";

export type AuthContextValue = {
  user: ProfileUser | AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    dateOfBirth: string;
    gender: "MALE" | "FEMALE" | "OTHER";
  }) => Promise<RegisterOtpPending>;
  verifyEmailOtp: (payload: { email: string; otp: string }) => Promise<AuthUser>;
  acceptSession: (user: AuthUser) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: (user: ProfileUser | AuthUser | null) => void;
};

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
