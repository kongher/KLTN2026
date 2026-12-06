const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { toPublicUser } = require("../utils/userMapper");
const activityLog = require("./activityLogService");

async function updateProfile(userId, { name, phone, avatar, marketingEmailOptIn }) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true, customer: { select: { id: true } } },
  });
  if (!existing) throw new AppError("User not found", 404);
  if (phone) {
    const existing = await prisma.user.findFirst({
      where: {
        phone: String(phone).trim(),
        NOT: { id: userId },
      },
    });

    if (existing) {
      throw new AppError("Phone already exists", 409);
    }
  }

  const data = {};
  if (name !== undefined) data.name = name.trim();
  if (phone !== undefined) data.phone = String(phone).trim();
  if (avatar !== undefined) data.avatar = avatar === "" ? null : avatar;
  if (marketingEmailOptIn !== undefined) {
    data.marketingEmailOptIn = Boolean(marketingEmailOptIn);
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data,
    include: { role: true },
  });

  if (existing.role?.name === "CUSTOMER" && existing.customer) {
    await activityLog.record({
      actorUserId: userId,
      action: "CUSTOMER_UPDATE",
      category: "CUSTOMER",
      targetType: "CUSTOMER",
      targetId: existing.customer.id,
      targetLabel: user.name,
      summary: `Cập nhật hồ sơ ${user.name}`,
      beforeData: { name: existing.name, phone: existing.phone, avatar: existing.avatar },
      afterData: { name: user.name, phone: user.phone, avatar: user.avatar },
    });
  }

  return toPublicUser(user);
}

async function getProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { role: true },
  });
  if (!user) {
    throw new AppError("Không tìm thấy tài khoản.", 404);
  }
  return toPublicUser(user);
}

module.exports = {
  updateProfile,
  getProfile,
};
