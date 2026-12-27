import {DomUtils, parseDocument} from "htmlparser2";
import {getDomain} from "tldts";
import {radar as queryRadar} from "./rsshub.js";
import {lookup} from "./providers.js";
import {publicHost} from "../public-web.js";
import {hubRoot, routeUrl} from "../url.js";

function serverTitle(label) {
	const doc = parseDocument(label);
	const node = DomUtils.findOne(el => el.attribs.class?.split(/\s+/).includes("autocomplete_feed_title"), doc.children);
	return node && DomUtils.textContent(node);
}

export function allowedHub(value, allowed) {
	const root = hubRoot(value);
	if (!root) return;
	const url = new URL(root);
	if (!publicHost(url.hostname)) return;
	if (allowed.length ? allowed.some(item => hubRoot(item) === root) : !url.port) return root;
}

// 与网页探查共用出站策略，但 Radar 不跟随任何重定向。
async function radarRequest(endpoint, options, request) {
	const response = await request(new URL(endpoint), options);
	if (!response.ok || !response.body) return response;
	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let size = 0, body = "";
	while (true) {
		const {done, value} = await reader.read();
		if (done) return {ok: true, text: () => body + decoder.decode()};
		if ((size += value.byteLength) > 2 ** 21) {
			await reader.cancel();
			throw Error("Radar 响应过大");
		}
		body += decoder.decode(value, {stream: true});
	}
}

export async function findCloud({url, keyword, providers, hub, policy}) {
	const jobs = [];
	if (url && providers.includes("rsshub") && hub.instance) {
		jobs.push(queryRadar(url.href, hub.instance, getDomain,
			(endpoint, options) => radarRequest(endpoint, options, policy.request),
			{key: hub.key, strict: true}
		).then(items => items.map(item => ({
			...item, link: routeUrl(item.link, hub.instance, hub.outputKey, "rsshub")
		}))).catch(error => {
			hub.error = error;
			return [];
		}));
	}
	const term = keyword.trim() || url?.hostname;
	for (const provider of ["feedly","inoreader"]) {
		if (providers.includes(provider) && term) jobs.push(lookup(provider, term, fetch, serverTitle));
	}
	const results = await Promise.allSettled(jobs);
	return results.flatMap(result => result.status === "fulfilled" ? result.value : []);
}
