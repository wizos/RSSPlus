import test from "node:test";
import assert from "node:assert/strict";
import {getDomain} from "tldts";
import {radar} from "../src/cloud/rsshub.js";
import vercel from "../api/index.js";
import {onRequest} from "../functions/api/[[path]].js";
import {handleRequest} from "../src/app.js";

const base = "https://feeds.example.net/hub";
const query = (path, body) => new Request("https://example.org/api/" + path, {
	method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body)
});
const params = {url:"https://www.example.co.uk/profile/abc", rsshub:base, rsshubKey:"a&b #?", providers:"rsshub"};

test("三个入口共享认证，默认不回传 key，显式开启后仅用于实例路径", async () => {
	for (const mode of ["rsshub","cloud","search"]) {
		for (const includeKey of [false,true]) {
			let target, options;
			const response = await handleRequest(query(mode, {...params, includeKey}), {}, (url, init) => {
				target = url;
				options = init;
				return Response.json(rules);
			});
			assert.equal(target.pathname, "/hub/api/radar/rules/example.co.uk");
			assert.equal(target.searchParams.get("key"), params.rsshubKey);
			assert.equal(options.redirect,"error");
			assert.equal(options.cache,"no-store");
			assert.equal(response.status,200);
			assert.equal((await response.json())[0].link, base + "/posts/abc" + (includeKey ? "?key=a%26b+%23%3F" : ""));
		}
	}
});

test("拒绝本地实例、密钥目的地覆盖及重定向，错误不反射密钥", async () => {
	let calls = 0;
	const send = req => handleRequest(req, {}, () => { calls++; return Response.redirect("https://other.example/"); });
	for (const rsshub of ["https://127.0.0.1","http://example.org","https://[::1]",base+"?key=test","https://user@host.example"]) {
		assert.equal((await send(query("rsshub", {...params,rsshub}))).status,400);
	}
	for (const suffix of ["?rsshub=https://other.example","?rsshubKey=test"]) {
		assert.equal((await send(query("rsshub"+suffix, params))).status,400);
	}
	assert.equal(calls,0);
	const response = await send(query("rsshub", params));
	assert.equal(response.status,502);
	assert.equal(calls,1);
	assert.ok(!(await response.text()).includes(params.rsshubKey));
});

test("拒绝认证时独立接口报错，聚合保留其他结果，网页声明不附密钥", async () => {
	const deny = () => new Response("denied",{status:403});
	assert.equal((await handleRequest(query("rsshub", params), {}, deny)).status,403);
	const response = await handleRequest(query("search", {...params, includeKey:true, url:"https://x.com/Test",
		res:'<link rel="alternate" type="application/rss+xml" href="https://feeds.example.net/hub/official">'}), {}, deny);
	assert.equal(response.headers.get("X-RSSHub-Status"),"403");
	const [official, rule] = await response.json();
	assert.equal(official.link,base+"/official");
	assert.equal(new URL(rule.link).searchParams.get("key"),params.rsshubKey);
});

test("目录独立路由强制只查对应服务商", async t => {
	const calls = [];
	t.mock.method(globalThis,"fetch", async endpoint => {
		calls.push(new URL(endpoint).hostname);
		return Response.json([]);
	});
	for (const name of ["feedly","inoreader"]) {
		const result = await vercel.fetch(new Request("https://example.org/api/"+name+"?q=query&providers=rsshub"));
		assert.equal(result.status,200);
	}
	assert.deepEqual(calls,["feedly.com","www.inoreader.com"]);
});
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
	assert.deepEqual(await call(base, "https://other.example.net"), []);
	assert.deepEqual(await call("https://rsshub.app", "https://rsshub.app"), []);
	assert.equal(fetch.mock.callCount(), 0);
	const expected = [{link: base + "/posts/abc", title: "动态", source: "rsshub"}];
	assert.deepEqual(await call(base, ""), expected);
	assert.deepEqual(await call(base, base), expected);
	assert.deepEqual(await call(base, base, "search"), expected);
});
