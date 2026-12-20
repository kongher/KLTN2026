const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const activityLog = require("./activityLogService");

const CODE_PATTERN = /^[A-Za-z0-9_-]{2,50}$/;

function normalizeCategoryCode(code) {
  if (code === undefined || code === null || String(code).trim() === "") {
    throw new AppError("Vui lòng nhập mã danh mục", 400);
  }
  const trimmed = String(code).trim();
  if (!CODE_PATTERN.test(trimmed)) {
    throw new AppError(
      "Mã danh mục gồm 2–50 ký tự: chữ, số, dấu gạch dưới hoặc gạch ngang",
      400
    );
  }
  return trimmed.toUpperCase();
}

function serializeCategory(category) {
  return {
    id: category.id,
    code: category.code,
    name: category.name,
    description: category.description,
    status: category.status,
    createdAt: category.createdAt,
    updatedAt: category.updatedAt,
    _count: category._count,
  };
}

function statusFilter(role, statusQuery) {
  if (role === "ADMIN") {
    if (!statusQuery || statusQuery === "ALL") return undefined;
    if (statusQuery === "ACTIVE" || statusQuery === "INACTIVE") return statusQuery;
    throw new AppError("Trạng thái không hợp lệ", 400);
  }
  return "ACTIVE";
}

async function listCategories({ role, status }) {
  const where = {};
  const statusValue = statusFilter(role, status);
  if (statusValue) where.status = statusValue;

  const categories = await prisma.serviceCategory.findMany({
    where,
    orderBy: { name: "asc" },
    include: {
      _count: { select: { services: true } },
    },
  });

  return categories.map(serializeCategory);
}

async function getCategoryById(id, role) {
  const category = await prisma.serviceCategory.findUnique({
    where: { id },
    include: {
      _count: { select: { services: true } },
    },
  });

  if (!category) {
    throw new AppError("Không tìm thấy danh mục", 404);
  }

  if (role !== "ADMIN" && category.status !== "ACTIVE") {
    throw new AppError("Không tìm thấy danh mục", 404);
  }

  return serializeCategory(category);
}

async function createCategory({ code, name, description, status }, actor) {
  const normalizedCode = normalizeCategoryCode(code);
  const existingName = await prisma.serviceCategory.findUnique({
    where: { name: name.trim() },
  });

  if (existingName) {
    throw new AppError("Tên danh mục đã tồn tại", 409);
  }

  const existingCode = await prisma.serviceCategory.findUnique({
    where: { code: normalizedCode },
  });
  if (existingCode) {
    throw new AppError("Mã danh mục đã tồn tại, vui lòng nhập mã khác", 409);
  }

  let category;
  try {
    category = await prisma.serviceCategory.create({
      data: {
        code: normalizedCode,
        name: name.trim(),
        description: description?.trim() || null,
        status: status || "ACTIVE",
      },
      include: {
        _count: { select: { services: true } },
      },
    });
  } catch (err) {
    if (err?.code === "P2002") {
      const fields = err.meta?.target || [];
      if (fields.includes("code")) {
        throw new AppError("Mã danh mục đã tồn tại, vui lòng nhập mã khác", 409);
      }
      if (fields.includes("name")) {
        throw new AppError("Tên danh mục đã tồn tại", 409);
      }
    }
    throw err;
  }

  const saved = serializeCategory(category);
  await activityLog.record({
    actorUserId: actor?.userId,
    action: "CATEGORY_CREATE",
    category: "SERVICE",
    targetType: "CATEGORY",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Thêm danh mục ${saved.name}`,
    afterData: { code: saved.code, name: saved.name, status: saved.status },
  });
  return saved;
}

async function updateCategory(id, payload, actor) {
  const category = await prisma.serviceCategory.findUnique({ where: { id } });
  if (!category) {
    throw new AppError("Không tìm thấy danh mục", 404);
  }

  if (payload.name && payload.name.trim() !== category.name) {
    const existing = await prisma.serviceCategory.findUnique({
      where: { name: payload.name.trim() },
    });
    if (existing) {
      throw new AppError("Tên danh mục đã tồn tại", 409);
    }
  }

  const data = {};
  if (payload.name !== undefined) data.name = payload.name.trim();
  if (payload.description !== undefined) {
    data.description = payload.description === "" ? null : payload.description.trim();
  }
  if (payload.status !== undefined) data.status = payload.status;

  const updated = await prisma.serviceCategory.update({
    where: { id },
    data,
    include: {
      _count: { select: { services: true } },
    },
  });

  const saved = serializeCategory(updated);
  await activityLog.record({
    actorUserId: actor?.userId,
    action: "CATEGORY_UPDATE",
    category: "SERVICE",
    targetType: "CATEGORY",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Sửa danh mục ${saved.name}`,
    beforeData: { name: category.name, status: category.status },
    afterData: { name: saved.name, status: saved.status },
  });
  return saved;
}

async function deleteCategory(id, actor) {
  const category = await prisma.serviceCategory.findUnique({
    where: { id },
    include: { _count: { select: { services: true } } },
  });

  if (!category) {
    throw new AppError("Không tìm thấy danh mục", 404);
  }

  if (category._count.services > 0) {
    throw new AppError(
      "Danh mục còn dịch vụ liên kết nên không thể xóa. Hãy chuyển sang ngưng hoạt động.",
      409
    );
  }

  await prisma.serviceCategory.delete({ where: { id } });
  await activityLog.record({
    actorUserId: actor?.userId,
    action: "CATEGORY_DELETE",
    category: "SERVICE",
    targetType: "CATEGORY",
    targetId: category.id,
    targetLabel: category.name,
    summary: `Xóa danh mục ${category.name}`,
    beforeData: { name: category.name, status: category.status },
    afterData: null,
  });
}

module.exports = {
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
