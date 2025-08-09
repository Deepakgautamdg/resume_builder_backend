var mongoose = require("mongoose");

// Define our User schema
var userSchema = new mongoose.Schema({
	name: { type: String, required: true },
	type: { type: Number, default: 0 },	// 0 --> Normal User, 1 --> Admin User
	username: {type: String},
	email: { type: String, sparse: true },
	password: { type: String, required: true },
	password_salt: { type: String, required: true },
	mobile: { type: String, sparse: true },
	company: { type: String },
	job_title: { type: String },
	department: { type: String },
	createdAt: { type: Date, default: function(){
		return new Date();
	} },
	modifiedAt: { type: Date, default: function(){
		return new Date();
	} },
	emailVerificationStatus: { type: Boolean, default: false },
	mobileVerificationStatus: { type: Boolean, default: false },
	status: { type: Boolean, default: false },	// True --> Active, False --> Inactive
	createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
	modifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
	settings:{
		audioAlertSeverity: {type: String, default:"C"}, // 'C' (Critical), 'H' (High), 'M' (Medium), 'L' (Low), 'W' (Warning), 'I' (Information)
		audioAlert: {type:Boolean, default:false}, // True --> ON, False --> OFF
		timezone:{type:String, default:"Asia/Kolkata"},
		timeformat:{type:String, default:"DD-MM-YYYY hh:mm:ss"},
		events_color_code_opened: {type: String, default: "#ffebeb"}, events_color_code_closed: {type: String, default: "#ebffeb"}, events_color_code_acknowledged: {type: String, default: "#f1eb90"},
		maxItemsPerPage: {type: Number, default: 10}
	},
	userPreference: {
		eventsCustomColumns: {
			type: [{
				name: { type: String },
				value: { type: String },
				type: {type: Boolean}
			}],
			default: []
		},
		eventAutoRefershTime: {type: String, default: "100000"},
		dashboardAutoRefershTime: {type: String, default: "100000"}
	},
	deleted: { type: Boolean, default: false }
}, { collection: "users" });


// Export the User mongoose model
module.exports = mongoose.model("User", userSchema);