/** Validations for Users module Public API.
*
* @namespace Modules.Users.Validations
*/

var validations = {};
// Var config = require("../../../../config");
var locale = require("../../../../includes/locale");
var logger = require("../../../../includes/logger");
var usersDb = require("../../models/user");
var async = require("async");
var validator = require("validator");

/** Validations for Login API.
* @name login
* @memberof Modules.Users.Public.Validations
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
validations.login = function(req, res, next) {
	logger("info", "Users.Public.Validations", "login", "Validating Login request");

	if (!req.body.username) {
		logger("info", "Users.Public.Validations", "login", "Username is missing.");
		return res.doError(400, locale.app.API_INVALID_PARAMETER, "username");
	}
	if (!req.body.password) {
		logger("info", "Users.Public.Validations", "login", "Password is missing.");
		return res.doError(400, locale.app.API_INVALID_PARAMETER, "password");
	}

	// No error? Call next middleware
	logger("info", "Users.Public.Validations", "login", "No Errors in Login request.");
	return next();
};

/** Validations for Forget Password API.
* @name forgetPassword
* @memberof Modules.Users.Public.Validations
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
validations.forgetPassword = function(req, res, next) {
	logger("info", "Users.Public.Validations", "forgetPassword", "Validating Forget Password request");

	if (!validator.isEmail(req.body.username)) {
		logger("info", "Users.Public.Validations", "forgetPassword", "Invalid Username Supplied");
		return next("Invalid Username Supplied");
	}
	// DB based Validations
	async.waterfall([
		// Check if email is present or not
		function(callback){
			logger("info", "Users.Public.Validations", "forgetPassword", "Searching for record on the basis of email");
			return usersDb.findOne({ email: req.body.username}).then(function(existingUser){
				if (!existingUser) {
					logger("info", "Users.Public.Validations", "forgetPassword", "No record found on the basis of email provided "+ req.body.username);
					return callback(locale.auth.USER_NOT_FOUND);
				}
				// Check if user status is active or not
				if(!existingUser.status) {
					logger("info", "Users.Public.Validations", "forgetPassword", "User is not active on the basis of email provided "+ req.body.username);
					return callback(locale.auth.INACTIVE_USER_STATUS);
				}

				return callback(null, existingUser);
			});
		}
	], function (err, result) {
		if (err) {
			return next(err);
		}
		//Get status field value from the database response and set it in request variable.
		req["userDetail"] = result;
		// No error? Call next middleware
		logger("info", "Users.Public.Validations", "forgetPassword", "No Errors in Forget Password request.");
		return next();
	});

};

/** Validations for Reset Password API.
* @name resetPassword
* @memberof Modules.Users.Public.Validations
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
validations.resetPassword = function(req, res, next) {
	logger("info", "Users.Public.Validations", "resetPassword", "Validating Reset Password request");

	if (!req.body.newPassword) {
		logger("info", "Users.Public.Validations", "resetPassword", "Password is missing.");
		return next("Password is missing ");
	}
	if (!req.query.token) {
		logger("info", "Users.Public.Validations", "resetPassword", "Token is missing");
		return next("Token is missing");
	}
	// Checking if we have a valid mongo id
	if(!validator.isMongoId(req.query.id)){
		return res.doError(400, locale.app.API_INVALID_ID);
	}

	// DB based Validations
	async.waterfall([
		// Check if id is present or not
		function(callback){
			logger("info", "Users.Public.Validations", "resetPassword", "Searching for record on the basis of id "+ req.query.id);
			return usersDb.findById(req.query.id).then(function(existingUser){
				existingUser = existingUser.toObject();
				if (!existingUser) {
					logger("info", "Users.Public.Validations", "resetPassword", "No record found on the basis of id provided "+ req.query.id);
					return callback(locale.user.RESET_PASSWORD_ERROR);
				}
				// Check if user status is active or not
				if(!existingUser.status) {
					logger("info", "Users.Public.Validations", "resetPassword", "User is not active on the basis of id provided "+ req.query.id);
					return callback(locale.user.RESET_PASSWORD_ERROR);
				}

				return callback(null, existingUser);
			});
		}
	], function (err, result) {
		if (err) {
			return next(err);
		}
		//Get status field value from the database response and set it in request variable.
		req["userDetail"] = result;
		// No error? Call next middleware
		logger("info", "Users.Public.Validations", "resetPassword", "No Errors in Reset Password.");
		return next();
	});

};
module.exports = validations;