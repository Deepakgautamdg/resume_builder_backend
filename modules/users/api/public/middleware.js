/** Middleware Handlers for Public API for Users module.
*
* @namespace Modules.Users.Public.Middleware
*/

const passport = require("passport");

var middleware = {};
var logger = require("../../../../includes/logger");
var ctrl = require("./controller");
var invitedDb = require("../../models/invite");
const util = require("../../../../includes/util");
var fs = require("fs");
var config = JSON.parse(fs.readFileSync(process.cwd() + "/config.json"));
const CRM = require("../../../../includes/suitecrm_rest");
const crm_config = {
	url: config.app.suite_crm.url,
	username: config.app.suite_crm.username,
	password: config.app.suite_crm.password
};
const crm = CRM(crm_config); //Creating instance of CRM


/** Middleware for Login API.
* @name login
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.login = function (req, res, next) {
	logger("info", "Users.Public.Middleware", "login", "Running Middleware for Login.");
	var authArray = ["local"];

	//Get refrence from https://stackoverflow.com/questions/20745296/passport-js-with-multiple-authentication-providers
	// support for muliple authenticate methods

	//passport Authenticate callback function requires 3 argument
	// 1st - error
	// 2nd info - boolean which returns false when authenticate fails to validate user and true if get success.
	// 3rd user - error message in case for failure / Json response in case for success
	passport.authenticate(authArray, function (err, isUserValidated, user) {
		if (isUserValidated === false && err === null) {
			logger("info", "Users.Public.Middleware", "login", "Error received", user);
			var errResp = user.find(serie => serie.errorMessage);
			return res.doError(400, errResp.errorMessage);
		} if (err) {
			logger("info", "Users.Public.Middleware", "login", "Error received ", err);
			return res.doError(400, err);
		}

		// Doing Login explicitly as Passport won't login the User automatically when passing a Custom Callback
		// Read more here: https://stackoverflow.com/a/41601714/3565756
		return req.login(user, function (error) {
			if (error) {
				return res.doError(400, error);
			}
			return res.doSuccess(200, user);
		});

	})(req, res, next);
};

/** Middleware for Registration of a user.
* @name register
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.register = async function (req, res) {
	logger("info", "Users.Public.Middleware", "register", "Running Middleware for Registration.");
	try {
		var domain_match = true;
		var invitedData = null;
		var userData = null;
		

		// Normal Registration
		if(req.body?.website){
			let website = req.body?.website?.trim().toLowerCase();

			website = website.replace(/^(https?:\/\/)?(www\.)?/, ""); // Remove protocol (http:// or https://) and "www."
			website = website.replace(/\/+$/, ""); // Remove any trailing slashes

			req.body.website = website;
			// If (!req.body.mobile) {
			//     logger("info", "Users.Public.Validations", "register", "Mobile is missing.");
			//     return res.doError(400, locale.app.API_INVALID_PARAMETER, "moblile");
			// }
			req.body.username = req.body.username.toLowerCase(); // change to lowercase
			const emailDomainMatches = util.isEmailDomainValid(req.body.username, req.body.website);
			if (emailDomainMatches == false) {
				logger("info", "Users.Public.Middleware", "register", "Entered email domain does not match with website domain.");
				// return res.doError(400, "Invalid email domain or website domain");
				domain_match = false
			}


			userData = Object.assign({domain_match}, req.body);
		}

		// InvitedUser Registration
		if (req.query.id && typeof req.query.id === "string" && req.query.id.trim() !== "") {
			// Await the result of the asynchronous find operation
			invitedData = await invitedDb.findById(req.query.id);
			userData = Object.assign({}, req.body, invitedData);

		}
		// Pass the userData and invitedData to the controller's register method
		ctrl.register(userData, function (err, data) {
			if (err) {
				return res.doError(400, err);
			} else {
				return res.doSuccess(200, data);
			}
		});
	} catch (error) {
		logger("error", "Users.Public.Middleware", "register", "Error in registration: " + error);
		return res.doError(500, "Internal Server Error");
	}
};




/** Middleware for Forgot Password API.
* @name forgotPassword
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.forgotPassword = function (req, res) {
	logger("info", "Users.Public.Middleware", "forgotPassword", "Running Middleware for Forgot Password.");
	return ctrl.forgotPassword(req.userDetail, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};

/** Middleware for Reset Password API.
* @name resetPassword
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/

middleware.resetPassword = function (req, res) {
	logger("info", "Users.Public.Middleware", "resetPassword", "Running Middleware for reset password.");
	var userData = Object.assign(req.userDetail, req.body);
	return ctrl.resetPassword(userData, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};


/** Middleware for Change password API.
* @name changePassword
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.changePassword = function (req, res) {
	logger("info", "Users.Public.Middleware", "changePassword", "Running Middleware for changePassword.");
	var userData = Object.assign({}, req.body, { _id: req.user._id });
	return ctrl.changePassword(userData, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};

/** Middleware for Email Verification API.
* @name emailVerification
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/
middleware.emailVerification = async function (req, res) {
	logger("info", "Users.Public.Middleware", "emailVerification", "Running Middleware for Email Verification.");

	const userData = {
		...req.userDetail?.toObject?.(),
		...(req.body.secondaryWebsite && { secondaryWebsite: req.body.secondaryWebsite }),
		...(req.body._id && { _id: req.body._id })
	};

	if (userData.secondaryWebsite) {
		const linkNameToFieldsArray = [
			{
				name: "hd_customer_hd_websites",
				value: ["id", "name", "user_email", "website"]
			}
		];

		try {
			const fetchedResult = await new Promise((resolve, reject) => {
				crm.get_entry("HD_websites", userData._id, [], linkNameToFieldsArray, (err, result) => {
					if (err) {
						return reject(err);
					}
					if (result && result.entry_list && result.entry_list.length > 0) {
						resolve(result);
					} else {
						reject(new Error("No record found for the provided ID"));
					}
				});
			});

			const entry = fetchedResult.entry_list[0];
			const email = entry?.name_value_list?.createdby_email?.value;
			if (email) {
				userData.email = email; 
			}

		} catch (error) {
			return res.doError(400, error.message);
		}
	}

	return ctrl.emailVerification(userData, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};


/** Middleware for Email Confirmation API.
* @name emailConfirmation
* @memberof Modules.Users.Public.Middleware
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
* @param {Object} next - The next function to invoke the next middleware in the stack.
*/

middleware.emailConfirmation = function (req, res) {
	logger("info", "Users.Public.Middleware", "emailConfirmation", "Running Middleware for Email Confirmation.");
	// Var userData = Object.assign(req.userDetail, req.body);
	var userData = {
		_id: req.userDetail ? req.userDetail._id : req.query._id, // Fallback to req.body if userDetail doesn't have it
		token: req.query.token // Ensure the token is from req.body
	};
	return ctrl.emailConfirmation(userData, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};



middleware.contactUs = function (req, res) {
	logger("info", "Users.Public.Middleware", "contact us", "Running Middleware for contact us.");
	var contactUsData = req.body;
	return ctrl.contactUs(contactUsData, function (err, data) {
		if (err) {
			return res.doError(400, err);
		} else {
			return res.doSuccess(200, data);
		}
	});
};


module.exports = middleware;