const express = require("express");
const customerController = require("../controllers/customerController");
const customerValidator = require("../validators/customerValidator");
const authenticate = require("../middlewares/authenticate");
const authorizeRole = require("../middlewares/authorizeRole");

const router = express.Router();

router.get(
  "/",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.listQuery,
  customerController.list
);

router.post(
  "/",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.create,
  customerController.create
);

router.get(
  "/:id",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.idParam,
  customerController.getById
);

router.put(
  "/:id",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.update,
  customerController.update
);

router.post(
  "/:id/email-change",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.emailChange,
  customerController.requestEmailChange
);

router.patch(
  "/:id/status",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.accountLock,
  customerController.changeLock
);

router.delete(
  "/:id",
  authenticate,
  authorizeRole("ADMIN"),
  customerValidator.idParam,
  customerController.remove
);

module.exports = router;