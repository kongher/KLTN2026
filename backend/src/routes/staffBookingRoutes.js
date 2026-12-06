const express = require("express");
const staffBookingController = require("../controllers/staffBookingController");
const bookingValidator = require("../validators/bookingValidator");
const authenticate = require("../middlewares/authenticate");
const authorizeRole = require("../middlewares/authorizeRole");

const router = express.Router();

router.use(authenticate, authorizeRole("STAFF"));

router.get("/pending-count", staffBookingController.pendingCount);
router.get("/", bookingValidator.listQuery, staffBookingController.list);
router.patch("/:id/confirm", bookingValidator.idParam, staffBookingController.confirm);
router.patch(
  "/:id/reject",
  bookingValidator.idParam,
  bookingValidator.rejectReasonRequired,
  staffBookingController.reject
);
router.patch(
  "/:id/cancel",
  bookingValidator.idParam,
  bookingValidator.cancelReasonRequired,
  staffBookingController.cancel
);
router.patch("/:id/start", bookingValidator.idParam, staffBookingController.start);
router.patch("/:id/complete", bookingValidator.idParam, staffBookingController.complete);
router.patch("/:id/no-show", bookingValidator.idParam, staffBookingController.noShow);
router.get("/:id", bookingValidator.idParam, staffBookingController.getById);

module.exports = router;
