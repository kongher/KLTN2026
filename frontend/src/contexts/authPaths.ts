import type { AuthUser, ProfileUser, UserRole } from "../types/auth";

function dashboardPath(role: UserRole) {
  if (role === "ADMIN") return "/admin/dashboard";
  if (role === "STAFF") return "/staff/dashboard";
  return "/customer/dashboard";
}

export function getDashboardPath(role: UserRole) {
  return dashboardPath(role);
}

export function getPostLoginPath(user: AuthUser | ProfileUser) {
  if (user.mustChangePassword) {
    if (user.role === "STAFF") return "/staff/first-login-password";
    if (user.role === "CUSTOMER") return "/customer/first-login-password";
  }
  return dashboardPath(user.role);
}
