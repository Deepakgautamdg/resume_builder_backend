var path = require("path");
const locale = require("./locale");

var core = {};

// Handler functions to detect Environment
// useful at places where we want to run our Custom Code according to Environment
core.isEnvDev = function(){
	if ("development".indexOf(process.env.NODE_ENV) != -1) {
		return true;
	}
	return false;
};
core.isEnvProd = function(){
	if ("production".indexOf(process.env.NODE_ENV) != -1) {
		return true;
	}
	return false;
};
core.isEnvTest = function(){
	if ("testing".indexOf(process.env.NODE_ENV) != -1) {
		return true;
	}
	return false;
};

// Common Middleware function that can be used at multiple places to protect any Routes with Passport Authentication
core.doAuthenticate = function (req, res, next) {
	if (!req.isAuthenticated()) {
		return next(locale.app.API_FORBIDDEN);
	}
	return next();
};

// Get reference of any Module of keyBuilder
core.getModule = function(moduleName){
	var moduleCtrl = require(path.join(__dirname, "../" , "modules", moduleName, "controller.js"));
	if (typeof moduleCtrl == "function") {
		// Pass the Arguments passed to GET_MODULE to the Module Controller
		var args = [];
		// IMPORTANT: Skip 1 Argument because there is already 1 argument coming 'moduleName'
		// IMPORTANT: we are not using "slice" method of Array because it is not good performance wise
		for (var argCount = 1; argCount < arguments.length; argCount++) {
			args.push(arguments[argCount]);
		}
		return moduleCtrl.apply(null, args);
	}
	return moduleCtrl;
};

// Export the Core stuff
module.exports = core;