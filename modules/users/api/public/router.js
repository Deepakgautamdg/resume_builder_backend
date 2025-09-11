/** Users Public Router.
*
* @namespace Modules.Users.Public.Router
*/

const express = require("express");
const router = express.Router();
router.use(express.json());
// router.use(express.urlencoded({extended: true}))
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


/** Registration
* @name register
* @memberof Modules.Users.Public.Router
*/
router.post("/register", validations.register, middleware.register);

/** Forgot Password
 * @name forgotPassword
 * @memberof Modules.Users.Public.Router
 */
router.post("/forgotPassword", validations.forgotPassword, middleware.forgotPassword);

// Reset Password
router.post("/resetPassword", validations.resetPassword, middleware.resetPassword);

//Change passsword
router.patch("/changePassword", validations.changePassword, middleware.changePassword);

// handles EmailVerification/SecondaryWebsiteVerification also
router.post("/emailVerification", validations.emailVerification, middleware.emailVerification);

router.get("/emailConfirmation", validations.emailConfirmation, middleware.emailConfirmation);



router.post("/contactUs", validations.contactUs, middleware.contactUs);


module.exports = router;
