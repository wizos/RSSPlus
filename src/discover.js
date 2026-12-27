import {Parser} from "htmlparser2";

export function webUrl(value, base) {
	if (typeof value !== "string" || !value.trim() || !URL.canParse(value, base)) return;
	const url = new URL(value, base);
	if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url;
}

export function discover(url, text) {
	const links = [];
	let base, root, title = "", inTitle = false, template = 0;
	const official = (link, name) => ({link, title: name?.trim() || link, source: "official"});
	if (text.trimStart().startsWith("{")) {
		try {
			const json = JSON.parse(text);
			if (/^https:\/\/jsonfeed\.org\/version\/1(?:\.1)?$/.test(json.version) && Array.isArray(json.items)) {
				return [official(url, typeof json.title === "string" ? json.title : "")];
			}
		} catch {}
		return [];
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

// 只跟随管理员显式授权的 HTTPS 站点，逐跳复核。
export async function inspectPage(url, origins) {
	const signal = AbortSignal.timeout(5000);
	for (let hop = 0; hop <= 3; hop++) {
		if (url?.protocol !== "https:" || !origins.includes(url.origin)) return [];
		const response = await fetch(url, {redirect: "manual", signal, credentials: "omit"});
		if ([301, 302, 303, 307, 308].includes(response.status)) {
			await response.body?.cancel();
			url = webUrl(response.headers.get("location"), url);
			continue;
		}
		if (!response.ok || !response.body) return [];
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
			html += decoder.decode(value, {stream: true});
		}
	}
	return [];
}
