const asyncHandler = require("../utils/asyncHandler");
const { success } = require("../utils/apiResponse");
const couponService = require("../services/couponService");

const create = asyncHandler(async (req, res) => {
  const data = await couponService.createCouponAndAssign(req.body, req.user);
  return success(res, "Đã tạo và cấp mã giảm giá", data, 201);
});

const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await couponService.listCoupons(req.query);
  return success(res, "Đã tải danh sách mã giảm giá", items, 200, { pagination });
});

const getById = asyncHandler(async (req, res) => {
  const data = await couponService.getCouponById(req.params.id);
  return success(res, "Đã tải mã giảm giá", data);
});

const update = asyncHandler(async (req, res) => {
  const data = await couponService.updateCoupon(req.params.id, req.body, req.user);
  return success(res, "Đã cập nhật mã giảm giá", data);
});

const patchStatus = asyncHandler(async (req, res) => {
  const data = await couponService.patchCouponStatus(req.params.id, req.body.status, req.user);
  return success(res, "Đã cập nhật trạng thái mã giảm giá", data);
});

const listCustomers = asyncHandler(async (req, res) => {
  const { items, pagination } = await couponService.listCouponCustomers(req.params.id, req.query);
  return success(res, "Đã tải danh sách người nhận mã", items, 200, { pagination });
});

const retryEmails = asyncHandler(async (req, res) => {
  const data = await couponService.retryFailedEmails(req.params.id);
  return success(res, "Đã gửi lại email", data);
});

const searchCustomers = asyncHandler(async (req, res) => {
  const data = await couponService.searchCustomers(req.query);
  return success(res, "Đã tải danh sách khách hàng", data);
});

const publicList = asyncHandler(async (req, res) => {
  const data = await couponService.listPublicPromotions();
  return success(res, "Đã tải chương trình khuyến mãi", data);
});

const myCoupons = asyncHandler(async (req, res) => {
  const data = await couponService.listMyCoupons(req.user.userId);
  return success(res, "Đã tải mã giảm giá của bạn", data);
});

const available = asyncHandler(async (req, res) => {
  const data = await couponService.getAvailableCouponsForBooking(
    req.user.userId,
    req.query.serviceId
  );
  return success(res, "Đã tải mã giảm giá có thể dùng", data);
});

const apply = asyncHandler(async (req, res) => {
  const data = await couponService.applyCoupon(req.user.userId, req.body);
  return success(res, "Đã áp dụng mã giảm giá", data);
});

module.exports = {
  create,
  list,
  getById,
  update,
  patchStatus,
  listCustomers,
  retryEmails,
  searchCustomers,
  myCoupons,
  available,
  apply,
  publicList,
};