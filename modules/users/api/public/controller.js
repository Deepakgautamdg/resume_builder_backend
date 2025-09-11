/** Controller for Users Public module API.
*
* @namespace Modules.Users.Public.Controller
*/
var logger = require("../../../../includes/logger");
var locale = require("../../../../includes/locale");
const auth = require("../../../../includes/auth");
var nodemailer = require("nodemailer");
var fs = require("fs");
var config = JSON.parse(fs.readFileSync(process.cwd() + "/config.json"));
var async = require("async");
const util = require("util");
const usersDb = require("../../models/user");
var invitedDb = require("../../models/invite");
var inMemoryTokenStore1 = require("../admin/controller");
const emailVerification = require("../../models/emailVerification");
const dostVerification = require("../../models/dostVerification")
var inMemoryTokenStore = {}; // Purpose of this variable is to store token in memory
const CRM = require("../../../../includes/suitecrm_rest");
const cache = require("../../../../includes/cache")
const http = require('http');
const { resolve } = require("path");
const { CountryCodes } = require("validator/lib/isISO31661Alpha2");
const crm_config = {
	url: config.app.suite_crm.url,
	username: config.app.suite_crm.username,
	password: config.app.suite_crm.password
};
const crm = CRM(crm_config); //Creating instance of CRM

// var inMemoryTokenStore = {}; // Purpose of this variable is to store token in memory

//function to send email
function sendEmail(options, callback) {
	var transporter = nodemailer.createTransport({
		host: config.auth.config.smtp.host,
		port: config.auth.config.smtp.port,
		auth: {
			user: config.auth.config.smtp.user,
			pass: config.auth.config.smtp.password
		}
	});

	transporter.sendMail(options, function (error, info) {
		if (error) {
			return callback(error, null);
		}
		// 1st Argument to the Callback is Error.
		return callback(null, info);
	});
}

var ctrl = {};

/** Controller for signing up a user (both - admin and invited users). 
* @name register
* @memberof Modules.Users.Public.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/

ctrl.register = async function (userData, callback) {

	logger("info", "register", "Controller.register", "Signing up a user", { userData });
	const ctrl_web_monitoringg = require("../../../web_monitoring/controller"); //requiring here because faced some issue of circular depenedency
	try {
		// create an account for admin users, add the invited users to existing account
		const { accountId, emailStatus, type } = await handleAccountSetup(userData);
		// Hash the password
		const newSaltPassword = auth.getNewSaltPassword(userData.password);

		// Create a new user in mongoDB (we store userdata in both mongodb and suitecrm)
		const user = await createUser(userData, accountId, emailStatus, type, newSaltPassword);
		const userId = user._id.toString();
		userData.mongodb_id = userId;

		// Remove invited user data if applicable
		if (userData?._doc?.accountId && userData.email === userData._doc.invitedEmail) {
			await invitedDb.findByIdAndDelete(userData._doc._id);
			logger("info", "register", "Controller.register", "Invited user data deleted.");
		}

		// Create SuiteCRM records and get SuiteCRM ID
		const data = await createSuiteCRMRecords(user, userData, type);

		// add the website of the user to hd_websites module of suitecrm
		const websiteData = {
			companyName: userData.companyName,
			website: userData.website,
			suitecrmId: data.id, // user's id/customer_id
			suitecrmAccountId: data.accountId, //account id
			modifiedBy: data.id,
			createdBy: user._id,
			emailVerificationStatus: data.emailVerificationStatus,
			username: userData.username,
			domain_match: userData.domain_match,
			website_status: true // deliberately passing true to show that this is primary website
		};

		//add website only if user is admin
		if (!userData?._doc?.accountId) {

			// if account domain_match is false then set website_domain_match to true in websites module otherwise website needs admin approval
			if (!userData.domain_match) {
				websiteData.website_domain_match = true
				logger("info", "register", "Controller.register", "since domain not matched, sending a welcome email to user", userData);

				// Send Registration success email to user
				registrationSuccess(userData)
			}

			ctrl_web_monitoringg.addhdWebsite(websiteData, function (err, result) {
				if (err) {
					logger("info", "register", "Controller.register", "Error adding HD Website:", err);
				} else {
					logger("info", "register", "Controller.register", "Successfully added HD Website:", result);
				}
			});

			// Trigger email verification only if user is admin & domain_match is True.
			if (userData.domain_match) {
				ctrl.emailVerification(user, async (err, success) => {
					if (err) {
						logger("error", "register", "Controller.register", "Error sending verification email.", err);
					} else {
						logger("info", "register", "Controller.register", "Verification email sent successfully.");
					}
				});
			}

		} else {

			logger("info", "register", "Controller.register", "Verification email does not sent to the user as Domain mismatched.", { userData });
		}

		return callback(null);
	} catch (error) {
		logger("error", "register", "Controller.register", "Error during registration.", error);
		return callback(locale.user.ERROR_REGISTERING_USER);
	}
};

async function registrationSuccess(userData) {
	try {
		logger("info", "Users.Public.Controller", "Controller.registrationSuccess", "sending welcome registrationSuccess email to user.", { userData });

		let uuid = config.app.notification.email.suite_crm.registration_uuid

		const template = await new Promise((resolve, reject) => {
			cache.getTemplate(uuid, (error, template) => {
				if (error) {
					logger("info", "Users.Public.Controller", "Controller.registrationSuccess", "Error fetching Template from CRM.", { userData }, error);
					reject(error)
				}
				resolve(template)
			})
		})

		let subject = template.subject
		let body = template.body

		if (body.includes("$user_name")) {
			body = body.replace("$user_name", userData.name)
		}

		if (body.includes("$user_domain")) {
			body = body.replace("$user_domain", userData.username)
		}

		if (body.includes("$user_website")) {
			body = body.replace("$user_website", userData.website)
		}

		body = body.replace(/\n/g, '<br>');  // Break the New line with actual html <br>

		var emailReceiver = userData.username;
		if (config.environment === "development") {
			emailReceiver = config.app.email.testing_receiver_email;
		}

		var options = {};
		options["subject"] = subject;
		options["message"] = body;
		options["html"] = body;
		options["to"] = emailReceiver;
		options["from"] = config.auth.config.smtp.from;

		sendEmail(options, function (error, info) {
			if (error) {
				logger("error", "Users.Public.Controller", "Controller.registrationSuccess", "Error while sending email " + error);
				// callback(error, null);
				throw error;
			} else {
				logger("info", "Users.Public.Controller", "Controller.registrationSuccess", "Email sent successfully");
				// callback(null, true);
			}
		});

	} catch (error) {
		logger("error", "Users.Public.Controller", "Controller.registrationSuccess", "Error while sending email " + error);
		throw error
	}
}

// Handle account setup
async function handleAccountSetup(userData) {
	//If user is invited, extract accountId and verify their details
	let emailStatus = false
	if (userData?._doc?.accountId) {
		const { accountId, invitedBy, invitedEmail } = userData._doc;
		const tokenStore = inMemoryTokenStore1.inMemoryTokenStore1;

		if (!(invitedBy in tokenStore)) {
			throw new Error(locale.user.TOKEN_MISSING);
		}

		const currentTime = Date.now();
		const tokenAge = currentTime - tokenStore[invitedBy]["generationTime"];
		if (tokenAge >= config.app.tokenExpiryDefaultTime) {
			delete tokenStore[invitedBy];
			throw new Error(locale.user.TOKEN_EXPIRE);
		}

		if (userData.username !== invitedEmail) {
			throw new Error(locale.user.ERROR_CREATING_USER);
		}
		let emailStatus = true;
		return { accountId, emailStatus, type: 0 }; // Invited user
	} else {
		return { accountId: null, emailStatus, type: 1 }; //Admin user / (non-invited user)
	}
}

// Create a user in the mongoDb database
async function createUser(userData, accountId, emailStatus, type, passwordData) {
	const user = new usersDb({
		name: userData.name,
		type,
		email: userData.username,
		website: userData.website ?? null,
		password: passwordData.hash,
		password_salt: passwordData.salt,
		status: userData.status ?? true,
		mobile: userData?.mobile?.e164Number ?? null,
		country_code: userData?.mobile?.countryCode ?? null, // countryCode of mobile number
		dial_code: userData?.mobile?.dialCode ?? null, // dialCode of mobile number
		emailVerificationStatus: emailStatus,
		mobileVerificationStatus: false,
		domain_match: userData.domain_match ?? null,
		permissions: [{
			resource: " users",
			action: "read"
		},
		{
			resource: "monitorWebsite",
			action: "read"
		},
		{
			resource: "monitorWebsite",
			action: "update"
		},
		{
			resource: "monitorWebsite",
			action: "create"
		}
		]
	});

	await user.save();
	logger("info", "register", "Controller.register", "User successfully registered.");
	return user;
}

// Create SuiteCRM account and customer records
async function createSuiteCRMRecords(user, userData, type) {

	try {
		let accountId = userData?._doc?.accountId; // Use the existing accountId for invited users
		let status = true;

		// Create a new SuiteCRM account only if no accountId exists
		if (!accountId) {
			status = false;
			accountId = await createSuiteCRMAccount(userData.name);
		}
		const customerId = await createSuiteCRMCustomer(userData, type, accountId);

		// Set relationship between account and customer
		await setSuiteCRMRelationship(accountId, customerId);

		// Update MongoDB with SuiteCRM IDs
		await updateUserSuiteCRMIds(user, accountId, customerId);

		const data = {
			id: customerId,
			accountId: accountId,
			emailVerificationStatus: status
		};

		return data; // Return customerId
	} catch (error) {
		logger("error", "register", "Controller.register", "Error in SuiteCRM record creation.", error);
		throw error;
	}
}


async function createSuiteCRMAccount(name) {
	return new Promise((resolve, reject) => {
		crm.set_entry("HD_account", { name }, (err, body) => {
			if (err || !body?.id) {
				reject(err || new Error("Failed to create SuiteCRM account."));
			} else {
				logger("info", "register", "Controller.register", `SuiteCRM account created with ID: ${body.id}`);
				resolve(body.id);
			}
		});
	});
}

async function createSuiteCRMCustomer(userData, type, accountId) {
	return new Promise((resolve, reject) => {
		// Split the full name into first and last names
		const nameParts = userData.name.split(" ");
		const firstName = nameParts[0]; // Take the first word as the first name
		const lastName = nameParts.slice(1).join(" ") || ""; // Combine the rest as the last name

		const customerData = {
			new_with_id: true, // to create a new record with a specific ID
			id: userData.mongodb_id, // making ids same for mongo and crm
			first_name: firstName,
			last_name: lastName,
			user_email: userData?.username, // Textfield to store email (for ease in updating email)
			phone_mobile: userData?.mobile?.e164Number ?? null,
			country_code: userData?.mobile?.countryCode ?? null, // countryCode of mobile number
			dial_code: userData?.mobile?.dialCode ?? null, // dialCode of mobile number
			website: userData?.website,
			companyname: userData?.companyName,
			status: userData.status ?? "1",
			type,
			emailverificationstatus: false, // false for new users
			mobileverificationstatus: false, // false for new users
			// domain_match: userData?.domain_match ? userData?.domain_match : false,
			domain_match: userData?.domain_match,

			// email1: userData.username, //This creates a record in email_addresses module
			// email: userData.username, //Adds in email field in sql (only seen in mysql not in suitecrm)
			// mongodb_id: userData.mongodb_id // save the corresponding mongodb's id into suitecrm
		};

		crm.set_entry("HD_customer", customerData, (err, body) => {
			if (err || !body?.id) {
				reject(err || new Error("Failed to create SuiteCRM customer."));
			} else {
				logger("info", "register", "Controller.register", `SuiteCRM customer created with ID: ${body.id}`);
				resolve(body.id);
			}
		});
	});
}
async function setSuiteCRMRelationship(accountId, customerId) {
	return new Promise((resolve, reject) => {

		crm.set_relationship("HD_account", accountId, "hd_account_hd_customer", customerId, function (err, body) {
			if (err || !body?.created) {
				reject(err || new Error("Failed to set relationship between account and customer."));
			} else {
				logger("info", "register", "Controller.register", `Relationship set between account ID: ${accountId} and customer ID: ${customerId}`);
				resolve();
			}
		});
	});
}

// Update SuiteCRM IDs in MongoDB
async function updateUserSuiteCRMIds(user, accountId, customerId) {
	try {
		await usersDb.updateOne(
			{ _id: user._id },
			{
				$set: {
					// suitecrmId: customerId,
					suitecrmAccountId: accountId
				}
			}
		);
		logger("info", "register", "Controller.register", "SuiteCRM IDs updated in MongoDB.");
	} catch (error) {
		logger("error", "register", "Controller.register", "Error updating SuiteCRM IDs in MongoDB.", error);
		throw error;
	}
}

/** Controller for forgot User Password
* @name forgotPassword
* @memberof Modules.Users.Public.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/
ctrl.forgotPassword = async function (userData, callback) {
	logger("info", "forgotPassword", "Controller.forgotPassword", "Forgot Password for user " + userData._id);

	return async.waterfall([
		//Waterfall 1st function
		//generate random token
		function (wCbk1) {
			let uuid = config.app.notification.email.suite_crm.resetPasswordRequest_uuid
			var tokenSet = auth.getNewResetTokenSet(userData);
			const tokenGenerationTime = Date.now();
			logger("info", "Users.Public.Controller", "Controller.forgotPassword", "Token generation time " + tokenGenerationTime);
			cache.getTemplate(uuid, (error, template) => {
				if (error) {
					logger("info", "Users.Public.Controller", "Controller.forgotPassword", "Error fetching Template from CRM.", { userData }, error);
					return wCbk1(error)
				}
				return wCbk1(null, template, tokenSet, tokenGenerationTime)
			})
			// return wCbk1(null, tokenSet, tokenGenerationTime);
		},
		//Waterfall 2nd function
		function (template, token, tokenGenerationTime, wCbk2) {
			// Here we use async.parallel , as we want to do 2 things in parallel
			// Store token in memory and send email of that token
			async.parallel([
				function (pCbk1) {
					// Store token in memory
					inMemoryTokenStore[userData._id] = { "token": token.token, "generationTime": tokenGenerationTime };
					return pCbk1(null, true);
				},
				//Function to send token on email
				function (pCbk2) {
					//Create options object to send email subject, message and to
					var tokenLink = util.format(config.app.resetPasswordTokenLink, config.app.ui_base_url, userData._id, token.token);
					// Purpose of this util.format is to search the %s, %d variables and replace in string with actual values
					// var message = util.format(config.app.email.templates.resetPasswordMessage, userData.name, tokenLink);

					let body = template.body
					// Replace the tokenLink in the body.
					if (body.includes("$password_reset_link")) {
						body = body.replace("$password_reset_link", tokenLink)
						body = body.replace("$user_name", userData.name)
					}
					body = body.replace(/\n/g, '<br>');  // Break the New line with actual html <br>

					var emailReceiver = userData["email"];
					if (config.environment === "development") {
						emailReceiver = config.app.email.testing_receiver_email;
					}
					var options = {};
					options["subject"] = template.subject;
					options["message"] = body;
					options["html"] = body;
					options["to"] = emailReceiver;
					options["from"] = config.auth.config.smtp.from;
					sendEmail(options, function (error, info) {
						if (error) {
							logger("error", "Users.Public.Controller", "Controller.forgetPassword", "Error while sending email " + error);
							pCbk2(error, null);
						} else {
							logger("info", "Users.Public.Controller", "Controller.forgetPassword", "Email sent successfully");
							pCbk2(null, true);
						}
					});
				}
			], function (err, result) {
				if (err) {
					return wCbk2(err, null);
				}
				return wCbk2(null, result);
			});
		}
	], function (err, result) {
		if (err) {
			return callback(locale.user.INTERNAL_SERVER_ERROR, null);
		}
		return callback(null, true);
	});
};

/** Controller for Reset Password
* @name resetPassword
* @memberof Modules.Users.Public.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/

ctrl.resetPassword = async function (userData, callback) {
	var userId = userData["_id"];
	logger("info", "Users.Public.Controller", "Controller.ResetPassword", "Reset Password for user " + userId);
	if (userId in inMemoryTokenStore) {
		var currentTime = Date.now();
		var differenceInTime = currentTime - inMemoryTokenStore[userId]["generationTime"];
		if (differenceInTime < config.app.tokenExpiryDefaultTime) {
			var passwordHash = auth.getNewSaltPassword(userData["newPassword"]);
			var finalPasswordObj = {
				"password": passwordHash["hash"],
				"password_salt": passwordHash["salt"]
			};
			finalPasswordObj.modifiedAt = new Date();
			return usersDb.findByIdAndUpdate(userId, finalPasswordObj).then(function (updateUser) {
				logger("debug", "Users.Public.Controller", "Controller.forgetPassword", updateUser);
				delete inMemoryTokenStore[userId];
				return callback(null, true);
			}).catch(function (error) {
				logger("error", "Users.Public.Controller", "Controller.forgetPassword", "Error while updating the user.", error);
				return callback(locale.monitor.INTERNAL_SERVER_ERROR);
			});

		} else {
			delete inMemoryTokenStore[userId];
			return callback(locale.user.RESET_PASSWORD_TOKEN);
		}
	} else {
		return callback(locale.user.RESET_PASSWORD_TOKEN);
	}

};


/** Controller for Change password
* @namechangePassword
* @memberof Modules.Users.Public.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/
ctrl.changePassword = async function (userData, callback) {
	logger("info", "Users.Public.Controller", "Controller.changePassword", "Change Password for user ");
	try {
		// Generate a new salt and hash for the password
		var passwordHash = auth.getNewSaltPassword(userData["newPassword"]);
		var finalPasswordObj = {
			"password": passwordHash["hash"],
			"password_salt": passwordHash["salt"],
			"modifiedAt": new Date() // Timestamp when password was last modified
		};
		// Update the user with the new password and salt
		await usersDb.findByIdAndUpdate(userData._id, finalPasswordObj);

		logger("debug", "Users.Public.Controller", "Controller.changePassword", "Password updated successfully for user: " + userData._id);

		// Return success callback
		return callback(null, true);
	} catch (error) {
		logger("error", "Users.Public.Controller", "Controller.changePassword", "Error while changing password for user: " + userData._id, error);
		return callback(locale.monitor.INTERNAL_SERVER_ERROR);
	}
};

/** Controller for Email Verification
* @name emailVerification
* @memberof Modules.Users.Public.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/

ctrl.emailVerification = async function (userData, callback) {
	logger("info", "Users.Public.Controller", "emailVerification", "Email Verification for user " + userData._id, { userData });
	return async.waterfall([
		// Step 1: Generate token
		function (wCbk1) {
			let uuid
			let tokenLink;

			const tokenSet = auth.getNewResetTokenSet(userData);
			const tokenGenerationTime = Date.now();
			//  Choose UUID and Type of mail like Emailverification/SecondaryWebsiteVerification/Edit Profile 
			if (userData.secondaryWebsite) {
				uuid = config.app.notification.email.suite_crm.secondaryWebsiteVerification_uuid
				tokenLink = util.format(config.app.secondaryWebsiteVerificationLink, config.app.ui_base_url, userData._id, tokenSet.token);
			} else if (userData.emailVerificationType == "edit_profile") {
				uuid = config.app.notification.email.suite_crm.editProfile_uuid
				tokenLink = util.format(config.app.verificationTokenLink, config.app.ui_base_url, userData._id, tokenSet.token);
			}
			else {
				uuid = config.app.notification.email.suite_crm.emailVerification_uuid
				tokenLink = util.format(config.app.verificationTokenLink, config.app.ui_base_url, userData._id, tokenSet.token);
			}
			cache.getTemplate(uuid, (error, res) => {
				if (error) {
					logger("info", "Users.Public.Controller", "emailVerification", "Error fetching Template from CRM.", { userData }, error);
					return wCbk1(error)
				}
				return wCbk1(null, res, tokenLink, tokenSet, tokenGenerationTime)
			})
		},
		// Step 2: Send email
		function (template, tokenLink, tokenSet, tokenGenerationTime, wCbk2) {

			let body = template.body
			if (body.includes("$verification_link")) {
				body = body.replace("$verification_link", tokenLink)
				body = body.replace("$user_name", userData.name)
			}
			body = body.replace(/\n/g, '<br>');  // Break the New line with actual html <br>

			let emailReceiver = userData["email"];

			if (config.environment === "development") {
				emailReceiver = config.app.email.testing_receiver_email;
			}

			const options = {
				subject: template.subject,
				message: body,
				html: body,
				to: emailReceiver,
				from: config.auth.config.smtp.from
			};

			sendEmail(options, function (error, info) {
				if (error) {
					logger("error", "Users.Public.Controller", "emailVerification", "Error while sending email " + error);
					return wCbk2(error, null);
				} else {
					logger("info", "Users.Public.Controller", "emailVerification", "Email sent successfully");
					return wCbk2(null, { token: tokenSet.token, tokenGenerationTime });
				}
			});
		},
		// Step 3: Save verification record
		function (emailData, wCbk3) {
			const emailVerificationRecord = new emailVerification({
				recordId: userData._id,
				email: userData.email,
				type: userData.secondaryWebsite ? "secondary_website" : "registration",
				token: emailData.token,
				verificationStatus: false // Initial status
			});

			emailVerificationRecord.save(function (err) {
				if (err) {
					logger("error", "Users.Public.Controller", "emailVerification", "Error saving email verification record.", err);
					return wCbk3(err, null);
				}
				logger("info", "Users.Public.Controller", "emailVerification", "Email verification record saved successfully.");
				return wCbk3(null, emailData);
			});

		}
	], function (err, result) {
		if (err) {
			return callback(locale.user.INTERNAL_SERVER_ERROR, null);
		}
		return callback(null, result);
	});
};



/** Controller for Confirming Email
* @name emailConfirmation
* @memberof Modules.Users.Public.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/

ctrl.emailConfirmation = async function (userData, callback) {
	const ctrl_web_monitoringg = require("../../../web_monitoring/controller"); //requiring here because faced issue of circular dependency
	var userId = userData["_id"];
	var providedToken = userData["token"]; // Token provided by the user for verification

	logger("info", "Users.Public.Controller", "emailConfirmation", "Email Confirmation for user " + userId);

	try {
		// Fetch token and generationTime from emailVerification schema
		const verificationRecord = await emailVerification.findOne({
			recordId: userId,
			token: providedToken
		});
		if (!verificationRecord) {
			logger("error", "Users.Public.Controller", "emailConfirmation", "Invalid or expired token.");
			return callback(locale.user.TOKEN_EXPIRE);
		}

		var currentTime = Date.now();
		var differenceInTime = currentTime - verificationRecord.generationTime;

		// Check if the token is still valid based on config token expiry time
		if (differenceInTime < config.app.tokenExpiryDefaultTime) {
			// Update user's email verification status in the database
			const updatedUser = await usersDb.findByIdAndUpdate(userId, { emailVerificationStatus: true }, { new: true });
			logger("info", "Users.Public.Controller", "emailConfirmation", "Email verification successful for user " + userId);
			// Locate SuiteCRM user by suitecrmId and update its emalVerificationStatus as well
			const query = `hd_customer.id="${updatedUser._id.toString()}"`;
			const selectFields = ["id", "emailverificationstatus"]; // Fields to retrieve

			crm.get_entry_list("HD_customer", query, "", 0, selectFields, [], 1, async (crmErr, crmData) => {
				if (crmErr) {
					logger("error", "Users.Public.Controller", "emailConfirmation", "Error fetching user from SuiteCRM.", crmErr);
				} else if (crmData && crmData.entry_list.length > 0) {
					const suiteCrmUser = crmData.entry_list[0];
					const suiteCrmId = suiteCrmUser.id;

					// Update email verification status in SuiteCRM
					crm.set_entry(
						"HD_customer",
						{
							id: suiteCrmId,
							emailverificationstatus: "1" // Update the email verification field
						},
						(updateErr, updateRes) => {
							if (updateErr) {
								logger("error", "Users.Public.Controller", "emailConfirmation", "Error updating SuiteCRM record.", updateErr);
							} else {
								logger("info", "Users.Public.Controller", "emailConfirmation", "Successfully updated SuiteCRM record.");
							}
						}
					);
				} else {
					logger("warn", "Users.Public.Controller", "emailConfirmation", "No matching SuiteCRM record found for user.");
				}
			}
			);
			const query2 = `hd_websites.createdby="${updatedUser._id.toString()}"`;
			const selectFields2 = ["id", "status", "website"]; // Fields to retrieve
			//Update status of the website added by user
			crm.get_entry_list("HD_websites", query2, "", 0, selectFields2, [], 1, async (crmErr, crmData) => {
				if (crmErr) {
					logger("error", "Users.Public.Controller", "emailConfirmation", "Error fetching user's website from SuiteCRM.", crmErr);
				} else if (crmData && crmData.entry_list.length > 0) {
					const suiteCrmWebsite = crmData.entry_list[0];
					const suiteCrmId = suiteCrmWebsite.id;
					const website = suiteCrmWebsite.name_value_list.website.value;

					// Prepare the data to pass to updateHdWebsite
					const hdWebsiteData = {
						id: suiteCrmId,
						status: "1", // Status to update
						interval: "1",
						website: website,
						website_status: "1",
						website_domain_match: "1"
					};

					// Call updatehdWebsite
					ctrl_web_monitoringg.updatehdWebsite(hdWebsiteData, (error, result) => {
						if (error) {
							logger("error", "Users.Public.Controller", "emailConfirmation", "Error updating HD Website data.", error);
						} else {
							logger("info", "Users.Public.Controller", "emailConfirmation", "Successfully updated HD Website data.", result);
						}
					});

					// // Update status in SuiteCRM
					// crm.set_entry(
					// 	"HD_websites",
					// 	{
					// 		id: suiteCrmId,
					// 		status: "1" // Update the status
					// 	},
					// 	(updateErr, updateRes) => {
					// 		if (updateErr) {
					// 			logger("error", "Users.Public.Controller", "emailConfirmation", "Error updating SuiteCRM record.", updateErr);
					// 		} else {
					// 			logger("info", "Users.Public.Controller", "emailConfirmation", "Successfully updated SuiteCRM record.");
					// 		}
					// 	}
					// );
				} else {
					logger("warn", "Users.Public.Controller", "emailConfirmation", "No matching SuiteCRM record found for user.");
				}
			}
			);
			// // Update all hdWebsite records for the user to enable ping, ssl, and spellCheck if they exist
			// const updatedWebsites = await hdWebsiteDb.updateMany(
			// 	{ createdBy: userId }, // Filter to find records created by the user
			// 	{
			// 		$set: {
			// 			"ping.enabled": true,
			// 			"ssl.enabled": true,
			// 			"spellCheck.enabled": true
			// 		}
			// 	},
			// 	{ new: true }
			// );
			return callback(null, true);
		} else {
			logger("error", "Users.Public.Controller", "emailConfirmation", "Token has expired.");
			return callback(locale.user.TOKEN_EXPIRE);
		}
	} catch (error) {
		logger("error", "Users.Public.Controller", "emailConfirmation", "Error during email confirmation for user " + userId, error);
		return callback(locale.monitor.INTERNAL_SERVER_ERROR);
	}
};

ctrl.contactUs = function (contactUsData, callback) {
	logger("info", "Users.Public.Controller", "contactUs", "Getting a query from contactUs.");

	// Prepare data for CRM record
	const nameValuePair = [
		{ name: "name", value: contactUsData.name },
		{ name: "companywebsite", value: contactUsData.website },
		{ name: "companyemail", value: contactUsData.email },
		{ name: "companyname", value: contactUsData.companyName },
		{ name: "reason", value: contactUsData.reason },
		{ name: "description", value: contactUsData.shortDesc },
		{ name: "date_entered", value: new Date(Date.now()).toISOString() }
	];

	// Send data to SuiteCRM to create the record
	crm.set_entry("HD_contactUs", nameValuePair, function (err, body) {
		if (err) {
			logger("error", "Users.Public.Controller", "contactUs", "Error while creating entry in SuiteCRM.", err);
			return callback(err);
		}

		logger("info", "Users.Public.Controller", "contactUs", `Created entry in SuiteCRM successfully. CRM Record ID: ${body.id}`);
		return callback(null, { success: true, recordId: body.id });
	});
};




module.exports = ctrl;