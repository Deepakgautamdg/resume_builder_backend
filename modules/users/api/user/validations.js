/** Validations for Users module USER API.
*
* @namespace Modules.Users.User.Validations
*/
var locale = require("../../../../includes/locale");
var logger = require("../../../../includes/logger");
var async = require("async");
var validator = require("validator");
const usersDb = require("../../models/user");
const PhoneNumberUtil = require("google-libphonenumber").PhoneNumberUtil;
const phoneUtil = PhoneNumberUtil.getInstance();
const util = require("../../../../includes/util");

var validations = {};




/** Validations for Edit profile API.
 * @name editProfile
 * @memberof Modules.Users.User.Validations
 * @method
 * @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
 * @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
 * @param {Object} next - The next function to invoke the next middleware in the stack.
 */
validations.editProfile = async function (req, res, next) {

    if (!req.user.emailVerificationStatus) {
		logger("error", "Users.User.Validations", "editProfile", "User's email verificationstatus is inactive, cannot edit profile.");
		return res.doError(400, locale.auth.INACTIVE_USER_ACTION_FORBIDDEN);
	}

    if (!req.user.status) {
            logger("error", "Users.User.Validations", "editProfile", "User's status is inactive, cannot edit profile.");
            return res.doError(400, locale.auth.INACTIVE_USER_ACTION_FORBIDDEN);
        }

    if (!req.user.domain_match) {
            logger("error", "Users.User.Validations", "editProfile", "User's domain match  is false, cannot edit profile.");
            return res.doError(400, locale.auth.INACTIVE_USER_ACTION_FORBIDDEN);
        }
    
    // Name validation
    if (!req.body.name) {
        logger("info", "Users.User.Validations", "editProfile", "Name is missing.");
        return res.doError(400, locale.app.API_MISSING_PARAMETER, "name");
    }
    // Trim leading/trailing spaces from name
    req.body.name = req.body.name.trim();

    // const namePattern = /^[A-Z][a-zA-Z\s-]*$/;
    // if (!namePattern.test(req.body.name)) {
    //     logger("info", "Users.User.Validations", "editProfile", "Invalid name format.");
    //     return res.doError(400, locale.app.API_INVALID_PARAMETER, "name");
    // }
    // Email validation
    if (!req.body.email) {
        logger("info", "Users.User.Validations", "editProfile", "Email is missing.");
        return res.doError(400, locale.app.API_MISSING_PARAMETER, "email");
    }

    req.body.email = req.body.email.trim().toLowerCase();
    if (!validator.isEmail(req.body.email)) {
        logger("info", "Users.User.Validations", "editProfile", "Invalid email format.");
        return res.doError(400, locale.user.INVALID_EMAIL);
    }
    // Check if email has changed and already exists
    if (req.body.email !== req.user.email) {
        const emailRegex = new RegExp(util.exactMatchRegex(req.body.email), "i");
        const existingUser = await usersDb
            .findOne({
                email: {
                    $regex: emailRegex
                },
                deleted: false
            })
            .catch(error => {
                logger("error", "Users.User.Validations", "editProfile", "Error checking for existing user email.", error);
                return res.doError(500, "Error checking for existing user email.");
            });

        if (existingUser) {
            logger("info", "Users.User.Validations", "editProfile", "Email already in use.");
            return res.doError(400, locale.user.EMAIL_ALREADY_EXISTS);
        }
    }

    // Mobile validation
    if (req.body.mobile) {

        const parsedMobile = phoneUtil.parse(req.body.mobile);
        if (!phoneUtil.isValidNumber(parsedMobile)) {
            logger("info", "Users.User.Validations", "editProfile", "Invalid mobile number format.");
            return res.doError(400, locale.user.INVALID_FORMAT);
        }

        // Check if mobile has changed and already exists
        if (req.body.mobile !== req.user.mobile) {
            const existingUserMobile = await usersDb
                .findOne({
                    mobile: req.body.mobile,
                    deleted: false
                })
                .catch(error => {
                    logger("error", "Users.User.Validations", "editProfile", "Error checking for existing mobile number.", error);
                    return res.doError(500, "Error checking for existing mobile number.");
                });

            if (existingUserMobile) {
                logger("info", "Users.User.Validations", "editProfile", "Mobile number already in use.");
                return res.doError(400, locale.user.MOBILE_ALREADY_USE, "mobile");
            }
        }
    }

    // Validation passed, proceed to next middleware
    logger("info", "Users.User.Validations", "editProfile", "Profile validation successful.");
    next();
};

module.exports = validations;
