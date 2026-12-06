const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const bookingService = require("../services/bookingService");

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await bookingService.listStaffBookings(
    req.query,
    req.user.userId
  );
  return success(res, "Staff bookings fetched", items, 200, { pagination });
});

const pendingCount = asyncHandler(async (req, res) => {
  const count = await bookingService.countPendingStaffBookings(req.user.userId);
  return success(res, "Pending bookings count", { count });
});

const getById = asyncHandler(async (req, res) => {
  const data = await bookingService.getStaffBookingById(req.params.id, req.user.userId);
  return success(res, "Staff booking fetched", data);
});

const confirm = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "confirm"
  );
  return success(res, "Booking confirmed", data);
});

const reject = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "reject",
    req.body || {}
  );
  return success(res, "Booking rejected", data);
});

const cancel = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "cancel",
    req.body || {}
  );
  return success(res, "Booking cancelled", data);
});

const start = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "start"
  );
  return success(res, "Booking started", data);
});

const complete = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "complete"
  );
  return success(res, "Booking completed", data);
});

const noShow = asyncHandler(async (req, res) => {
  const data = await bookingService.transitionStaffBooking(
    req.params.id,
    req.user.userId,
    "noShow"
  );
  return success(res, "Booking marked as no-show", data);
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
