const { randomBytes } = require("crypto");
const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { getVnpayConfig } = require("../config/vnpay");
const {
  buildVnpayPaymentUrl,
  formatVnpayDate,
  verifyVnpaySignature,
} = require("../utils/vnpayCrypto");
const { parsePagination, buildPagination } = require("../utils/query");
const { notifyNewBookingCreated } = require("./inboxNotificationService");
const activityLogService = require("./activityLogService");
async function findCustomerByUserId(userId) {
  const customer = await prisma.customer.findUnique({ where: { userId } });
  if (!customer) {
    throw new AppError("Customer profile not found", 404);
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
    depositPercent: getVnpayConfig({ requireSecrets: false }).depositPercent,
  };
}

function createTxnRef() {
  const suffix = randomBytes(4).toString("hex");
  return `SPA${Date.now()}${suffix}`.slice(0, 100);
}

function resolveClientIp(req) {
  const forwarded = req?.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req?.ip || req?.connection?.remoteAddress || "127.0.0.1";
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
    throw new AppError("Booking not found", 404);
  }

  if (actor.role === "CUSTOMER") {
    const customer = await findCustomerByUserId(actor.userId);
    if (booking.customerId !== customer.id) {
      throw new AppError("Forbidden: insufficient permissions", 403);
    }
  } else if (actor.role === "STAFF") {
    const staff = await prisma.staff.findUnique({ where: { userId: actor.userId } });
    if (!staff || booking.staffId !== staff.id) {
      throw new AppError("Forbidden: insufficient permissions", 403);
    }
  } else if (actor.role !== "ADMIN") {
    throw new AppError("Forbidden: insufficient permissions", 403);
  }

  return booking;
}

function calculatePayableAmount(booking, paymentType) {
  const total = decimalNumber(booking.totalPrice);
  const paid = decimalNumber(booking.paidAmount);
  const remaining = decimalNumber(booking.remainingAmount);

  if (booking.paymentStatus === "PAID") {
    throw new AppError("Booking is already fully paid", 400);
  }

  if (booking.status !== "PENDING_PAYMENT" && booking.status !== "PENDING") {
    throw new AppError("Booking is not open for online payment", 400);
  }

  const config = getVnpayConfig({ requireSecrets: false });

  if (paymentType === "FULL") {
    const amount = remaining > 0 ? remaining : total - paid;
    if (amount <= 0) {
      throw new AppError("Nothing to pay", 400);
    }
    return { amount: roundMoney(amount), paymentType: remaining < total - paid ? "REMAINDER" : "FULL" };
  }

  if (paymentType === "DEPOSIT") {
    if (paid > 0) {
      throw new AppError("Deposit can only be paid once per booking", 400);
    }
    const deposit = roundMoney((total * config.depositPercent) / 100);
    if (deposit <= 0 || deposit >= total) {
      throw new AppError("Invalid deposit configuration", 400);
    }
    return { amount: deposit, paymentType: "DEPOSIT" };
  }

  throw new AppError("Invalid payment type", 400);
}

async function createVnpayPayment(actor, { bookingId, paymentType }, req) {
  const config = getVnpayConfig({ requireSecrets: true });
  const booking = await assertBookingAccess(bookingId, actor);
  const payable = calculatePayableAmount(booking, paymentType);

  const { createdPayment, txn } = await prisma.$transaction(async (tx) => {
    const pendingExists = await tx.payment.findFirst({
      where: {
        bookingId,
        method: "VNPAY",
        status: "PENDING",
      },
    });
    if (pendingExists) {
      throw new AppError("A pending VNPay payment already exists for this booking", 409);
    }

    await tx.booking.update({
      where: { id: bookingId },
      data: { paymentMethod: "VNPAY" },
    });

    const createdPayment = await tx.payment.create({
      data: {
        bookingId,
        amount: payable.amount,
        method: "VNPAY",
        paymentType: payable.paymentType,
        status: "PENDING",
      },
    });

    const transactionRef = createTxnRef();
    const txn = await tx.paymentTransaction.create({
      data: {
        paymentId: createdPayment.id,
        transactionRef,
        amount: payable.amount,
      },
    });

    return { createdPayment, txn };
  });

  const now = new Date();
  const expire = new Date(now.getTime() + config.expireMinutes * 60 * 1000);
  const payAmount = payable.amount;
  const vnpParams = {
    vnp_Version: config.version,
    vnp_Command: config.command,
    vnp_TmnCode: config.tmnCode,
    vnp_Amount: String(payAmount * 100),
    vnp_CurrCode: config.currCode,
    vnp_TxnRef: txn.transactionRef,
    vnp_OrderInfo: `Thanh toan lich hen ${booking.bookingCode}`.slice(0, 255),
    vnp_OrderType: config.orderType,
    vnp_Locale: config.locale,
    vnp_ReturnUrl: config.returnUrl,
    vnp_IpAddr: resolveClientIp(req),
    vnp_CreateDate: formatVnpayDate(now),
    vnp_ExpireDate: formatVnpayDate(expire),
  };

  const paymentUrl = buildVnpayPaymentUrl(config.paymentUrl, vnpParams, config.hashSecret);

  return {
    paymentUrl,
    paymentId: createdPayment.id,
    transactionRef: txn.transactionRef,
    amount: payAmount,
    paymentType: payable.paymentType,
    depositPercent: config.depositPercent,
    summary: serializeBookingPaymentSummary(booking),
  };
}

async function applySuccessfulPayment(transactionRef, vnpQuery) {
  const amountVnp = Number(vnpQuery.vnp_Amount || 0) / 100;
  const responseCode = String(vnpQuery.vnp_ResponseCode || "");
  const transactionNo = vnpQuery.vnp_TransactionNo ? String(vnpQuery.vnp_TransactionNo) : null;

  return prisma.$transaction(async (tx) => {
    const txn = await tx.paymentTransaction.findUnique({
      where: { transactionRef },
      include: { payment: { include: { booking: true } } },
    });

    if (!txn) {
      return { handled: false, code: "01", message: "Order not found" };
    }

    const payment = txn.payment;
    const booking = payment.booking;

    if (txn.responseCode === "00" && payment.status === "SUCCESS") {
      return { handled: true, code: "00", message: "Already confirmed", bookingId: booking.id };
    }

    const expectedAmount = decimalNumber(txn.amount);
    if (roundMoney(amountVnp) !== roundMoney(expectedAmount)) {
      await tx.paymentTransaction.update({
        where: { id: txn.id },
        data: {
          responseCode,
          transactionStatus: String(vnpQuery.vnp_TransactionStatus || ""),
          bankCode: vnpQuery.vnp_BankCode ? String(vnpQuery.vnp_BankCode) : null,
          rawQuery: vnpQuery,
        },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: "FAILED" },
      });
      return { handled: false, code: "04", message: "Invalid amount" };
    }

    if (responseCode !== "00") {
      await tx.paymentTransaction.update({
        where: { id: txn.id },
        data: {
          responseCode,
          transactionStatus: String(vnpQuery.vnp_TransactionStatus || ""),
          transactionNo,
          bankCode: vnpQuery.vnp_BankCode ? String(vnpQuery.vnp_BankCode) : null,
          rawQuery: vnpQuery,
        },
      });
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: responseCode === "24" ? "CANCELLED" : "FAILED" },
      });
      return { handled: true, code: "00", message: "Recorded failed payment", bookingId: booking.id };
    }

    await tx.paymentTransaction.update({
      where: { id: txn.id },
      data: {
        responseCode,
        transactionStatus: String(vnpQuery.vnp_TransactionStatus || ""),
        transactionNo,
        bankCode: vnpQuery.vnp_BankCode ? String(vnpQuery.vnp_BankCode) : null,
        paidAt: new Date(),
        rawQuery: vnpQuery,
      },
    });

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: "SUCCESS" },
    });

    const paidAmount = decimalNumber(booking.paidAmount) + expectedAmount;
    const total = decimalNumber(booking.totalPrice);
    const remaining = Math.max(0, total - paidAmount);

    let paymentStatus = "PARTIALLY_PAID";
    if (remaining <= 0) {
      paymentStatus = "PAID";
    } else if (paidAmount <= 0) {
      paymentStatus = "UNPAID";
    }

    let bookingStatus = booking.status;
    if (booking.status === "PENDING_PAYMENT") {
      bookingStatus = "PENDING";
    }

    const updatedBooking = await tx.booking.update({
      where: { id: booking.id },
      data: {
        paidAmount,
        remainingAmount: remaining,
        paymentStatus,
        status: bookingStatus,
      },
      include: {
        service: true,
        staff: { include: { user: { select: { name: true } } } },
        customer: { include: { user: { select: { name: true } } } },
      },
    });

    if (responseCode === "00" && booking.status === "PENDING_PAYMENT") {
      void notifyNewBookingCreated(updatedBooking).catch((error) => {
        console.error("Failed to create booking inbox notifications:", error.message);
      });
    }

    return { handled: true, code: "00", message: "Confirm Success", bookingId: booking.id };
  });
}

async function processVnpayIpn(query) {
  const config = getVnpayConfig({ requireSecrets: true });
  const secureHash = query.vnp_SecureHash;
  if (!verifyVnpaySignature(query, secureHash, config.hashSecret)) {
    return { RspCode: "97", Message: "Invalid Checksum" };
  }

  const txnRef = String(query.vnp_TxnRef || "");
  if (!txnRef) {
    return { RspCode: "01", Message: "Order not found" };
  }

  const result = await applySuccessfulPayment(txnRef, query);
  return { RspCode: result.code === "00" ? "00" : result.code, Message: result.message };
}

async function processVnpayReturn(query) {
  const config = getVnpayConfig({ requireSecrets: true });
  const secureHash = query.vnp_SecureHash;
  if (!verifyVnpaySignature(query, secureHash, config.hashSecret)) {
    throw new AppError("Invalid VNPay signature", 400);
  }

  const txnRef = String(query.vnp_TxnRef || "");
  await applySuccessfulPayment(txnRef, query);

  const txn = await prisma.paymentTransaction.findUnique({
    where: { transactionRef: txnRef },
    include: { payment: true },
  });

  if (!txn) {
    throw new AppError("Transaction not found", 404);
  }

  return {
    bookingId: txn.payment.bookingId,
    clientReturnUrl: config.clientReturnUrl,
  };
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

async function confirmPayAtSpa(actor, bookingId) {
  if (actor.role !== "CUSTOMER") {
    throw new AppError("Forbidden: insufficient permissions", 403);
  }

  const booking = await assertBookingAccess(bookingId, actor);

  if (booking.status !== "PENDING_PAYMENT") {
    throw new AppError("Booking is not waiting for a payment choice", 400);
  }

  if (booking.paymentStatus !== "UNPAID") {
    throw new AppError("Booking payment status is not unpaid", 400);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.payment.updateMany({
      where: { bookingId, method: "VNPAY", status: "PENDING" },
      data: { status: "CANCELLED" },
    });

    return tx.booking.update({
      where: { id: bookingId },
      data: {
        status: "PENDING",
        paymentStatus: "UNPAID",
        paymentMethod: "PAY_AT_SPA",
      },
      include: {
        service: true,
        staff: { include: { user: { select: { name: true } } } },
        customer: { include: { user: { select: { name: true } } } },
      },
    });
  });

  void notifyNewBookingCreated(updated).catch((error) => {
    console.error("Failed to create booking inbox notifications:", error.message);
  });

  return {
    id: updated.id,
    bookingCode: updated.bookingCode,
    status: updated.status,
    paymentMethod: "PAY_AT_SPA",
    paymentStatus: "UNPAID",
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
    throw new AppError("Forbidden: insufficient permissions", 403);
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
      throw new AppError("Booking not found", 404);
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
    throw new AppError("Forbidden: insufficient permissions", 403);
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
    throw new AppError("Payment not found", 404);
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

async function listAdminPayments(query) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  const bookingWhere = {};

  if (query.status) {
    where.status = query.status;
  }
  if (query.method) {
    where.method = query.method;
  }
  if (query.staffId) {
    bookingWhere.staffId = query.staffId;
  }
  if (query.bookingPaymentStatus && query.bookingPaymentStatus !== "ALL") {
    bookingWhere.paymentStatus = query.bookingPaymentStatus;
  }
  if (query.search?.trim()) {
    bookingWhere.bookingCode = { contains: query.search.trim().toUpperCase() };
  }
  if (Object.keys(bookingWhere).length > 0) {
    where.booking = bookingWhere;
  }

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
            staff: { select: { id: true, user: { select: { name: true } } } },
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
    })),
    pagination: buildPagination(page, limit, total),
  };
}

module.exports = {
  createVnpayPayment,
  processVnpayIpn,
  processVnpayReturn,
  getPaymentResultForBooking,
  recordCashPayment,
  recordManualPayment,
  adjustPayment,
  confirmPayAtSpa,
  listAdminPayments,
  calculatePayableAmount,
};