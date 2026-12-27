import test from "node:test";
import assert from "node:assert/strict";
import {getDomain} from "tldts";
import {radar} from "../src/cloud/rsshub.js";
import vercel from "../api/index.js";
import {onRequest} from "../functions/api/[[path]].js";

const base = "https://feeds.example.net/hub";
const rules = {www: [
	{source: ["/profile/:user"], target: "/posts/:user/:extra?", title: "动态"},
	{source: ["/forum?fid=:id", "/forum?fid-:id.html"], target: "/board/:id"},
	{source: ["/search?q=:term"], target: "/search/:term"},
	{source: ["/#/post/:id"], target: "/post/:id"},
	{source: ["/profile/:user"], target: "/bad/:missing"},
	{source: ["/list-:group-:page.htm"], target: "/list/:group"},
]};
test("路径、查询、Hash 和必填参数", async () => {
	for (const [path, target] of [["/profile/AbC", "/posts/AbC"], ["/forum?fid=5", "/board/5"],
		["/list-8-2.htm", "/list/8"], ["/forum?fid-5.html", "/board/5"], ["/search?q=a%2Fb", "/search/a%2Fb"], ["/#/post/2", "/post/2"]]) {
		const items = await radar("https://www.example.co.uk" + path, base, getDomain, endpoint => {
			assert.equal(endpoint, base + "/api/radar/rules/example.co.uk");
			return Response.json(rules);
		});
		assert.deepEqual(items.map(item => item.link), [base + target]);
	}
});

test("私有实例须显式指定且已授权，旧接口始终离线", async t => {
	const fetch = t.mock.method(globalThis, "fetch", () => Response.json(rules));
	const call = (rsshub, allowed, mode = "cloud") => onRequest({
		request: new Request("https://example.org/api/" + mode, {method: "POST",
			body: JSON.stringify({url: "https://www.example.co.uk/profile/abc", rsshub, providers: "rsshub"})}),
		env: {RSSHUB_ALLOWED_INSTANCES: allowed},
	}).then(r => r.json());
	await vercel.fetch(new Request("https://example.org/api/find?url=https://x.com/test&rsshub=" + base));
	assert.deepEqual(await call(undefined, base), []);
	assert.deepEqual(await call(base, ""), []);
	assert.deepEqual(await call("https://rsshub.app", "https://rsshub.app"), []);
	assert.equal(fetch.mock.callCount(), 0);
	const expected = [{link: base + "/posts/abc", title: "动态", source: "rsshub"}];
	assert.deepEqual(await call(base, base), expected);
	assert.deepEqual(await call(base, base, "search"), expected);
});
