const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { toPublicUser } = require("../utils/userMapper");
const activityLog = require("./activityLogService");

function profileInclude() {
  return {
    role: true,
    customer: { select: { id: true, dateOfBirth: true, gender: true } },
  };
}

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

async function updateProfile(userId, { name, phone, avatar, marketingEmailOptIn, dateOfBirth, gender }) {
  const existing = await prisma.user.findUnique({
    where: { id: userId },
    include: profileInclude(),
  });
  if (!existing) throw new AppError("Không tìm thấy tài khoản", 404);
  if (phone) {
    const existing = await prisma.user.findFirst({
      where: {
        phone: String(phone).trim(),
        NOT: { id: userId },
      },
    });

    if (existing) {
      throw new AppError("Số điện thoại đã được sử dụng", 409);
    }
  }

  const isCustomer = existing.role?.name === "CUSTOMER";
  if ((dateOfBirth !== undefined || gender !== undefined) && !isCustomer) {
    throw new AppError("Chỉ khách hàng mới cập nhật ngày sinh và giới tính", 400);
  }
  if ((dateOfBirth !== undefined || gender !== undefined) && !existing.customer) {
    throw new AppError("Không tìm thấy hồ sơ khách hàng", 404);
  }

  const data = {};
  if (name !== undefined) data.name = name.trim();
  if (phone !== undefined) data.phone = String(phone).trim();
  if (avatar !== undefined) data.avatar = avatar === "" ? null : avatar;
  if (marketingEmailOptIn !== undefined) {
    data.marketingEmailOptIn = Boolean(marketingEmailOptIn);
  }

  const customerData = {};
  if (dateOfBirth !== undefined) {
    customerData.dateOfBirth = new Date(`${dateOfBirth}T00:00:00.000Z`);
  }
  if (gender !== undefined) {
    customerData.gender = gender;
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(data).length > 0) {
      await tx.user.update({
        where: { id: userId },
        data,
      });
    }
    if (Object.keys(customerData).length > 0) {
      await tx.customer.update({
        where: { id: existing.customer.id },
        data: customerData,
      });
    }
  });

  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: profileInclude(),
  });
  if (!user) throw new AppError("Không tìm thấy tài khoản", 404);

  if (isCustomer && existing.customer) {
    await activityLog.record({
      actorUserId: userId,
      action: "CUSTOMER_UPDATE",
      category: "CUSTOMER",
      targetType: "CUSTOMER",
      targetId: existing.customer.id,
      targetLabel: user.name,
      summary: `Cập nhật hồ sơ ${user.name}`,
      beforeData: {
        name: existing.name,
        phone: existing.phone,
        avatar: existing.avatar,
        dateOfBirth: formatDateOnly(existing.customer.dateOfBirth),
        gender: existing.customer.gender,
      },
      afterData: {
        name: user.name,
        phone: user.phone,
        avatar: user.avatar,
        dateOfBirth: formatDateOnly(user.customer?.dateOfBirth),
        gender: user.customer?.gender || null,
      },
    });
  }

  return toPublicUser(user);
}

async function getProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: profileInclude(),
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
