const express = require("express");
const paymentController = require("../controllers/paymentController");
const statsController = require("../controllers/statsController");
const paymentValidator = require("../validators/paymentValidator");
const authenticate = require("../middlewares/authenticate");
const authorizeRole = require("../middlewares/authorizeRole");

const router = express.Router();

router.use(authenticate);

router.get(
  "/booking/:bookingId",
  authorizeRole("CUSTOMER", "STAFF", "ADMIN"),
  paymentValidator.bookingIdParam,
  paymentController.getByBooking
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
  "/summary",
  authorizeRole("ADMIN"),
  paymentValidator.listQuery,
  statsController.adminSummary
);
router.get(
  "/export",
  authorizeRole("ADMIN"),
  paymentValidator.listQuery,
  statsController.exportReport
);
router.get(
  "/",
  authorizeRole("ADMIN"),
  paymentValidator.listQuery,
  paymentController.listAdmin
);

module.exports = router;
