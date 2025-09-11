/** ACL module.
*
* @namespace Modules.ACL.Router
*/

var express = require("express");
var router = express.Router();
router.use(express.json());

const core = require("../../includes/core");
// Const locale = require("../../includes/locale");
const logger = require("../../includes/logger");
const validations = require("./validations");
const middleware = require("./middleware");

// Protect this Router with Auth (only allow Logged In use to call this API)
router.use(core.doAuthenticate);

// Request Logging
router.use(function (req, res, next) {
	logger("info", "ACL", "Router", "Request Received: " + req.originalUrl);
	logger("debug", "ACL", "Router", "Request Received: " + req.originalUrl, req.body);
	return next();
});

/** Add Role in ACL.
* @name addRole
* @memberof Modules.ACL.Router
* @example
* POST: /acl/addRole
* Content-Type: application/json
* Body: 
* {
*	"name": "<Role Name>",
*	"users": ["<Mongo ID of User>"],
*	"permissions": []
* }
*/
router.post("/addPermission/:id", core.doAuthenticateAdmin, validations.addPermission, middleware.addPermission);


/** Update Role in ACL.
* @name updateRole
* @memberof Modules.ACL.Router
* @example
* PUT: /acl/updateRole/652e7fa72359177b2e989e3a
* Content-Type: application/json
* Body: 
* {     
*	  "name": "Update Role By Aamna",
*     "permissions": [ ]
*    }
*/
router.post("/updatePermission/:id", core.doAuthenticateAdmin, validations.addPermission, middleware.addPermission);

/** Delete a Role 
* @name deleteRole
* @memberof Modules.ACL.Router
* @example
* DELETE: /acl/role/652e7fa72359177b2e989e3a
*/
router.delete("/deletePermission/:id", core.doAuthenticateAdmin, validations.deletePermission, middleware.deletePermission);


module.exports = router;