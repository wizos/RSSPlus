import {DomUtils, parseDocument} from "htmlparser2";
import {webUrl} from "../discover.js";

export async function lookup(source, query) {
	const term = encodeURIComponent(query);
	const endpoint = source === "feedly"
		? "https://feedly.com/v3/search/feeds?query=" + term + "&n=50"
		: "https://www.inoreader.com/autocomplete.php?term=" + term + "&origin=smart_search&filter_type=subscription&filter_id=45038614";
	const response = await fetch(endpoint, {signal: AbortSignal.timeout(5000), redirect: "error"});
	if (!response.ok) return [];
	const data = await response.json();
	const feeds = [];
	for (const item of Array.isArray(data) ? data : data.results || []) {
		let title = item?.title;
		let value = item?.feedId || item?.id;
		if (source === "inoreader") {
			if (item?.type !== "feed") continue;
			value = item.value;
			const doc = parseDocument(String(item.label || ""));
			const node = DomUtils.findOne(el => el.attribs.class?.split(/\s+/).includes("autocomplete_feed_title"), doc.children);
			if (node) title = DomUtils.textContent(node);
		}
		const url = typeof value === "string" && webUrl(value.replace(/^feed\//, ""));
		if (url) feeds.push({title: typeof title === "string" && title.trim() || url.href, link: url.href, source});
	}
	return feeds;
}
