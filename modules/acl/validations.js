/** Validations for ACL module API.
*
* @namespace Modules.ACL.Validations
*/

var validations = {};
var aclConfig = require("./config");
var locale = require("../../includes/locale");
const logger = require("../../includes/logger");
const validator = require("validator");


/** Validations for Add Role API.
* @name addRole
* @memberof Modules.ACL.Validations
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
validations.addPermission = function(req, res, next) {
	logger("info", "ACL.Validations", "addPermission", "Validating addPermission request");

	// User ID ?
	if (!req.params.id) {
		logger("info", "ACL.Validations", "addPermission", "User ID is missing.");
		return res.doError(400, locale.acl.INVALID_USER_IDS, "missing id");
	}

	// Permissions ?
	if (!req.body.permissions || !Array.isArray(req.body.permissions) || !req.body.permissions.length) {
		logger("debug", "ACL.Validations", "addPermission", "Permissions supplied.", req.body.permissions);
		logger("info", "ACL.Validations", "addPermission", "Permissions are missing or incorrect.");
		return res.doError(400, locale.acl.PERMISSIONS_INVALID, "invalid permissions");
	}

	// Are Permissions in correct format ?
	var allowedActions = aclConfig.allowedActions;
	var allowedResources = aclConfig.allowedResources;
	var isPermissionError = false;

	req.body.permissions.forEach(function(permission) {
		if (!permission.action || !validator.isIn(permission.action, allowedActions)) {
			logger("info", "ACL.Validations", "addPermission", `Invalid action: ${permission.action}`);
			isPermissionError = true;
		}
		if (!permission.resource || !validator.isIn(permission.resource, allowedResources)) {
			logger("info", "ACL.Validations", "addPermission", `Invalid resource: ${permission.resource}`);
			isPermissionError = true;
		}
	});

	if (isPermissionError) {
		return res.doError(400, locale.acl.PERMISSIONS_INVALID, "invalid permissions format");
	}

	// If everything is fine, move to the next middleware
	next();
};

/** Validations for Delete Role API.
* @name deletePermission
* @memberof Modules.ACL.Validations
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
validations.deletePermission = function(req, res, next) {
	logger("info", "ACL.Validations", "deletePermission", "Validating deletePermission request");

	// Id?
	if (!req.params.id) {
		logger("info", "ACL.Validations", "deletePermission", "ID is missing.");
		return res.doError(400, locale.app.API_INVALID_PARAMETER, "id");
	}
	// No error? Call next middleware
	logger("info", "ACL.Validations", "deletePermission", "No Errors in deletePermission delete request.");
	return next();
};
module.exports = validations;