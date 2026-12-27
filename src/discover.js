import {canRead} from "./public-web.js";
import {Parser} from "htmlparser2";

import {webUrl, jsonFeed} from "./url.js";
export {webUrl};

export function discover(url, text) {
	const links = [];
	let base, root, title = "", inTitle = false, template = 0;
	const official = (link, name) => ({link, title: name?.trim() || link, source: "official"});
	if (text.trimStart().startsWith("{")) {
		const json = jsonFeed(text);
		return json ? [official(url, typeof json.title === "string" ? json.title : "")] : [];
	}
	new Parser({
		onopentag(tag, attrs) {
			root ??= tag;
			if (tag === "template") template++;
			if (template) return;
			if (tag === "title" && !title) inTitle = true;
			if (tag === "base" && attrs.href) base ??= webUrl(attrs.href, url);
			if (tag === "link" && attrs.rel?.toLowerCase().split(/\s+/).includes("alternate") &&
				/^application\/(?:rss\+xml|atom\+xml|rdf\+xml|feed\+json)$/i.test(attrs.type?.split(";")[0].trim())) {
				links.push(attrs);
			}
		},
		ontext(value) { if (inTitle) title += value; },
		onclosetag(tag) {
			if (tag === "title") inTitle = false;
			if (tag === "template") template--;
		}
	}).end(text);
	if (root === "feed" || root === "rss" || (root === "rdf:rdf" && /<channel\b/i.test(text))) {
		return [official(url, title)];
	}
	const feeds = [];
	for (const attrs of links) {
		const link = webUrl(attrs.href, base || url);
		if (link) feeds.push(official(link.href, attrs.title || title));
	}
	return feeds;
}

// 每一跳独立检查，绝不让底层自动跟随重定向。
export async function inspectPage(url, policy) {
	const signal = AbortSignal.timeout(5000);
	for (let hop = 0; hop <= 3; hop++) {
		if (!canRead(url, policy)) return [];
		const response = await policy.request(url, {redirect: "manual", signal, credentials: "omit"});
		if ([301, 302, 303, 307, 308].includes(response.status)) {
			await response.body?.cancel();
			url = webUrl(response.headers.get("location"), url);
			continue;
		}
		if (!response.ok || !response.body) { await response.body?.cancel(); return []; }
		const reader = response.body.getReader();
		const decoder = new TextDecoder();
		let bytes = 0, html = "";
		while (true) {
			const {done, value} = await reader.read();
			if (done) return discover(url.href, html + decoder.decode());
			if ((bytes += value.length) > 2 ** 21) {
				await reader.cancel();
				return [];
			}
			const start = Math.max(html.length - 12, 0);
			html += decoder.decode(value, {stream: true});
			if (/<\/head\s*>/i.test(html.slice(start)) && /text\/html/i.test(response.headers.get("content-type"))) {
				await reader.cancel();
				return discover(url.href, html);
			}
		}
	}
	return [];
}
