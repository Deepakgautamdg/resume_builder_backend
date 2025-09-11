var mongoose = require("mongoose");
var Schema = mongoose.Schema;

var emailVerificationSchema = new mongoose.Schema({
	// recordId: { type: Schema.Types.ObjectId, ref: "User" },
    recordId: { type: String }, // holds either Mongo ObjectIds or UUIDs (or any string)
	email: {type: String },
	type: { type: String},
	token: { type: String },
	generationTime: { type: Date, default: Date.now }
}, { collection: "emailVerifications" });

module.exports = mongoose.model("emailVerification", emailVerificationSchema);
