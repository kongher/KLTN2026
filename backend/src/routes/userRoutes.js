const express = require("express");
const userController = require("../controllers/userController");
const userValidator = require("../validators/userValidator");
const authenticate = require("../middlewares/authenticate");

const router = express.Router();

router.put(
  "/profile",
  authenticate,
  userValidator.updateProfile,
  userController.updateProfile
);
router.get("/profile/email-change", authenticate, userController.getMyEmailChange);
router.post(
  "/profile/email-change",
  authenticate,
  userValidator.emailChange,
  userController.requestMyEmailChange
);
router.post(
  "/profile/email-change/verify",
  authenticate,
  userValidator.verifyEmailChange,
  userController.verifyMyEmailChange
);
router.post("/profile/email-change/resend", authenticate, userController.resendMyEmailChange);

module.exports = router;
