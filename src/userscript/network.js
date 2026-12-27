import {getDomain} from "tldts";
import {lookup} from "../cloud/providers.js";
import {radar} from "../cloud/rsshub.js";
import {routeUrl, webUrl, jsonFeed} from "../url.js";
import {findRules} from "../rules.js";

export function request(url, {signal, headers, redirect = "error", limit = 2 ** 21, timeout = 5000} = {}) {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(signal.reason);
		let xhr;
		const stop = () => { clean(); reject(new Error("cancelled")); xhr?.abort(); };
		const clean = () => signal?.removeEventListener("abort", stop);
		xhr = GM_xmlhttpRequest({
			method: "GET", url, headers, redirect, anonymous: true, timeout,
			onprogress: e => { if (e.loaded > limit) stop(); },
			onloadend: clean, onerror: reject, onabort: reject,
			ontimeout: () => { clean(); reject(new DOMException("Request timed out", "TimeoutError")); },
			onload(r) {
				clean();
				if (r.responseText?.length > limit || (redirect === "error" && r.finalUrl && r.finalUrl !== url)) {
					return reject(new Error("Unexpected response"));
				}
				resolve({
					ok: r.status >= 200 && r.status < 300, status: r.status,
					url: r.finalUrl || url,
					type: r.responseHeaders?.match(/^content-type:\s*([^;\r\n]+)/im)?.[1].trim().toLowerCase(),
					text: () => r.responseText, json: () => JSON.parse(r.responseText)
				});
			}
		});
		signal?.addEventListener("abort", stop, {once: true});
	});
}

// 仅在本轮页面会话内缓存，避免将浏览记录、私有实例和密钥写入持久缓存。
const cache = new Map();
export function cached(key, ttl, load, signal) {
	const entry = cache.get(key);
	if (entry && entry.until > Date.now() && !entry.signal?.aborted) return entry.task;
	const next = {until: Date.now() + ttl, signal};
	next.task = Promise.resolve().then(load).then(value => {
		if (signal?.aborted) throw signal.reason;
		next.signal = null;
		if (value?.valid === false || value?.ok === false || value?.length === 0) next.until = Date.now() + 60000;
		return value;
	}).catch(error => {
		if (cache.get(key) === next) cache.delete(key);
		throw error;
	});
	if (cache.size >= 128) cache.delete(cache.keys().next().value);
	cache.set(key, next);
	return next.task;
}

export async function localFeeds(url, html, fallback, find = findRules) {
	try { return find(url, html); }
	catch { return fallback(url); }
}

export async function extraFeeds(url, settings, signal, send = request, report = () => {}, publish = () => {}) {
	const host = new URL(url).hostname;
	let radarStatus = "";
	const jobs = [radar(url, settings.rsshubBase, getDomain, async endpoint => {
		radarStatus = "请求失败，请检查网络、实例地址或跨域授权";
		report("Radar · 查询中…");
		// 私有实例冷启动及首次生成规则可能超过普通目录请求的 5 秒预算。
		const timeout = 20000;
		let response;
		try {
			response = await cached(endpoint, 6 * 3600000, () => send(endpoint, {signal, timeout}), signal);
		} catch (error) {
			if (error?.name === "TimeoutError") radarStatus = "请求超时（20 秒）";
			throw error;
		}
		radarStatus = response.ok ? "未返回有效规则" : "HTTP " + response.status;
		if (!response.ok) {
			if (response.status === 403) {
				const message = await response.text();
				if (message.includes("Authentication failed. Access denied.")) {
					radarStatus += settings.rsshubAccessKey ? "：RSSHub 拒绝了已发送的密钥" : "：未发送 RSSHub 密钥";
				} else if (/cf-chl-|challenge-platform|Just a moment/i.test(message)) {
					radarStatus += "：网关要求浏览器验证";
				}
			}
			return response;
		}
		const body = await response.text();
		if (!body.trim()) { radarStatus = "实例未返回该域名的规则"; return response; }
		const parsed = JSON.parse(body);
		radarStatus = parsed && typeof parsed === "object" ? "已返回规则，当前路径未匹配" : "规则格式异常";
		return {ok:true, text: () => body};
	}, {key: settings.rsshubAccessKey})];
	for (const provider of ["feedly", "inoreader"]) {
		if (!settings[provider] || !getDomain(host) || /\.(local|internal|localhost|lan|arpa)$/.test(host)) continue;
		jobs.push(cached(provider + ":" + host, 900000, () =>
			lookup(provider, host, endpoint => send(endpoint, {signal})), signal));
	}
	const results = await Promise.all(jobs.map(async (job, index) => {
		const items = await job.catch(() => []);
		if (signal?.aborted) return [];
		if (index === 0 && radarStatus) {
			report("Radar · " + (items.length ? "已匹配 " + items.length + " 条" : radarStatus));
		}
		const batch = index === 0 ? items : items.slice(0, 10);
		if (batch.length) publish(batch);
		return batch;
	}));
	return results.flat();
}

export function resolveFeed({url, source}, settings) {
	return routeUrl(url, settings.rsshubBase, settings.rsshubAccessKey, source);
}

export function isFeed(url, text) {
	const body = text.trimStart().replace(/^<\?xml[^>]*>\s*/i, "").replace(/^(?:<!--[\s\S]*?-->\s*)+/, "");
	return /^(?:<rss\b|<feed\b|<rdf:rdf\b)/i.test(body) || (body.startsWith("{") && !!jsonFeed(body));
}

export async function verify(url, signal, send = request, allowRedirect = false) {
	const secret = new URL(url).searchParams.has("key");
	const options = {signal, redirect: !secret && allowRedirect ? "follow" : "error", limit: 256 * 1024};
	let response = await send(url, {...options, headers: {Range: "bytes=0-65535"}});
	if (response.status === 416 || (response.status === 206 && response.text().trimStart().startsWith("{"))) {
		response = await send(url, options);
	}
	const valid = response.ok && isFeed(url, response.text());
	const status = valid ? "" : [401,403,429].includes(response.status) ? "HTTP " + response.status :
		response.status >= 500 ? "暂不可用" : "未验证";
	return {valid, status, targetUrl: webUrl(response.url)?.href || url};
}
