const ExcelJS = require("exceljs");
const prisma = require("../config/prisma");
const { findStaffByUserId } = require("./bookingService");
const {
  addDays,
  eachDate,
  rangeBounds,
  resolvePreset,
  spaDateKey,
  spaToday,
  startOfWeek,
} = require("../utils/spaRange");

const METHOD_LABEL = {
  CASH: "Tiền mặt",
  BANK_TRANSFER: "Chuyển khoản",
  VNPAY: "VNPay",
  OTHER: "Phương thức khác",
};

const BOOKING_STATUS_LABEL = {
  PENDING_PAYMENT: "Chờ chọn thanh toán",
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  IN_PROGRESS: "Đang thực hiện",
  COMPLETED: "Hoàn thành",
  CANCELLED: "Đã hủy",
  REJECTED: "Từ chối",
  NO_SHOW: "Khách không đến",
};

const PAYMENT_STATUS_LABEL = {
  UNPAID: "Chưa thanh toán",
  PARTIALLY_PAID: "Đã thanh toán một phần",
  PAID: "Đã thanh toán đủ",
  REFUNDED: "Đã hoàn tiền toàn bộ",
  PARTIALLY_REFUNDED: "Đã hoàn tiền một phần",
};

const TX_STATUS_LABEL = {
  SUCCESS: "Thành công",
  PENDING: "Đang chờ",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
};

function money(value) {
  return Math.round(Number(value) || 0);
}

function granularityOf(query, range) {
  if (query.granularity === "day" || query.granularity === "week" || query.granularity === "month") {
    return query.granularity;
  }
  const days = eachDate(range.from, range.to).length;
  if (days > 120) return "month";
  if (days > 45) return "week";
  return "day";
}

function bucketKey(date, granularity) {
  const day = spaDateKey(date);
  if (granularity === "month") return day.slice(0, 7);
  if (granularity === "week") return startOfWeek(day);
  return day;
}

function bucketLabel(key, granularity) {
  if (granularity === "month") {
    const [year, month] = key.split("-");
    return `${month}/${year}`;
  }
  const [, month, day] = key.split("-");
  return `${day}/${month}`;
}

function buildChart(payments, range, granularity, include) {
  const totals = new Map();
  payments.forEach((payment) => {
    if (!include(payment)) return;
    const key = bucketKey(payment.createdAt, granularity);
    totals.set(key, (totals.get(key) || 0) + payment.amount);
  });

  const keys = [];
  if (granularity === "day") {
    eachDate(range.from, range.to).forEach((day) => keys.push(day));
  } else if (granularity === "week") {
    let cursor = startOfWeek(range.from);
    const last = startOfWeek(range.to);
    while (cursor <= last) {
      keys.push(cursor);
      cursor = addDays(cursor, 7);
    }
  } else {
    let cursor = range.from.slice(0, 7);
    const last = range.to.slice(0, 7);
    while (cursor <= last) {
      keys.push(cursor);
      const [year, month] = cursor.split("-").map(Number);
      const next = new Date(Date.UTC(year, month, 1));
      cursor = `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
    }
  }

  return keys.map((key) => ({
    key,
    label: bucketLabel(key, granularity),
    amount: totals.get(key) || 0,
  }));
}

async function loadSuccessPayments(bounds, staffId) {
  return prisma.payment.findMany({
    where: {
      status: "SUCCESS",
      createdAt: { gte: bounds.start, lte: bounds.end },
      ...(staffId ? { booking: { staffId } } : {}),
    },
    select: {
      id: true,
      amount: true,
      method: true,
      createdAt: true,
      bookingId: true,
      booking: {
        select: {
          staffId: true,
          serviceId: true,
          status: true,
          paymentStatus: true,
          service: { select: { name: true } },
        },
      },
    },
  });
}

function decoratePayments(rows) {
  return rows.map((row) => {
    const completed = row.booking.status === "COMPLETED";
    const fullyRefunded = row.booking.paymentStatus === "REFUNDED";
    return {
      id: row.id,
      amount: money(row.amount),
      method: row.method,
      createdAt: row.createdAt,
      bookingId: row.bookingId,
      staffId: row.booking.staffId,
      serviceId: row.booking.serviceId,
      serviceName: row.booking.service?.name || "Dịch vụ",
      bookingStatus: row.booking.status,
      paymentStatus: row.booking.paymentStatus,
      countsForStaff: completed && !fullyRefunded,
      countsForAdmin: !fullyRefunded,
    };
  });
}

async function completedBookings(bounds, staffId) {
  return prisma.booking.findMany({
    where: {
      status: "COMPLETED",
      bookingDate: { gte: bounds.bookingFrom, lte: bounds.bookingTo },
      ...(staffId ? { staffId } : {}),
    },
    select: {
      id: true,
      staffId: true,
      serviceId: true,
      totalPrice: true,
      paymentStatus: true,
      service: { select: { name: true } },
    },
  });
}

async function reviewStats(bounds, staffId) {
  const rows = await prisma.review.groupBy({
    by: ["staffId"],
    where: {
      status: "VISIBLE",
      createdAt: { gte: bounds.start, lte: bounds.end },
      ...(staffId ? { staffId } : {}),
    },
    _avg: { rating: true },
    _count: { _all: true },
  });
  return new Map(
    rows.map((row) => [
      row.staffId,
      {
        averageRating: row._avg.rating == null ? null : Math.round(Number(row._avg.rating) * 10) / 10,
        reviewCount: row._count._all,
      },
    ])
  );
}

async function receivable(bounds, staffId) {
  const result = await prisma.booking.aggregate({
    where: {
      status: "COMPLETED",
      paymentStatus: { in: ["UNPAID", "PARTIALLY_PAID"] },
      bookingDate: { gte: bounds.bookingFrom, lte: bounds.bookingTo },
      ...(staffId ? { staffId } : {}),
    },
    _sum: { remainingAmount: true },
  });
  return money(result._sum.remainingAmount);
}

function serviceRows(bookings, payments) {
  const byService = new Map();
  bookings.forEach((booking) => {
    const current = byService.get(booking.serviceId) || {
      serviceId: booking.serviceId,
      name: booking.service?.name || "Dịch vụ",
      count: 0,
      revenue: 0,
    };
    current.count += 1;
    byService.set(booking.serviceId, current);
  });
  payments.forEach((payment) => {
    if (!payment.countsForStaff) return;
    const current = byService.get(payment.serviceId) || {
      serviceId: payment.serviceId,
      name: payment.serviceName,
      count: 0,
      revenue: 0,
    };
    current.revenue += payment.amount;
    byService.set(payment.serviceId, current);
  });
  const rows = [...byService.values()];
  const total = rows.reduce((sum, row) => sum + row.revenue, 0);
  return rows
    .map((row) => ({
      ...row,
      share: total > 0 ? Math.round((row.revenue / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.revenue - a.revenue || b.count - a.count);
}

function calendarDate(value) {
  return new Date(value).toISOString().slice(0, 10);
}

async function careerStart(staff) {
  const [firstBooking, firstSchedule] = await Promise.all([
    prisma.booking.findFirst({
      where: { staffId: staff.id },
      orderBy: { bookingDate: "asc" },
      select: { bookingDate: true },
    }),
    prisma.staffSchedule.findFirst({
      where: { staffId: staff.id },
      orderBy: { date: "asc" },
      select: { date: true },
    }),
  ]);
  const today = spaToday();
  const candidates = [spaDateKey(staff.createdAt)];
  if (firstBooking?.bookingDate) candidates.push(calendarDate(firstBooking.bookingDate));
  if (firstSchedule?.date) candidates.push(calendarDate(firstSchedule.date));
  const start = candidates.filter(Boolean).sort()[0];
  return start && start < today ? start : today;
}

async function resolveStaffRange(staff, query) {
  if (query.preset === "allTime") {
    const to = spaToday();
    const from = await careerStart(staff);
    return { preset: "allTime", from: from <= to ? from : to, to };
  }
  return resolvePreset(query);
}

async function getStaffStats(userId, query) {
  const staff = await findStaffByUserId(userId);
  const bounds = rangeBounds(await resolveStaffRange(staff, query));
  const [paymentRows, bookings, reviews, unpaid] = await Promise.all([
    loadSuccessPayments(bounds, staff.id),
    completedBookings(bounds, staff.id),
    reviewStats(bounds, staff.id),
    receivable(bounds, staff.id),
  ]);
  const payments = decoratePayments(paymentRows);
  const revenuePayments = payments.filter((payment) => payment.countsForStaff);
  const review = reviews.get(staff.id) || { averageRating: null, reviewCount: 0 };
  const granularity = granularityOf(query, bounds);

  return {
    range: { preset: bounds.preset, from: bounds.from, to: bounds.to },
    granularity,
    staff: { id: staff.id },
    cards: {
      completedServices: bookings.length,
      completedBookings: bookings.length,
      revenue: revenuePayments.reduce((sum, payment) => sum + payment.amount, 0),
      unpaidReceivable: unpaid,
      averageRating: review.averageRating,
      reviewCount: review.reviewCount,
    },
    chart: buildChart(payments, bounds, granularity, (payment) => payment.countsForStaff),
    services: serviceRows(bookings, payments),
  };
}

async function staffDirectory(ids) {
  if (ids.length === 0) return new Map();
  const rows = await prisma.staff.findMany({
    where: { id: { in: ids } },
    select: { id: true, status: true, user: { select: { name: true } } },
  });
  return new Map(rows.map((row) => [row.id, row]));
}

async function spaAllTimeRange() {
  const [firstPayment, firstBooking] = await Promise.all([
    prisma.payment.findFirst({ orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    prisma.booking.findFirst({ orderBy: { bookingDate: "asc" }, select: { bookingDate: true } }),
  ]);
  const today = spaToday();
  const candidates = [];
  if (firstPayment?.createdAt) candidates.push(spaDateKey(firstPayment.createdAt));
  if (firstBooking?.bookingDate) candidates.push(calendarDate(firstBooking.bookingDate));
  const start = candidates.filter(Boolean).sort()[0];
  const from = start && start <= today ? start : today;
  return { preset: "allTime", from, to: today };
}

async function resolveAdminRange(query) {
  if (query.preset === "allTime") return spaAllTimeRange();
  return resolvePreset(query);
}

async function getAdminSummary(query) {
  const bounds = rangeBounds(await resolveAdminRange(query));
  const staffId = query.staffId || undefined;
  const [paymentRows, bookings, reviews, unpaid, activeStaff] = await Promise.all([
    loadSuccessPayments(bounds, staffId),
    completedBookings(bounds, staffId),
    reviewStats(bounds, staffId),
    receivable(bounds, staffId),
    prisma.staff.findMany({
      where: staffId ? { id: staffId } : { status: "ACTIVE" },
      select: { id: true, status: true, user: { select: { name: true } } },
    }),
  ]);
  const payments = decoratePayments(paymentRows);
  const revenuePayments = payments.filter((payment) => payment.countsForAdmin);
  const refundedPayments = payments.filter((payment) => payment.paymentStatus === "REFUNDED");
  const partialRefunds = payments.filter((payment) => payment.paymentStatus === "PARTIALLY_REFUNDED");
  const granularity = granularityOf(query, bounds);
  const paidBookingIds = new Set(revenuePayments.map((payment) => payment.bookingId));

  const methods = new Map();
  revenuePayments.forEach((payment) => {
    const current = methods.get(payment.method) || { method: payment.method, amount: 0, count: 0 };
    current.amount += payment.amount;
    current.count += 1;
    methods.set(payment.method, current);
  });

  const byStaff = new Map();
  function ensureStaff(id) {
    if (!byStaff.has(id)) {
      byStaff.set(id, {
        staffId: id,
        completedServices: 0,
        completedBookings: 0,
        serviceValue: 0,
        paidAmount: 0,
      });
    }
    return byStaff.get(id);
  }
  activeStaff.forEach((staff) => ensureStaff(staff.id));
  bookings.forEach((booking) => {
    const row = ensureStaff(booking.staffId);
    row.completedServices += 1;
    row.completedBookings += 1;
    row.serviceValue += money(booking.totalPrice);
  });
  revenuePayments.forEach((payment) => {
    ensureStaff(payment.staffId).paidAmount += payment.amount;
  });

  const directory = await staffDirectory([...byStaff.keys()]);
  const staff = [...byStaff.values()]
    .map((row) => {
      const profile = directory.get(row.staffId);
      const review = reviews.get(row.staffId) || { averageRating: null, reviewCount: 0 };
      return {
        ...row,
        name: profile?.user?.name || "Nhân viên",
        status: profile?.status || "INACTIVE",
        averageRating: review.averageRating,
        reviewCount: review.reviewCount,
      };
    })
    .sort((a, b) => b.paidAmount - a.paidAmount || b.completedBookings - a.completedBookings);

  return {
    range: { preset: bounds.preset, from: bounds.from, to: bounds.to },
    granularity,
    cards: {
      netRevenue: revenuePayments.reduce((sum, payment) => sum + payment.amount, 0),
      grossPaid: payments.reduce((sum, payment) => sum + payment.amount, 0),
      refundedAmount: refundedPayments.reduce((sum, payment) => sum + payment.amount, 0),
      unpaidReceivable: unpaid,
      successTransactions: payments.length,
      paidBookings: paidBookingIds.size,
      partialRefundCount: partialRefunds.length,
    },
    chart: buildChart(payments, bounds, granularity, (payment) => payment.countsForAdmin),
    methods: [...methods.values()].sort((a, b) => b.amount - a.amount),
    staff,
  };
}

function paymentListWhere(query, bounds) {
  const where = {};
  const bookingWhere = {};
  if (query.status) where.status = query.status;
  if (query.method) where.method = query.method;
  if (query.paymentType) where.paymentType = query.paymentType;
  if (query.staffId) bookingWhere.staffId = query.staffId;
  if (query.bookingPaymentStatus && query.bookingPaymentStatus !== "ALL") {
    bookingWhere.paymentStatus = query.bookingPaymentStatus;
  }
  if (query.search?.trim()) {
    bookingWhere.bookingCode = { contains: query.search.trim().toUpperCase() };
  }
  if (bounds) {
    where.createdAt = { gte: bounds.start, lte: bounds.end };
  }
  if (Object.keys(bookingWhere).length > 0) where.booking = bookingWhere;
  return where;
}

async function listBounds(query) {
  if (!query.preset && !query.from && !query.to) return null;
  return rangeBounds(await resolveAdminRange(query));
}

async function exportReport(query) {
  const report = ["transactions", "staff", "methods"].includes(query.report) ? query.report : "transactions";
  const summary = await getAdminSummary(query);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Lumina Spa";

  if (report === "staff") {
    const sheet = workbook.addWorksheet("Doanh thu nhân vien");
    sheet.columns = [
      { header: "Nhân viên", key: "name", width: 28 },
      { header: "Dịch vụ hoàn thành", key: "completedServices", width: 22 },
      { header: "Lịch hoàn thành", key: "completedBookings", width: 20 },
      { header: "Giá trị dịch vụ", key: "serviceValue", width: 20 },
      { header: "Tiền đã thu", key: "paidAmount", width: 18 },
      { header: "Điểm trung bình", key: "averageRating", width: 18 },
      { header: "Số đánh giá", key: "reviewCount", width: 14 },
    ];
    summary.staff.forEach((row) => sheet.addRow(row));
  } else if (report === "methods") {
    const sheet = workbook.addWorksheet("Phuong thuc");
    sheet.columns = [
      { header: "Phương thức", key: "method", width: 24 },
      { header: "Số giao dịch", key: "count", width: 16 },
      { header: "Doanh thu thực nhận", key: "amount", width: 22 },
    ];
    summary.methods.forEach((row) => {
      sheet.addRow({ ...row, method: METHOD_LABEL[row.method] || row.method });
    });
  } else if (query.bookingPaymentStatus === "UNPAID") {
    const { listUnpaidBookingsForExport } = require("./paymentService");
    const rows = await listUnpaidBookingsForExport(query);
    const sheet = workbook.addWorksheet("Giao dich");
    sheet.columns = [
      { header: "Mã lịch", key: "code", width: 18 },
      { header: "Khách hàng", key: "customer", width: 24 },
      { header: "Nhân viên", key: "staff", width: 24 },
      { header: "Dịch vụ", key: "service", width: 28 },
      { header: "Số tiền", key: "amount", width: 16 },
      { header: "Phương thức", key: "method", width: 18 },
      { header: "Người ghi nhận", key: "actor", width: 22 },
      { header: "Thời gian", key: "time", width: 22 },
      { header: "Trạng thái lịch", key: "bookingStatus", width: 20 },
      { header: "Trạng thái thanh toán", key: "paymentStatus", width: 24 },
      { header: "Trạng thái giao dịch", key: "txStatus", width: 20 },
    ];
    rows.forEach((row) => {
      const remaining = money(row.remainingAmount);
      sheet.addRow({
        code: row.bookingCode,
        customer: row.customer?.user?.name || "",
        staff: row.staff?.user?.name || "",
        service: row.service?.name || "",
        amount: remaining > 0 ? remaining : money(row.totalPrice),
        method: "Chưa có",
        actor: "Chưa có",
        time: "Chưa có",
        bookingStatus: BOOKING_STATUS_LABEL[row.status] || row.status,
        paymentStatus: "Chưa thanh toán",
        txStatus: "Chưa có",
      });
    });
  } else {
    const bounds = await listBounds(query);
    const rows = await prisma.payment.findMany({
      where: paymentListWhere(query, bounds),
      include: {
        recordedBy: { select: { name: true } },
        booking: {
          select: {
            bookingCode: true,
            status: true,
            paymentStatus: true,
            bookingDate: true,
            startTime: true,
            staff: { select: { user: { select: { name: true } } } },
            customer: { select: { user: { select: { name: true } } } },
            service: { select: { name: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5000,
    });
    const sheet = workbook.addWorksheet("Giao dich");
    sheet.columns = [
      { header: "Mã lịch", key: "code", width: 18 },
      { header: "Khách hàng", key: "customer", width: 24 },
      { header: "Nhân viên", key: "staff", width: 24 },
      { header: "Dịch vụ", key: "service", width: 28 },
      { header: "Số tiền", key: "amount", width: 16 },
      { header: "Phương thức", key: "method", width: 18 },
      { header: "Người ghi nhận", key: "actor", width: 22 },
      { header: "Thời gian", key: "time", width: 22 },
      { header: "Trạng thái lịch", key: "bookingStatus", width: 20 },
      { header: "Trạng thái thanh toán", key: "paymentStatus", width: 24 },
      { header: "Trạng thái giao dịch", key: "txStatus", width: 20 },
    ];
    rows.forEach((row) => {
      sheet.addRow({
        code: row.booking.bookingCode,
        customer: row.booking.customer?.user?.name || "",
        staff: row.booking.staff?.user?.name || "",
        service: row.booking.service?.name || "",
        amount: money(row.amount),
        method: METHOD_LABEL[row.method] || row.method,
        actor: row.recordedBy?.name || "Hệ thống",
        time: new Intl.DateTimeFormat("vi-VN", {
          timeZone: "Asia/Ho_Chi_Minh",
          hour: "2-digit",
          minute: "2-digit",
          day: "2-digit",
          month: "2-digit",
          year: "numeric",
        }).format(row.createdAt),
        bookingStatus: BOOKING_STATUS_LABEL[row.booking.status] || row.booking.status,
        paymentStatus: PAYMENT_STATUS_LABEL[row.booking.paymentStatus] || row.booking.paymentStatus,
        txStatus: TX_STATUS_LABEL[row.status] || row.status,
      });
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const filename = `lumina-${report}-${summary.range.from}-${summary.range.to}.xlsx`;
  return { buffer: Buffer.from(buffer), filename };
}

module.exports = {
  getStaffStats,
  getAdminSummary,
  exportReport,
  listBounds,
  paymentListWhere,
};
