const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const bookingService = require("../services/bookingService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await bookingService.listAdminBookings(req.query);
  return success(res, "Đã tải danh sách lịch hẹn", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await bookingService.getAdminBookingById(req.params.id);
  return success(res, "Đã tải lịch hẹn", data);
});

const pendingCount = asyncHandler(async (req, res) => {
  const count = await bookingService.countPendingAdminBookings();
  return success(res, "Đã tải số lịch đang chờ", { count });
});

const cancel = asyncHandler(async (req, res) => {
  const data = await bookingService.cancelAdminBooking(req.params.id, req.user.userId, req.body || {});
  return success(res, "Đã hủy lịch hẹn", data);
});

module.exports = {
  list,
  getById,
  pendingCount,
  cancel,
};
