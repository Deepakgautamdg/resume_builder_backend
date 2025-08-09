/** Users Public Router.
*
* @namespace Modules.Users.Public.Router
*/

const express = require("express");
const router = express.Router();
router.use(express.json());

const logger = require("../../../../includes/logger");
const validations = require("./validations");
const middleware = require("./middleware");

// Request Logging
router.use(function (req, res, next) {
	logger("info", "Users.Public", "Router", "Request Received: " + req.originalUrl);
	logger("debug", "Users.Public", "Router", "Request Received: " + req.originalUrl, req.body);
	return next();
});

/** Login
* <p>
* <pre>
* POST: /users/public/login
* Content-Type: application/json
* Body:
* {
*	"username": "email_or_mobile",
*	"password": "your_password"
* }
* </pre>
* </p>
* @name login
* @memberof Modules.Users.Public.Router
*/
router.post("/login", validations.login, middleware.login);

/** Logout
* @name logout
* @memberof Modules.Users.Public.Router
*/
router.get("/logout", middleware.logout);

// Forget Password
//router.post("/forgetPassword", validations.forgetPassword, middleware.forgetPassword);

// Reset Password
//router.post("/resetPassword", validations.resetPassword, middleware.resetPassword);

module.exports = router;