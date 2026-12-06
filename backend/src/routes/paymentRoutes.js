const express = require("express");
const paymentController = require("../controllers/paymentController");
const paymentValidator = require("../validators/paymentValidator");
const authenticate = require("../middlewares/authenticate");
const authorizeRole = require("../middlewares/authorizeRole");

const router = express.Router();

router.get("/vnpay/return", paymentController.vnpayReturn);
router.get("/vnpay/ipn", paymentController.vnpayIpn);

router.use(authenticate);

router.post(
  "/vnpay/create",
  authorizeRole("CUSTOMER"),
  paymentValidator.createVnpay,
  paymentController.createVnpay
);

router.get(
  "/booking/:bookingId",
  authorizeRole("CUSTOMER", "STAFF", "ADMIN"),
  paymentValidator.bookingIdParam,
  paymentController.getByBooking
);

router.post(
  "/booking/:bookingId/pay-at-spa",
  authorizeRole("CUSTOMER"),
  paymentValidator.bookingIdParam,
  paymentController.confirmPayAtSpa
);

router.post(
  "/booking/:bookingId/cash",
  authorizeRole("STAFF", "ADMIN"),
  paymentValidator.bookingIdParam,
  paymentController.recordCash
);

router.post(
  "/booking/:bookingId/collect",
  authorizeRole("STAFF", "ADMIN"),
  paymentValidator.bookingIdParam,
  paymentValidator.collectPayment,
  paymentController.collect
);

router.patch(
  "/:id/adjust",
  authorizeRole("ADMIN"),
  paymentValidator.adjustPayment,
  paymentController.adjust
);

router.get(
  "/",
  authorizeRole("ADMIN"),
  paymentValidator.listQuery,
  paymentController.listAdmin
);

module.exports = router;