const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const activityLog = require("./activityLogService");
const { parsePagination, buildPagination, parseSort } = require("../utils/query");

const SERVICE_CODE_PATTERN = /^[A-Za-z0-9_-]{2,50}$/;

function normalizeServiceCode(code) {
  if (code === undefined || code === null || String(code).trim() === "") {
    throw new AppError("Vui lòng nhập mã dịch vụ", 400);
  }
  const trimmed = String(code).trim();
  if (!SERVICE_CODE_PATTERN.test(trimmed)) {
    throw new AppError(
      "Mã dịch vụ gồm 2–50 ký tự: chữ, số, dấu gạch dưới hoặc gạch ngang",
      400
    );
  }
  return trimmed.toUpperCase();
}

async function assertServiceCodeAvailable(codeUpper, excludeId) {
  const conflict = await prisma.service.findFirst({
    where: {
      code: codeUpper,
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });
  if (conflict) {
    throw new AppError("Mã dịch vụ đã tồn tại, vui lòng nhập mã khác", 409);
  }
}

function serializeService(service) {
  return {
    id: service.id,
    categoryId: service.categoryId,
    code: service.code,
    name: service.name,
    description: service.description,
    price: Number(service.price),
    duration: service.duration,
    image: service.image,
    status: service.status,
    createdAt: service.createdAt,
    updatedAt: service.updatedAt,
    category: service.category
      ? {
          id: service.category.id,
          name: service.category.name,
          status: service.category.status,
        }
      : undefined,
  };
}

const serviceInclude = {
  category: {
    select: { id: true, name: true, status: true },
  },
};

function statusFilter(role, statusQuery) {
  if (role === "ADMIN") {
    if (!statusQuery || statusQuery === "ALL") return undefined;
    if (statusQuery === "ACTIVE" || statusQuery === "INACTIVE") return statusQuery;
    throw new AppError("Trạng thái không hợp lệ", 400);
  }
  return "ACTIVE";
}

async function ensureCategory(categoryId) {
  const category = await prisma.serviceCategory.findUnique({
    where: { id: categoryId },
  });

  if (!category) {
    throw new AppError("Mã danh mục không hợp lệ", 400);
  }

  return category;
}

async function listServices(query, role) {
  const { page, limit, skip } = parsePagination(query);
  const orderBy = parseSort(query);
  const where = {};

  const statusValue = statusFilter(role, query.status);
  if (statusValue) {
    where.status = statusValue;
    where.category = { status: "ACTIVE" };
  }

  if (query.categoryId) {
    if (!/^[0-9a-f-]{36}$/i.test(query.categoryId)) {
      throw new AppError("Mã danh mục không hợp lệ", 400);
    }
    where.categoryId = query.categoryId;
  }

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { description: { contains: search } },
      { code: { contains: search.toUpperCase() } },
    ];
  }

  const minPrice = query.minPrice !== undefined && query.minPrice !== "" ? Number(query.minPrice) : null;
  const maxPrice = query.maxPrice !== undefined && query.maxPrice !== "" ? Number(query.maxPrice) : null;

  if (minPrice !== null && !Number.isFinite(minPrice)) {
    throw new AppError("Giá tối thiểu không hợp lệ", 400);
  }
  if (maxPrice !== null && !Number.isFinite(maxPrice)) {
    throw new AppError("Giá tối đa không hợp lệ", 400);
  }

  if (minPrice !== null || maxPrice !== null) {
    where.price = {};
    if (minPrice !== null) where.price.gte = minPrice;
    if (maxPrice !== null) where.price.lte = maxPrice;
  }

  const [total, rows] = await Promise.all([
    prisma.service.count({ where }),
    prisma.service.findMany({
      where,
      include: serviceInclude,
      orderBy,
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeService),
    pagination: buildPagination(page, limit, total),
  };
}

async function getServiceById(id, role) {
  const service = await prisma.service.findUnique({
    where: { id },
    include: serviceInclude,
  });

  if (!service) {
    throw new AppError("Không tìm thấy dịch vụ", 404);
  }

  if (role !== "ADMIN" && (service.status !== "ACTIVE" || service.category.status !== "ACTIVE")) {
    throw new AppError("Không tìm thấy dịch vụ", 404);
  }

  return serializeService(service);
}

function serviceSnapshot(service) {
  return {
    code: service.code,
    name: service.name,
    price: service.price != null ? Number(service.price) : null,
    duration: service.duration,
    status: service.status,
    categoryId: service.categoryId,
  };
}

async function logService(entry) {
  await activityLog.record({
    category: "SERVICE",
    targetType: "SERVICE",
    ...entry,
  });
}

async function createService(payload, actor) {
  await ensureCategory(payload.categoryId);
  const code = normalizeServiceCode(payload.code);
  await assertServiceCodeAvailable(code);

  let service;
  try {
    service = await prisma.service.create({
      data: {
        categoryId: payload.categoryId,
        code,
        name: payload.name.trim(),
        description: payload.description?.trim() || null,
        price: payload.price,
        duration: Number(payload.duration),
        image: payload.image?.trim() || null,
        status: payload.status || "ACTIVE",
      },
      include: serviceInclude,
    });
  } catch (err) {
    if (err?.code === "P2002") {
      throw new AppError("Mã dịch vụ đã tồn tại, vui lòng nhập mã khác", 409);
    }
    throw err;
  }

  const saved = serializeService(service);
  await logService({
    actorUserId: actor?.userId,
    action: "SERVICE_CREATE",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Thêm dịch vụ ${saved.name}`,
    beforeData: null,
    afterData: serviceSnapshot(saved),
  });
  return saved;
}

async function updateService(id, payload, actor) {
  const existing = await prisma.service.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy dịch vụ", 404);
  }

  if (payload.categoryId) {
    await ensureCategory(payload.categoryId);
  }

  const data = {};
  if (payload.name !== undefined) data.name = payload.name.trim();
  if (payload.description !== undefined) {
    data.description = payload.description === "" ? null : payload.description.trim();
  }
  if (payload.price !== undefined) data.price = payload.price;
  if (payload.duration !== undefined) data.duration = Number(payload.duration);
  if (payload.categoryId !== undefined) data.categoryId = payload.categoryId;
  if (payload.image !== undefined) data.image = payload.image === "" ? null : payload.image.trim();
  if (payload.status !== undefined) data.status = payload.status;
  if (payload.code !== undefined) {
    const code = normalizeServiceCode(payload.code);
    await assertServiceCodeAvailable(code, id);
    data.code = code;
  }

  const service = await prisma.service.update({
    where: { id },
    data,
    include: serviceInclude,
  });

  const saved = serializeService(service);
  await logService({
    actorUserId: actor?.userId,
    action: "SERVICE_UPDATE",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Sửa dịch vụ ${saved.name}`,
    beforeData: serviceSnapshot(existing),
    afterData: serviceSnapshot(saved),
  });
  return saved;
}

async function changeServiceStatus(id, status, actor) {
  const existing = await prisma.service.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy dịch vụ", 404);
  }

  const service = await prisma.service.update({
    where: { id },
    data: { status },
    include: serviceInclude,
  });

  const saved = serializeService(service);
  await logService({
    actorUserId: actor?.userId,
    action: "SERVICE_UPDATE",
    targetId: saved.id,
    targetLabel: saved.name,
    summary: `Đổi trạng thái dịch vụ ${saved.name}`,
    beforeData: { status: existing.status, name: existing.name },
    afterData: { status: saved.status, name: saved.name },
  });
  return saved;
}

async function deleteService(id, actor) {
  const service = await prisma.service.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          bookings: true,
          staffServices: true,
          reviews: true,
          treatmentRecords: true,
        },
      },
    },
  });

  if (!service) {
    throw new AppError("Không tìm thấy dịch vụ", 404);
  }

  const related =
    service._count.bookings +
    service._count.staffServices +
    service._count.reviews +
    service._count.treatmentRecords;

  if (related > 0) {
    throw new AppError(
      "Dịch vụ đang được sử dụng nên không thể xóa. Hãy chuyển sang ngưng hoạt động.",
      409
    );
  }

  await prisma.service.delete({ where: { id } });
  await logService({
    actorUserId: actor?.userId,
    action: "SERVICE_DELETE",
    targetId: id,
    targetLabel: service.name,
    summary: `Xóa dịch vụ ${service.name}`,
    beforeData: serviceSnapshot(service),
    afterData: null,
  });
}

module.exports = {
  listServices,
  getServiceById,
  createService,
  updateService,
  changeServiceStatus,
  deleteService,
};
