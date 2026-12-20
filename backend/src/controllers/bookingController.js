const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const bookingService = require("../services/bookingService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await bookingService.listBookings(req.query, {
    role: req.user.role,
    userId: req.user.userId,
  });
  return success(res, "Đã tải danh sách lịch hẹn", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await bookingService.getBookingById(req.params.id, {
    role: req.user.role,
    userId: req.user.userId,
  });
  return success(res, "Đã tải lịch hẹn", data);
});

const create = asyncHandler(async (req, res) => {
  const data = await bookingService.createBooking(req.user.userId, req.body);
  return success(res, "Đã tạo lịch hẹn", data, 201);
});

const cancel = asyncHandler(async (req, res) => {
  const data = await bookingService.cancelBooking(req.params.id, req.user.userId, req.body || {});
  return success(res, "Đã hủy lịch hẹn", data);
});

const availableStaff = asyncHandler(async (req, res) => {
  const data = await bookingService.getAvailableStaff(req.query);
  const canSeeContact = req.user?.role === "CUSTOMER" || req.user?.role === "ADMIN";
  const payload = canSeeContact
    ? data
    : data.map(({ email, phone, ...staff }) => staff);
  return success(res, "Đã tải danh sách nhân viên", payload);
});

const availableSlots = asyncHandler(async (req, res) => {
  const data = await bookingService.getAvailableSlots(req.query);
  return success(res, "Đã tải khung giờ trống", data);
});

module.exports = {
  list,
  getById,
  create,
  cancel,
  availableStaff,
  availableSlots,
};
