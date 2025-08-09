// File for various Utility helper functions

var util = {};

// Thanks to: https://stackoverflow.com/a/14438954
util.arrayUnique = function(inputArray){
	function onlyUnique(value, index, array) {
		return array.indexOf(value) === index;
	};
	return inputArray.filter(onlyUnique);
};

// Helper method to sanitize HTML in any User Input
util.sanitizeHtml = function(inputStr){
	//
};

// Name-Value pair to Key-Value object
util.nvToKv = function(nameValuePairs){
	var kv = {};
	nameValuePairs.forEach(pair => {
		kv[pair.name] = pair.value;
	});
	return kv;
};

// Generate a random file name with a random number between 1 and 100
util.generateRandomFileName = function(prefix) {
    const randomNumber = Math.floor(Math.random() * 100) + 1; // Random number between 1 and 100
    return `${prefix}_${randomNumber}.js`;
};

util.escapeRegExp = function(string){
	return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); // $& means the whole matched string
};

module.exports = util;