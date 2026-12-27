// 同时生成到 Ruler.js，域名解析和请求由调用方提供。
export async function radar(url, instance, getDomain, request = fetch) {
	if (!instance) return [];
	try {
		const base = new URL(instance);
		const page = new URL(url);
		if (!/^https?:$/.test(page.protocol) || !/^https?:$/.test(base.protocol) ||
			base.username || base.password || base.search || base.hash ||
			/(^|\.)rsshub\.app\.?$/.test(base.hostname)) return [];
		const domain = getDomain(page.hostname);
		if (!domain) return [];
		const sub = page.hostname === domain ? "." : page.hostname.slice(0, -domain.length - 1);
		const root = base.href.replace(/\/+$/, "");
		const response = await request(root + "/api/radar/rules/" + domain, {
			redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
			signal: AbortSignal.timeout(5000)
		});
		if (!response.ok) return [];
		const rules = JSON.parse(await response.text());
		const feeds = new Map();

		// 只解释命名参数，分隔符按字面量匹配。
		function capture(pattern, value, params, encoded = false) {
			if (value == null) return false;
			const parts = pattern.split(/:([a-zA-Z_]\w*)/);
			if (parts.length === 1) return pattern === value;
			if (!value.startsWith(parts[0])) return false;
			let start = parts[0].length;
			for (let i = 1; i < parts.length; i += 2) {
				const separator = parts[i + 1];
				const last = i + 2 === parts.length;
				if (last && !value.endsWith(separator)) return false;
				const end = last ? value.length - separator.length : value.indexOf(separator, start);
				if (end <= start) return false;
				const raw = value.slice(start, end);
				params.set(parts[i], encoded ? decodeURIComponent(raw) : raw);
				start = end + separator.length;
			}
			return true;
		}
		function matchPath(pattern, value, params) {
			const parts = pattern.replace(/\/$/, "").split("/");
			const actual = value.replace(/\/$/, "").split("/");
			return parts.length === actual.length && parts.every((p,i) => capture(p, actual[i], params, true));
		}
		for (const key of [sub, "*"]) {
			if (!Array.isArray(rules[key])) continue;
			for (const rule of rules[key]) {
				const {source, target, title} = rule || {};
				if (!Array.isArray(source) || typeof target !== "string" || !/^\/(?!\/)/.test(target)) continue;
				for (const pattern of source) {
					if (typeof pattern !== "string") continue;
					const params = new Map();
					const [main, hash] = pattern.split("#");
					const [path, query] = main.split("?");
					if (!matchPath(path, page.pathname, params)) continue;
					if (hash && !matchPath(hash, page.hash.slice(1), params)) continue;
					if (![...new URLSearchParams(query)].every(([k,v]) =>
						v ? capture(v, page.searchParams.get(k), params) : [...page.searchParams.keys()].some(name => capture(k, name, params)))) continue;
					let missing = false;
					const route = target.replace(/\/:([a-zA-Z_]\w*)(\?)?(?=\/|$)/g, (_, name, optional) => {
						if (params.has(name)) return "/" + encodeURIComponent(params.get(name));
						if (!optional) missing = true;
						return "";
					});
					if (missing || /[:?#{}*\\]|\/\.{1,2}(\/|$)/.test(route)) continue;
					const link = new URL(root + route).href;
					if (!link.startsWith(root + "/")) continue;
					feeds.set(link, {title: typeof title === "string" ? title : route, link, source: "rsshub"});
				}
			}
		}
		return [...feeds.values()];
	} catch {
		return [];
	}
}
