var mongoose = require("mongoose");

// Define our Account schema
var accountSchema = new mongoose.Schema({
	plan: { type: Number, default: 0 },
	createdAt: { type: Date, default: function(){
		return new Date();
	} },
	modifiedAt: { type: Date, default: function(){
		return new Date();
	} }
}, { collection: "accounts" });

// Export the Account mongoose model
module.exports = mongoose.model("account", accountSchema);
