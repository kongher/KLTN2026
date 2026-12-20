const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { parsePagination, buildPagination } = require("../utils/query");

const ACCOUNT_TYPES = new Set(["ALL", "STAFF", "CUSTOMER"]);
const ACCOUNT_STATUSES = new Set(["ALL", "ACTIVE", "LOCKED"]);

function serializeAccount(user) {
  const accountType = user.role?.name === "CUSTOMER" ? "CUSTOMER" : "STAFF";
  const profileId = accountType === "STAFF" ? user.staff?.id || null : user.customer?.id || null;

  return {
    id: profileId,
    userId: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    accountType,
    accountStatus: user.status,
  };
}

async function listAccounts(query = {}) {
  const accountType = query.accountType || "ALL";
  const accountStatus = query.accountStatus || "ALL";

  if (!ACCOUNT_TYPES.has(accountType)) {
    throw new AppError("Loại tài khoản không hợp lệ", 400);
  }
  if (!ACCOUNT_STATUSES.has(accountStatus)) {
    throw new AppError("Trạng thái tài khoản không hợp lệ", 400);
  }

  const { page, limit, skip } = parsePagination(query);
  const roleNames = accountType === "ALL" ? ["STAFF", "CUSTOMER"] : [accountType];
  const search = query.search?.trim();

  const where = {
    role: { name: { in: roleNames } },
    ...(accountStatus !== "ALL" ? { status: accountStatus } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search } },
            { email: { contains: search } },
            { phone: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, rows, staffCount, customerCount] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      include: {
        role: { select: { name: true } },
        staff: { select: { id: true } },
        customer: { select: { id: true } },
      },
      orderBy: [{ name: "asc" }],
      skip,
      take: limit,
    }),
    prisma.user.count({ where: { role: { name: "STAFF" } } }),
    prisma.user.count({ where: { role: { name: "CUSTOMER" } } }),
  ]);

  return {
    summary: {
      total: staffCount + customerCount,
      staff: staffCount,
      customers: customerCount,
    },
    items: rows.map(serializeAccount),
    pagination: buildPagination(page, limit, total),
  };
}

module.exports = {
  listAccounts,
};
