/**  Controllers for Users module USER API.
*
* @namespace Modules.Users.User.Controller
*/
var ctrl = {};
var logger = require("../../../../includes/logger");
var locale = require("../../../../includes/locale");
var fs = require("fs");
var config = JSON.parse(fs.readFileSync(process.cwd() + "/config.json"));
const util = require("util");
var usersDb = require("../../models/user");
const emailVerification = require("../../models/emailVerification");
const CRM = require("../../../../includes/suitecrm_rest");
const crm_config = {
    url: config.app.suite_crm.url,
    username: config.app.suite_crm.username,
    password: config.app.suite_crm.password
};
const crm = CRM(crm_config); //Creating instance of CRM
const ctrl_public = require("../public/controller");


/** Controller for Edit profile
* @name editProfile
* @memberof Modules.Users.User.Controller
* @method
* @param {Object} req - This represents the HTTP request and has properties for the request query string, parameters, body, HTTP headers, and so on.
* @param {Object} res - The res object represents the HTTP response that an Express app sends when it gets an HTTP request.
*/
ctrl.editProfile = async function (userData, callback) {
    logger("info", "Users.User.Controller", "editProfile", "edit profile for user");
    //Expects _id for MongoDb and id for suiteCRM
    try {
        const currentUserData = await usersDb.findById(userData._id);
        const isEmailChanged = currentUserData.email !== userData.email;
        // Find the User record by ID and update it in mongodb
        const updatedData = await usersDb.findByIdAndUpdate(
            userData._id,
            {
                name: userData.name,
                email: userData.email,
                mobile: userData.mobile,
                modifiedBy: userData.createdBy,
                modifiedAt: new Date(),
                ...isEmailChanged && { emailVerificationStatus: false } // Set emailVerificationStatus to false if email is changed
            },
            { new: true } // Return the updated document
        );
        if (!updatedData) {
            logger("info", "Users.User.Controller", "editProfileg", "User record not found.");
            return callback(locale.app.INTERNAL_SERVER_ERROR);
        }
        logger("info", "Users.User.Controller", "editProfile", "Successfully updated user data in MongoDb.");

        // Update the SuiteCRM record
        // Split the full name into first and last names
        const nameParts = userData.name.split(" ");
        const firstName = nameParts[0]; // Take the first word as the first name
        const lastName = nameParts.slice(1).join(" ") || ""; // Combine the rest as the last name

        const nameValuePair = {
            id: currentUserData._id.toString(), // SuiteCRM ID
            first_name: firstName,
            last_name: lastName,
            // email1: userData.email, //This creates a record in email_addresses module
            // email: userData.email, //Adds in email field in sql (only seen in mysql not in suitecrm)
            user_email: userData.email, // Textfield
            fullname: userData.name,
            phone_mobile: userData.mobile
        };

        crm.set_entry("HD_customer", nameValuePair, function (crmErr, crmBody) {
            if (crmErr) {
                logger("error", "Users.User.Controller", "editProfile", "Error updating user data in SuiteCRM.", crmErr);
            } else if (crmBody && crmBody.id) {
                logger("info", "Users.User.Controller", "editProfile", `Successfully updated SuiteCRM record with ID: ${crmBody.id}`);
            } else {
                logger("warn", "Users.User.Controller", "editProfile", "Unexpected response from SuiteCRM set_entry.");
            }
        });
        logger("info", "Users.User.Controller", "editProfile", "Successfully updated user data in MongoDb.");

        // If email is changed, we update it in suitecrm & Trigger email verification
        if (isEmailChanged) {
            logger("info", "Users.User.Controller", "editProfile", "Email has changed. Triggering email verification.");
            const updatedUser = updatedData.toObject();
            updatedUser.emailVerificationType = "edit_profile"; // adding a flag to indicate edit Profile case
            // Call email verification trigger function
            ctrl_public.emailVerification(updatedUser, async (err, success) => {
                if (err) {
                    logger("error", "Users.User.Controller", "editProfile", "Error sending verification email.", err);
                } else {
                    logger("info", "Users.User.Controller", "editProfile", "Verification email sent successfully.");
                    // Save email verification data
                    const emailVerificationRecord = new emailVerification({
                        recordId: updatedUser._id,
                        email: updatedData.email,
                        type: "edit_profile",
                        token: success.token // Capture token here
                    });

                    try {
                        await emailVerificationRecord.save();
                        logger("info", "Users.User.Controller", "editProfile", "Email verification record saved successfully.");
                    } catch (saveErr) {
                        logger("error", "Users.User.Controller", "editProfile", "Error saving email verification record.", saveErr);
                    }
                }
            });
        }

        return callback(null, true);
    } catch (err) {
        logger("error", "Users.User.Controller", "editProfile", "Error updating user data.", err);
        return callback(locale.app.INTERNAL_SERVER_ERROR);
    }
};

module.exports = ctrl;
