import {handleRequest} from "../../src/app.js";

export const onRequest = ({request, env}) => handleRequest(request, env);
