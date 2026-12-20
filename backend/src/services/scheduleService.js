const prisma = require("../config/prisma");
const AppError = require("../utils/appError");
const { parsePagination, buildPagination } = require("../utils/query");
const activityLog = require("./activityLogService");

function normalizeTime(value) {
  const trimmed = String(value).trim();
  return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
}

function toMinutes(value) {
  const [hours, minutes] = normalizeTime(value).split(":").map(Number);
  return hours * 60 + minutes;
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

function spaToday() {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: process.env.APP_TIMEZONE || "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function assertDateOnOrAfterToday(dateString, message) {
  const day = String(dateString).slice(0, 10);
  if (day < spaToday()) {
    throw new AppError(message, 400);
  }
}

const SLOT_MINUTES = 90;
const ACTIVE_SHIFT_BOOKINGS = ["PENDING_PAYMENT", "PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"];

function slotCapacity(startTime, endTime) {
  const minutes = toMinutes(endTime) - toMinutes(startTime);
  if (minutes <= 0) return 0;
  return Math.floor(minutes / SLOT_MINUTES);
}

function serializeSchedule(schedule, load) {
  return {
    id: schedule.id,
    staffId: schedule.staffId,
    date: formatDate(schedule.date),
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    status: schedule.status,
    bookingCount: load?.bookingCount ?? 0,
    capacity: load?.capacity ?? slotCapacity(schedule.startTime, schedule.endTime),
    createdAt: schedule.createdAt,
    updatedAt: schedule.updatedAt,
    staff: schedule.staff
      ? {
          id: schedule.staff.id,
          specialization: schedule.staff.specialization,
          status: schedule.staff.status,
          name: schedule.staff.user?.name,
          email: schedule.staff.user?.email,
          phone: schedule.staff.user?.phone,
          avatar: schedule.staff.user?.avatar,
        }
      : undefined,
  };
}

const scheduleInclude = {
  staff: {
    include: {
      user: {
        select: {
          name: true,
          email: true,
          phone: true,
          avatar: true,
        },
      },
    },
  },
};

function rangesOverlap(startA, endA, startB, endB) {
  return toMinutes(startA) < toMinutes(endB) && toMinutes(startB) < toMinutes(endA);
}

async function ensureStaffExists(staffId) {
  const staff = await prisma.staff.findUnique({
    where: { id: staffId },
    include: {
      user: { select: { name: true, email: true, phone: true, avatar: true } },
    },
  });

  if (!staff) {
    throw new AppError("Không tìm thấy nhân viên", 404);
  }

  return staff;
}

async function findStaffIdByUserId(userId) {
  const staff = await prisma.staff.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (!staff) {
    throw new AppError("Không tìm thấy hồ sơ nhân viên", 404);
  }

  return staff.id;
}

async function assertNoOverlap({ staffId, date, startTime, endTime, excludeId }) {
  const day = parseDateOnly(date);
  const existing = await prisma.staffSchedule.findMany({
    where: {
      staffId,
      date: day,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
  });

  const exactDuplicate = existing.find(
    (item) => normalizeTime(item.startTime) === normalizeTime(startTime)
  );
  if (exactDuplicate) {
    throw new AppError("Nhân viên đã có ca trùng ngày và giờ bắt đầu", 409);
  }

  const overlapping = existing.find((item) =>
    rangesOverlap(startTime, endTime, item.startTime, item.endTime)
  );
  if (overlapping) {
    throw new AppError(
      `Ca làm việc bị trùng với khung ${overlapping.startTime.slice(0, 5)}-${overlapping.endTime.slice(0, 5)}`,
      409
    );
  }
}

async function attachBookingLoad(rows) {
  if (rows.length === 0) return new Map();

  const staffIds = [...new Set(rows.map((row) => row.staffId))];
  const dates = rows.map((row) => row.date.getTime());
  const minDate = new Date(Math.min(...dates));
  const maxDate = new Date(Math.max(...dates));

  const bookings = await prisma.booking.findMany({
    where: {
      staffId: { in: staffIds },
      bookingDate: { gte: minDate, lte: maxDate },
      status: { in: ACTIVE_SHIFT_BOOKINGS },
    },
    select: {
      staffId: true,
      bookingDate: true,
      startTime: true,
      endTime: true,
    },
  });

  const loadById = new Map();
  for (const row of rows) {
    const day = formatDate(row.date);
    const bookingCount = bookings.filter(
      (booking) =>
        booking.staffId === row.staffId &&
        formatDate(booking.bookingDate) === day &&
        rangesOverlap(row.startTime, row.endTime, booking.startTime, booking.endTime)
    ).length;
    loadById.set(row.id, {
      bookingCount,
      capacity: slotCapacity(row.startTime, row.endTime),
    });
  }
  return loadById;
}

async function listSchedules(query, actor) {
  const { page, limit, skip } = parsePagination(query);
  const where = {};

  if (actor.role === "STAFF") {
    where.staffId = await findStaffIdByUserId(actor.userId);
  } else if (query.staffId) {
    where.staffId = query.staffId;
  }

  if (query.date) {
    where.date = parseDateOnly(query.date);
  } else if (query.from || query.to) {
    where.date = {};
    if (query.from) where.date.gte = parseDateOnly(query.from);
    if (query.to) where.date.lte = parseDateOnly(query.to);
  }

  if (query.status && query.status !== "ALL") {
    where.status = query.status;
  }

  const [total, rows] = await Promise.all([
    prisma.staffSchedule.count({ where }),
    prisma.staffSchedule.findMany({
      where,
      include: scheduleInclude,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      skip,
      take: limit,
    }),
  ]);

  const loadById = await attachBookingLoad(rows);

  return {
    items: rows.map((row) => serializeSchedule(row, loadById.get(row.id))),
    pagination: buildPagination(page, limit, total),
  };
}

async function getScheduleById(id, actor) {
  const schedule = await prisma.staffSchedule.findUnique({
    where: { id },
    include: scheduleInclude,
  });

  if (!schedule) {
    throw new AppError("Không tìm thấy lịch làm việc", 404);
  }

  if (actor.role === "STAFF") {
    const staffId = await findStaffIdByUserId(actor.userId);
    if (schedule.staffId !== staffId) {
      throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
    }
  }

  return serializeSchedule(schedule);
}

async function listSchedulesByStaff(staffId, query, actor) {
  if (actor.role === "STAFF") {
    const ownStaffId = await findStaffIdByUserId(actor.userId);
    if (ownStaffId !== staffId) {
      throw new AppError("Bạn không có quyền thực hiện thao tác này", 403);
    }
  } else {
    await ensureStaffExists(staffId);
  }

  return listSchedules({ ...query, staffId }, { role: "ADMIN", userId: actor.userId });
}

const IMPACT_BOOKING_STATUSES = ["PENDING_PAYMENT", "PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"];

async function findOverlappingBookings(schedule) {
  const bookings = await prisma.booking.findMany({
    where: {
      staffId: schedule.staffId,
      bookingDate: schedule.date,
      status: { in: IMPACT_BOOKING_STATUSES },
    },
    include: {
      service: { select: { name: true } },
      customer: { include: { user: { select: { name: true } } } },
    },
  });

  return bookings.filter((booking) =>
    rangesOverlap(schedule.startTime, schedule.endTime, booking.startTime, booking.endTime)
  );
}

function serializeAffectedBooking(booking) {
  return {
    id: booking.id,
    bookingCode: booking.bookingCode,
    customerName: booking.customer?.user?.name || "Khách",
    serviceName: booking.service?.name || "Dịch vụ",
    startTime: String(booking.startTime).slice(0, 5),
    endTime: String(booking.endTime).slice(0, 5),
    status: booking.status,
  };
}

function bookingStillCovered(booking, dateString, startTime, endTime, status) {
  if (status !== "AVAILABLE") return false;
  if (formatDate(booking.bookingDate) !== String(dateString).slice(0, 10)) return false;
  return (
    toMinutes(startTime) <= toMinutes(booking.startTime) &&
    toMinutes(endTime) >= toMinutes(booking.endTime)
  );
}

function throwIfBookingsAffected(bookings, acknowledgeImpact) {
  if (!bookings.length || acknowledgeImpact) return;
  throw new AppError(
    "Ca này đang có lịch hẹn bị ảnh hưởng. Hãy xác nhận trước khi lưu.",
    409,
    "SCHEDULE_IMPACT",
    bookings.map(serializeAffectedBooking)
  );
}

function snapshotFromSerialized(schedule) {
  return {
    staffName: schedule.staff?.name || "",
    date: schedule.date,
    startTime: String(schedule.startTime).slice(0, 5),
    endTime: String(schedule.endTime).slice(0, 5),
    status: schedule.status,
  };
}

function snapshotFromRow(row) {
  return {
    staffName: row.staff?.user?.name || "",
    date: formatDate(row.date),
    startTime: String(row.startTime).slice(0, 5),
    endTime: String(row.endTime).slice(0, 5),
    status: row.status,
  };
}

function scheduleLabel(snapshot) {
  const who = snapshot.staffName ? `${snapshot.staffName} · ` : "";
  return `${who}${snapshot.date} ${snapshot.startTime}-${snapshot.endTime}`;
}

async function logScheduleChange({ actor, action, summary, scheduleId, label, beforeData, afterData }) {
  await activityLog.record({
    actorUserId: actor?.userId,
    action,
    category: "SCHEDULE",
    targetType: "STAFF_SCHEDULE",
    targetId: scheduleId,
    targetLabel: label,
    summary,
    beforeData,
    afterData,
  });
}

async function createSchedule(payload, actor) {
  await ensureStaffExists(payload.staffId);
  assertDateOnOrAfterToday(payload.date, "Không thể xếp lịch làm việc cho ngày đã qua.");

  const startTime = normalizeTime(payload.startTime);
  const endTime = normalizeTime(payload.endTime);
  if (toMinutes(startTime) >= toMinutes(endTime)) {
    throw new AppError("Giờ bắt đầu phải trước giờ kết thúc.", 400);
  }
  const date = parseDateOnly(payload.date);

  await assertNoOverlap({
    staffId: payload.staffId,
    date: payload.date,
    startTime,
    endTime,
  });

  const schedule = await prisma.staffSchedule.create({
    data: {
      staffId: payload.staffId,
      date,
      startTime,
      endTime,
      status: payload.status || "AVAILABLE",
    },
    include: scheduleInclude,
  });

  const data = serializeSchedule(schedule);
  const afterData = snapshotFromSerialized(data);
  await logScheduleChange({
    actor,
    action: "SCHEDULE_CREATE",
    scheduleId: data.id,
    label: scheduleLabel(afterData),
    summary: `Tạo lịch làm việc ${scheduleLabel(afterData)}`,
    beforeData: null,
    afterData,
  });
  return data;
}

function eachDateInRange(from, to) {
  const start = parseDateOnly(from);
  const end = parseDateOnly(to);
  if (start.getTime() > end.getTime()) {
    throw new AppError("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.", 400);
  }

  const dates = [];
  const cursor = new Date(start);
  while (cursor.getTime() <= end.getTime()) {
    dates.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (dates.length > 92) {
      throw new AppError("Khoảng lặp lại tối đa 3 tháng.", 400);
    }
  }
  return dates;
}

async function createRepeatingSchedules(payload, actor) {
  await ensureStaffExists(payload.staffId);
  assertDateOnOrAfterToday(payload.from, "Không thể xếp lịch làm việc cho ngày đã qua.");
  assertDateOnOrAfterToday(payload.to, "Không thể xếp lịch làm việc cho ngày đã qua.");

  const startTime = normalizeTime(payload.startTime);
  const endTime = normalizeTime(payload.endTime);
  if (toMinutes(startTime) >= toMinutes(endTime)) {
    throw new AppError("Giờ bắt đầu phải trước giờ kết thúc.", 400);
  }

  const weekdays = [...new Set((payload.weekdays || []).map((day) => Number(day)))];
  if (weekdays.length === 0 || weekdays.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) {
    throw new AppError("Hãy chọn ít nhất một thứ trong tuần.", 400);
  }

  const dates = eachDateInRange(payload.from, payload.to).filter((date) =>
    weekdays.includes(date.getUTCDay())
  );
  if (dates.length === 0) {
    throw new AppError("Không có ngày nào khớp với các thứ đã chọn.", 400);
  }

  const created = [];
  const skipped = [];

  for (const date of dates) {
    const dateString = formatDate(date);
    if (dateString < spaToday()) {
      throw new AppError("Không thể xếp lịch làm việc cho ngày đã qua.", 400);
    }
    try {
      await assertNoOverlap({
        staffId: payload.staffId,
        date: dateString,
        startTime,
        endTime,
      });
      const schedule = await prisma.staffSchedule.create({
        data: {
          staffId: payload.staffId,
          date,
          startTime,
          endTime,
          status: payload.status || "AVAILABLE",
        },
        include: scheduleInclude,
      });
      created.push(serializeSchedule(schedule));
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 409) {
        skipped.push({ date: dateString, reason: "Đã có ca trùng giờ" });
        continue;
      }
      throw error;
    }
  }

  if (created.length === 0) {
    throw new AppError("Không xếp được ca nào vì các ngày đã trùng lịch.", 409);
  }

  const sample = created[0];
  await logScheduleChange({
    actor,
    action: "SCHEDULE_REPEAT",
    scheduleId: sample.id,
    label: sample.staff?.name || "Nhân viên",
    summary: `Xếp lịch lặp ${created.length} ngày, ${String(sample.startTime).slice(0, 5)}-${String(sample.endTime).slice(0, 5)}`,
    beforeData: null,
    afterData: {
      staffName: sample.staff?.name || "",
      startTime: String(sample.startTime).slice(0, 5),
      endTime: String(sample.endTime).slice(0, 5),
      status: sample.status,
      dates: created.map((item) => item.date),
      skipped: skipped.map((item) => item.date),
    },
  });

  return {
    createdCount: created.length,
    skipped,
  };
}

async function updateSchedule(id, payload, actor) {
  const existing = await prisma.staffSchedule.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy lịch làm việc", 404);
  }

  assertDateOnOrAfterToday(
    formatDate(existing.date),
    "Không thể sửa lịch làm việc của ngày đã qua."
  );
  if (payload.date) {
    assertDateOnOrAfterToday(payload.date, "Không thể xếp lịch làm việc cho ngày đã qua.");
  }

  const staffId = payload.staffId || existing.staffId;
  if (payload.staffId) {
    await ensureStaffExists(payload.staffId);
  }

  const dateValue = payload.date ? parseDateOnly(payload.date) : existing.date;
  const dateString = payload.date || formatDate(existing.date);
  const startTime = payload.startTime
    ? normalizeTime(payload.startTime)
    : existing.startTime;
  const endTime = payload.endTime ? normalizeTime(payload.endTime) : existing.endTime;

  if (toMinutes(startTime) >= toMinutes(endTime)) {
    throw new AppError("Giờ bắt đầu phải trước giờ kết thúc.", 400);
  }

  await assertNoOverlap({
    staffId,
    date: dateString,
    startTime,
    endTime,
    excludeId: id,
  });

  const data = {
    staffId,
    date: dateValue,
    startTime,
    endTime,
  };
  if (payload.status !== undefined) data.status = payload.status;

  const nextStatus = data.status || existing.status;
  const overlapping = await findOverlappingBookings(existing);
  const affected = overlapping.filter(
    (booking) => !bookingStillCovered(booking, dateString, startTime, endTime, nextStatus)
  );
  throwIfBookingsAffected(affected, payload.acknowledgeImpact === true);

  const schedule = await prisma.staffSchedule.update({
    where: { id },
    data,
    include: scheduleInclude,
  });

  const saved = serializeSchedule(schedule);
  const afterData = snapshotFromSerialized(saved);
  const beforeData = {
    staffName: afterData.staffName,
    date: formatDate(existing.date),
    startTime: String(existing.startTime).slice(0, 5),
    endTime: String(existing.endTime).slice(0, 5),
    status: existing.status,
  };
  const timeChanged = beforeData.startTime !== afterData.startTime || beforeData.endTime !== afterData.endTime;
  const becameOff = beforeData.status !== "OFF" && afterData.status === "OFF";
  let summary = `Chỉnh sửa lịch làm việc ${scheduleLabel(afterData)}`;
  if (becameOff) summary = `Chuyển ngày làm thành ngày nghỉ ${afterData.date}`;
  else if (timeChanged) {
    summary = `${beforeData.startTime}–${beforeData.endTime} → ${afterData.startTime}–${afterData.endTime}`;
  }
  await logScheduleChange({
    actor,
    action: becameOff ? "SCHEDULE_STATUS" : "SCHEDULE_UPDATE",
    scheduleId: saved.id,
    label: scheduleLabel(afterData),
    summary,
    beforeData,
    afterData: payload.reason ? { ...afterData, reason: String(payload.reason).slice(0, 500) } : afterData,
  });
  return saved;
}

async function changeScheduleStatus(id, status, { acknowledgeImpact = false, actor } = {}) {
  const existing = await prisma.staffSchedule.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError("Không tìm thấy lịch làm việc", 404);
  }

  assertDateOnOrAfterToday(
    formatDate(existing.date),
    "Không thể sửa lịch làm việc của ngày đã qua."
  );

  if (status !== "AVAILABLE") {
    const affected = await findOverlappingBookings(existing);
    throwIfBookingsAffected(affected, acknowledgeImpact);
  }

  const schedule = await prisma.staffSchedule.update({
    where: { id },
    data: { status },
    include: scheduleInclude,
  });

  const saved = serializeSchedule(schedule);
  const afterData = snapshotFromSerialized(saved);
  const beforeData = { ...afterData, status: existing.status };
  const summary =
    status === "OFF"
      ? `Thêm ngày nghỉ ${scheduleLabel(afterData)}`
      : status === "UNAVAILABLE"
        ? `Tạm ngưng lịch làm việc ${scheduleLabel(afterData)}`
        : `Mở lại lịch làm việc ${scheduleLabel(afterData)}`;
  await logScheduleChange({
    actor,
    action: "SCHEDULE_STATUS",
    scheduleId: saved.id,
    label: scheduleLabel(afterData),
    summary,
    beforeData,
    afterData,
  });
  return saved;
}

async function deleteSchedule(id, { acknowledgeImpact = false, actor } = {}) {
  const existing = await prisma.staffSchedule.findUnique({
    where: { id },
    include: { staff: { include: { user: { select: { name: true } } } } },
  });
  if (!existing) {
    throw new AppError("Không tìm thấy lịch làm việc", 404);
  }

  assertDateOnOrAfterToday(
    formatDate(existing.date),
    "Không thể xóa lịch làm việc của ngày đã qua."
  );

  const affected = await findOverlappingBookings(existing);
  throwIfBookingsAffected(affected, acknowledgeImpact);

  const beforeData = snapshotFromRow(existing);
  await prisma.staffSchedule.delete({ where: { id } });
  await logScheduleChange({
    actor,
    action: "SCHEDULE_DELETE",
    scheduleId: id,
    label: scheduleLabel(beforeData),
    summary: `Hủy lịch làm việc ${scheduleLabel(beforeData)}`,
    beforeData,
    afterData: null,
  });
}

/**
 * Helper for Phase 6 Booking: check whether a staff works on a date/time.
 * Not exposed as a booking API in Phase 5.
 */
async function isStaffWorking(staffId, date, startTime, endTime) {
  const day = parseDateOnly(date);
  const slots = await prisma.staffSchedule.findMany({
    where: {
      staffId,
      date: day,
      status: "AVAILABLE",
    },
  });

  const start = normalizeTime(startTime);
  const end = normalizeTime(endTime);

  return slots.some(
    (slot) =>
      toMinutes(slot.startTime) <= toMinutes(start) &&
      toMinutes(slot.endTime) >= toMinutes(end)
  );
}

module.exports = {
  listSchedules,
  getScheduleById,
  listSchedulesByStaff,
  createSchedule,
  createRepeatingSchedules,
  updateSchedule,
  changeScheduleStatus,
  deleteSchedule,
  isStaffWorking,
  findStaffIdByUserId,
};
