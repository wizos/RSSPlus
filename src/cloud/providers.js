import {webUrl} from "../url.js";

// template 内容不挂入网页，仅读取标题文本。
function browserTitle(label) {
	const template = document.createElement("template");
	template.innerHTML = label;
	return template.content.querySelector(".autocomplete_feed_title")?.textContent;
}

export async function lookup(source, query, request = fetch, parseTitle = browserTitle) {
	const term = encodeURIComponent(query);
	const endpoint = source === "feedly"
		? "https://feedly.com/v3/search/feeds?query=" + term + "&n=50"
		: "https://www.inoreader.com/autocomplete.php?term=" + term + "&origin=smart_search&filter_type=subscription&filter_id=45038614";
	const response = await request(endpoint, {signal: AbortSignal.timeout(5000), redirect: "error", credentials: "omit", referrerPolicy: "no-referrer"});
	if (!response.ok) return [];
	const data = await response.json();
	const feeds = [];
	for (const item of Array.isArray(data) ? data : data.results || []) {
		let title = item?.title;
		let value = item?.feedId || item?.id;
		if (source === "inoreader") {
			if (item?.type !== "feed") continue;
			value = item.value;
			if (item.label) title = parseTitle(String(item.label)) || title;
		}
		const url = typeof value === "string" && webUrl(value.replace(/^feed\//, ""));
		if (url) feeds.push({title: typeof title === "string" && title.trim() || url.href, link: url.href, source});
	}
	return feeds;
}
