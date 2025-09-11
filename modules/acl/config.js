module.exports = {
	allowedActions: ["access", "create", "read", "update", "delete"],
	allowedResources: [
		"monitor.ping",
		"monitor.port",
		"monitor.ssl",
		"monitor.web",
		"users"
	],
	adminResources: [
		// "usermanagement",
		"system_settings"
	]
};
