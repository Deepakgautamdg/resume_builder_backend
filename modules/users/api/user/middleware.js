const logger = require("../../../../includes/logger");
var locale = require("../../../../includes/locale");
var ctrl = require("./controller");
const usersDb = require("../../models/user");
const async = require("async");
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

	// IMPORTANT: We must call .toObject() on Mongo record before making an Object
	// otherwise it adds unnecessary Mongoose Object properties into it.
	// Thanks to: https://stackoverflow.com/a/7503523
	return res.doSuccess(200, req.user.toObject());
};

/** Middleware for Logout API.
* @name logout
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.logout = function (req, res) {
	logger("info", "Users.Public.Middleware", "logout", "Running Middleware for Logout.");
	req.logout(function (err) {
		if (err) {
			return res.doError(400, err);
		}
		return res.doSuccess();
	});
};


/** Middleware for Edit Profile API.
* @name editProfile
* @memberof Modules.Users.User.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.editProfile = function (req, res) {
	logger("info", "Users.User.Middleware", "editProfile", "Running Middleware for editPRofile.");
	var userData = Object.assign({}, req.body, { _id: req.user._id });
	return ctrl.editProfile(userData, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};

module.exports = middleware;


