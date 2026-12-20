const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { hashPassword, comparePassword } = require("../utils/password");
const { signAccessToken, verifyToken } = require("../utils/jwt");
const {
  toPublicUser,
  toAuthUser,
  isAccountBlocked,
} = require("../utils/userMapper");

function userInclude() {
  return {
    role: true,
    customer: { select: { dateOfBirth: true, gender: true } },
  };
}

async function findUserByEmailOrPhone(identifier) {
  const value = String(identifier).trim();
  return prisma.user.findFirst({
    where: {
      OR: [{ email: value.toLowerCase() }, { phone: value }],
    },
    include: userInclude(),
  });
}

const emailOtpService = require("./emailOtpService");
const passwordResetOtpService = require("./passwordResetOtpService");
const activityLog = require("./activityLogService");

async function register(payload) {
  return emailOtpService.startRegistration(payload);
}

async function verifyEmailOtp(payload) {
  return emailOtpService.verifyRegistrationOtp(payload);
}

async function resendEmailOtp(payload) {
  return emailOtpService.resendRegistrationOtp(payload);
}

async function login({ email, phone, identifier, password }) {
  const loginId = (identifier || email || phone || "").trim();
  const user = await findUserByEmailOrPhone(loginId);

  if (!user) {
    throw new AppError("Email/SĐT hoặc mật khẩu không đúng", 401);
  }

  const matched = await comparePassword(password, user.password);
  if (!matched) {
    throw new AppError("Email/SĐT hoặc mật khẩu không đúng", 401);
  }

  if (isAccountBlocked(user.status)) {
    throw new AppError("Tài khoản đã bị khóa. Hãy liên hệ quản trị viên.", 403);
  }

  if (user.role?.name === "CUSTOMER" && user.emailVerified === false) {
    throw new AppError("Email/SĐT hoặc mật khẩu không đúng", 401);
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = signAccessToken(user.id, user.role.name);

  return {
    user: toAuthUser(user),
    token,
  };
}

async function getMe(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: userInclude(),
  });

  if (!user) {
    throw new AppError("Không tìm thấy tài khoản", 404);
  }

  return toPublicUser(user);
}

async function changePassword(userId, currentPassword, newPassword) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError("Không tìm thấy tài khoản", 404);
  }

  if (user.mustChangePassword) {
    throw new AppError("Hãy dùng chức năng đặt mật khẩu lần đầu", 400);
  }

  const matched = await comparePassword(currentPassword, user.password);
  if (!matched) {
    throw new AppError("Mật khẩu hiện tại không chính xác", 400);
  }

  const hashed = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { password: hashed, mustChangePassword: false },
  });

  const profile = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true, customer: { select: { id: true } } },
  });
  if (profile?.role?.name === "CUSTOMER" && profile.customer) {
    await activityLog.record({
      actorUserId: userId,
      action: "PASSWORD_CHANGE",
      category: "CUSTOMER",
      targetType: "CUSTOMER",
      targetId: profile.customer.id,
      targetLabel: profile.name,
      summary: `Đổi mật khẩu ${profile.email}`,
    });
  }
}

async function setInitialPassword(userId, newPassword) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });

  if (!user) {
    throw new AppError("Không tìm thấy tài khoản", 404);
  }

  if (!user.mustChangePassword) {
    throw new AppError("Tài khoản không cần đặt mật khẩu lần đầu", 400);
  }

  const sameAsTemporary = await comparePassword(newPassword, user.password);
  if (sameAsTemporary) {
    throw new AppError("Mật khẩu mới phải khác mật khẩu tạm", 400);
  }

  const hashed = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: userId },
    data: { password: hashed, mustChangePassword: false },
  });
}

async function forgotPassword(email) {
  return passwordResetOtpService.startPasswordReset(email);
}

async function verifyPasswordResetOtp(payload) {
  return passwordResetOtpService.verifyPasswordResetOtp(payload);
}

async function resendPasswordResetOtp(payload) {
  return passwordResetOtpService.resendPasswordResetOtp(payload);
}

async function resetPassword(token, newPassword) {
  const payload = verifyToken(token);

  if (payload.type !== "password_reset" || !payload.userId) {
    throw new AppError("Phiên đặt lại mật khẩu không hợp lệ", 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: { role: true, customer: { select: { id: true } } },
  });

  if (!user) {
    throw new AppError("Không tìm thấy tài khoản", 404);
  }

  const hashed = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hashed },
  });

  const isCustomer = user.role?.name === "CUSTOMER" && user.customer;
  await activityLog.record({
    actorUserId: user.id,
    action: "PASSWORD_RESET",
    category: isCustomer ? "CUSTOMER" : "ACCOUNT",
    targetType: isCustomer ? "CUSTOMER" : "USER",
    targetId: isCustomer ? user.customer.id : user.id,
    targetLabel: user.name,
    summary: `Đặt lại mật khẩu ${user.email}`,
  });
}

module.exports = {
  register,
  verifyEmailOtp,
  resendEmailOtp,
  login,
  getMe,
  changePassword,
  setInitialPassword,
  forgotPassword,
  verifyPasswordResetOtp,
  resendPasswordResetOtp,
  resetPassword,
};
