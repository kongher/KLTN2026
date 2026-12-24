const { randomBytes } = require("crypto");
const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { parsePagination, buildPagination } = require("../utils/query");
const activityLogService = require("./activityLogService");
async function findCustomerByUserId(userId) {
  const customer = await prisma.customer.findUnique({ where: { userId } });
  if (!customer) {
    throw new AppError("Không tìm thấy hồ sơ khách hàng", 404);
  }
  return customer;
}

function decimalNumber(value) {
  return Number(value);
}

function roundMoney(value) {
  return Math.round(Number(value));
}

function serializePayment(payment) {
  return {
    id: payment.id,
    bookingId: payment.bookingId,
    amount: decimalNumber(payment.amount),
    method: payment.method,
    paymentType: payment.paymentType,
    status: payment.status,
    note: payment.note || null,
    bankVerified: Boolean(payment.bankVerified),
    recordedBy: payment.recordedBy
      ? {
          id: payment.recordedBy.id,
          name: payment.recordedBy.name,
          email: payment.recordedBy.email,
        }
      : null,
    createdAt: payment.createdAt,
    updatedAt: payment.updatedAt,
    transactions: (payment.transactions || []).map(serializeTransaction),
  };
}

function serializeTransaction(row) {
  return {
    id: row.id,
    paymentId: row.paymentId,
    transactionRef: row.transactionRef,
    transactionNo: row.transactionNo,
    bankCode: row.bankCode,
    responseCode: row.responseCode,
    transactionStatus: row.transactionStatus,
    amount: decimalNumber(row.amount),
    paidAt: row.paidAt,
    createdAt: row.createdAt,
  };
}

function serializeBookingPaymentSummary(booking) {
  return {
    bookingId: booking.id,
    bookingCode: booking.bookingCode,
    totalPrice: decimalNumber(booking.totalPrice),
    paidAmount: decimalNumber(booking.paidAmount),
    remainingAmount: decimalNumber(booking.remainingAmount),
    paymentStatus: booking.paymentStatus,
    status: booking.status,
  };
}

async function assertBookingAccess(bookingId, actor) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: {
      customer: true,
      payments: {
        include: {
          transactions: { orderBy: { createdAt: "desc" } },
          recordedBy: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!booking) {
    throw new AppError("Không tìm thấy lịch hẹn", 404);
  }

  if (actor.role === "CUSTOMER") {
    const customer = await findCustomerByUserId(actor.userId);
    if (booking.customerId !== customer.id) {
      throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
    }
  } else if (actor.role === "STAFF") {
    const staff = await prisma.staff.findUnique({ where: { userId: actor.userId } });
    if (!staff || booking.staffId !== staff.id) {
      throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
    }
  } else if (actor.role !== "ADMIN") {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  return booking;
}

async function getPaymentResultForBooking(actor, bookingId) {
  const booking = await assertBookingAccess(bookingId, actor);
  const latestSuccessTxn = await prisma.paymentTransaction.findFirst({
    where: {
      payment: { bookingId },
      responseCode: "00",
    },
    orderBy: { paidAt: "desc" },
    include: { payment: true },
  });

  const latestTxn = await prisma.paymentTransaction.findFirst({
    where: { payment: { bookingId } },
    orderBy: { createdAt: "desc" },
    include: { payment: true },
  });

  return {
    summary: serializeBookingPaymentSummary(booking),
    payments: booking.payments.map(serializePayment),
    latestTransaction: latestTxn ? serializeTransaction(latestTxn) : null,
    lastSuccessTransaction: latestSuccessTxn ? serializeTransaction(latestSuccessTxn) : null,
  };
}

const MANUAL_METHODS = new Set(["CASH", "BANK_TRANSFER", "OTHER"]);
const COLLECTABLE_STATUSES = new Set(["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "NO_SHOW"]);

function paymentStatusFromAmounts(paidAmount, total) {
  if (paidAmount <= 0) return "UNPAID";
  if (paidAmount >= total) return "PAID";
  return "PARTIALLY_PAID";
}

async function recordCashPayment(actor, bookingId, note) {
  const booking = await assertBookingAccess(bookingId, actor);
  const remaining = roundMoney(booking.remainingAmount);
  return recordManualPayment(actor, bookingId, {
    amount: remaining,
    method: "CASH",
    note,
    idempotencyKey: `cash${Date.now()}${randomBytes(3).toString("hex")}`.slice(0, 64),
  });
}

async function recordManualPayment(actor, bookingId, input) {
  if (actor.role !== "STAFF" && actor.role !== "ADMIN") {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }

  const method = String(input.method || "");
  if (!MANUAL_METHODS.has(method)) {
    throw new AppError("Phương thức thanh toán không hợp lệ", 400);
  }
  if (method === "BANK_TRANSFER" && input.bankTransferConfirmed !== true) {
    throw new AppError("Vui lòng xác nhận đã kiểm tra tiền vào tài khoản Spa", 400);
  }

  const idempotencyKey = String(input.idempotencyKey || "").trim();
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(idempotencyKey)) {
    throw new AppError("Thiếu mã giao dịch, vui lòng mở lại cửa sổ thanh toán", 400);
  }

  const amount = roundMoney(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError("Số tiền thanh toán không hợp lệ", 400);
  }

  const note = typeof input.note === "string" ? input.note.trim().slice(0, 500) : "";
  await assertBookingAccess(bookingId, actor);

  let createdPayment = null;
  let beforeSnapshot = null;
  let updated;

  try {
    updated = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId} FOR UPDATE`;

    const existing = await tx.payment.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.bookingId !== bookingId) {
        throw new AppError("Mã giao dịch đã được dùng cho lịch khác", 409);
      }
      return tx.booking.findUnique({ where: { id: bookingId } });
    }

    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    if (!booking) {
      throw new AppError("Không tìm thấy lịch hẹn", 404);
    }
    if (!COLLECTABLE_STATUSES.has(booking.status)) {
      throw new AppError("Không ghi nhận thanh toán cho lịch chưa gửi hoặc đã hủy", 400);
    }
    if (booking.paymentStatus === "REFUNDED" || booking.paymentStatus === "PARTIALLY_REFUNDED") {
      throw new AppError("Lịch đã hoàn tiền, không ghi nhận thêm thanh toán tại đây", 400);
    }

    const remaining = roundMoney(booking.remainingAmount);
    if (remaining <= 0) {
      throw new AppError("Lịch hẹn không còn số tiền phải thu", 400);
    }
    if (amount > remaining) {
      throw new AppError("Số tiền vượt quá số còn phải trả", 400);
    }

    const paidBefore = roundMoney(booking.paidAmount);
    const total = roundMoney(booking.totalPrice);
    const paymentType = amount >= remaining ? (paidBefore > 0 ? "REMAINDER" : "FULL") : "DEPOSIT";

    const payment = await tx.payment.create({
      data: {
        bookingId,
        amount,
        method,
        paymentType,
        status: "SUCCESS",
        recordedById: actor.userId,
        note: note || null,
        idempotencyKey,
        bankVerified: method === "BANK_TRANSFER",
      },
    });

    await tx.paymentTransaction.create({
      data: {
        paymentId: payment.id,
        transactionRef: `MANUAL${Date.now()}${randomBytes(3).toString("hex")}`.slice(0, 100),
        amount,
        responseCode: "00",
        transactionStatus: "00",
        paidAt: new Date(),
        rawQuery: {
          method,
          note: note || null,
          recordedById: actor.userId,
          bankVerified: method === "BANK_TRANSFER",
        },
      },
    });

    const paidAmount = paidBefore + amount;
    const nextRemaining = Math.max(0, total - paidAmount);
    beforeSnapshot = {
      paidAmount: paidBefore,
      remainingAmount: remaining,
      paymentStatus: booking.paymentStatus,
      status: booking.status,
    };
    createdPayment = {
      id: payment.id,
      amount,
      method,
      paymentType,
      bookingCode: booking.bookingCode,
    };

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        paidAmount,
        remainingAmount: nextRemaining,
        paymentStatus: paymentStatusFromAmounts(paidAmount, total),
      },
    });
  });
  } catch (error) {
    if (error?.code === "P2002") {
      const existing = await prisma.payment.findUnique({
        where: { idempotencyKey },
        include: { booking: true },
      });
      if (existing?.booking && existing.bookingId === bookingId) {
        return serializeBookingPaymentSummary(existing.booking);
      }
    }
    throw error;
  }

  if (createdPayment) {
    await activityLogService.record({
      actorUserId: actor.userId,
      actorRole: actor.role,
      action: "PAYMENT_RECORD",
      category: "PAYMENT",
      targetType: "BOOKING",
      targetId: bookingId,
      targetLabel: createdPayment.bookingCode,
      summary: `Ghi nhận thanh toán ${createdPayment.amount} cho ${createdPayment.bookingCode}`,
      beforeData: beforeSnapshot,
      afterData: {
        amount: createdPayment.amount,
        method: createdPayment.method,
        paymentStatus: updated.paymentStatus,
        paidAmount: roundMoney(updated.paidAmount),
        remainingAmount: roundMoney(updated.remainingAmount),
        status: updated.status,
      },
    });
  }

  return serializeBookingPaymentSummary(updated);
}

async function adjustPayment(actor, paymentId, input) {
  if (actor.role !== "ADMIN") {
    throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
  }
  if (input.confirm !== true) {
    throw new AppError("Cần xác nhận trước khi điều chỉnh giao dịch", 400);
  }

  const method = String(input.method || "");
  if (!MANUAL_METHODS.has(method)) {
    throw new AppError("Phương thức thanh toán không hợp lệ", 400);
  }
  if (method === "BANK_TRANSFER" && input.bankTransferConfirmed !== true) {
    throw new AppError("Vui lòng xác nhận đã kiểm tra tiền vào tài khoản Spa", 400);
  }

  const amount = roundMoney(input.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new AppError("Số tiền điều chỉnh không hợp lệ", 400);
  }
  const note = typeof input.note === "string" ? input.note.trim().slice(0, 500) : "";

  const current = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: true },
  });
  if (!current) {
    throw new AppError("Không tìm thấy giao dịch", 404);
  }
  if (current.method === "VNPAY") {
    throw new AppError("Giao dịch VNPay do ngân hàng xác nhận, không chỉnh tay", 400);
  }
  if (current.status !== "SUCCESS") {
    throw new AppError("Chỉ điều chỉnh giao dịch đã xác nhận", 400);
  }

  const bookingId = current.bookingId;
  let beforeSnapshot = null;
  let afterSnapshot = null;

  const updatedBooking = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM bookings WHERE id = ${bookingId} FOR UPDATE`;
    const booking = await tx.booking.findUnique({ where: { id: bookingId } });
    const siblings = await tx.payment.findMany({
      where: { bookingId, status: "SUCCESS", id: { not: paymentId } },
    });
    const others = siblings.reduce((sum, row) => sum + roundMoney(row.amount), 0);
    const total = roundMoney(booking.totalPrice);
    if (others + amount > total) {
      throw new AppError("Số tiền vượt quá số còn phải trả", 400);
    }

    beforeSnapshot = {
      amount: roundMoney(current.amount),
      method: current.method,
      note: current.note || "",
      bankVerified: Boolean(current.bankVerified),
      paidAmount: roundMoney(booking.paidAmount),
      remainingAmount: roundMoney(booking.remainingAmount),
      paymentStatus: booking.paymentStatus,
    };

    await tx.payment.update({
      where: { id: paymentId },
      data: {
        amount,
        method,
        note: note || null,
        bankVerified: method === "BANK_TRANSFER",
      },
    });
    await tx.paymentTransaction.updateMany({
      where: { paymentId },
      data: { amount },
    });

    const paidAmount = others + amount;
    const nextRemaining = Math.max(0, total - paidAmount);
    const paymentStatus = paymentStatusFromAmounts(paidAmount, total);
    afterSnapshot = {
      amount,
      method,
      note,
      bankVerified: method === "BANK_TRANSFER",
      paidAmount,
      remainingAmount: nextRemaining,
      paymentStatus,
    };

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        paidAmount,
        remainingAmount: nextRemaining,
        paymentStatus,
      },
    });
  });

  await activityLogService.record({
    actorUserId: actor.userId,
    actorRole: actor.role,
    action: "PAYMENT_ADJUST",
    category: "PAYMENT",
    targetType: "PAYMENT",
    targetId: paymentId,
    targetLabel: updatedBooking.bookingCode,
    summary: `Điều chỉnh giao dịch của ${updatedBooking.bookingCode}`,
    beforeData: beforeSnapshot,
    afterData: afterSnapshot,
  });

  return serializeBookingPaymentSummary(updatedBooking);
}

function unpaidBookingWhere(query, bounds) {
  const where = { paymentStatus: "UNPAID" };
  if (query.staffId) where.staffId = query.staffId;
  if (query.search?.trim()) {
    where.bookingCode = { contains: query.search.trim().toUpperCase() };
  }
  if (bounds) {
    where.bookingDate = { gte: bounds.bookingFrom, lte: bounds.bookingTo };
  }
  return where;
}

function serializeUnpaidBooking(booking) {
  const remaining = decimalNumber(booking.remainingAmount);
  const total = decimalNumber(booking.totalPrice);
  return {
    id: `unpaid-${booking.id}`,
    bookingId: booking.id,
    amount: remaining > 0 ? remaining : total,
    method: null,
    paymentType: null,
    status: null,
    note: null,
    bankVerified: false,
    recordedBy: null,
    createdAt: null,
    updatedAt: null,
    transactions: [],
    unpaidBooking: true,
    bookingCode: booking.bookingCode,
    bookingStatus: booking.status,
    bookingPaymentStatus: booking.paymentStatus,
    bookingTotal: total,
    bookingPaid: decimalNumber(booking.paidAmount),
    bookingRemaining: remaining,
    staffId: booking.staff?.id || null,
    staffName: booking.staff?.user?.name || null,
    customerName: booking.customer?.user?.name || null,
    customerPhone: booking.customer?.user?.phone || null,
    serviceName: booking.service?.name || null,
    bookingDate: booking.bookingDate.toISOString().slice(0, 10),
    startTime: booking.startTime,
    endTime: booking.endTime,
  };
}

const unpaidBookingInclude = {
  staff: { select: { id: true, user: { select: { name: true } } } },
  customer: { select: { user: { select: { name: true, phone: true } } } },
  service: { select: { name: true } },
};

async function listUnpaidBookings(query) {
  const { page, limit, skip } = parsePagination(query);
  const { listBounds } = require("./statsService");
  const bounds = await listBounds(query);

  if (query.method) {
    return { items: [], pagination: buildPagination(page, limit, 0) };
  }

  const where = unpaidBookingWhere(query, bounds);
  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: unpaidBookingInclude,
      orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeUnpaidBooking),
    pagination: buildPagination(page, limit, total),
  };
}

async function listUnpaidBookingsForExport(query) {
  const { listBounds } = require("./statsService");
  if (query.method) return [];
  const bounds = await listBounds(query);
  return prisma.booking.findMany({
    where: unpaidBookingWhere(query, bounds),
    include: unpaidBookingInclude,
    orderBy: [{ bookingDate: "desc" }, { startTime: "desc" }],
    take: 5000,
  });
}

async function listAdminPayments(query) {
  if (query.bookingPaymentStatus === "UNPAID") {
    return listUnpaidBookings(query);
  }

  const { page, limit, skip } = parsePagination(query);
  const { listBounds, paymentListWhere } = require("./statsService");
  const where = paymentListWhere(query, await listBounds(query));

  const [total, rows] = await Promise.all([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      include: {
        recordedBy: { select: { id: true, name: true, email: true } },
        booking: {
          select: {
            bookingCode: true,
            totalPrice: true,
            paidAmount: true,
            remainingAmount: true,
            paymentStatus: true,
            status: true,
            bookingDate: true,
            startTime: true,
            endTime: true,
            staff: { select: { id: true, user: { select: { name: true } } } },
            customer: { select: { user: { select: { name: true, phone: true } } } },
            service: { select: { name: true } },
          },
        },
        transactions: { orderBy: { createdAt: "desc" }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map((row) => ({
      ...serializePayment(row),
      bookingCode: row.booking.bookingCode,
      bookingStatus: row.booking.status,
      bookingPaymentStatus: row.booking.paymentStatus,
      bookingTotal: decimalNumber(row.booking.totalPrice),
      bookingPaid: decimalNumber(row.booking.paidAmount),
      bookingRemaining: decimalNumber(row.booking.remainingAmount),
      staffId: row.booking.staff?.id || null,
      staffName: row.booking.staff?.user?.name || null,
      customerName: row.booking.customer?.user?.name || null,
      customerPhone: row.booking.customer?.user?.phone || null,
      serviceName: row.booking.service?.name || null,
      bookingDate: row.booking.bookingDate.toISOString().slice(0, 10),
      startTime: row.booking.startTime,
      endTime: row.booking.endTime,
    })),
    pagination: buildPagination(page, limit, total),
  };
}

module.exports = {
  getPaymentResultForBooking,
  recordCashPayment,
  recordManualPayment,
  adjustPayment,
  listAdminPayments,
  listUnpaidBookingsForExport,
};