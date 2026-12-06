const crypto = require("crypto");
const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { signResetToken } = require("../utils/jwt");
const { hashOtpCode } = require("./emailOtpService");
const { sendPasswordResetOtpEmail } = require("./mailService");

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_FAILED_ATTEMPTS = 5;
const MAX_SENDS_PER_HOUR = 5;
const ONE_HOUR_MS = 60 * 60 * 1000;

function normalizeEmail(email) {
  return String(email).trim().toLowerCase();
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 1000000));
}

function maskEmail(email) {
  const [local, domain] = email.split("@");
  if (!domain) return "email đã đăng ký";
  const visible = local.length <= 2 ? `${local[0] || ""}*` : `${local.slice(0, 2)}***`;
  return `${visible}@${domain}`;
}

function verifyOtpCode(code, storedHash) {
  const incoming = hashOtpCode(code);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(incoming, "hex"),
      Buffer.from(storedHash, "hex")
    );
  } catch {
    return false;
  }
}

async function findActiveRecord(email) {
  return prisma.passwordResetOtp.findFirst({
    where: {
      email: normalizeEmail(email),
      usedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });
}

function buildOtpResponse(record) {
  const resendAvailableAt = new Date(
    new Date(record.lastSentAt).getTime() + RESEND_COOLDOWN_MS
  );
  return {
    email: maskEmail(record.email),
    expiresAt: record.expiresAt.toISOString(),
    resendAvailableAt: resendAvailableAt.toISOString(),
  };
}

function nextSendCount(record, now) {
  const hourElapsed = now.getTime() - new Date(record.createdAt).getTime() >= ONE_HOUR_MS;
  const sendCount = hourElapsed ? 1 : record.sendCount + 1;
  if (sendCount > MAX_SENDS_PER_HOUR) {
    throw new AppError(
      "Too many verification requests. Please try again later.",
      429
    );
  }
  return { sendCount, resetWindow: hourElapsed };
}

async function startPasswordReset(email) {
  const normalizedEmail = normalizeEmail(email);
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user) {
    throw new AppError("No account found with this email", 404);
  }

  const otpCode = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

  await prisma.passwordResetOtp.deleteMany({
    where: { email: normalizedEmail, usedAt: null },
  });

  const record = await prisma.passwordResetOtp.create({
    data: {
      userId: user.id,
      email: normalizedEmail,
      otpHash: hashOtpCode(otpCode),
      expiresAt,
      lastSentAt: now,
      sendCount: 1,
    },
  });

  await sendPasswordResetOtpEmail({
    to: normalizedEmail,
    name: user.name,
    otpCode,
  });

  return buildOtpResponse(record);
}

async function verifyPasswordResetOtp({ email, otp }) {
  const normalizedEmail = normalizeEmail(email);
  const code = String(otp || "").trim();

  if (!/^\d{6}$/.test(code)) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  const record = await findActiveRecord(normalizedEmail);
  if (!record) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  if (record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  if (record.usedAt) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  if (!verifyOtpCode(code, record.otpHash)) {
    await prisma.passwordResetOtp.update({
      where: { id: record.id },
      data: { failedAttempts: { increment: 1 } },
    });
    throw new AppError("Invalid or expired verification code", 400);
  }

  await prisma.passwordResetOtp.update({
    where: { id: record.id },
    data: { usedAt: new Date() },
  });

  const resetToken = signResetToken(record.userId);
  return { resetToken, expiresIn: process.env.JWT_RESET_EXPIRES_IN || "15m" };
}

async function resendPasswordResetOtp({ email }) {
  const normalizedEmail = normalizeEmail(email);
  const record = await findActiveRecord(normalizedEmail);

  if (!record || record.usedAt) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  const cooldownEnds = new Date(record.lastSentAt).getTime() + RESEND_COOLDOWN_MS;
  if (Date.now() < cooldownEnds) {
    throw new AppError("Please wait before requesting a new code", 429);
  }

  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    throw new AppError(
      "Verification has expired. Please request a new code from the forgot password page.",
      400
    );
  }

  if (record.failedAttempts >= MAX_FAILED_ATTEMPTS) {
    throw new AppError("Invalid or expired verification code", 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: record.userId },
  });

  if (!user) {
    throw new AppError("No account found with this email", 404);
  }

  const otpCode = generateOtpCode();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_MS);
  const { sendCount, resetWindow } = nextSendCount(record, now);

  const updated = await prisma.passwordResetOtp.update({
    where: { id: record.id },
    data: {
      otpHash: hashOtpCode(otpCode),
      expiresAt,
      lastSentAt: now,
      sendCount,
      ...(resetWindow ? { createdAt: now } : {}),
    },
  });

  await sendPasswordResetOtpEmail({
    to: updated.email,
    name: user.name,
    otpCode,
  });

  return buildOtpResponse(updated);
}

module.exports = {
  startPasswordReset,
  verifyPasswordResetOtp,
  resendPasswordResetOtp,
};