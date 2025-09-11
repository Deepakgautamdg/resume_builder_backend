/** Users User Router.
*
* @namespace Modules.Users.User.Router
*/
var express = require("express");
var router = express.Router();
router.use(express.json());
var logger = require("../../../../includes/logger");
const validations = require("./validations");
var middleware = require("./middleware");
var core=require("../../../../includes/core");
const acl = core.getModule("acl");

// // Protect this Router with Auth (only allow Logged In use to call this API)
router.use(core.doAuthenticate);

// Request Logging
router.use(function (req, res, next) {
	logger("info", "Users.User", "Router", "Request Received: " + req.originalUrl);
	logger("debug", "Users.User", "Router", "Request Received: " + req.originalUrl, req.body);
	return next();
});

/** Get Current Logged-in User details
* <p>
* <pre>
* GET: /users/user/current
* Content-Type: application/json
* </pre>
* </p>
* @name current
* @memberof Modules.Users.User.Router
*/
router.get("/current", middleware.current);

/** Logout
* @name logout
* @memberof Modules.Users.Public.Router
*/
router.get("/logout", middleware.logout);




module.exports = router;

