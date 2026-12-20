const prisma = require("../config/prisma");
const activityLog = require("./activityLogService");
const AppError = require("../utils/appError");
const { hashPassword } = require("../utils/password");
const { parsePagination, buildPagination } = require("../utils/query");

const staffInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatar: true,
      status: true,
      role: { select: { name: true } },
    },
  },
  staffServices: {
    include: {
      service: {
        select: {
          id: true,
          name: true,
          status: true,
          duration: true,
          price: true,
          image: true,
          categoryId: true,
        },
      },
    },
  },
};

function serializeService(service) {
  if (!service) return null;
  return {
    id: service.id,
    name: service.name,
    status: service.status,
    duration: service.duration,
    price: service.price !== undefined ? Number(service.price) : undefined,
    image: service.image,
    categoryId: service.categoryId,
  };
}

function formatDateOnly(value) {
  if (!value) return null;
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function serializeStaff(staff) {
  return {
    id: staff.id,
    userId: staff.userId,
    name: staff.user.name,
    email: staff.user.email,
    phone: staff.user.phone,
    avatar: staff.user.avatar,
    specialization: staff.specialization,
    dateOfBirth: formatDateOnly(staff.dateOfBirth),
    gender: staff.gender || null,
    status: staff.status,
    accountStatus: staff.user.status,
    role: staff.user.role?.name || "STAFF",
    services: (staff.staffServices || [])
      .map((item) => serializeService(item.service))
      .filter(Boolean),
    createdAt: staff.createdAt,
    updatedAt: staff.updatedAt,
  };
}

const ACCOUNT_STATUSES = new Set(["ACTIVE", "INACTIVE", "LOCKED", "BANNED"]);
const ACCOUNT_ROLES = new Set(["STAFF", "ADMIN"]);

function statusFilter(statusQuery) {
  if (!statusQuery || statusQuery === "ALL") return undefined;
  if (statusQuery === "ACTIVE" || statusQuery === "INACTIVE") return statusQuery;
  throw new AppError("Trạng thái không hợp lệ", 400);
}

function accountStatusFilter(statusQuery) {
  if (!statusQuery || statusQuery === "ALL") return undefined;
  if (ACCOUNT_STATUSES.has(statusQuery)) return statusQuery;
  throw new AppError("Trạng thái tài khoản không hợp lệ", 400);
}

const SELF_ACCOUNT_MESSAGE = {
  delete: "Bạn không thể xóa tài khoản của chính mình.",
  "change the role of": "Bạn không thể đổi vai trò tài khoản của chính mình.",
  "change the status of": "Bạn không thể đổi trạng thái tài khoản của chính mình.",
};

function assertNotSelf(staff, actorUserId, action) {
  if (actorUserId && staff.userId === actorUserId) {
    throw new AppError(SELF_ACCOUNT_MESSAGE[action] || "Bạn không thể thực hiện thao tác này với tài khoản của chính mình.", 400);
  }
}

async function findStaffOrThrow(id) {
  const staff = await prisma.staff.findUnique({
    where: { id },
    include: staffInclude,
  });

  if (!staff) {
    throw new AppError("Không tìm thấy nhân viên", 404);
  }

  return staff;
}

async function findStaffByUserIdOrThrow(userId) {
  const staff = await prisma.staff.findUnique({
    where: { userId },
    include: staffInclude,
  });

  if (!staff) {
    throw new AppError("Không tìm thấy hồ sơ nhân viên", 404);
  }

  return staff;
}

async function assertUniqueContact({ email, phone, excludeUserId }) {
  if (email) {
    const existingEmail = await prisma.user.findFirst({
      where: {
        email: email.trim().toLowerCase(),
        ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}),
      },
    });
    if (existingEmail) {
      throw new AppError("Email đã được sử dụng", 409);
    }
  }

  if (phone) {
    const existingPhone = await prisma.user.findFirst({
      where: {
        phone: String(phone).trim(),
        ...(excludeUserId ? { NOT: { id: excludeUserId } } : {}),
      },
    });
    if (existingPhone) {
      throw new AppError("Số điện thoại đã được sử dụng", 409);
    }
  }
}

function buildUserData(payload) {
  const data = {};
  if (payload.name !== undefined) data.name = payload.name.trim();
  if (payload.email !== undefined) data.email = payload.email.trim().toLowerCase();
  if (payload.phone !== undefined) data.phone = String(payload.phone).trim();
  if (payload.avatar !== undefined) {
    data.avatar = payload.avatar === "" || payload.avatar == null ? null : payload.avatar.trim();
  }
  return data;
}

async function listStaff(query) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};

  const statusValue = statusFilter(query.status);
  if (statusValue) {
    where.status = statusValue;
  }

  const accountStatusValue = accountStatusFilter(query.accountStatus);
  if (accountStatusValue) {
    where.user = { ...(where.user || {}), status: accountStatusValue };
  }

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { specialization: { contains: search } },
      {
        user: {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { phone: { contains: search } },
          ],
        },
      },
    ];
  }

  const order = query.order === "asc" ? "asc" : "desc";
  const sortBy = query.sortBy;
  let orderBy = { createdAt: order };
  if (sortBy === "name") {
    orderBy = { user: { name: order } };
  } else if (sortBy === "specialization") {
    orderBy = { specialization: order };
  }

  const [total, rows] = await Promise.all([
    prisma.staff.count({ where }),
    prisma.staff.findMany({
      where,
      include: staffInclude,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeStaff),
    pagination: buildPagination(page, limit, total),
  };
}

async function getStaffById(id) {
  return serializeStaff(await findStaffOrThrow(id));
}

function staffSnapshot(staff) {
  return {
    name: staff.name,
    email: staff.email,
    phone: staff.phone,
    specialization: staff.specialization,
    status: staff.status,
    accountStatus: staff.accountStatus,
    gender: staff.gender,
    dateOfBirth: staff.dateOfBirth,
    role: staff.role,
  };
}

async function logStaff(entry) {
  await activityLog.record({
    category: "STAFF",
    targetType: "STAFF",
    ...entry,
  });
}

async function createStaff(payload, actor) {
  const email = payload.email.trim().toLowerCase();
  const phone = String(payload.phone).trim();

  await assertUniqueContact({ email, phone });

  const staffRole = await prisma.role.findUnique({ where: { name: "STAFF" } });
  if (!staffRole) {
    throw new AppError("Chưa cấu hình vai trò nhân viên", 500);
  }

  const hashed = await hashPassword(payload.password);
  const status = payload.status || "ACTIVE";

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        roleId: staffRole.id,
        name: payload.name.trim(),
        email,
        phone,
        password: hashed,
        mustChangePassword: true,
        avatar: payload.avatar?.trim() || null,
        status: status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
      },
    });

    return tx.staff.create({
      data: {
        userId: user.id,
        specialization: payload.specialization?.trim() || null,
        dateOfBirth: payload.dateOfBirth
          ? new Date(`${payload.dateOfBirth}T00:00:00.000Z`)
          : null,
        gender: payload.gender || null,
        status,
      },
      include: staffInclude,
    });
  });

  const saved = serializeStaff(created);
  await logStaff({
    actorUserId: actor?.userId,
    action: "STAFF_CREATE",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Thêm nhân viên ${saved.name}`,
    beforeData: null,
    afterData: staffSnapshot(saved),
  });
  return saved;
}

async function updateStaff(id, payload, { actorUserId } = {}) {
  const existing = await findStaffOrThrow(id);

  if (payload.role !== undefined && payload.role !== existing.user.role?.name) {
    assertNotSelf(existing, actorUserId, "change the role of");
  }

  await assertUniqueContact({
    email: payload.email,
    phone: payload.phone,
    excludeUserId: existing.userId,
  });

  const userData = buildUserData(payload);
  delete userData.email;
  if (payload.password) {
    userData.password = await hashPassword(payload.password);
  }
  if (payload.status !== undefined) {
    userData.status =
      payload.status === "INACTIVE"
        ? "INACTIVE"
        : existing.user.status === "LOCKED"
          ? "LOCKED"
          : "ACTIVE";
  }
  if (payload.role !== undefined) {
    if (!ACCOUNT_ROLES.has(payload.role)) {
      throw new AppError("Vai trò phải là nhân viên hoặc quản trị viên", 400);
    }
    const nextRole = await prisma.role.findUnique({ where: { name: payload.role } });
    if (!nextRole) {
      throw new AppError("Chưa cấu hình vai trò", 500);
    }
    userData.roleId = nextRole.id;
  }

  const staffData = {};
  if (payload.specialization !== undefined) {
    staffData.specialization =
      payload.specialization === "" || payload.specialization == null
        ? null
        : payload.specialization.trim();
  }
  if (payload.dateOfBirth !== undefined) {
    staffData.dateOfBirth = payload.dateOfBirth
      ? new Date(`${payload.dateOfBirth}T00:00:00.000Z`)
      : null;
  }
  if (payload.gender !== undefined) {
    staffData.gender = payload.gender || null;
  }
  if (payload.status !== undefined) {
    staffData.status = payload.status;
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: existing.userId },
        data: userData,
      });
    }

    if (Object.keys(staffData).length > 0) {
      return tx.staff.update({
        where: { id },
        data: staffData,
        include: staffInclude,
      });
    }

    return tx.staff.findUnique({
      where: { id },
      include: staffInclude,
    });
  });

  const saved = serializeStaff(updated);
  const before = serializeStaff(existing);
  await logStaff({
    actorUserId,
    action: "STAFF_UPDATE",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Sửa nhân viên ${saved.name}`,
    beforeData: staffSnapshot(before),
    afterData: staffSnapshot(saved),
  });
  return saved;
}

async function changeStaffStatus(id, { status, locked }, { actorUserId } = {}) {
  const existing = await findStaffOrThrow(id);
  assertNotSelf(existing, actorUserId, "change the status of");
  const staffData = {};
  const userData = {};
  const nextStaffStatus = status !== undefined ? status : existing.status;

  if (status !== undefined) {
    staffData.status = status;
  }

  if (locked === true) {
    userData.status = "LOCKED";
  } else if (locked === false) {
    userData.status = nextStaffStatus === "INACTIVE" ? "INACTIVE" : "ACTIVE";
  } else if (status === "INACTIVE") {
    userData.status = "INACTIVE";
  } else if (status === "ACTIVE" && existing.user.status !== "LOCKED") {
    userData.status = "ACTIVE";
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: existing.userId },
        data: userData,
      });
    }

    if (Object.keys(staffData).length > 0) {
      return tx.staff.update({
        where: { id },
        data: staffData,
        include: staffInclude,
      });
    }

    return tx.staff.findUnique({
      where: { id },
      include: staffInclude,
    });
  });

  const saved = serializeStaff(updated);
  const before = serializeStaff(existing);
  const action = locked === true ? "STAFF_LOCK" : locked === false ? "STAFF_UNLOCK" : "STAFF_UPDATE";
  const summary =
    locked === true
      ? `Khóa nhân viên ${saved.name}`
      : locked === false
        ? `Mở khóa nhân viên ${saved.name}`
        : `Đổi trạng thái nhân viên ${saved.name}`;
  await logStaff({
    actorUserId,
    action,
    targetId: saved.id,
    targetLabel: saved.name,
    summary,
    beforeData: staffSnapshot(before),
    afterData: staffSnapshot(saved),
  });
  return saved;
}

async function deleteStaff(id, { actorUserId } = {}) {
  const staff = await prisma.staff.findUnique({
    where: { id },
    include: { user: { select: { name: true, email: true, phone: true, status: true } } },
  });

  if (!staff) {
    throw new AppError("Không tìm thấy nhân viên", 404);
  }

  assertNotSelf(staff, actorUserId, "delete");

  const relatedBookings = await prisma.booking.count({ where: { staffId: id } });
  if (relatedBookings > 0) {
    throw new AppError(
      "Không thể xóa nhân viên này vì còn lịch hẹn hoặc giao dịch liên quan.",
      400
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany({ where: { staffId: id } });
    await tx.treatmentRecord.deleteMany({ where: { staffId: id } });
    await tx.staffService.deleteMany({ where: { staffId: id } });
    await tx.staffSchedule.deleteMany({ where: { staffId: id } });
    await tx.staff.delete({ where: { id } });
    await tx.user.delete({ where: { id: staff.userId } });
  });

  await logStaff({
    actorUserId,
    action: "STAFF_DELETE",
    targetId: id,
    targetLabel: staff.user?.name || "Nhân viên",
    summary: `Xóa nhân viên ${staff.user?.name || ""}`.trim(),
    beforeData: {
      name: staff.user?.name,
      email: staff.user?.email,
      phone: staff.user?.phone,
      status: staff.status,
      accountStatus: staff.user?.status,
    },
    afterData: null,
  });
}

async function getStaffServices(id) {
  const staff = await findStaffOrThrow(id);
  return serializeStaff(staff).services;
}

async function assignStaffServices(id, serviceIds, actor) {
  const staff = await findStaffOrThrow(id);
  const beforeServices = serializeStaff(staff).services.map((item) => item.name);

  const uniqueIds = [...new Set((serviceIds || []).map((value) => String(value)))];

  if (uniqueIds.length > 0) {
    const services = await prisma.service.findMany({
      where: {
        id: { in: uniqueIds },
        status: "ACTIVE",
        category: { status: "ACTIVE" },
      },
      select: { id: true },
    });

    if (services.length !== uniqueIds.length) {
      throw new AppError(
        "Một hoặc nhiều dịch vụ không tồn tại hoặc chưa được phép phân công",
        400
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.staffService.deleteMany({ where: { staffId: id } });
    if (uniqueIds.length > 0) {
      await tx.staffService.createMany({
        data: uniqueIds.map((serviceId) => ({ staffId: id, serviceId })),
      });
    }
  });

  const after = await getStaffServices(id);
  const afterNames = after.map((item) => item.name);
  const removed = beforeServices.filter((name) => !afterNames.includes(name));
  const added = afterNames.filter((name) => !beforeServices.includes(name));
  const summary = [
    added.length ? `Phân công: ${added.join(", ")}` : "",
    removed.length ? `Gỡ phân công: ${removed.join(", ")}` : "",
  ]
    .filter(Boolean)
    .join(". ") || `Phân công dịch vụ cho ${staff.user?.name || "nhân viên"}`;
  await logStaff({
    actorUserId: actor?.userId,
    action: removed.length && added.length === 0 ? "STAFF_UNASSIGN_SERVICES" : "STAFF_ASSIGN_SERVICES",
    targetId: id,
    targetLabel: staff.user?.name || "Nhân viên",
    summary,
    beforeData: { services: beforeServices },
    afterData: { services: afterNames },
  });
  return after;
}

async function getMyProfile(userId) {
  return serializeStaff(await findStaffByUserIdOrThrow(userId));
}

async function updateMyProfile(userId, payload) {
  const existing = await findStaffByUserIdOrThrow(userId);

  await assertUniqueContact({
    email: payload.email,
    phone: payload.phone,
    excludeUserId: userId,
  });

  if (payload.email !== undefined) {
    throw new AppError("Email chỉ được đổi sau khi xác minh OTP.", 400);
  }

  const userData = buildUserData(payload);
  delete userData.email;
  const staffData = {};
  if (payload.specialization !== undefined) {
    staffData.specialization =
      payload.specialization === "" || payload.specialization == null
        ? null
        : payload.specialization.trim();
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: userId },
        data: userData,
      });
    }

    if (Object.keys(staffData).length > 0) {
      await tx.staff.update({
        where: { id: existing.id },
        data: staffData,
      });
    }
  });

  return getMyProfile(userId);
}

module.exports = {
  listStaff,
  getStaffById,
  createStaff,
  updateStaff,
  changeStaffStatus,
  deleteStaff,
  getStaffServices,
  assignStaffServices,
  getMyProfile,
  updateMyProfile,
};
