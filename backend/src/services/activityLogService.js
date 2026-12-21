const prisma = require("../config/prisma");
const { parsePagination, buildPagination } = require("../utils/query");

function formatDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  return value.toISOString().slice(0, 10);
}

function money(value) {
  if (value == null) return 0;
  return Number(value);
}

async function record(entry) {
  try {
    let actorName = entry.actorName || "Hệ thống";
    let actorEmail = entry.actorEmail || null;
    let actorRole = entry.actorRole || null;
    const actorUserId = entry.actorUserId || null;

    if (actorUserId) {
      const user = await prisma.user.findUnique({
        where: { id: actorUserId },
        select: { name: true, email: true, role: { select: { name: true } } },
      });
      if (user) {
        actorName = user.name;
        actorEmail = user.email;
        actorRole = user.role?.name || actorRole;
      }
    }

    await prisma.activityLog.create({
      data: {
        actorUserId,
        actorName,
        actorEmail,
        actorRole,
        action: entry.action,
        category: entry.category,
        targetType: entry.targetType,
        targetId: entry.targetId || null,
        targetLabel: String(entry.targetLabel || "").slice(0, 255),
        summary: String(entry.summary || "").slice(0, 500),
        beforeData: entry.beforeData ?? undefined,
        afterData: entry.afterData ?? undefined,
      },
    });
  } catch (error) {
    console.error("Activity log failed:", error.message);
  }
}

function serializeLog(row) {
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorName: row.actorName,
    actorEmail: row.actorEmail,
    actorRole: row.actorRole,
    action: row.action,
    category: row.category,
    targetType: row.targetType,
    targetId: row.targetId,
    targetLabel: row.targetLabel,
    summary: row.summary,
    beforeData: row.beforeData,
    afterData: row.afterData,
    createdAt: row.createdAt,
  };
}

async function listLogs(query) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};

  const adminCategories = ["STAFF", "SERVICE", "COUPON", "SETTINGS", "ACCOUNT"];
  if (query.scope === "admin") {
    where.category = {
      in: query.category && query.category !== "ALL" ? [query.category] : adminCategories,
    };
  } else if (query.category && query.category !== "ALL") {
    where.category = query.category;
  }
  if (query.action && query.action !== "ALL") {
    where.action = query.action;
  }
  if (query.from || query.to) {
    where.createdAt = {};
    if (query.from) where.createdAt.gte = new Date(`${query.from}T00:00:00.000Z`);
    if (query.to) where.createdAt.lte = new Date(`${query.to}T23:59:59.999Z`);
  }
  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { summary: { contains: search } },
      { targetLabel: { contains: search } },
      { actorName: { contains: search } },
      { actorEmail: { contains: search } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.activityLog.count({ where }),
    prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeLog),
    pagination: buildPagination(page, limit, total),
  };
}

const bookingHistoryInclude = {
  customer: { include: { user: { select: { name: true, phone: true, email: true } } } },
  staff: { include: { user: { select: { name: true } } } },
  service: { select: { id: true, name: true } },
  reviews: { select: { rating: true, comment: true, status: true } },
};

function serializeServiceHistory(booking) {
  const review = booking.reviews?.[0] || null;
  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    customerId: booking.customerId,
    customerName: booking.customer?.user?.name || "",
    customerPhone: booking.customer?.user?.phone || "",
    staffId: booking.staffId,
    staffName: booking.staff?.user?.name || "",
    serviceId: booking.serviceId,
    serviceName: booking.service?.name || "",
    date: formatDate(booking.bookingDate),
    startTime: String(booking.startTime).slice(0, 5),
    endTime: String(booking.endTime).slice(0, 5),
    totalPrice: money(booking.totalPrice),
    paymentStatus: booking.paymentStatus,
    status: booking.status,
    review: review
      ? { rating: review.rating, comment: review.comment, status: review.status }
      : null,
  };
}

function bookingDateFilter(query) {
  if (!query.from && !query.to) return undefined;
  const bookingDate = {};
  if (query.from) bookingDate.gte = new Date(`${query.from}T00:00:00.000Z`);
  if (query.to) bookingDate.lte = new Date(`${query.to}T00:00:00.000Z`);
  return bookingDate;
}

async function listCompletedServices(query) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};
  if (query.status && query.status !== "ALL") where.status = query.status;
  const bookingDate = bookingDateFilter(query);
  if (bookingDate) where.bookingDate = bookingDate;
  if (query.staffId) where.staffId = query.staffId;
  if (query.serviceId) where.serviceId = query.serviceId;
  if (query.paymentStatus && query.paymentStatus !== "ALL") {
    where.paymentStatus = query.paymentStatus;
  }

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { bookingCode: { contains: search } },
      { customer: { user: { name: { contains: search } } } },
      { customer: { user: { phone: { contains: search } } } },
      { staff: { user: { name: { contains: search } } } },
      { service: { name: { contains: search } } },
    ];
  }

  const [total, rows] = await Promise.all([
    prisma.booking.count({ where }),
    prisma.booking.findMany({
      where,
      include: bookingHistoryInclude,
      orderBy: [{ createdAt: "desc" }],
      skip,
      take: limit,
    }),
  ]);

  return {
    items: rows.map(serializeServiceHistory),
    pagination: buildPagination(page, limit, total),
  };
}

function promotionOf(booking) {
  const voucher = booking.customerCoupon?.voucher || booking.voucher || null;
  if (!voucher) return null;
  return {
    code: voucher.code,
    name: voucher.name,
    type: voucher.type,
    value: money(voucher.value),
  };
}

async function customerSpent(customerId) {
  const rows = await prisma.payment.findMany({
    where: {
      status: "SUCCESS",
      booking: {
        customerId,
        status: { notIn: ["CANCELLED", "REJECTED"] },
      },
    },
    select: { amount: true },
  });
  return rows.reduce((sum, row) => sum + money(row.amount), 0);
}

async function getServiceDetail(id) {
  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      ...bookingHistoryInclude,
      service: { select: { id: true, name: true, price: true, duration: true } },
      voucher: { select: { code: true, name: true, type: true, value: true } },
      customerCoupon: {
        include: { voucher: { select: { code: true, name: true, type: true, value: true } } },
      },
      customer: { include: { user: { select: { id: true, name: true, phone: true, email: true } } } },
      payments: {
        orderBy: { createdAt: "desc" },
        include: { recordedBy: { select: { name: true } } },
      },
    },
  });
  if (!booking) return null;
  const base = serializeServiceHistory(booking);
  const originalPrice = money(booking.service?.price);
  const totalPrice = money(booking.totalPrice);
  return {
    ...base,
    customerEmail: booking.customer?.user?.email || "",
    duration: booking.service?.duration || null,
    originalPrice,
    discount: Math.max(0, originalPrice - totalPrice),
    paidAmount: money(booking.paidAmount),
    remainingAmount: money(booking.remainingAmount),
    paymentMethod: booking.paymentMethod,
    note: booking.note,
    promotion: promotionOf(booking),
    customerSpent: await customerSpent(booking.customerId),
    payments: booking.payments.map((payment) => ({
      id: payment.id,
      amount: money(payment.amount),
      method: payment.method,
      status: payment.status,
      note: payment.note,
      recordedBy: payment.recordedBy?.name || null,
      createdAt: payment.createdAt,
    })),
  };
}

function withinRange(value, query) {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return false;
  if (query.from && time < new Date(`${query.from}T00:00:00.000Z`).getTime()) return false;
  if (query.to && time > new Date(`${query.to}T23:59:59.999Z`).getTime()) return false;
  return true;
}

function customerEvent(customer, extra) {
  return {
    customerId: customer.id,
    customerName: customer.user?.name || customer.customerName || "",
    customerPhone: customer.user?.phone || customer.customerPhone || "",
    bookingId: null,
    bookingCode: null,
    beforeData: null,
    afterData: null,
    ...extra,
  };
}

const PROFILE_ACTIONS = new Set(["CUSTOMER_UPDATE"]);
const ACCOUNT_ACTIONS = new Set([
  "CUSTOMER_CREATE",
  "CUSTOMER_LOCK",
  "CUSTOMER_UNLOCK",
  "CUSTOMER_DELETE",
  "EMAIL_CHANGE",
  "PASSWORD_RESET",
  "PASSWORD_CHANGE",
]);

async function listCustomerHistory(query) {
  const { page, limit, skip } = parsePagination(query);
  const search = query.search?.trim();
  const userFilter = search
    ? {
        OR: [
          { name: { contains: search } },
          { phone: { contains: search } },
          { email: { contains: search } },
        ],
      }
    : undefined;

  const customers = await prisma.customer.findMany({
    where: userFilter ? { user: userFilter } : undefined,
    select: {
      id: true,
      userId: true,
      user: {
        select: { name: true, phone: true, email: true, createdAt: true, lastLoginAt: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: search ? 30 : 200,
  });
  const customerIds = customers.map((item) => item.id);
  const userIds = customers.map((item) => item.userId);
  const events = [];

  for (const customer of customers) {
    events.push(
      customerEvent(customer, {
        id: `account:${customer.id}`,
        at: customer.user.createdAt,
        group: "ACCOUNT",
        activity: "Tạo tài khoản",
        content: customer.user.email,
        actorName: customer.user.name,
      })
    );
    if (customer.user.lastLoginAt) {
      events.push(
        customerEvent(customer, {
          id: `login:${customer.id}`,
          at: customer.user.lastLoginAt,
          group: "ACCOUNT",
          activity: "Đăng nhập gần nhất",
          content: customer.user.email,
          actorName: customer.user.name,
        })
      );
    }
  }

  if (customerIds.length > 0) {
    const logs = await prisma.activityLog.findMany({
      where: {
        OR: [
          { category: "CUSTOMER", targetId: { in: customerIds } },
          { action: { in: ["EMAIL_CHANGE", "PASSWORD_RESET", "PASSWORD_CHANGE"] }, targetId: { in: userIds } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 400,
    });
    const byCustomerId = new Map(customers.map((item) => [item.id, item]));
    const byUserId = new Map(customers.map((item) => [item.userId, item]));
    for (const log of logs) {
      const customer = byCustomerId.get(log.targetId) || byUserId.get(log.targetId);
      if (!customer) continue;
      const group = PROFILE_ACTIONS.has(log.action)
        ? "PROFILE"
        : ACCOUNT_ACTIONS.has(log.action)
          ? "ACCOUNT"
          : "PROFILE";
      events.push(
        customerEvent(customer, {
          id: log.id,
          at: log.createdAt,
          group,
          activity: log.action,
          content: log.summary,
          actorName: log.actorName,
          beforeData: log.beforeData,
          afterData: log.afterData,
        })
      );
    }

    const bookings = await prisma.booking.findMany({
      where: { customerId: { in: customerIds } },
      select: {
        id: true,
        bookingCode: true,
        status: true,
        createdAt: true,
        cancelledAt: true,
        completedAt: true,
        cancelReason: true,
        customerId: true,
        service: { select: { name: true } },
        staff: { select: { user: { select: { name: true } } } },
        customer: { select: { id: true, user: { select: { name: true, phone: true } } } },
        reviews: { select: { id: true, rating: true, createdAt: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 400,
    });
    for (const booking of bookings) {
      const person = {
        id: booking.customer.id,
        user: booking.customer.user,
      };
      events.push(
        customerEvent(person, {
          id: `booked:${booking.id}`,
          at: booking.createdAt,
          group: "SERVICE",
          activity: "Đặt lịch",
          content: `${booking.service?.name || "Dịch vụ"} · ${booking.bookingCode}`,
          actorName: booking.customer.user?.name || "",
          bookingId: booking.id,
          bookingCode: booking.bookingCode,
        })
      );
      if (booking.cancelledAt) {
        events.push(
          customerEvent(person, {
            id: `cancel:${booking.id}`,
            at: booking.cancelledAt,
            group: "SERVICE",
            activity: "Hủy lịch",
            content: `${booking.bookingCode}${booking.cancelReason ? ` · ${booking.cancelReason}` : ""}`,
            actorName: booking.customer.user?.name || "",
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
          })
        );
      }
      if (booking.completedAt) {
        events.push(
          customerEvent(person, {
            id: `done:${booking.id}`,
            at: booking.completedAt,
            group: "SERVICE",
            activity: "Hoàn thành dịch vụ",
            content: `${booking.service?.name || "Dịch vụ"} · ${booking.bookingCode}`,
            actorName: booking.staff?.user?.name || "",
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
          })
        );
      }
      const review = booking.reviews?.[0];
      if (review) {
        events.push(
          customerEvent(person, {
            id: `review:${review.id}`,
            at: review.createdAt,
            group: "SERVICE",
            activity: "Gửi đánh giá",
            content: `${review.rating}/5 · ${booking.bookingCode}`,
            actorName: booking.customer.user?.name || "",
            bookingId: booking.id,
            bookingCode: booking.bookingCode,
          })
        );
      }
    }
  }

  const group = query.group && query.group !== "ALL" ? query.group : null;
  const filtered = events.filter((event) => {
    if (group && event.group !== group) return false;
    return withinRange(event.at, query);
  });
  filtered.sort((a, b) => new Date(b.at) - new Date(a.at));
  return {
    items: filtered.slice(skip, skip + limit),
    pagination: buildPagination(page, limit, filtered.length),
  };
}

module.exports = {
  record,
  listLogs,
  listCompletedServices,
  listCustomerHistory,
  getServiceDetail,
};
