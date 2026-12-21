const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const activityLog = require("./activityLogService");
const { hashPassword } = require("../utils/password");
const { parsePagination, buildPagination } = require("../utils/query");

const customerInclude = {
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatar: true,
      status: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  _count: {
    select: { bookings: true },
  },
};

const ACCOUNT_STATUSES = new Set(["ACTIVE", "INACTIVE", "LOCKED", "BANNED"]);

function accountStatusFilter(statusQuery) {
  if (!statusQuery || statusQuery === "ALL") return undefined;
  if (ACCOUNT_STATUSES.has(statusQuery)) return statusQuery;
  throw new AppError("Trạng thái tài khoản không hợp lệ", 400);
}

function formatDateOnly(value) {
  if (!value) return null;
  const date = new Date(value);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function serializeCustomer(customer) {
  return {
    id: customer.id,
    userId: customer.userId,
    name: customer.user.name,
    email: customer.user.email,
    phone: customer.user.phone,
    avatar: customer.user.avatar,
    accountStatus: customer.user.status,
    emailVerified: customer.user.emailVerified,
    dateOfBirth: formatDateOnly(customer.dateOfBirth),
    gender: customer.gender,
    address: customer.address,
    bookingCount: customer._count?.bookings ?? 0,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
  };
}

async function findCustomerOrThrow(id) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: customerInclude,
  });

  if (!customer) {
    throw new AppError("Không tìm thấy khách hàng", 404);
  }

  return customer;
}

async function listCustomers(query) {
  const { page, limit, skip } = parsePagination(query);
  const accountStatusValue = accountStatusFilter(query.accountStatus);

  const search = query.search?.trim();
  const where = {
    user: {
      role: { name: "CUSTOMER" },
      ...(accountStatusValue ? { status: accountStatusValue } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          }
        : {}),
    },
  };

  const order = query.order === "asc" ? "asc" : "desc";
  const sortBy = query.sortBy;
  let orderBy = { createdAt: order };
  if (sortBy === "name") {
    orderBy = { user: { name: order } };
  }

  const [total, rows] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      include: customerInclude,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeCustomer),
    pagination: buildPagination(page, limit, total),
  };
}

async function getCustomerById(id) {
  return serializeCustomer(await findCustomerOrThrow(id));
}

async function assertUniqueContact({ email, phone }) {
  if (email) {
    const existingEmail = await prisma.user.findFirst({
      where: { email: email.trim().toLowerCase() },
    });
    if (existingEmail) {
      throw new AppError("Email đã được sử dụng", 409);
    }
  }

  if (phone) {
    const existingPhone = await prisma.user.findFirst({
      where: { phone: String(phone).trim() },
    });
    if (existingPhone) {
      throw new AppError("Số điện thoại đã được sử dụng", 409);
    }
  }
}

async function createCustomer(payload, actor) {
  const email = payload.email.trim().toLowerCase();
  const phone = String(payload.phone).trim();

  await assertUniqueContact({ email, phone });

  const customerRole = await prisma.role.findUnique({ where: { name: "CUSTOMER" } });
  if (!customerRole) {
    throw new AppError("Chưa cấu hình vai trò khách hàng", 500);
  }

  const hashed = await hashPassword(payload.password);
  const address = payload.address == null ? "" : String(payload.address).trim();

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        roleId: customerRole.id,
        name: payload.name.trim(),
        email,
        phone,
        password: hashed,
        mustChangePassword: true,
        emailVerified: true,
        avatar: payload.avatar?.trim() || null,
        status: "ACTIVE",
      },
    });

    return tx.customer.create({
      data: {
        userId: user.id,
        dateOfBirth: new Date(`${payload.dateOfBirth}T00:00:00.000Z`),
        gender: payload.gender,
        address: address || null,
      },
      include: customerInclude,
    });
  });

  const saved = serializeCustomer(created);
  await activityLog.record({
    actorUserId: actor?.userId,
    action: "CUSTOMER_CREATE",
    category: "CUSTOMER",
    targetType: "CUSTOMER",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Thêm khách hàng ${saved.name}`,
    beforeData: null,
    afterData: customerSnapshot(saved),
  });
  return saved;
}

function customerSnapshot(customer) {
  return {
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    accountStatus: customer.accountStatus,
    dateOfBirth: customer.dateOfBirth,
    gender: customer.gender,
    address: customer.address,
  };
}

async function updateCustomer(id, payload, actor) {
  const existing = await findCustomerOrThrow(id);

  if (payload.phone !== undefined) {
    const phone = String(payload.phone).trim();
    const taken = await prisma.user.findFirst({
      where: { phone, NOT: { id: existing.userId } },
    });
    if (taken) {
      throw new AppError("Số điện thoại đã được tài khoản khác sử dụng.", 409);
    }
  }

  const userData = {};
  if (payload.name !== undefined) userData.name = payload.name.trim();
  if (payload.phone !== undefined) userData.phone = String(payload.phone).trim();
  if (payload.avatar !== undefined) {
    userData.avatar =
      payload.avatar === "" || payload.avatar == null ? null : String(payload.avatar).trim();
  }

  const customerData = {};
  if (payload.dateOfBirth !== undefined) {
    customerData.dateOfBirth = payload.dateOfBirth
      ? new Date(`${payload.dateOfBirth}T00:00:00.000Z`)
      : null;
  }
  if (payload.gender !== undefined) {
    customerData.gender = payload.gender || null;
  }
  if (payload.address !== undefined) {
    const address = payload.address == null ? "" : String(payload.address).trim();
    customerData.address = address || null;
  }

  await prisma.$transaction(async (tx) => {
    if (Object.keys(userData).length > 0) {
      await tx.user.update({
        where: { id: existing.userId },
        data: userData,
      });
    }
    if (Object.keys(customerData).length > 0) {
      await tx.customer.update({
        where: { id },
        data: customerData,
      });
    }
  });

  const saved = await getCustomerById(id);
  const before = serializeCustomer(existing);
  await activityLog.record({
    actorUserId: actor?.userId,
    action: "CUSTOMER_UPDATE",
    category: "CUSTOMER",
    targetType: "CUSTOMER",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Sửa khách hàng ${saved.name}`,
    beforeData: customerSnapshot(before),
    afterData: customerSnapshot(saved),
  });
  return saved;
}

const SELF_ACCOUNT_MESSAGE = {
  delete: "Bạn không thể xóa tài khoản của chính mình.",
  "change the status of": "Bạn không thể đổi trạng thái tài khoản của chính mình.",
};

function assertNotSelf(customer, actorUserId, action) {
  if (actorUserId && customer.userId === actorUserId) {
    throw new AppError(SELF_ACCOUNT_MESSAGE[action] || "Bạn không thể thực hiện thao tác này với tài khoản của chính mình.", 400);
  }
}

async function changeCustomerLock(id, { locked }, { actorUserId } = {}) {
  const existing = await findCustomerOrThrow(id);
  assertNotSelf(existing, actorUserId, "change the status of");

  if (typeof locked !== "boolean") {
    throw new AppError("Trạng thái khóa không hợp lệ", 400);
  }

  await prisma.user.update({
    where: { id: existing.userId },
    data: { status: locked ? "LOCKED" : "ACTIVE" },
  });

  const saved = await getCustomerById(id);
  const before = serializeCustomer(existing);
  await activityLog.record({
    actorUserId,
    action: locked ? "CUSTOMER_LOCK" : "CUSTOMER_UNLOCK",
    category: "CUSTOMER",
    targetType: "CUSTOMER",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `${locked ? "Khóa" : "Mở khóa"} khách hàng ${saved.name}`,
    beforeData: customerSnapshot(before),
    afterData: customerSnapshot(saved),
  });
  return saved;
}

async function deleteCustomer(id, { actorUserId } = {}) {
  const customer = await prisma.customer.findUnique({
    where: { id },
    include: { user: { select: { name: true, email: true, phone: true, status: true } } },
  });

  if (!customer) {
    throw new AppError("Không tìm thấy khách hàng", 404);
  }

  assertNotSelf(customer, actorUserId, "delete");

  const relatedBookings = await prisma.booking.count({ where: { customerId: id } });
  if (relatedBookings > 0) {
    throw new AppError(
      "Không thể xóa khách hàng này vì còn lịch hẹn hoặc giao dịch liên quan.",
      400
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.review.deleteMany({ where: { customerId: id } });
    await tx.treatmentRecord.deleteMany({ where: { customerId: id } });
    await tx.customerCoupon.deleteMany({ where: { customerId: id } });
    await tx.customer.delete({ where: { id } });
    await tx.user.delete({ where: { id: customer.userId } });
  });

  await activityLog.record({
    actorUserId,
    action: "CUSTOMER_DELETE",
    category: "CUSTOMER",
    targetType: "CUSTOMER",
    targetId: id,
    targetLabel: customer.user?.name || "Khách hàng",
    summary: `Xóa khách hàng ${customer.user?.name || ""}`.trim(),
    beforeData: {
      name: customer.user?.name,
      email: customer.user?.email,
      phone: customer.user?.phone,
      accountStatus: customer.user?.status,
    },
    afterData: null,
  });
}

module.exports = {
  listCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  changeCustomerLock,
  deleteCustomer,
};