import axios from "axios";

const TOKEN_KEY = "spa_token";

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearStoredToken() {
  localStorage.removeItem(TOKEN_KEY);
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const url = error.config?.url || "";
      const isAuthAttempt =
        url.includes("/auth/login") || url.includes("/auth/register");

      if (status === 401 && !isAuthAttempt) {
        clearStoredToken();
        window.dispatchEvent(new Event("auth:unauthorized"));
      }

      const apiCode =
        error.response?.data &&
        typeof error.response.data === "object" &&
        "code" in error.response.data
          ? String((error.response.data as { code?: string }).code)
          : "";

      if (status === 403 && apiCode === "MUST_CHANGE_PASSWORD") {
        const path = window.location.pathname;
        const onFirstLoginPage =
          path.startsWith("/staff/first-login-password") ||
          path.startsWith("/customer/first-login-password");
        if (!onFirstLoginPage) {
          window.location.assign(
            path.startsWith("/customer")
              ? "/customer/first-login-password"
              : "/staff/first-login-password"
          );
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
