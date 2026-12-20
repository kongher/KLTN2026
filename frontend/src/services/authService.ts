import api, { clearStoredToken, setStoredToken } from "./api";
import type { ApiSuccess, AuthUser, ProfileUser } from "../types/auth";
import type { EmailChangeRequest } from "../types/staff";

type AuthPayload = {
  user: AuthUser;
  token: string;
};

export type RegisterOtpPending = {
  email: string;
  expiresAt: string;
  resendAvailableAt: string;
};

export async function loginRequest(identifier: string, password: string) {
  const { data } = await api.post<ApiSuccess<AuthPayload>>("/auth/login", {
    identifier,
    password,
  });
  setStoredToken(data.data.token);
  return data.data;
}

export async function registerRequest(payload: {
  name: string;
  email: string;
  phone: string;
  password: string;
  dateOfBirth: string;
  gender: "MALE" | "FEMALE" | "OTHER";
}) {
  const { data } = await api.post<ApiSuccess<RegisterOtpPending>>("/auth/register", payload);
  return data.data;
}

export async function verifyEmailOtpRequest(payload: { email: string; otp: string }) {
  const { data } = await api.post<ApiSuccess<AuthPayload>>("/auth/verify-email-otp", payload);
  setStoredToken(data.data.token);
  return data.data;
}

export async function resendEmailOtpRequest(email: string) {
  const { data } = await api.post<ApiSuccess<RegisterOtpPending>>("/auth/resend-email-otp", {
    email,
  });
  return data.data;
}

export async function fetchMe() {
  const { data } = await api.get<ApiSuccess<ProfileUser>>("/auth/me");
  return data.data;
}

export async function logoutRequest() {
  try {
    await api.post("/auth/logout");
  } finally {
    clearStoredToken();
  }
}

export type PasswordResetOtpPending = {
  email: string;
  expiresAt: string;
  resendAvailableAt: string;
};

export async function forgotPasswordRequest(email: string) {
  const { data } = await api.post<ApiSuccess<PasswordResetOtpPending>>("/auth/forgot-password", {
    email,
  });
  return data;
}

export async function verifyPasswordResetOtpRequest(payload: { email: string; otp: string }) {
  const { data } = await api.post<
    ApiSuccess<{ resetToken: string; expiresIn: string }>
  >("/auth/verify-reset-otp", payload);
  return data.data;
}

export async function resendPasswordResetOtpRequest(email: string) {
  const { data } = await api.post<ApiSuccess<PasswordResetOtpPending>>("/auth/resend-reset-otp", {
    email,
  });
  return data.data;
}

export async function resetPasswordRequest(token: string, newPassword: string) {
  const { data } = await api.post<ApiSuccess<null>>("/auth/reset-password", {
    token,
    newPassword,
  });
  return data;
}

export async function changePasswordRequest(
  currentPassword: string,
  newPassword: string
) {
  const { data } = await api.post<ApiSuccess<null>>("/auth/change-password", {
    currentPassword,
    newPassword,
  });
  return data;
}

export async function setInitialPasswordRequest(newPassword: string) {
  const { data } = await api.post<ApiSuccess<null>>("/auth/set-initial-password", {
    newPassword,
  });
  return data;
}

export async function fetchMyEmailChangeRequest() {
  const { data } = await api.get<ApiSuccess<EmailChangeRequest | null>>("/users/profile/email-change");
  return data.data ?? null;
}

export async function requestMyEmailChangeRequest(newEmail: string) {
  const { data } = await api.post<ApiSuccess<EmailChangeRequest>>("/users/profile/email-change", {
    newEmail,
  });
  return data.data;
}

export async function verifyMyEmailChangeRequest(otp: string) {
  const { data } = await api.post<ApiSuccess<ProfileUser>>("/users/profile/email-change/verify", {
    otp,
  });
  return data.data;
}

export async function resendMyEmailChangeRequest() {
  const { data } = await api.post<ApiSuccess<EmailChangeRequest>>("/users/profile/email-change/resend");
  return data.data;
}

export async function updateProfileRequest(payload: {
  name?: string;
  phone?: string;
  avatar?: string;
  marketingEmailOptIn?: boolean;
  dateOfBirth?: string;
  gender?: "MALE" | "FEMALE" | "OTHER";
}) {
  const { data } = await api.put<ApiSuccess<ProfileUser>>("/users/profile", payload);
  return data.data;
}
