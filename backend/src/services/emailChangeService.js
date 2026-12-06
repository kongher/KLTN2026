const crypto = require("crypto");
const prisma = require("../config/prisma");
const activityLog = require("./activityLogService");
const AppError = require("../utils/appError");
const { hashOtpCode } = require("./emailOtpService");
const { sendEmailChangeOtpEmail } = require("./mailService");

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 5;
const ONE_HOUR_MS = 60 * 60 * 1000;

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function verifyOtpCode(code, storedHash) {
  const incoming = hashOtpCode(code);
  try {
    return crypto.timingSafeEqual(Buffer.from(incoming, "hex"), Buffer.from(storedHash, "hex"));
  } catch {
    return false;
  }
}

function serializePending(record, currentEmail) {
  return {
    currentEmail,
    newEmail: record.newEmail,
    expiresAt: record.expiresAt.toISOString(),
    resendAvailableAt: new Date(new Date(record.lastSentAt).getTime() + RESEND_COOLDOWN_MS).toISOString(),
  };
}

async function findUnused(userId) {
  return prisma.emailChangeOtp.findFirst({
    where: { userId, usedAt: null },
    orderBy: { createdAt: "desc" },
  });
}

function nextSendCount(record, now) {
  const hourElapsed = now.getTime() - new Date(record.createdAt).getTime() >= ONE_HOUR_MS;
  const sendCount = hourElapsed ? 1 : record.sendCount + 1;
  if (sendCount > MAX_SENDS_PER_HOUR) {
    throw new AppError("Bạn đã yêu cầu mã quá nhiều lần. Vui lòng thử lại sau.", 429);
  }
  return { sendCount, resetWindow: hourElapsed };
}

async function requestEmailChange({ userId, newEmail, requestedById }) {
  const normalized = normalizeEmail(newEmail);
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError("Không tìm thấy tài khoản.", 404);
  }
  if (user.email === normalized) {
    throw new AppError("Email mới phải khác email hiện tại.", 400);
  }

  const taken = await prisma.user.findFirst({
    where: { email: normalized, NOT: { id: userId } },
  });
  if (taken) {
    throw new AppError("Email này đã được tài khoản khác sử dụng.", 409);
  }

  const otpCode = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await prisma.emailChangeOtp.deleteMany({
    where: { userId, usedAt: null },
  });

  const record = await prisma.emailChangeOtp.create({
    data: {
      userId,
      newEmail: normalized,
      otpHash: hashOtpCode(otpCode),
      expiresAt,
      lastSentAt: now,
      sendCount: 1,
      requestedById: requestedById || null,
    },
  });

  try {
    await sendEmailChangeOtpEmail({
      to: normalized,
      name: user.name,
      otpCode,
    });
  } catch (error) {
    await prisma.emailChangeOtp.delete({ where: { id: record.id } });
    throw error;
  }

  return serializePending(record, user.email);
}

async function getPendingEmailChange(userId) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError("Không tìm thấy tài khoản.", 404);
  }
  const record = await findUnused(userId);
  if (!record) return null;
  return serializePending(record, user.email);
}

async function verifyEmailChange({ userId, otp }) {
  const code = String(otp || "").trim();
  if (!/^\d{6}$/.test(code)) {
    throw new AppError("Mã OTP không đúng hoặc đã hết hạn.", 400);
  }

  const record = await findUnused(userId);
  if (!record || record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    throw new AppError("Mã OTP không đúng hoặc đã hết hạn.", 400);
  }
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    throw new AppError("Mã OTP không đúng hoặc đã hết hạn.", 400);
  }
  if (!verifyOtpCode(code, record.otpHash)) {
    await prisma.emailChangeOtp.update({
      where: { id: record.id },
      data: { failedAttempts: { increment: 1 } },
    });
    throw new AppError("Mã OTP không đúng hoặc đã hết hạn.", 400);
  }

  const taken = await prisma.user.findFirst({
    where: { email: record.newEmail, NOT: { id: userId } },
  });
  if (taken) {
    throw new AppError("Email này đã được tài khoản khác sử dụng.", 409);
  }

  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      role: { select: { name: true } },
      customer: { select: { id: true } },
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { email: record.newEmail, emailVerified: true },
    });
    await tx.emailChangeOtp.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
  });

  const isCustomer = current?.role?.name === "CUSTOMER" && current.customer;
  await activityLog.record({
    actorUserId: record.requestedById || userId,
    action: "EMAIL_CHANGE",
    category: isCustomer ? "CUSTOMER" : "ACCOUNT",
    targetType: isCustomer ? "CUSTOMER" : "USER",
    targetId: isCustomer ? current.customer.id : userId,
    targetLabel: current?.name || record.newEmail,
    summary: `Đổi email ${current?.email || ""} thành ${record.newEmail}`,
    beforeData: { email: current?.email || null },
    afterData: { email: record.newEmail },
  });

  return { email: record.newEmail };
}

async function resendEmailChange({ userId }) {
  const record = await findUnused(userId);
  if (!record) {
    throw new AppError("Không có yêu cầu đổi email đang chờ xác minh.", 400);
  }
  if (record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    throw new AppError("Mã OTP không đúng hoặc đã hết hạn.", 400);
  }

  const cooldownEnds = new Date(record.lastSentAt).getTime() + RESEND_COOLDOWN_MS;
  if (Date.now() < cooldownEnds) {
    throw new AppError("Vui lòng đợi một lát trước khi gửi lại mã.", 429);
  }

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError("Không tìm thấy tài khoản.", 404);
  }

  const taken = await prisma.user.findFirst({
    where: { email: record.newEmail, NOT: { id: userId } },
  });
  if (taken) {
    throw new AppError("Email này đã được tài khoản khác sử dụng.", 409);
  }

  const otpCode = generateOtpCode();
  const now = new Date();
  const { sendCount, resetWindow } = nextSendCount(record, now);
  const updated = await prisma.emailChangeOtp.update({
    where: { id: record.id },
    data: {
      otpHash: hashOtpCode(otpCode),
      expiresAt: new Date(now.getTime() + OTP_TTL_MS),
      lastSentAt: now,
      sendCount,
      ...(resetWindow ? { createdAt: now } : {}),
    },
  });

  try {
    await sendEmailChangeOtpEmail({
      to: updated.newEmail,
      name: user.name,
      otpCode,
    });
  } catch (error) {
    throw error;
  }

  return serializePending(updated, user.email);
}

module.exports = {
  requestEmailChange,
  getPendingEmailChange,
  verifyEmailChange,
  resendEmailChange,
};
