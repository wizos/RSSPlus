import {getDomain} from "tldts";
import {radar as queryRadar} from "./rsshub.js";
import {lookup} from "./providers.js";

export async function findCloud({url, keyword, providers, instance, allowed}) {
	const jobs = [];
	if (url && providers.includes("rsshub") && typeof instance === "string" && instance.startsWith("https://") &&
		allowed.some(s => s.replace(/\/+$/, "") === instance.replace(/\/+$/, ""))) {
		jobs.push(queryRadar(url.href, instance, getDomain));
	}
	const term = keyword.trim() || url?.hostname;
	for (const provider of ["feedly","inoreader"]) {
		if (providers.includes(provider) && term) jobs.push(lookup(provider, term));
	}
	const results = await Promise.allSettled(jobs);
	return results.flatMap(result => result.status === "fulfilled" ? result.value : []);
}
