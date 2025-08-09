/** Users User Router.
*
* @namespace Modules.Users.User.Router
*/

var express = require("express");
var router = express.Router();
router.use(express.json());

var logger = require("../../../../includes/logger");
var validations = require("./validations");
var middleware = require("./middleware");
var controller = require("./controller");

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

module.exports = router;

