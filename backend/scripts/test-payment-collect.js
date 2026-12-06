const prisma = require("../src/config/prisma");
const { signAccessToken } = require("../src/utils/jwt");

const base = process.env.API_BASE || "http://localhost:5000";

async function tokenFor(userId, role) {
  return signAccessToken(userId, role);
}

async function request(path, { method = "GET", token, body } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json };
}

function assert(condition, message, detail) {
  if (!condition) {
    const extra = detail ? ` ${JSON.stringify(detail)}` : "";
    throw new Error(`${message}${extra}`);
  }
  console.log(`ok ${message}`);
}

async function main() {
  const staffUser = await prisma.user.findFirst({
    where: { status: "ACTIVE", role: { name: "STAFF" }, staff: { status: "ACTIVE" } },
    include: { staff: true },
  });
  const adminUser = await prisma.user.findFirst({
    where: { status: "ACTIVE", role: { name: "ADMIN" } },
  });
  const customer = await prisma.customer.findFirst({
    where: { user: { status: "ACTIVE" } },
  });
  if (!staffUser?.staff || !adminUser || !customer) {
    throw new Error("Missing an active staff, admin, or customer profile");
  }
  const staffToken = await tokenFor(staffUser.id, "STAFF");
  const adminToken = await tokenFor(adminUser.id, "ADMIN");
  const staff = staffUser.staff;
  const service = await prisma.service.findFirst({ where: { status: "ACTIVE" } });
  if (!staff || !customer || !service) throw new Error("Missing demo staff, customer, or service");

  const booking = await prisma.booking.create({
    data: {
      bookingCode: `T${Date.now()}`.slice(0, 20),
      customerId: customer.id,
      staffId: staff.id,
      serviceId: service.id,
      bookingDate: new Date("2027-09-15T00:00:00.000Z"),
      startTime: "08:00:00",
      endTime: "09:00:00",
      status: "CONFIRMED",
      paymentStatus: "UNPAID",
      totalPrice: 300000,
      paidAmount: 0,
      remainingAmount: 300000,
    },
  });

  const paymentIds = [];
  try {
    const skipped = await request(`/api/staff/bookings/${booking.id}/complete`, {
      method: "PATCH",
      token: staffToken,
    });
    assert(skipped.status === 400, "Không hoàn thành khi chưa bắt đầu", skipped.json);

    const started = await request(`/api/staff/bookings/${booking.id}/start`, {
      method: "PATCH",
      token: staffToken,
    });
    assert(started.status === 200 && started.json.data.status === "IN_PROGRESS", "Bắt đầu dịch vụ", started.json);
    assert(started.json.data.paymentStatus === "UNPAID", "Bắt đầu không đổi thanh toán");

    const completed = await request(`/api/staff/bookings/${booking.id}/complete`, {
      method: "PATCH",
      token: staffToken,
    });
    assert(
      completed.status === 200 &&
        completed.json.data.status === "COMPLETED" &&
        completed.json.data.paymentStatus === "UNPAID",
      "Hoàn thành nhưng vẫn chưa thanh toán",
      completed.json
    );

    const over = await request(`/api/payments/booking/${booking.id}/collect`, {
      method: "POST",
      token: staffToken,
      body: { amount: 400000, method: "CASH", idempotencyKey: "overpaytest01" },
    });
    assert(over.status === 400, "Chặn số tiền vượt quá số còn lại", over.json);

    const bank = await request(`/api/payments/booking/${booking.id}/collect`, {
      method: "POST",
      token: staffToken,
      body: { amount: 100000, method: "BANK_TRANSFER", idempotencyKey: "banknocheck01", bankTransferConfirmed: false },
    });
    assert(bank.status === 400, "Chuyển khoản phải xác nhận đã kiểm tra tiền", bank.json);

    const partial = await request(`/api/payments/booking/${booking.id}/collect`, {
      method: "POST",
      token: staffToken,
      body: { amount: 100000, method: "CASH", idempotencyKey: "partialcash01" },
    });
    assert(
      partial.status === 200 &&
        partial.json.data.paymentStatus === "PARTIALLY_PAID" &&
        partial.json.data.paidAmount === 100000 &&
        partial.json.data.remainingAmount === 200000 &&
        partial.json.data.status === "COMPLETED",
      "Thanh toán một phần, lịch vẫn hoàn thành",
      partial.json
    );

    const replay = await request(`/api/payments/booking/${booking.id}/collect`, {
      method: "POST",
      token: staffToken,
      body: { amount: 100000, method: "CASH", idempotencyKey: "partialcash01" },
    });
    assert(
      replay.status === 200 && replay.json.data.paidAmount === 100000,
      "Bấm lại cùng mã không thu trùng",
      replay.json
    );

    const [first, second] = await Promise.all([
      request(`/api/payments/booking/${booking.id}/collect`, {
        method: "POST",
        token: staffToken,
        body: { amount: 200000, method: "CASH", idempotencyKey: "parallelpay0001" },
      }),
      request(`/api/payments/booking/${booking.id}/collect`, {
        method: "POST",
        token: staffToken,
        body: { amount: 200000, method: "CASH", idempotencyKey: "parallelpay0002" },
      }),
    ]);
    const successes = [first, second].filter((item) => item.status === 200);
    const failures = [first, second].filter((item) => item.status === 400);
    assert(successes.length === 1 && failures.length === 1, "Hai lần thu cùng lúc chỉ ghi một lần", {
      first: first.status,
      second: second.status,
    });
    assert(successes[0].json.data.paymentStatus === "PAID" && successes[0].json.data.remainingAmount === 0, "Thanh toán đủ");

    const rows = await prisma.payment.findMany({ where: { bookingId: booking.id } });
    paymentIds.push(...rows.map((row) => row.id));
    assert(rows.length === 2, "Đúng hai giao dịch thành công", { count: rows.length });
    const cash = rows.find((row) => row.idempotencyKey === "partialcash01");
    assert(Boolean(cash?.recordedById), "Giao dịch lưu người thực hiện");

    const staffAdjust = await request(`/api/payments/${cash.id}/adjust`, {
      method: "PATCH",
      token: staffToken,
      body: { amount: 50000, method: "CASH", confirm: true },
    });
    assert(staffAdjust.status === 403, "Nhân viên không sửa giao dịch đã xác nhận", staffAdjust.json);

    const adjusted = await request(`/api/payments/${cash.id}/adjust`, {
      method: "PATCH",
      token: adminToken,
      body: { amount: 50000, method: "CASH", confirm: true, note: "Dieu chinh kiem thu" },
    });
    assert(
      adjusted.status === 200 &&
        adjusted.json.data.paidAmount === 250000 &&
        adjusted.json.data.paymentStatus === "PARTIALLY_PAID" &&
        adjusted.json.data.status === "COMPLETED",
      "Admin điều chỉnh vẫn giữ lịch hoàn thành và tính lại nợ",
      adjusted.json
    );

    const tooHigh = await request(`/api/payments/${cash.id}/adjust`, {
      method: "PATCH",
      token: adminToken,
      body: { amount: 200000, method: "CASH", confirm: true },
    });
    assert(tooHigh.status === 400, "Điều chỉnh không được vượt tổng tiền", tooHigh.json);

    const log = await prisma.activityLog.findFirst({
      where: { targetId: booking.id, action: "PAYMENT_RECORD" },
    });
    const adjustLog = await prisma.activityLog.findFirst({
      where: { targetId: cash.id, action: "PAYMENT_ADJUST" },
    });
    assert(Boolean(log && adjustLog), "Lịch sử ghi nhận và điều chỉnh được lưu");

    const absent = await prisma.booking.create({
      data: {
        bookingCode: `N${Date.now()}`.slice(0, 20),
        customerId: customer.id,
        staffId: staff.id,
        serviceId: service.id,
        bookingDate: new Date("2027-09-16T00:00:00.000Z"),
        startTime: "08:00:00",
        endTime: "09:00:00",
        status: "CONFIRMED",
        paymentStatus: "UNPAID",
        totalPrice: 100000,
        paidAmount: 0,
        remainingAmount: 100000,
      },
    });
    const noShow = await request(`/api/staff/bookings/${absent.id}/no-show`, {
      method: "PATCH",
      token: staffToken,
    });
    assert(
      noShow.status === 200 && noShow.json.data.status === "NO_SHOW" && noShow.json.data.paymentStatus === "UNPAID",
      "Khách không đến không đổi thanh toán",
      noShow.json
    );
    await prisma.booking.delete({ where: { id: absent.id } });
    console.log("payment checks passed");
  } finally {
    const ids = paymentIds.length
      ? paymentIds
      : (await prisma.payment.findMany({ where: { bookingId: booking.id } })).map((row) => row.id);
    if (ids.length) {
      await prisma.paymentTransaction.deleteMany({ where: { paymentId: { in: ids } } });
      await prisma.payment.deleteMany({ where: { id: { in: ids } } });
    }
    await prisma.activityLog.deleteMany({
      where: { OR: [{ targetId: booking.id }, { targetId: { in: ids } }] },
    });
    await prisma.booking.delete({ where: { id: booking.id } });
    await prisma.$disconnect();
  }
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
