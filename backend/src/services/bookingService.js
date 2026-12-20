const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { parsePagination, buildPagination } = require("../utils/query");
const { isStaffWorking } = require("./scheduleService");
const couponService = require("./couponService");
const {
  releaseCustomerCouponForBooking,
  markCustomerCouponUsedForBooking,
} = require("./couponLifecycleService");
const {
  notifyNewBookingCreated,
  notifyBookingConfirmed,
  notifyBookingRejected,
  notifyBookingCompleted,
} = require("./inboxNotificationService");
const { allocateBookingCode } = require("./bookingCodeService");

const ACTIVE_BOOKING_STATUSES = ["PENDING_PAYMENT", "PENDING", "CONFIRMED", "IN_PROGRESS"];

const BOOKING_STATUS_LABEL = {
  PENDING_PAYMENT: "chờ chọn thanh toán",
  PENDING: "chờ xác nhận",
  CONFIRMED: "đã xác nhận",
  IN_PROGRESS: "đang thực hiện",
  COMPLETED: "hoàn thành",
  CANCELLED: "đã hủy",
  REJECTED: "từ chối",
  NO_SHOW: "khách không đến",
};

function bookingStatusLabel(status) {
  return BOOKING_STATUS_LABEL[status] || "không xác định";
}

function normalizeTime(value) {
  const trimmed = String(value).trim();
  return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
}

function toMinutes(value) {
  const [hours, minutes] = normalizeTime(value).split(":").map(Number);
  return hours * 60 + minutes;
}

function minutesToTime(total) {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:00`;
}

function parseDateOnly(value) {
  const date = new Date(`${String(value).trim()}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) {
    throw new AppError("Ngày không hợp lệ", 400);
  }
  return date;
}

function formatDate(value) {
  return value.toISOString().slice(0, 10);
}

function rangesOverlap(startA, endA, startB, endB) {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);
}

function todayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function nowMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function isPastBooking(dateString, startTime) {
  const today = todayDateString();
  if (dateString < today) return true;
  if (dateString > today) return false;
  return toMinutes(startTime) <= nowMinutes();
}

function serializeBooking(booking) {
  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    customerId: booking.customerId,
    staffId: booking.staffId,
    serviceId: booking.serviceId,
    voucherId: booking.voucherId,
    bookingDate: formatDate(booking.bookingDate),
    startTime: booking.startTime,
    endTime: booking.endTime,
    status: booking.status,
    note: booking.note,
    totalPrice: Number(booking.totalPrice),
    paidAmount: Number(booking.paidAmount ?? 0),
    remainingAmount: Number(booking.remainingAmount ?? booking.totalPrice),
    paymentStatus: booking.paymentStatus || "UNPAID",
    paymentMethod: booking.paymentMethod || null,
    cancelReason: booking.cancelReason || null,
    cancelledAt: booking.cancelledAt || null,
    cancelledByRole: booking.cancelledByRole || null,
    cancelledBy: booking.cancelledBy
      ? {
          id: booking.cancelledBy.id,
          name: booking.cancelledBy.name,
        }
      : null,
    rejectReason: booking.rejectReason || null,
    rejectedAt: booking.rejectedAt || null,
    rejectedByRole: booking.rejectedByRole || null,
    rejectedBy: booking.rejectedBy
      ? {
          id: booking.rejectedBy.id,
          name: booking.rejectedBy.name,
        }
      : null,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    service: booking.service
      ? {
          id: booking.service.id,
          name: booking.service.name,
          duration: booking.service.duration,
          price: Number(booking.service.price),
          image: booking.service.image,
          status: booking.service.status,
        }
      : undefined,
    staff: booking.staff
      ? {
          id: booking.staff.id,
          specialization: booking.staff.specialization,
          status: booking.staff.status,
          name: booking.staff.user?.name,
          email: booking.staff.user?.email,
          phone: booking.staff.user?.phone,
          avatar: booking.staff.user?.avatar,
        }
      : undefined,
    customer: booking.customer
      ? {
          id: booking.customer.id,
          name: booking.customer.user?.name,
          email: booking.customer.user?.email,
          phone: booking.customer.user?.phone,
        }
      : undefined,
    hasReview: Boolean(booking.reviews?.length),
    reviewId: booking.reviews?.[0]?.id || null,
  };
}

const bookingInclude = {
  service: true,
  staff: {
    include: {
      user: {
        select: { name: true, email: true, phone: true, avatar: true, status: true },
      },
    },
  },
  customer: {
    include: {
      user: {
        select: { name: true, email: true, phone: true },
      },
    },
  },
  reviews: {
    select: { id: true, rating: true, status: true },
  },
  cancelledBy: {
    select: { id: true, name: true },
  },
  rejectedBy: {
    select: { id: true, name: true },
  },
};

function normalizeCancelReason(value, { required }) {
  if (value === undefined || value === null || String(value).trim() === "") {
    if (required) {
      throw new AppError("Vui lòng chọn hoặc nhập lý do hủy lịch", 400);
    }
    return null;
  }

  if (typeof value !== "string") {
    throw new AppError("Lý do hủy không hợp lệ", 400);
  }

  const reason = value.trim();
  if (reason.length > 500) {
    throw new AppError("Lý do hủy tối đa 500 ký tự", 400);
  }
  return reason;
}

function cancellationFields(userId, role, cancelReason) {
  return {
    cancelReason,
    cancelledById: userId,
    cancelledByRole: role,
    cancelledAt: new Date(),
  };
}

function normalizeRejectReason(value) {
  if (typeof value !== "string" || !value.trim()) {
    throw new AppError("Vui lòng chọn hoặc nhập lý do từ chối lịch", 400);
  }
  const reason = value.trim();
  if (reason.length > 500) {
    throw new AppError("Lý do từ chối tối đa 500 ký tự", 400);
  }
  return reason;
}

function rejectionFields(userId, role, rejectReason) {
  return {
    rejectReason,
    rejectedById: userId,
    rejectedByRole: role,
    rejectedAt: new Date(),
  };
}

async function findCustomerByUserId(userId) {
  const customer = await prisma.customer.findUnique({
    where: { userId },
  });

  if (!customer) {
    throw new AppError("Không tìm thấy hồ sơ khách hàng", 404);
  }

  return customer;
}

async function getActiveService(serviceId) {
  const service = await prisma.service.findUnique({
    where: { id: serviceId },
    include: { category: true },
  });

  if (!service || service.status !== "ACTIVE" || service.category.status !== "ACTIVE") {
    throw new AppError("Dịch vụ hiện không khả dụng", 400);
  }

  return service;
}

async function getActiveStaffForService(staffId, serviceId) {
  const staff = await prisma.staff.findUnique({
    where: { id: staffId },
    include: {
      user: { select: { name: true, email: true, phone: true, avatar: true, status: true } },
      staffServices: {
        where: { serviceId },
        select: { id: true },
      },
    },
  });

  if (!staff || staff.status !== "ACTIVE" || staff.user.status !== "ACTIVE") {
    throw new AppError("Nhân viên hiện không khả dụng", 400);
  }

  if (staff.staffServices.length === 0) {
    throw new AppError("Nhân viên không được phân công dịch vụ này", 400);
  }

  return staff;
}

async function assertNoBookingOverlap({ staffId, bookingDate, startTime, endTime, excludeId }) {
  const day = parseDateOnly(bookingDate);
  const existing = await prisma.booking.findMany({
    where: {
      staffId,
      bookingDate: day,
      status: { in: ACTIVE_BOOKING_STATUSES },
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
  });

  const overlapping = existing.find((item) =>
    rangesOverlap(startTime, endTime, item.startTime, item.endTime)
  );

  if (overlapping) {
    throw new AppError(
      `Khung giờ bị trùng với lịch đã có ${overlapping.startTime.slice(0, 5)}-${overlapping.endTime.slice(0, 5)}`,
      409
    );
  }
}

async function listBookings(query, actor) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};

  if (actor.role === "CUSTOMER") {
    const customer = await findCustomerByUserId(actor.userId);
    where.customerId = customer.id;
  } else {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  if (query.status && query.status !== "ALL") {
    where.status = query.status;
  }

  if (query.from || query.to) {
    where.bookingDate = {};
    if (query.from) where.bookingDate.gte = parseDateOnly(query.from);
    if (query.to) where.bookingDate.lte = parseDateOnly(query.to);
  }

  const search = query.search?.trim();
  if (search) {
    where.bookingCode = { contains: search.toUpperCase() };
  }

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeBooking),
    pagination: buildPagination(page, limit, total),
  };
}

async function getBookingById(id, actor) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  if (actor.role === "CUSTOMER") {
    const customer = await findCustomerByUserId(actor.userId);
    if (booking.customerId !== customer.id) {
      throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
    }
  } else {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  return serializeBooking(booking);
}

async function getAvailableStaff({ serviceId, bookingDate }) {
  await getActiveService(serviceId);

  const staff = await prisma.staff.findMany({
    where: {
      status: "ACTIVE",
      user: { status: "ACTIVE" },
      staffServices: {
        some: {
          serviceId,
          service: {
            status: "ACTIVE",
            category: { status: "ACTIVE" },
          },
        },
      },
    },
    include: {
      user: {
        select: { name: true, email: true, phone: true, avatar: true, status: true },
      },
      schedules: bookingDate
        ? {
            where: {
              date: parseDateOnly(bookingDate),
              status: "AVAILABLE",
            },
            select: { id: true, startTime: true, endTime: true },
          }
        : false,
    },
    orderBy: { user: { name: "asc" } },
  });

  const filtered = bookingDate
    ? staff.filter((item) => Array.isArray(item.schedules) && item.schedules.length > 0)
    : staff;

  return filtered.map((item) => ({
    id: item.id,
    specialization: item.specialization,
    status: item.status,
    name: item.user.name,
    email: item.user.email,
    phone: item.user.phone,
    avatar: item.user.avatar,
  }));
}

async function getAvailableSlots({ serviceId, staffId, bookingDate }) {
  const service = await getActiveService(serviceId);
  await getActiveStaffForService(staffId, serviceId);

  const day = parseDateOnly(bookingDate);
  const schedules = await prisma.staffSchedule.findMany({
    where: {
      staffId,
      date: day,
      status: "AVAILABLE",
    },
    orderBy: { startTime: "asc" },
  });

  if (schedules.length === 0) {
    return [];
  }

  const bookings = await prisma.booking.findMany({
    where: {
      staffId,
      bookingDate: day,
      status: { in: ACTIVE_BOOKING_STATUSES },
    },
  });

  const duration = service.duration;
  const slots = [];

  for (const schedule of schedules) {
    const scheduleStart = toMinutes(schedule.startTime);
    const scheduleEnd = toMinutes(schedule.endTime);

    for (let start = scheduleStart; start + duration <= scheduleEnd; start += duration) {
      const end = start + duration;
      const startTime = minutesToTime(start);
      const endTime = minutesToTime(end);

      if (isPastBooking(bookingDate, startTime)) {
        continue;
      }

      const overlaps = bookings.some((booking) =>
        rangesOverlap(startTime, endTime, booking.startTime, booking.endTime)
      );

      if (!overlaps) {
        slots.push({
          startTime,
          endTime,
          label: `${startTime.slice(0, 5)} - ${endTime.slice(0, 5)}`,
        });
      }
    }
  }

  return slots;
}

async function createBooking(userId, payload) {
  const customer = await findCustomerByUserId(userId);
  const service = await getActiveService(payload.serviceId);
  await getActiveStaffForService(payload.staffId, payload.serviceId);

  const bookingDate = String(payload.bookingDate).trim();
  const startTime = normalizeTime(payload.startTime);
  const endTime = minutesToTime(toMinutes(startTime) + service.duration);

  if (isPastBooking(bookingDate, startTime)) {
    throw new AppError("Không thể đặt khung giờ đã qua", 400);
  }

  const working = await isStaffWorking(payload.staffId, bookingDate, startTime, endTime);
  if (!working) {
    throw new AppError("Khung giờ nằm ngoài ca làm việc của nhân viên", 400);
  }

  await assertNoBookingOverlap({
    staffId: payload.staffId,
    bookingDate,
    startTime,
    endTime,
  });

  const booking = await prisma.$transaction(async (tx) => {
    let voucherId = null;
    let customerCouponId = null;
    let totalPrice = service.price;

    if (payload.customerCouponId) {
      if (payload.voucherId) {
        throw new AppError("Chỉ chọn một mã giảm giá", 400);
      }
      const reserved = await couponService.reserveCouponForBooking(
        tx,
        customer.id,
        payload.customerCouponId,
        service.price
      );
      voucherId = reserved.voucherId;
      customerCouponId = payload.customerCouponId;
      totalPrice = reserved.pricing.totalAmount;
    } else if (payload.voucherId) {
      const voucher = await tx.voucher.findUnique({
        where: { id: payload.voucherId },
      });
      if (!voucher || voucher.status !== "ACTIVE" || voucher.isPersonalized) {
        throw new AppError("Mã giảm giá không còn khả dụng", 400);
      }
      voucherId = voucher.id;
    }

    const bookingCode = await allocateBookingCode(tx);

    return tx.booking.create({
      data: {
        bookingCode,
        customerId: customer.id,
        staffId: payload.staffId,
        serviceId: payload.serviceId,
        voucherId,
        customerCouponId,
        bookingDate: parseDateOnly(bookingDate),
        startTime,
        endTime,
        status: "PENDING",
        note: payload.note?.trim() || null,
        totalPrice,
        paidAmount: 0,
        remainingAmount: totalPrice,
        paymentStatus: "UNPAID",
      },
      include: bookingInclude,
    });
  });

  void notifyNewBookingCreated(booking).catch((error) => {
    console.error("Failed to create booking inbox notifications:", error.message);
  });

  return serializeBooking(booking);
}

async function cancelBooking(id, userId, body = {}) {
  const cancelReason = normalizeCancelReason(body.cancelReason, { required: false });
  const customer = await findCustomerByUserId(userId);
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  if (booking.customerId !== customer.id) {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  if (booking.status !== "PENDING" && booking.status !== "PENDING_PAYMENT") {
    throw new AppError("Bạn chỉ hủy được lịch đang chờ xác nhận", 400);
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      status: "CANCELLED",
      ...cancellationFields(userId, "CUSTOMER", cancelReason),
    },
    include: bookingInclude,
  });

  await releaseCustomerCouponForBooking(id);

  return serializeBooking(updated);
}

async function findStaffByUserId(userId) {
  const staff = await prisma.staff.findUnique({
    where: { userId },
  });

  if (!staff) {
    throw new AppError("Không tìm thấy hồ sơ nhân viên", 404);
  }

  return staff;
}

const STAFF_VISIBLE_STATUSES = [
  "PENDING_PAYMENT",
  "PENDING",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "REJECTED",
  "NO_SHOW",
];

const STAFF_TRANSITIONS = {
  confirm: { from: ["PENDING"], to: "CONFIRMED" },
  reject: { from: ["PENDING"], to: "REJECTED" },
  start: { from: ["CONFIRMED"], to: "IN_PROGRESS" },
  complete: { from: ["IN_PROGRESS"], to: "COMPLETED" },
  noShow: { from: ["CONFIRMED", "IN_PROGRESS"], to: "NO_SHOW" },
  cancel: { from: ["CONFIRMED", "IN_PROGRESS"], to: "CANCELLED" },
};

async function listStaffBookings(query, userId) {
  const staff = await findStaffByUserId(userId);
  const { page, limit, skip } = parsePagination(query);
  const where = {
    staffId: staff.id,
    status: { in: STAFF_VISIBLE_STATUSES },
  };

  if (query.status && query.status !== "ALL") {
    if (!STAFF_VISIBLE_STATUSES.includes(query.status)) {
      return {
        items: [],
        pagination: buildPagination(page, limit, 0),
      };
    }
    where.status = query.status;
  }

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { bookingCode: { contains: search.toUpperCase() } },
      {
        customer: {
          user: {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          },
        },
      },
    ];
  }

  if (query.from || query.to) {
    where.bookingDate = {};
    if (query.from) where.bookingDate.gte = parseDateOnly(query.from);
    if (query.to) where.bookingDate.lte = parseDateOnly(query.to);
  }

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeBooking),
    pagination: buildPagination(page, limit, total),
  };
}

async function getStaffBookingById(id, userId) {
  const staff = await findStaffByUserId(userId);
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  if (booking.staffId !== staff.id) {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  if (!STAFF_VISIBLE_STATUSES.includes(booking.status)) {
    throw new AppError("Lịch hẹn không còn khả dụng", 403);
  }

  return serializeBooking(booking);
}

async function countPendingStaffBookings(userId) {
  const staff = await findStaffByUserId(userId);
  return prisma.booking.count({
    where: { staffId: staff.id, status: "PENDING" },
  });
}

async function countPendingAdminBookings() {
  return prisma.booking.count({
    where: { status: "PENDING" },
  });
}

async function transitionStaffBooking(id, userId, action, body = {}) {
  const transition = STAFF_TRANSITIONS[action];
  if (!transition) {
    throw new AppError("Thao tác lịch hẹn không hợp lệ", 400);
  }

  const cancelReason =
    action === "cancel" ? normalizeCancelReason(body.cancelReason, { required: true }) : null;
  const rejectReason = action === "reject" ? normalizeRejectReason(body.rejectReason) : null;

  const staff = await findStaffByUserId(userId);
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  if (booking.staffId !== staff.id) {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  if (!transition.from.includes(booking.status)) {
    throw new AppError(
      `Không thể chuyển lịch từ trạng thái ${bookingStatusLabel(booking.status)} sang ${bookingStatusLabel(transition.to)}`,
      400
    );
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      status: transition.to,
      ...(transition.to === "COMPLETED" ? { completedAt: new Date() } : {}),
      ...(transition.to === "CANCELLED"
        ? cancellationFields(userId, "STAFF", cancelReason)
        : {}),
      ...(transition.to === "REJECTED" ? rejectionFields(userId, "STAFF", rejectReason) : {}),
    },
    include: bookingInclude,
  });

  if (transition.to === "CANCELLED" || transition.to === "REJECTED") {
    await releaseCustomerCouponForBooking(id);
  }
  if (transition.to === "COMPLETED") {
    await markCustomerCouponUsedForBooking(id);
  }

  if (transition.to === "CONFIRMED") {
    void notifyBookingConfirmed(updated).catch((error) => {
      console.error("Failed to notify booking confirmed:", error.message);
    });
  }
  if (transition.to === "REJECTED") {
    void notifyBookingRejected(updated).catch((error) => {
      console.error("Failed to notify booking rejected:", error.message);
    });
  }
  if (transition.to === "COMPLETED") {
    void notifyBookingCompleted(updated).catch((error) => {
      console.error("Failed to notify booking completed:", error.message);
    });
  }

  return serializeBooking(updated);
}

async function listAdminBookings(query) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};

  if (query.status && query.status !== "ALL") {
    where.status = query.status;
  }
  if (query.paymentStatus && query.paymentStatus !== "ALL") {
    where.paymentStatus = query.paymentStatus;
  }

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      {
        customer: {
          user: {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          },
        },
      },
      {
        staff: {
          user: {
            OR: [
              { name: { contains: search } },
              { email: { contains: search } },
              { phone: { contains: search } },
            ],
          },
        },
      },
      { service: { name: { contains: search } } },
      { bookingCode: { contains: search.toUpperCase() } },
    ];
  }

  if (query.from || query.to) {
    where.bookingDate = {};
    if (query.from) where.bookingDate.gte = parseDateOnly(query.from);
    if (query.to) where.bookingDate.lte = parseDateOnly(query.to);
  }

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: bookingInclude,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeBooking),
    pagination: buildPagination(page, limit, total),
  };
}

async function cancelAdminBooking(id, userId, body = {}) {
  const cancelReason = normalizeCancelReason(body.cancelReason, { required: true });
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  if (!["PENDING_PAYMENT", "PENDING", "CONFIRMED", "IN_PROGRESS"].includes(booking.status)) {
    throw new AppError("Chỉ hủy được lịch đang chờ xác nhận hoặc đã xác nhận", 400);
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: {
      status: "CANCELLED",
      ...cancellationFields(userId, "ADMIN", cancelReason),
    },
    include: bookingInclude,
  });

  await releaseCustomerCouponForBooking(id);

  return serializeBooking(updated);
}

async function getAdminBookingById(id) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: bookingInclude,
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  return serializeBooking(booking);
}

module.exports = {
  listBookings,
  getBookingById,
  getAvailableStaff,
  getAvailableSlots,
  createBooking,
  cancelBooking,
  listStaffBookings,
  getStaffBookingById,
  transitionStaffBooking,
  listAdminBookings,
  cancelAdminBooking,
  getAdminBookingById,
  countPendingStaffBookings,
  countPendingAdminBookings,
  findStaffByUserId,
  findCustomerByUserId,
  serializeBooking,
  bookingInclude,
  formatDate,
};
