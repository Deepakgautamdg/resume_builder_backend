/** Middleware Handlers for ACL module API.
*
* @namespace Modules.ACL.Middleware
*/

var middleware = {};
var logger = require("../../includes/logger");
var ctrl = require("./controller");

/** Middleware for addPermission API.
* @name addPermission
* @memberof Modules.ACL.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.addPermission = function(req, res) {
	logger("info", "ACL.Middleware", "addPermission", "Running Middleware for addPermission.");

	// Attach User ID
	var permissionData = Object.assign({userId:req.params.id}, req.body);

	// Code for Middleware
	return ctrl.addPermission(permissionData, function(err, data){
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};


/** Middleware for deletePermission API.
* @name deletePermission
* @memberof Modules.ACL.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.deletePermission = function(req, res) {
	logger("info", "ACL.Middleware", "deletePermission", "Running Middleware for delete Permission.");

	return ctrl.deletePermission(req.params.id, function(err){
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200);
		}
	});
};

module.exports = middleware;