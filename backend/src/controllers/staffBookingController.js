const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const bookingService = require("../services/bookingService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await bookingService.listStaffBookings(
    req.query,
    req.user.userId
  );
  return success(res, "Đã tải danh sách lịch hẹn", items, 200, { pagination });
});

const pendingCount = asyncHandler(async (req, res) => {
  const count = await bookingService.countPendingStaffBookings(req.user.userId);
  return success(res, "Đã tải số lịch đang chờ", { count });
});

const getById = asyncHandler(async (req, res) => {
  const data = await bookingService.getStaffBookingById(req.params.id, req.user.userId);
  return success(res, "Đã tải lịch hẹn", data);
});

const confirm = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "confirm"
  );
  return success(res, "Đã xác nhận lịch hẹn", data);
});

const reject = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "reject",
    req.body || {}
  );
  return success(res, "Đã từ chối lịch hẹn", data);
});

const cancel = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "cancel",
    req.body || {}
  );
  return success(res, "Đã hủy lịch hẹn", data);
});

const start = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "start"
  );
  return success(res, "Đã bắt đầu lịch hẹn", data);
});

const complete = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "complete"
  );
  return success(res, "Đã hoàn thành lịch hẹn", data);
});

const noShow = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "noShow"
  );
  return success(res, "Đã ghi nhận khách không đến", data);
});

module.exports = {
  list,
  pendingCount,
  getById,
  confirm,
  reject,
  cancel,
  start,
  complete,
  noShow,
};
