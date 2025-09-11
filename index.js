/* eslint-disable no-unused-vars */

// var config = require("./config.json");
var express = require("express");
var app = express();
var nodeCleanup = require("node-cleanup");
var path = require("path");
var fs = require("fs");
var util = require("util");
var cors = require("cors");
var logger = require("./includes/logger");
var locale = require("./includes/locale");
const correlator = require("express-correlation-id");
const async = require("async");
const mongoose = require("mongoose");
var config = JSON.parse(fs.readFileSync(process.cwd() +'/config.json'));

// Note: `connect` will use the same Mongoose Connection throughout the App which can cause conflicts in future (to handle it, use `createConnection` instead of `connect`)
// Read: https://www.npmjs.com/package/mongoose#connecting-to-mongodb
var mongoConnection;
mongoose.connect("mongodb://" + config.app.db.user + ":" + config.app.db.password + "@" + config.app.db.host + ":" + config.app.db.port + "/" + config.app.db.database).then(function(connection){
	logger("info", "Main", "mongoose.connect", "Connected to database");
}).catch(function(err){
	logger("error", "Main", "mongoose.connect", "Error while connecting to keyBuilder Database.", err);
});


// Load Authentication mechanisms
var auth = require("./includes/auth");
auth.initialize(app);

// Cross Origin Resource Sharing
var corsOptions = {
	origin: true,
	credentials: true,
	allowedHeaders: "Origin, X-Requested-With, Content-Type, Accept, Accept-Encoding, Accept-Language, Host, Referer, User-Agent, Set-Cookie, set-cookie, X-XSRF-TOKEN",
	exposedHeaders: "Origin, X-Requested-With, Content-Type, Accept, Accept-Encoding, Accept-Language, Host, Referer, User-Agent, Set-Cookie, set-cookie"
};

app.use(cors(corsOptions));

// Custom Response Formatter for Successful Response
app.response.doSuccess = function(status, data) {
	if (status) {
		this.status(status);
	} else {
		// Default HTTP 200 for Success
		this.status(200);
	}
	if (data) {
		// Only enable this when you want to Debug the Response
		//logger("debug", "Index", "API", "Final Success Response", data);
		this.json(data);
	} else {
		this.end();
	}
};
// Custom Response Formatter for Error Response
app.response.doError = function(status, error){
	// Support 'sprintf' like String Formatting using arguments passed to the function
	// Example: util.format("Hello My name is %s", "Ankur")
	var args = [];
	// IMPORTANT: Skip 2 Arguments because they are default
	// IMPORTANT: we are not using "slice" method of Array because it is not good performance wise
	for (var argCount = 2; argCount < arguments.length; argCount++) {
		// General Errors from Mongoose have "message". So, let check if we have some proper message to show
		if (typeof arguments[argCount] == "object" && Object.prototype.hasOwnProperty.call(arguments[argCount], "message")) {
			args.push(arguments[argCount].message);
		} else {
			args.push(arguments[argCount]);
		}
	}

	if (status) {
		this.status(status);
	} else {
		this.status(400);
	}
	var errorObj;
	if (error instanceof Error) {
		errorObj = {
			code: -1,
			errorMessage: error.toString()
		};
	} else if (typeof error == "object") {
		if (error.length) {
			errorObj = error.map(function(err){
				return { code: err.code || -1, errorMessage: err.message || err.errorMessage | "" };
			});
		} else {
			errorObj = JSON.parse(JSON.stringify(error));
		}
	} else {
		if (typeof error === "string") {
			errorObj = {
				code: -1,
				errorMessage: error
			};
		}
	}
	if (args.length > 0 && errorObj.errorMessage) {
		// Add the string to be formatted to the beginning of array to pass it as arguments
		args.splice(0, 0, errorObj.errorMessage);
		errorObj.errorMessage = util.format.apply(null, args);
	}

	var data = {
		code: errorObj.code ? errorObj.code : -1,
		errorMessage: errorObj.errorMessage ? errorObj.errorMessage : "No Error Message found"
	};
	logger("debug", "Main", "API", "Final Error Response", data);
	return this.json(data);
};

// Start Listening
var server = app.listen(config.app.port, function () {
	logger("info", "Main", "listen", "Application Listening on " + config.app.port);
});

// Some Express Settings for running behind Proxy
if (config.app.behind_proxy) {
	app.enable("trust proxy");
	app.set("trust proxy", ["loopback", "uniquelocal"]);
}
// Don't unneccesarily tell people that we are using NodeJS
app.disable("x-powered-by");

// Parse JSON Requests
app.use(express.json());

// Route for attaching Correlation ID with each Request
// IMPORTANT: It must always be defined before all middlewares as per its Documentation
app.use(correlator({ header: config.app.correlation_id_header }));

// Monitoring
app.get("/status", function (req, res) {
	logger("info", "Main", "Status", "Check Application DB Status");
	if(mongoose.connection.readyState === 1) {
		res.status(200).json({status: "Online"});
	}else {
		res.status(503).json({status: "Offline"});
	}
});

// Attach Module Routers to the Main Express App
var dirModules = path.join(__dirname, "modules");
var moduleList = fs.readdirSync(dirModules);

// Load all Modules one by one
async.each(moduleList, function(moduleName, callback) {

	var moduleRouter = path.join(dirModules, moduleName, "router.js");
	return fs.access(moduleRouter, fs.constants.R_OK, function(err){
		if (err) {
			if (err.code != "ENOENT") {
				throw err;
			} else {
				// Success (A Payments module without a Router file)
				return callback();
			}
		}
		app.use("/" + moduleName, require(moduleRouter));
		return callback();
	});
}, function(err) {
	if(err) {
		return logger("error", "Main", "Error", "Failed loading keyBuilder.", err);
	} else {
		// Successfully Loaded all Modules!

		// After all modules are loaded successfully, attach an Error Handler for Express JS
		app.use(function (err, req, res, next) {
			if (err.message) {
				// Standard JS Error Object ?
				logger("error", "Main", "API", "Error", err);
				res.doError(null, err.message);
			} else {
				// Any other Object ?
				res.doError(400, err);
			}
		});

		// Middleware to always give Response so that no requests to the server remain stuck in loading
		app.use("/", function (req, res) {
			logger("info", "Main", "Error", "API Not found.", {
				url: req.originalUrl,
				method: req.method
			});
			res.doError(404, locale.app.API_NOT_FOUND);
		});

		// REST Endpoints Debug
		// Print all the Registered Endpoints in our Express App.
		var routes = [];
		app._router.stack.forEach(function (middleware) {
			if (middleware.route) { // Routes registered directly on the app
				routes.push({
					path: middleware.route.path,
					method: Object.keys(middleware.route.methods).join(", ")
				});
			} else if (middleware.name === "router") { // Router middleware
				middleware.handle.stack.forEach(function (handler) {
					var route = handler.route;
					route && routes.push({
						path: route.path,
						method: Object.keys(route.methods).join(", ")
					});
				});
			}
		});
		logger("debug", "Main", "routes", "Registered Routes in Express", JSON.stringify(routes));
	}
});

// Graceful Shutdown - a polite way to terminate
nodeCleanup(function (exitCode, signal) {
	logger("info", "Main", "shutdown", "Shutdown Signal " + signal + " Received. Exiting.");
	logger("info", "Main", "shutdown", "Stopping HTTP Server.");
	server.close(function () {
		process.exit(0);
	});
});

module.exports = app;