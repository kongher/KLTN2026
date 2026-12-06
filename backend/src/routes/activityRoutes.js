const express = require("express");
const activityController = require("../controllers/activityController");
const authenticate = require("../middlewares/authenticate");
const authorizeRole = require("../middlewares/authorizeRole");

const router = express.Router();

router.use(authenticate, authorizeRole("ADMIN"));

router.get("/", activityController.list);
router.get("/services/:id", activityController.serviceDetail);
router.get("/services", activityController.services);
router.get("/customers", activityController.customers);

module.exports = router;
