const validate = require("../middlewares/validate");
const { isUuid } = require("./common");

const SCHEDULE_STATUSES = new Set(["AVAILABLE", "UNAVAILABLE", "OFF"]);
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(:([0-5]\d))?$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function isValidTime(value) {
  return typeof value === "string" && TIME_PATTERN.test(value.trim());
}

function isValidDate(value) {
  if (typeof value !== "string" || !DATE_PATTERN.test(value.trim())) return false;
  const date = new Date(`${value.trim()}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime());
}

function toMinutes(value) {
  const [hours, minutes] = value.trim().split(":").map(Number);
  return hours * 60 + minutes;
}

function validateScheduleBody(body, { partial = false } = {}) {
  const errors = [];
  const { staffId, date, startTime, endTime, status } = body || {};

  if (!partial || staffId !== undefined) {
    if (!isUuid(staffId)) {
      errors.push("Mã nhân viên không hợp lệ");
    }
  }

  if (!partial || date !== undefined) {
    if (!isValidDate(date)) {
      errors.push("Ngày phải theo dạng năm-tháng-ngày");
    }
  }

  if (!partial || startTime !== undefined) {
    if (!isValidTime(startTime)) {
      errors.push("Giờ bắt đầu không hợp lệ");
    }
  }

  if (!partial || endTime !== undefined) {
    if (!isValidTime(endTime)) {
      errors.push("Giờ kết thúc không hợp lệ");
    }
  }

  if (
    isValidTime(startTime) &&
    isValidTime(endTime) &&
    toMinutes(startTime) >= toMinutes(endTime)
  ) {
    errors.push("Giờ bắt đầu phải trước giờ kết thúc");
  }

  if (status !== undefined && !SCHEDULE_STATUSES.has(status)) {
    errors.push("Trạng thái ca phải là sẵn sàng, tạm ngưng hoặc nghỉ");
  }

  return errors;
}

const create = validate((req) => validateScheduleBody(req.body, { partial: false }));

const repeat = validate((req) => {
  const errors = [];
  const { staffId, startTime, endTime, status, from, to, weekdays } = req.body || {};

  if (!isUuid(staffId)) errors.push("Mã nhân viên không hợp lệ");
  if (!isValidTime(startTime)) errors.push("Giờ bắt đầu không hợp lệ");
  if (!isValidTime(endTime)) errors.push("Giờ kết thúc không hợp lệ");
  if (isValidTime(startTime) && isValidTime(endTime) && toMinutes(startTime) >= toMinutes(endTime)) {
    errors.push("Giờ bắt đầu phải trước giờ kết thúc");
  }
  if (!isValidDate(from)) errors.push("Ngày bắt đầu phải theo dạng năm-tháng-ngày");
  if (!isValidDate(to)) errors.push("Ngày kết thúc phải theo dạng năm-tháng-ngày");
  if (status !== undefined && !SCHEDULE_STATUSES.has(status)) {
    errors.push("Trạng thái ca phải là sẵn sàng, tạm ngưng hoặc nghỉ");
  }
  if (!Array.isArray(weekdays) || weekdays.length === 0) {
    errors.push("Hãy chọn ít nhất một thứ trong tuần.");
  } else if (weekdays.some((day) => !Number.isInteger(Number(day)) || Number(day) < 0 || Number(day) > 6)) {
    errors.push("Thứ trong tuần không hợp lệ.");
  }

  return errors;
});

const update = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã lịch làm việc không hợp lệ");
  }

  errors.push(...validateScheduleBody(req.body, { partial: true }));

  const { staffId, date, startTime, endTime, status } = req.body || {};
  if (
    staffId === undefined &&
    date === undefined &&
    startTime === undefined &&
    endTime === undefined &&
    status === undefined
  ) {
    errors.push("Vui lòng nhập ít nhất một thông tin");
  }

  return errors;
});

const idParam = validate((req) => {
  if (!isUuid(req.params.id)) {
    return ["Mã lịch làm việc không hợp lệ"];
  }
  return [];
});

const staffIdParam = validate((req) => {
  if (!isUuid(req.params.id)) {
    return ["Mã nhân viên không hợp lệ"];
  }
  return [];
});

const status = validate((req) => {
  const errors = [];
  if (!isUuid(req.params.id)) {
    errors.push("Mã lịch làm việc không hợp lệ");
  }
  if (!SCHEDULE_STATUSES.has(req.body?.status)) {
    errors.push("Trạng thái ca phải là sẵn sàng, tạm ngưng hoặc nghỉ");
  }
  return errors;
});

const listQuery = validate((req) => {
  const errors = [];
  const { staffId, date, from, to, status: statusQuery } = req.query || {};

  if (staffId !== undefined && !isUuid(staffId)) {
    errors.push("Mã nhân viên không hợp lệ");
  }
  if (date !== undefined && !isValidDate(date)) {
    errors.push("Ngày phải theo dạng năm-tháng-ngày");
  }
  if (from !== undefined && !isValidDate(from)) {
    errors.push("Ngày bắt đầu phải theo dạng năm-tháng-ngày");
  }
  if (to !== undefined && !isValidDate(to)) {
    errors.push("Ngày kết thúc phải theo dạng năm-tháng-ngày");
  }
  if (
    statusQuery !== undefined &&
    statusQuery !== "ALL" &&
    !SCHEDULE_STATUSES.has(statusQuery)
  ) {
    errors.push("Bộ lọc trạng thái không hợp lệ");
  }

  return errors;
});

module.exports = {
  create,
  repeat,
  update,
  idParam,
  staffIdParam,
  status,
  listQuery,
  isValidTime,
  isValidDate,
  toMinutes,
  SCHEDULE_STATUSES,
};
