/** Users Public Router.
*
* @namespace Modules.Users.Public.Router
*/

const express = require("express");
const router = express.Router();
router.use(express.json());
const core = require("../../../../includes/core");
const acl = core.getModule("acl");
const logger = require("../../../../includes/logger");
const validations = require("./validations");
const middleware = require("./middleware");

// Protect this Router where either type 1 user can access OR request via suitecrm 
router.use(core.isAdminOrCRM);

// // Protect this Router with Auth (only allow Logged In use to call this API)
// router.use(core.doAuthenticate);


// Request Logging
router.use(function (req, res, next) {
	logger("info", "Users.Public", "Router", "Request Received: " + req.originalUrl);
	logger("debug", "Users.Public", "Router", "Request Received: " + req.originalUrl, req.body);
	return next();
});



module.exports = router;
