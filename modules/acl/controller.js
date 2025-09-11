const locale = require("../../includes/locale");
const logger = require("../../includes/logger");
const userDb = require("../users/models/user");
const aclConfig = require("./config");
const { AbilityBuilder, createMongoAbility } = require("@casl/ability");
const { toMongoQuery } = require("@casl/mongoose");

var obj = {};

// User abilities
var userAbility = {};

// Method to get Default abilities for either Admin or a Non-Role User
const getDefaultAbilities = function(isAdmin){
	const { can, build } = new AbilityBuilder(createMongoAbility);
	var permissions = aclConfig.allowedActions;
	var defaultModules = aclConfig.allowedResources;
	var adminModules = aclConfig.adminResources;
	var targetModules = isAdmin ? defaultModules.concat(adminModules) : defaultModules;
	permissions.forEach(function(permission){
		targetModules.forEach(function(module){
			can(permission, module);
		});
	});
	return build();
};

// This method must be called every time a User logs in
const defineAbilityFor = function(user){
	logger("info", "ACL.Controller", "defineAbilityFor", "Trying to define Ability for User.", user);
	var ability;

	if (user.type === 1) {
		logger("info", "ACL.Controller", "defineAbilityFor", "User is Admin. Giving all Access.");
		ability = getDefaultAbilities(true);
	} else {
		const { can, build } = new AbilityBuilder(createMongoAbility);

		user.permissions.forEach(function(permission){
			// Check if permission contains matchAttribute
			if (permission.matchAttribute && permission.matchAttribute.indexOf("=") !== -1) {
				var matchKey = permission.matchAttribute.split("=")[0];
				var matchValue = permission.matchAttribute.split("=")[1];
				if (matchValue === "<USER_ID>") {
					matchValue = user._id; // Use _id from schema
				}
				can(permission.action, permission.resource, {
					[matchKey]: matchValue
				});
			} else {
				can(permission.action, permission.resource);
			}
		});

		ability = build();
	}

	userAbility[user._id] = ability;
};

obj.getAbilityQuery = function(moduleName, action, user, query){
	logger("info", "ACL.Controller", "getAbilityQuery", "check ability query  user");
	var userAbil = obj.getAbility(user);
	var aclQuery = [toMongoQuery(userAbil, moduleName, action)];
	if (query) {
		aclQuery.push(query);
	}
	return {
		"$and": aclQuery
	};
};

// Get Ability of a given User ID
obj.getAbility = function(user){
	logger("info", "ACL.Controller", "getAbility", "check ability of user");
	if (!userAbility[user._id]) { // Use _id from schema
		defineAbilityFor(user);
	}
	return userAbility[user._id];
};

// Method to return a Middleware that can be used to protect API at Router level
obj.validateApiAccess = function(moduleName, action){
	return function(req, res, next){
		if (!obj.checkModuleAccess(req.user, moduleName, action)) {
			logger("info", "ACL.Controller", "validateApiAccess", "User does not have access.", {
				user: req.user._id, 
				moduleName: moduleName,
				action: action
			});
			return res.doError(403, locale.acl.FORBIDDEN);
		} else {
			return next();
		}
	};
};


// Load Abilities for each User in the Mapping
obj.loadAbilities = function(users){
	logger("info", "ACL.Controller", "loadAbilities", "Loading Abilities for each User.");
	users.forEach(function(user){
		defineAbilityFor(user);
	});
};

// Check Module Access to a given User ID
obj.checkModuleAccess = function(user, moduleName, action){
	// Load ability of the User
	logger("info", "ACL.Controller", "checkModuleAccess", "user moduleName action.");
	var ability = obj.getAbility(user);
	// Check Access ?
	return ability.can(action, moduleName);
};


// Controller for adding a role
obj.addPermission = async function(permissionData, callback) {
	logger("info", "ACL.Controller", "addPermission", "add Permission");
      
	try {
		// Find the SSL record by ID and update it
		const addData = await userDb.findByIdAndUpdate(
			permissionData.userId,
			{
				permissions: permissionData.permissions,
				modifiedAt: new Date()
			},
			{ new: true } // Return the updated document
		);
		if (!addData) {
			logger("info", "ACL.Controller", "addPermission", "user record not found.");
			return callback(locale.app.INTERNAL_SERVER_ERROR); // Create a new locale entry for "SSL_NOT_FOUND" if it doesn't exist
		}
		logger("info", "ACL.Controller", "addPermission", "Successfully add permission.");
		return callback(null, addData);
	} catch (err) {
		logger("error", "ACL.Controller", "addPermission", "Error add permission data.", err);
		return callback(locale.app.INTERNAL_SERVER_ERROR);
	}
};
  

// Controller for deleting a role
obj.deletePermission = function(userId, callback) {
	logger("info", "ACL.Controller", "deleteRole", "Deleting role.");

	userDb.findByIdAndUpdate(
		userId,
		{ $set: { permissions: [] } }, // Clear the permissions field
		{ new: true }, // Return the updated document
		function(err) {
			if (err) {
				logger("error", "ACL.Controller", "deletePermission", "Error delete permission data.", err);
				return callback(locale.app.INTERNAL_SERVER_ERROR);
			}
			logger("info", "ACL.Controller", "deletePermission", "Successfully delete permission.");
			return callback(null);
		}
	);
};

module.exports = obj;
