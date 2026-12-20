function formatDateOnly(value) {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    return value.slice(0, 10);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toPublicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role?.name || user.role,
    avatar: user.avatar,
    status: user.status,
    marketingEmailOptIn: user.marketingEmailOptIn !== false,
    mustChangePassword: user.mustChangePassword === true,
    dateOfBirth: formatDateOnly(user.customer?.dateOfBirth),
    gender: user.customer?.gender || null,
  };
}

function toAuthUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role?.name || user.role,
    mustChangePassword: user.mustChangePassword === true,
  };
}

const BLOCKED_STATUSES = new Set(["INACTIVE", "LOCKED", "BANNED"]);

function isAccountBlocked(status) {
  return BLOCKED_STATUSES.has(status);
}

module.exports = {
  toPublicUser,
  toAuthUser,
  isAccountBlocked,
};
