/** Users module.
*
* @namespace Modules.Users.Router
*/

var express = require("express");
var router = express.Router();
router.use(express.json());
const logger = require("../../includes/logger");

// Request Logging
router.use(function (req, res, next) {
	logger("info", "Users", "Router", "Request Received: " + req.originalUrl);
	logger("debug", "Users", "Router", "Request Received: " + req.originalUrl, req.body);
	return next();
});

// Public Router
// for Public Routes like Login, Forgot Password etc
var publicRouter = require("./api/public/router");
router.use("/public", publicRouter);

// User Router
// for User Routes like CurrentUser, Profile, etc
var userRouter = require("./api/user/router");
router.use("/user", userRouter);

// Admin Router
// for admin Routes like invite user etc
var adminRouter = require("./api/admin/router");
router.use("/admin", adminRouter);


module.exports = router;