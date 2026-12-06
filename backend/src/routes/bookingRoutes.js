const express = require("express");
const bookingController = require("../controllers/bookingController");
const bookingValidator = require("../validators/bookingValidator");
const authenticate = require("../middlewares/authenticate");
const optionalAuthenticate = require("../middlewares/optionalAuthenticate");
const authorizeRole = require("../middlewares/authorizeRole");

const router = express.Router();

router.get(
  "/available-staff",
  optionalAuthenticate,
  bookingValidator.availableStaffQuery,
  bookingController.availableStaff
);

router.get(
  "/available-slots",
  optionalAuthenticate,
  bookingValidator.availableSlotsQuery,
  bookingController.availableSlots
);

router.use(authenticate);

router.get(
  "/",
  authorizeRole("CUSTOMER"),
  bookingValidator.listQuery,
  bookingController.list
);

router.post(
  "/",
  authorizeRole("CUSTOMER"),
  bookingValidator.create,
  bookingController.create
);

router.get(
  "/:id",
  authorizeRole("CUSTOMER"),
  bookingValidator.idParam,
  bookingController.getById
);

router.patch(
  "/:id/cancel",
  authorizeRole("CUSTOMER"),
  bookingValidator.idParam,
  bookingValidator.cancelReasonOptional,
  bookingController.cancel
);

module.exports = router;
