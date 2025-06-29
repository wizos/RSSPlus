import {handler} from "../../server/handler.js";

export async function onRequest(context) {
    return handler(context.request);
}