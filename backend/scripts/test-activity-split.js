const prisma = require("../src/config/prisma");
const { signAccessToken } = require("../src/utils/jwt");

const base = "http://localhost:5000";

async function request(path, token, options = {}) {
  const response = await fetch(`${base}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.headers || {}),
    },
  });
  const json = await response.json().catch(() => ({}));
  return { status: response.status, json };
}

function assert(ok, message, detail) {
  if (!ok) throw new Error(`${message} ${detail ? JSON.stringify(detail) : ""}`);
  console.log(`ok ${message}`);
}

async function main() {
  const admin = await prisma.user.findFirst({
    where: { status: "ACTIVE", role: { name: "ADMIN" } },
  });
  const staff = await prisma.staff.findFirst({
    where: { status: "ACTIVE" },
    include: { user: true },
  });
  if (!admin || !staff) throw new Error("Missing admin or staff");
  const token = signAccessToken(admin.id, "ADMIN");

  const services = await request("/api/admin/activity/services?limit=20", token);
  assert(services.status === 200, "Lịch sử dịch vụ đọc được");
  const rows = services.json.data || [];
  const statuses = new Set(rows.map((row) => row.status));
  assert(rows.every((row) => row.paymentStatus && row.status), "Mỗi lịch có cả trạng thái lịch và thanh toán");
  const unpaidDone = rows.find((row) => row.status === "COMPLETED" && row.paymentStatus === "UNPAID");
  assert(Boolean(unpaidDone), "Có lịch hoàn thành nhưng chưa thanh toán", { statuses: [...statuses] });

  const detail = await request(`/api/admin/activity/services/${unpaidDone.id}`, token);
  assert(detail.status === 200 && detail.json.data.bookingCode === unpaidDone.bookingCode, "Chi tiết lịch có mã lịch");
  assert(
    typeof detail.json.data.originalPrice === "number" &&
      typeof detail.json.data.paidAmount === "number" &&
      Array.isArray(detail.json.data.payments),
    "Chi tiết có giá, số đã trả và các lần thanh toán"
  );
  assert(detail.json.data.customerSpent >= 0, "Tổng chi tiêu không âm");

  const customers = await request("/api/admin/activity/customers?limit=30&group=SERVICE&search=kong", token);
  assert(customers.status === 200, "Lịch sử khách hàng đọc được");
  const customerRows = customers.json.data || [];
  assert(customerRows.some((row) => row.activity === "Đặt lịch" && row.bookingCode), "Có tóm tắt đặt lịch kèm mã");
  assert(
    customerRows.every((row) => row.group === "SERVICE" && row.paidAmount === undefined),
    "Mục khách hàng không sao chép dữ liệu thanh toán"
  );

  const adminLogs = await request("/api/admin/activity?scope=admin&limit=50", token);
  assert(adminLogs.status === 200, "Lịch sử quản trị đọc được");
  assert(
    (adminLogs.json.data || []).every((row) => !["SCHEDULE", "PAYMENT", "CUSTOMER"].includes(row.category)),
    "Quản trị không lấy lịch làm việc, thanh toán hoặc hồ sơ khách"
  );

  const created = await request("/api/schedules", token, {
    method: "POST",
    body: JSON.stringify({
      staffId: staff.id,
      date: "2027-10-04",
      startTime: "10:00",
      endTime: "15:00",
      status: "AVAILABLE",
    }),
  });
  assert(created.status === 201, "Tạo lịch để kiểm tra nhật ký", created.json);
  const scheduleId = created.json.data.id;
  const updated = await request(`/api/schedules/${scheduleId}`, token, {
    method: "PUT",
    body: JSON.stringify({ startTime: "11:00", endTime: "16:00" }),
  });
  assert(updated.status === 200, "Sửa giờ lịch", updated.json);
  const removed = await request(`/api/schedules/${scheduleId}?acknowledgeImpact=true`, token, { method: "DELETE" });
  assert(removed.status === 200, "Hủy lịch kiểm thử", removed.json);

  const scheduleLogs = await request("/api/admin/activity?category=SCHEDULE&limit=10", token);
  const mine = (scheduleLogs.json.data || []).filter((row) => row.targetId === scheduleId);
  const actions = mine.map((row) => row.action);
  assert(actions.includes("SCHEDULE_CREATE") && actions.includes("SCHEDULE_UPDATE") && actions.includes("SCHEDULE_DELETE"), "Tạo, sửa, hủy nằm ở lịch làm việc", actions);
  const updateLog = mine.find((row) => row.action === "SCHEDULE_UPDATE");
  assert(
    updateLog?.beforeData?.startTime === "10:00" && updateLog?.afterData?.endTime === "16:00",
    "Chi tiết sửa lịch có giờ trước và sau",
    updateLog
  );
  const leaked = await request("/api/admin/activity?scope=admin&search=2027-10-04&limit=20", token);
  assert(
    (leaked.json.data || []).every((row) => row.category !== "SCHEDULE"),
    "Lịch làm việc không hiện trong lịch sử quản trị"
  );
  console.log("activity split checks passed");
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
