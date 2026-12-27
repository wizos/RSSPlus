import {publicRequest} from "../scripts/public-request.js";
import {handleRequest} from "../src/app.js";

export default {
	fetch(request) {
		return handleRequest(request, process.env, publicRequest);
	}
};
