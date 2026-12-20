const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const scheduleService = require("../services/scheduleService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await scheduleService.listSchedules(req.query, {
    role: req.user.role,
    userId: req.user.userId,
  });
  return success(res, "Đã tải lịch làm việc", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await scheduleService.getScheduleById(req.params.id, {
    role: req.user.role,
    userId: req.user.userId,
  });
  return success(res, "Đã tải lịch làm việc", data);
});

const listByStaff = asyncHandler(async (req, res) => {
  const { items, pagination } = await scheduleService.listSchedulesByStaff(
    req.params.id,
    req.query,
    {
      role: req.user.role,
      userId: req.user.userId,
    }
  );
  return success(res, "Đã tải lịch làm việc", items, 200, { pagination });
});

const create = asyncHandler(async (req, res) => {
  const data = await scheduleService.createSchedule(req.body, req.user);
  return success(res, "Đã tạo lịch làm việc", data, 201);
});

const repeat = asyncHandler(async (req, res) => {
  const data = await scheduleService.createRepeatingSchedules(req.body, req.user);
  return success(res, "Đã tạo lịch lặp lại", data, 201);
});

const update = asyncHandler(async (req, res) => {
  const data = await scheduleService.updateSchedule(req.params.id, req.body, req.user);
  return success(res, "Đã cập nhật lịch làm việc", data);
});

const changeStatus = asyncHandler(async (req, res) => {
  const data = await scheduleService.changeScheduleStatus(req.params.id, req.body.status, {
    acknowledgeImpact: req.body.acknowledgeImpact === true,
    actor: req.user,
  });
  return success(res, "Đã cập nhật trạng thái ca", data);
});

const remove = asyncHandler(async (req, res) => {
  await scheduleService.deleteSchedule(req.params.id, {
    acknowledgeImpact: req.query.acknowledgeImpact === "true",
    actor: req.user,
  });
  return success(res, "Đã xóa lịch làm việc");
});

module.exports = {
  list,
  getById,
  listByStaff,
  create,
  repeat,
  update,
  changeStatus,
  remove,
};
