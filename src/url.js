export function webUrl(value, base) {
	if (typeof value !== "string" || !value.trim() || !URL.canParse(value, base)) return;
	const url = new URL(value, base);
	if (/^https?:$/.test(url.protocol) && !url.username && !url.password) return url;
}


export function hubRoot(value) {
	const url = webUrl(value);
	if (!url || url.protocol !== "https:" || /[?#]/.test(value) || /(^|\.)rsshub\.app\.?$/.test(url.hostname)) return;
	return url.href.replace(/\/+$/, "");
}

// 仅重写可信规则产生的公共路由。网页声明和目录候选不得附加私有密钥。
export function routeUrl(value, instance, key, source) {
	const link = webUrl(value);
	if (!link) return;
	link.hash = "";
	if (source !== "rules" && source !== "rsshub") return link.href;
	const base = webUrl(instance || "https://rsshub.app");
	if (!base || base.search || base.hash) return link.href;
	const prefix = base.pathname.replace(/\/+$/, "") + "/";
	const mapped = source === "rules" && link.origin === "https://rsshub.app";
	if (mapped) {
		link.protocol = base.protocol;
		link.hostname = base.hostname;
		link.port = base.port;
		link.pathname = prefix + link.pathname.slice(1);
	}
	if (key && (mapped || source === "rsshub") && link.origin === base.origin && link.pathname.startsWith(prefix)) {
		link.searchParams.set("key", key);
	}
	return link.href;
}

export function jsonFeed(text) {
	try {
		const data = JSON.parse(text);
		if (/^https:\/\/jsonfeed\.org\/version\/1(?:\.1)?$/.test(data?.version) && Array.isArray(data.items)) return data;
	} catch { /* 非 JSON Feed */ }
}
