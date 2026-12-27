import {routeUrl} from "./url.js";
import {findRules} from "./rules.js";
import {discover, inspectPage, webUrl} from "./discover.js";
import {findCloud} from "./cloud/index.js";

export async function search({url, keyword, res, sources, providers, policy, hub}) {
	const jobs = [];
	if (url && sources.includes("discover")) {
		jobs.push(res != null ? discover(url.href, res) : inspectPage(url, policy));
	}
	if (url && sources.includes("rules")) {
		jobs.push(findRules(url.href, res).map(item => ({
			...item, link: hub.instance ? routeUrl(item.link, hub.instance, hub.outputKey, "rules") : item.link, source: "rules"
		})));
	}
	if (sources.includes("cloud")) jobs.push(findCloud({url, keyword, providers, hub, policy}));
	const feeds = new Map();
	for (const result of await Promise.allSettled(jobs)) {
		if (result.status !== "fulfilled") continue;
		for (const item of result.value) {
			const link = webUrl(item.link);
			if (!link) continue;
			link.hash = "";
			if (!feeds.has(link.href)) feeds.set(link.href, item);
		}
	}
	return [...feeds.values()];
}
