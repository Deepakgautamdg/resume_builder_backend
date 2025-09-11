var mongoose = require("mongoose");
const { CountryCodes } = require("validator/lib/isISO31661Alpha2");
var Schema = mongoose.Schema;
//Const account=require("../../models/account");

// Define our User schema
var userSchema = new mongoose.Schema({
	name: { type: String, required: true },
	type: { type: Number},	// 0 --> Normal,  1 --> Admin
	status: { type: Boolean, default: true },	// True --> Active, False --> Inactive
	// username: {type: String},
	email: { type: String, sparse: true },
	website: {type: String, required: false},
	password: { type: String, required: true },
	password_salt: { type: String, required: true },
	domain_match: { type: Boolean, required: false},
	mobile: { type: String, sparse: true },
	dial_code: { type: String, sparse: true },
	country_code: { type: String, sparse: true },
	createdAt: { type: Date, default: function(){
		return new Date();
	} },
	modifiedAt: { type: Date, default: function(){
		return new Date();
	} },
	permissions: [{
		resource: { type: String },
		action: { type: String }
	}],
	emailVerificationStatus: { type: Boolean, default: false },
	mobileVerificationStatus: { type: Boolean, default: false },
	deleted: { type: Boolean, default: false },
	accountId: { type: Schema.Types.ObjectId, ref: "account" },
	suitecrmId: { type: String},
	suitecrmAccountId: { type: String}
}, { collection: "users" });


// Export the User mongoose model
module.exports = mongoose.model("User", userSchema);