// Winston Logging
const winston = require("winston");

// Log Rotation plugin for Winston
const winstonRotate = require("winston-daily-rotate-file");

var path = require("path");

// For printing Correlation ID in the Logs
const correlator = require("express-correlation-id");

// Logging Delimiter
var delimiter = "~#~";
var fs = require("fs");
var config = JSON.parse(fs.readFileSync(process.cwd() +'/config.json'));

var maskSensitiveInfo = function (myObj) {
	var keysToMask = config.app.logging_masking_list;
	if (typeof myObj == "object") {
		for (var key in myObj) {
			// Match any password-like field
			if (Object.prototype.hasOwnProperty.call(myObj, key)) {
				if (typeof myObj[key] == "string") {
					var isSensitive = keysToMask.some(function(keyText) {
						return key == keyText;
					});
					if (isSensitive) {
						myObj[key] = "*****";
					}
				} else if (typeof myObj[key] == "object") {
					myObj[key] = maskSensitiveInfo(JSON.parse(JSON.stringify(myObj[key])));
				}
			}
		}
	}
	return myObj;
};

// Common Log Formatter for all type of Winston Log Transports
var commonLogFormat = winston.format.printf(({ level, message, label, timestamp, metadata }) => {
	var metaDetail;
	if (metadata instanceof Error) {
		metaDetail = { message: metadata.message, stack: metadata.stack || null };
	} else if (typeof metadata == "object") {
		metaDetail = maskSensitiveInfo(JSON.parse(JSON.stringify(metadata)));
	} else if (metadata) {
		metaDetail = maskSensitiveInfo(String(metadata));
	}

	if (typeof metadata != "string") {
		metaDetail = JSON.stringify(metaDetail);
	}

	return `${timestamp}${delimiter}${level.toUpperCase()}${delimiter}${label}${delimiter}${message}${delimiter}${metaDetail ? metaDetail : ""}`;
});

const winstonLogger = winston.createLogger({
	format: winston.format.combine(winston.format.timestamp(), commonLogFormat),
	transports: [
		new winstonRotate({
			json: false,
			level: "info",
			timestamp: true,
			filename: path.join(process.cwd(), "logs", "keyBuilder.log"),
			showLevel: true
		}),
		new winstonRotate({
			json: false,
			level: "debug",
			timestamp: true,
			filename: path.join(process.cwd(), "logs", "keyBuilder.debug.log"),
			showLevel: true
		})
	]
});

// Set Log Level after configuring everything.
// It wasn't working somehow before the configuration of CONSOLE Transport.
//winstonLogger.level = "info";

//Disable Console Logging.
//winstonLogger.remove(winstonLogger.transports.Console);

const logger = function(level, module, operation, msg, data) {
	var corrId = correlator.getId();
	if (!corrId) {
		corrId = "-unknown-";
	}
	winstonLogger.log({
		level: level,
		label: corrId,
		message: "[" + (module ? module : "") + "] [" + (operation ? operation : "") + "] [" + msg + "]",
		metadata: data
	});
};

// Export the Logger to be used by other Files
module.exports = logger;