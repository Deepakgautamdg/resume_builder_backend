/** Controller for Users module API.
*
* @namespace Modules.Users.Controller
*/
const usersDb = require("./models/user.js");

var ctrl = {
	getUsersDb: function(){
		return usersDb;
	}
};

module.exports = ctrl;