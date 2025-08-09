const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const session = require("express-session");
const logger = require("./logger");
const locale = require("./locale");
var fs = require("fs");
const usersDb = require("../modules/users/models/user");
const crypto = require("crypto");
const core = require("./core");
var MongoDBStore = require("connect-mongodb-session")(session);
var config = JSON.parse(fs.readFileSync(process.cwd() + "/config.json"));

var store = new MongoDBStore({
	uri: "mongodb://" + config.app.db.user + ":" + config.app.db.password + "@" + config.app.db.host + ":" + config.app.db.port + "/" + config.app.db.database,
	database: config.app.db.database,
	collection: "loginSessions"
}, function(error){
	if(error) {
		logger("error", "Includes.Auth", "initialize", "Failed to Connecting to Mongo DB", error);
	}else {
		logger("info", "Includes.Auth", "initialize", "Succesfully Connected to Mongo DB");
	}
});

var auth = {};

auth = {
	getRandomSalt: function(length, encType){
		// By default, create Random bytes of length 16
		length = typeof length == "undefined" ? 16 : length;
		// By default, convert the Bytes into HEX form
		encType = typeof encType == "undefined" ? "hex" : encType;
		return crypto.randomBytes(length).toString(encType);
	},
	getNewSaltPassword: function(inputPassword){
		var salt = auth.getRandomSalt();
		var passwordHash = crypto.createHmac("sha256", salt).update(inputPassword).digest("hex");
		return {
			salt: salt,
			hash: passwordHash
		};
	},
	isPasswordValid: function(inputPassword, hash, salt){
		var generatedHash = crypto.createHmac("sha256", salt).update(inputPassword).digest("hex");
		if (generatedHash == hash) {
			return true;
		} else {
			return false;
		}
	},
	getRandomPassword: function(){
		var rString = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_-+=<>?";
		var passLen = 8;
		var password = "";
		for (var i = 0; i < passLen; i++) {
			var randomValue = Math.floor(Math.random() * rString.length);
			password += rString[randomValue];
		}
		return password;
	},
	getNewResetTokenSet: function(user){
		// We'll generate a Random Hash Token
		var random_hash = auth.getRandomSalt(32);	// Hex String of 64 chars
		// Create a simple MD5 of (HashToken + UserID) to store in Database
		var generatedHash = crypto.createHash("sha256").update(random_hash + user._id).digest("hex");
		return {
			token: random_hash,
			hash: generatedHash
		};
	},
	initialize: function(app){
		// User auth using Passport
		logger("info", "Includes.Auth", "initialize", "Initializing Session and Passport");
		// Session is used for securely passing the Token between Auth and User for identification
		// Session is independent of Passport Strategy
		app.use(session({
			secret: config.auth.secret,
			resave: false,
			saveUninitialized: false,
			cookie: {
				maxAge: config.app.login_session_max_age,
				secure: false
			}, // 1 hour
			store : store
		}));
		app.use(passport.initialize());
		app.use(passport.session());

		// Local Passport JS Authentication ?
		// Define our Custom Passport Strategy
		// We'll define here how the Username and Password will be used for Authentication in our System
		passport.use(new LocalStrategy({
			usernameField: "username",
			passwordField: "password",
			passReqToCallback: true
		},
		function(req, username, password, done) {
			var query;
			if (username.indexOf("@") != -1) {
				query = {
					email: username,
					deleted: false
				};
			} else {
				query = {
					mobile: username,
					deleted: false
				};
			}
			usersDb.findOne(query).then(function(user){
				if (!user) {
					logger("info", "Includes.Auth", "login", "User not found.");
					return done(null, false, locale.auth.USER_NOT_FOUND);
				}
				if (user && user["status"]) {
					if (auth.isPasswordValid(password, user.password, user.password_salt)) {
						logger("debug", "Includes.Auth", "login", "Credentials are correct. Login Successful.");
						user = user.toObject();
						delete user.password;
						delete user.password_salt;
						return done(null, true, user);
					} else {
						logger("info", "Includes.Auth", "login", "Invalid Password supplied.");
						return done(null, false, locale.auth.INVALID_PASSWORD);
					}
				}else {
					logger("error", "Includes.Auth", "login", "User status is inactive, so cannot login");
					return done(null, false, locale.auth.INACTIVE_USER_STATUS);
				}
			}).catch(function(err){
				logger("error", "Includes.Auth", "login", "Error while searching for User to Login.", err);
				return done(null, false, locale.db.INTERNAL_SERVER_ERROR);
			});
		}));

		// Method which will be called whenever User is Authorized
		passport.deserializeUser((user, done) => {
			usersDb.findOne(user).then(function(dbUser){
				if (!dbUser) {
					logger("info", "Includes.Auth", "deserializeUser", "User not found.");
					return done(null, false);
				}
				if (dbUser) {
					logger("debug", "Includes.Auth", "initialize", "Serializing User data.", user);
					// Remove Sensitive data
					delete dbUser.password;
					delete dbUser.password_salt;
					return done(null, dbUser);
				}
			}).catch(function(err){
				logger("error", "Includes.Auth", "deserializeUser", "Error while searching for logged in User.", err);
				return done(null, false);
			});
		});

		// Method which will be called whenever creating a Session for an Authenticated User
		// Common method is created for multiple authenticated methods and checks are done on the basis type of  user field
		passport.serializeUser(function(user, done) {
			var data = {
				_id: user._id
			};
			process.nextTick(function() {
				logger("debug", "Includes.Auth", "initialize", "Serializing User data.", data);
				return done(null, data);
			});
		});

	}
};

module.exports = auth;
