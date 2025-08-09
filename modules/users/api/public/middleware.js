/** Middleware Handlers for Public API for Users module.
*
* @namespace Modules.Users.Public.Middleware
*/

const passport = require("passport");

var middleware = {};
var locale = require("../../../../includes/locale");
var logger = require("../../../../includes/logger");
var ctrl = require("./controller");
var path = require("path");
var fs = require("fs");
var config = JSON.parse(fs.readFileSync(process.cwd() + "/config.json"));

const core = require("../../../../includes/core");

/** Middleware for Login API.
* @name login
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.login = function(req, res, next) {
	logger("info", "Users.Public.Middleware", "login", "Running Middleware for Login.");
	var authArray=["local"];

	//Get refrence from https://stackoverflow.com/questions/20745296/passport-js-with-multiple-authentication-providers
	// support for muliple authenticate methods

	//passport Authenticate callback function requires 3 argument
	// 1st - error
	// 2nd info - boolean which returns false when authenticate fails to validate user and true if get success.
	// 3rd user - error message in case for failure / Json response in case for success
	passport.authenticate(authArray, function(err, isUserValidated, user) {
		if (isUserValidated === false && err === null) {
			logger("info", "Users.Public.Middleware", "login", "Error received", user);
			var errResp = user.find(serie => serie.errorMessage);
			return res.doError(400, errResp.errorMessage);
		}if(err){
			logger("info", "Users.Public.Middleware", "login", "Error received ", err);
			return res.doError(400, err);
		}

		// Doing Login explicitly as Passport won't login the User automatically when passing a Custom Callback
		// Read more here: https://stackoverflow.com/a/41601714/3565756
		return req.login(user, function(error) {
			if (error) {
				return res.doError(400, error);
			}
			return res.doSuccess(200, user);
		});

	})(req, res, next);
};

/** Middleware for Logout API.
* @name logout
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/

middleware.logout = function(req, res){
	logger("info", "Users.Public.Middleware", "logout", "Running Middleware for Logout.");
	const user = req.user.toObject();
	req.logout(function(err){
		if(err){
			return res.doError(400, err);
		}
		return res.doSuccess();
	});
};

module.exports = middleware;