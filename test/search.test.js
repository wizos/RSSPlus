import test from "node:test";
import assert from "node:assert/strict";
import vercel from "../api/index.js";
import {onRequest} from "../functions/api/[[path]].js";

const post = (body, mode = "search") => new Request("https://example.org/api/" + mode, {method: "POST", body: JSON.stringify(body)});
const url = "https://example.org/Blog";
test("网页声明优先，跨来源去重时保留路径大小写，两个部署入口一致", async t => {
	const mock = t.mock.method(globalThis, "fetch", async endpoint => {
		if (endpoint.includes("feedly.com")) return Response.json({results: [
			{feedId: "feed/https://example.org/A.xml", title: "duplicate"},
			{feedId: "feed/https://example.org/a.xml", title: "other"}
		]});
		return Response.json([{type: "feed", label: '<span class="autocomplete_feed_title">A &amp; B</span>', value: "https://example.org/b"}]);
	});
	const body = {url: url + "?token=secret", res: '<LINK href="../A.xml#x" TYPE="application/rss+xml; charset=UTF-8" rel="alternate" title="官网"><base href="/news/">'};
	for (const response of [await vercel.fetch(post(body)), await onRequest({request: post(body), env: {}})]) {
		assert.deepEqual(await response.json(), [
			{link: "https://example.org/A.xml#x", title: "官网", source: "official"},
			{link: "https://example.org/a.xml", title: "other", source: "feedly"},
			{link: "https://example.org/b", title: "A & B", source: "inoreader"}
		]);
	}
	assert.ok(mock.mock.calls.every(c => !c.arguments[0].includes("secret")));
});

test("直接识别订阅格式，未授权站点和跨站重定向不发出额外请求", async t => {
	const mock = t.mock.method(globalThis, "fetch", () => Response.redirect("https://other.example/"));
	for (const res of ["<rss><channel/></rss>", "<feed/>", "<rdf:RDF><channel/></rdf:RDF>",
		'{"version":"https://jsonfeed.org/version/1.1","items":[]}']) {
		const response = await onRequest({request: post({url, res}, "discover"), env: {}});
		assert.equal((await response.json())[0].link, url);
	}
	assert.equal((await onRequest({request: post({url}, "discover"), env: {}})).status, 403);
	await onRequest({request: post({url}, "discover"), env: {DISCOVER_ALLOWED_ORIGINS: "https://example.org"}});
	assert.equal(mock.mock.callCount(), 1);
});

test("搜索服务失败不影响内置结果", async t => {
	t.mock.method(globalThis, "fetch", async () => { throw Error("offline"); });
	const response = await vercel.fetch(post({url: "https://x.com/Test"}));
	assert.equal((await response.json())[0].source, "rules");
	assert.equal((await vercel.fetch(post({q: "test", providers: "unknown"}))).status, 400);
});
