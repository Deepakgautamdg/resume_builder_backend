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
const util = require("../../../../includes/util");
var invitedDb = require("../../models/invite");
const auth = require("../../../../includes/auth");
/** Validations for Login API.
 * @name login
 * @memberof Modules.Users.Public.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */
validations.login = function (req, res, next) {
    logger("info", "Users.Public.Validations", "login", "Validating Login request");
    // Trim fields to remove leading/trailing spaces
	if (req.body.username) req.body.username = req.body.username.trim();
	if (req.body.password) req.body.password = req.body.password.trim();

    if (!req.body.username && !req.body.mobile) {
        logger("info", "Users.Public.Validations", "login", "Username is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "username");
    }
    if (!req.body.password) {
        logger("info", "Users.Public.Validations", "login", "Password is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "password");
    }

    if (req.body.username) {
        req.body.username = req.body.username.toLowerCase();
        if (!util.isValidEmail(req.body.username)) {
            return res.doError(400, locale.app.API_INVALID_PARAMETER, "Invalid email format.");
        }
    }
    // if (!util.isStrongPassword(req.body.password)) {
    //     return res.doError(400, "Password must be at least 6 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.");
    // }

    // No error? Call next middleware
    logger("info", "Users.Public.Validations", "login", "No Errors in Login request.");
    return next();
};

/** Validations for Signup API.
 * @name register
 * @memberof Modules.Users.Public.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */

validations.register = async function (req, res, next) {
    logger("info", "Users.Public.Validations", "register", "Validating Signup request");
    // if user is invited
    if (req.query.id && typeof req.query.id === "string" && req.query.id.trim() !== "") {

        const invitedData = await invitedDb.findById(req.query.id.trim());
        // If the id does not exist in the database, send an error response
        if (!req.query.token) {
            logger("info", "Users.Public.Validations", "register", "Token is missing");
            return next("Token is missing");
        }
        req.body.username = req.body.username.toLowerCase(); // change to lowercase

        if (!invitedData || req.body.username !== invitedData.invitedEmail) {
            return res.doError(400, "Invitation is not sent to this mail ");
        }
    } else {
        //Sanitize the url
        let website = req.body.website.trim().toLowerCase();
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
            logger("info", "Users.Public.Validations", "register", "Entered email domain does not match with website domain.");
            // return res.doError(400, "Invalid email domain or website domain");
            // domain_match = false
        }
      
        if (!req.body.mobile) {
            logger("info", "Users.Public.Validations", "register", "Mobile is missing.");
            return res.doError(400, locale.app.API_INVALID_PARAMETER, "mobile");
        }
    }

    if (!req.body.name) {
        logger("info", "Users.Public.Validations", "register", "Name is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "name");
    }

    if (req.body.name) {
    req.body.name = req.body.name.trim().replace(/\s+/g, ' ');
    }

    // Const namePattern = /^[a-zA-Z][a-zA-Z\s-]*$/;

    // if (!namePattern.test(req.body.name)) {
    //     logger("info", "Users.Public.Validations", "register", "Invalid name format.");
    //     return res.doError(400, locale.app.API_INVALID_PARAMETER, "name");
    // }   

    if (!req.body.username) {
        logger("info", "Users.Public.Validations", "register", "Email is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "email");
    }
    req.body.username = req.body.username.toLowerCase();
    if (!validator.isEmail(req.body.username)) {
        logger("info", "Users.Public.Validations", "register", "Email entered is incorrect.");
        return res.doError(400, locale.user.INVALID_EMAIL);
    }
    if (!req.body.password) {
        logger("info", "Users.Public.Validations", "register", "Password is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "password");
    }
        if (!util.isStrongPassword(req.body.password)) {
        return res.doError(400, "Password must be at least 6 characters long and contain at least one uppercase letter, one lowercase letter, one number, and one special character.");
    }

    // if (!req.body.mobile) {
	// 	logger("info", "Users.Public.Validations", "register", "Mobile is missing.");
	// 	return res.doError(400, locale.app.API_INVALID_PARAMETER, "mobile");
	// }


    async.waterfall([
        // Step 1: Check if the email already exists in the database
        function (callback) {
            usersDb.findOne({
                email: {
                    $regex: new RegExp(util.exactMatchRegex(req.body.username), "i")
                },
                deleted: false
            })
                .then(existingUser => {
                    if (existingUser) {
                        return callback(locale.user.EMAIL_ALREADY_EXISTS);
                    }
                    return callback(null);
                })
                .catch(error => {
                    logger("error", "Users.Public.Validations", "register", "Error checking for existing user.", error);
                    return callback("Error checking for existing user.");
                });
        },
		// Step 2: Check if the mobile already exists in the database
		function (callback) {
			usersDb.findOne({ mobile: req.body.mobile.e164Number, deleted: false })
				.then(existingUserMobile => {
					if (existingUserMobile) {
						return callback(locale.user.MOBILE_ALREADY_USE);
					}
					return callback(null);
				})
				.catch(error => {
					logger("error", "Users.Public.Validations", "register", "Error checking for existing mobile number.", error);
					return callback("Error checking for existing mobile number.");
				});
		}
    ], function (err) {
        if (err) {
            return next(err);
        }
        // No error? Call the next middleware
        logger("info", "Users.Public.Validations", "register", "Validated request for signing up a new user.");
        return next();
    });
};

/** Validations for Forgot Password API.
 * @name forgetPassword
 * @memberof Modules.Users.Public.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */
validations.forgotPassword = function (req, res, next) {
    logger("info", "Users.Public.Validations", "forgotPassword", "Validating Forgot Password request");

    // Trim whitespaces first
    req.body.username = req.body.username.trim().toLowerCase();
    // Then validate the email
    if (!validator.isEmail(req.body.username)) {
        logger("info", "Users.Public.Validations", "forgetPassword", "Invalid Username Supplied");
        return next("Invalid Username Supplied");
    }

    // DB based Validations
    async.waterfall([
        // Check if email is present or not
        function (callback) {
            logger("info", "Users.Public.Validations", "forgotPassword", "Searching for record on the basis of email");
            return usersDb.findOne({
                email: req.body.username
            }).then(function (existingUser) {
                if (!existingUser) {
                    logger("info", "Users.Public.Validations", "forgotPassword", "No record found on the basis of email provided " + req.body.username);
                    return callback(locale.auth.USER_NOT_FOUND);
                }
                // Check if user status is active or not
                if (!existingUser.status) {
                    logger("info", "Users.Public.Validations", "forgotPassword", "User is not active on the basis of email provided " + req.body.username);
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
        logger("info", "Users.Public.Validations", "forgotPassword", "No Errors in Forgot Password request.");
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
validations.resetPassword = function (req, res, next) {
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
    if (!validator.isMongoId(req.query.id)) {
        return res.doError(400, locale.app.API_INVALID_ID);
    }

    // DB based Validations
    async.waterfall([
        // Check if id is present or not
        function (callback) {
            logger("info", "Users.Public.Validations", "resetPassword", "Searching for record on the basis of id " + req.query.id);
            return usersDb.findById(req.query.id).then(function (existingUser) {
                existingUser = existingUser.toObject();
                if (!existingUser) {
                    logger("info", "Users.Public.Validations", "resetPassword", "No record found on the basis of id provided " + req.query.id);
                    return callback(locale.user.RESET_PASSWORD_ERROR);
                }
                // Check if user status is active or not
                if (!existingUser.status) {
                    logger("info", "Users.Public.Validations", "resetPassword", "User is not active on the basis of id provided " + req.query.id);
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

/** Validations for change Passowrd API.
 * @name changePassowrd
 * @memberof Modules.Users.Public.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */
validations.changePassword = async function (req, res, next) {

    if (!req.user.status) {
            logger("error", "Users.Public.Validations", "changePassword", "User's status is inactive, cannot change password.");
            return res.doError(400, locale.auth.INACTIVE_USER_ACTION_FORBIDDEN);
        }
    if (!req.user.emailVerificationStatus) {
            logger("error", "Users.Public.Validations", "changePassword", "User's email verificationstatus is inactive, cannot change password.");
            return res.doError(400, locale.auth.INACTIVE_USER_ACTION_FORBIDDEN);
        }

    if (!req.user.domain_match) {
            logger("error", "Users.Public.Validations", "changePassword", "User's domain match  is false, cannot change password.");
            return res.doError(400, locale.auth.INACTIVE_USER_ACTION_FORBIDDEN);
        }

    // 1. Check if oldPassword is provided
    if (!req.body.oldPassword) {
        logger("info", "Users.Public.Validations", "changePassword", "Old Password is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "oldPassword");
    }

    // 2. Check if newPassword is provided
    if (!req.body.newPassword) {
        logger("info", "Users.Public.Validations", "changePassword", "New Password is missing.");
        return res.doError(400, locale.app.API_INVALID_PARAMETER, "newPassword");
    }

    // 3. Validate new password
    const newPassword = req.body.newPassword;
    const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{6,}$/;
    if (!strongPasswordRegex.test(newPassword)) {
        logger("info", "Users.Public.Validations", "changePassword", "New password does not meet strength criteria.");
        return res.doError(400, "Password strength is weak");
    }

    // 4. Validate the old password asynchronously
    const isOldPasswordValid = await auth.isPasswordValid(req.body.oldPassword, req.user.password, req.user.password_salt);
    // If the old password is invalid, return an error immediately
    logger("info", "Users.Public.Validations", "changePassword", "Old Password is ", req.body.oldPassword, " and validation for it ", isOldPasswordValid);
    if (!isOldPasswordValid) {
        logger("info", "Users.Public.Validations", "changePassword", "Old Password is incorrect.");
        return res.doError(400, locale.auth.INVALID_PASSWORD, "Old password is incorrect.");
    }

    // 5. Ensure the new password is different from the old password
    if (req.body.oldPassword === req.body.newPassword) {
        logger("info", "Users.Public.Validations", "changePassword", "New password cannot be the same as the old password.");
        return res.doError(400, "Error updating the Password of user", "Old and new password cannot be same");
    }

    // 6. If all validations pass, proceed to the next middleware (password change logic)
    logger("info", "Users.Public.Validations", "changePassword", "Password validation passed.");
    next();
};

/** Validations for Email verification API.
 * @name emailVerification
 * @memberof Modules.Users.Public.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */
validations.emailVerification = function (req, res, next) {
    logger("info", "Users.Public.Validations", "emailVerification", "Validating Email verification request");

    if (!validator.isEmail(req.body.username)) {
        logger("info", "Users.Public.Validations", "emailVerification", "Invalid Username Supplied");
        return next("Invalid Username Supplied");
    }
    // DB based Validations
    async.waterfall([
        // Check if email is present or not
        function (callback) {
            logger("info", "Users.Public.Validations", "emailVerification", "Searching for record on the basis of email");
            return usersDb.findOne({
                email: req.body.username
            }).then(function (existingUser) {
                if (!existingUser) {
                    logger("info", "Users.Public.Validations", "emailVerification", "No record found on the basis of email provided " + req.body.username);
                    return callback(locale.auth.USER_NOT_FOUND);
                }
                // Check if user status is active or not
                if (!existingUser.status) {
                    logger("info", "Users.Public.Validations", "emailVerification", "User is not active on the basis of email provided " + req.body.username);
                    return callback(locale.auth.INACTIVE_USER_STATUS);
                }

                return callback(null, existingUser);
            }).catch(callback); // catch DB errors here
        }
    ], function (err, result) {
        if (err) {
            return next(err);
        }
        req["userDetail"] = result;
        // No error? Call next middleware
        logger("info", "Users.Public.Validations", "emailVerification", "No Errors in Email Verification request.");
        return next();
    });

};

/** Validations for Email confirmation API.
 * @name emailConfirmation
 * @memberof Modules.Users.Public.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */
validations.emailConfirmation = function (req, res, next) {
    logger("info", "Users.Public.Validations", "emailConfirmation", "Validating Email Confirmation request");
    if (!req.query.token) {
        logger("info", "Users.Public.Validations", "emailConfirmation", "Token is missing");
        return next("Token is missing");
    }
    // Checking if we have a valid mongo id
    if (!validator.isMongoId(req.query.id)) {
        return res.doError(400, locale.app.API_INVALID_ID);
    }

    // DB based Validations
    async.waterfall([
        // Check if id is present or not
        function (callback) {
            logger("info", "Users.Public.Validations", "emailConfirmation", "Searching for record on the basis of id " + req.query.id);
            return usersDb.findById(req.query.id).then(function (existingUser) {
                existingUser = existingUser.toObject();
                if (!existingUser) {
                    logger("info", "Users.Public.Validations", "emailConfirmation", "No record found on the basis of id provided " + req.query.id);
                    return callback("User not found");
                }
                // Check if the email is already verified
                if (existingUser.emailVerificationStatus === true) {
                    logger("info", "Users.Public.Validations", "emailConfirmation", "Email already verified for ID " + req.query.id);
                    return callback("This email is already verified");
                }
                // Check if user status is active or not
                if (!existingUser.status) {
                    logger("info", "Users.Public.Validations", "emailConfirmation", "User is not active on the basis of id provided " + req.query.id);
                    return callback("User status inactive");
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
        logger("info", "Users.Public.Validations", "emailConfirmation", "No Errors in Email confirmation.");
        return next();
    });

};


validations.contactUs = function (req, res, next) {
    logger("info", "Users.Public.Validations", "contact us", "Validating contact usrequest");
    if (!req.body.name) {
        logger("info", "Users.Public.Validations", "contact us", "name is missing");
        return next("name is missing");
    }
    if (!req.body.companyName) {
        logger("info", "Users.Public.Validations", "contact us", "company name is missing");
        return next("company name is missing");
    }
    req.body.email = req.body.email.toLowerCase();
    if (!validator.isEmail(req.body.email)) {
        logger("info", "Users.Public.Validations", "register", "Email entered is incorrect.");
        return res.doError(400, locale.user.INVALID_EMAIL);
    }
    if (!req.body.website) {
        logger("info", "Users.Public.Validations", "contact us", "website is missing");
        return next(".website is missing");
    }
    if (!req.body.shortDesc) {
        logger("info", "Users.Public.Validations", "contact us", "description is missing");
        return next("Description is missing");
    }
    if (!req.body.reason) {
        logger("info", "Users.Public.Validations", "contact us", "reason is missing");
        return next("Reason is missing");
    }

    // No error? Call next middleware
    logger("info", "Users.Public.Validations", "contact us", "No Errors in contact us request.");
    return next();
};




module.exports = validations;