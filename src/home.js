import {findRules} from "./rules.js";
import {radar} from "./cloud/rsshub.js";
import {webUrl, routeUrl, hubRoot} from "./url.js";

const form = document.querySelector("form");
const status = document.querySelector("[role=status]");
const results = document.querySelector("section");
const secret = document.querySelector("#hub-key");
const toggle = form.querySelector(".secret button");
toggle.onclick = () => {
	const visible = secret.type === "password";
	secret.type = visible ? "text" : "password";
	toggle.setAttribute("aria-pressed", String(visible));
	toggle.setAttribute("aria-label", visible ? "隐藏密钥" : "显示密钥");
};

async function api(path, params) {
	const response = await fetch("/api/" + path + "?" + new URLSearchParams(params), {signal: AbortSignal.timeout(8000)});
	const data = await response.json();
	if (!response.ok) throw Error(data.error);
	return data;
}

function render(item, link) {
	const row = document.createElement("article");
	const info = document.createElement("div");
	const title = document.createElement("b");
	const anchor = document.createElement("a");
	const button = document.createElement("button");
	title.textContent = item.title + " · " + item.source;
	anchor.href = anchor.textContent = link;
	anchor.target = "_blank";
	anchor.rel = "noopener noreferrer";
	button.textContent = "复制";
	button.onclick = async () => {
		try { await navigator.clipboard.writeText(link); button.textContent = "已复制"; }
		catch { button.textContent = "请手动复制"; }
	};
	info.append(title, document.createElement("br"), anchor);
	row.append(info, button);
	results.append(row);
}

form.onsubmit = async event => {
	event.preventDefault();
	const input = new FormData(form);
	const term = input.get("term").trim();
	const page = webUrl(term) || (/^[^\s/:]+\.[^\s:]+/.test(term) && webUrl("https://" + term));
	const address = input.get("hub").trim();
	const hub = hubRoot(address);
	const key = secret.value;
	const outputKey = input.has("includeKey") ? key : undefined;
	results.replaceChildren();
	if ((address || key) && (!hub || !page)) {
		status.textContent = "请提供网页地址和自定义 HTTPS 实例根地址，不含查询参数或密钥。";
		return;
	}
	const jobs = [];
	if (page && input.has("rules")) jobs.push(findRules(page.href).map(item => ({...item, link: routeUrl(item.link, hub, outputKey, "rules"), source: "内置规则"})));
	if (page && input.has("page")) jobs.push(api("discover", {url: page.href}));
	if (page && hub) jobs.push(import("tldts")
		.then(({getDomain}) => radar(page.href, hub, getDomain, fetch, {key, strict:true}))
		.then(items => items.map(item => ({...item, link: routeUrl(item.link, hub, outputKey, "rsshub")}))));
	for (const provider of ["feedly", "inoreader"]) {
		if (!input.has(provider)) continue;
		const q = page ? page.hostname : term;
		jobs.push(import("./cloud/providers.js").then(({lookup}) => lookup(provider, q)).catch(() => api(provider, {q})));
	}
	if (!jobs.length) {
		status.textContent = "请输入网页地址并选择来源，或勾选 Feedly / Inoreader 搜索关键词。";
		return;
	}
	const button = form.querySelector("button");
	button.disabled = true;
	status.textContent = "查询中…";
	const seen = new Set();
	const errors = [];
	for (const result of await Promise.allSettled(jobs)) {
		if (result.status === "rejected") { errors.push(result.reason.message); continue; }
		for (const item of result.value) {
			const url = webUrl(item.link);
			if (!url) continue;
			url.hash = "";
			if (seen.has(url.href)) continue;
			seen.add(url.href);
			render(item, url.href);
		}
	}
	status.textContent = ["找到 " + seen.size + " 个订阅源", ...errors].join(" · ");
	button.disabled = false;
};
