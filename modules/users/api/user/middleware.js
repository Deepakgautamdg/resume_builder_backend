const logger = require("../../../../includes/logger");
const roleDb = require("../../../acl/models/role");
const locale = require("../../../../includes/locale");
const usersDb = require("../../models/user.js");
const ctrl = require("./controller");
const util = require("../../../../includes/util")

const middleware = {}; 

/**
 * Middleware for fetching Current Logged In User's details along with Roles.
 * @name current
 * @memberof Modules.Users.User.Middleware
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */

middleware.current = async function (req, res, next) {
	logger("info", "Users.User.Middleware", "current", "Running Middleware for User Roles.");
	req.user.password = undefined;
	req.user.password_salt = undefined;

	try {
		// Query the database to find roles assigned to the logged-in user
		var userRoles = await roleDb.find({ users: req.user.id, deleted: false, status:true }, "name permissions").exec();
	} catch (err) {
		logger("error", "Users.User.Middleware", "getUserRoles", "Error while fetching user roles.", err);
		return res.doError(500, locale.app.INTERNAL_SERVER_ERROR);
	}

	// IMPORTANT: We must call .toObject() on Mongo record before making an Object
	// otherwise it adds unnecessary Mongoose Object properties into it.
	// Thanks to: https://stackoverflow.com/a/7503523
	return res.doSuccess(200, Object.assign({ roles: userRoles }, req.user.toObject()));
};

module.exports = middleware;


