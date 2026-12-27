import test from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {localFeeds, extraFeeds, resolveFeed, verify, cached} from "../src/userscript/network.js";
import {handleRequest} from "../src/app.js";

test("独立脚本无需动态求值或远程资源", async () => {
	const text = await readFile("userscript/rssplus.user.js", "utf8");
	assert.ok(text.startsWith("// ==UserScript=="));
	assert.match(text, /^\/\/ @connect\s+\*$/m);
	assert.doesNotMatch(text, /@require|@resource|GM_getResourceText|\bFunction\(|\beval\(/);
});

test("Bluesky 个人主页使用私有实例的根域 Radar 声明", async () => {
	const settings = {rsshubBase: "https://private.example"};
	const items = await extraFeeds("https://bsky.app/profile/pikaloveu.bsky.social", settings, undefined, async url => {
		assert.equal(url, "https://private.example/api/radar/rules/bsky.app");
		return Response.json({".": [{source:["/profile/:handle"], target:"/bsky/profile/:handle/:routeParams?", title:"Post"}]});
	});
	assert.equal(items[0].link, "https://private.example/bsky/profile/pikaloveu.bsky.social");
});

test("规则空结果不兜底、不读 HTML；只有异常才回退", async () => {
	let fallback = 0, html = 0;
	const args = [() => {html++; return "";}, () => {fallback++; return [];}];
	assert.deepEqual(await localFeeds("https://example.org/", ...args), []);
	const [feed] = await localFeeds("https://x.com/Test/with_replies#top", ...args);
	assert.equal(feed.link, "https://rsshub.app/twitter/user/Test/includeReplies=1");
	assert.equal(html + fallback, 0);
	await localFeeds("https://weibo.com/Test", ...args);
	assert.equal(html, 1);
	await localFeeds("https://example.org/", ...args, () => { throw Error(); });
	assert.equal(fallback, 1);
});

test("目录独立开关、域名查询和会话缓存", async () => {
	const calls = [];
	const send = async url => {
		calls.push(url);
		return Response.json(url.includes("feedly.com") ?
			{results:[{feedId:"feed/https://example.org/rss"}]} :
			[{type:"feed",value:"https://example.org/atom"}]);
	};
	const run = options => extraFeeds("https://www.example.org/private?q=secret", options, undefined, send);
	assert.deepEqual(await run({}), []);
	assert.equal(calls.length, 0);
	assert.equal((await run({inoreader:true}))[0].source, "inoreader");
	assert.equal((await run({feedly:true, inoreader:true})).length, 2);
	assert.equal(calls.length, 2);
	assert.ok(calls.every(url => url.includes("www.example.org") && !url.includes("secret")));
});

test("先替换实例与认证再验证，网页声明和外站不附加密钥", async () => {
	const settings = {rsshubBase:"https://private.example/hub/", rsshubAccessKey:"a&b"};
	const feed = (url, source) => resolveFeed({url, source}, settings);
	const expected = "https://private.example/hub/posts?key=a%26b";
	assert.equal(feed("https://rsshub.app/posts", "rules"), expected);
	assert.equal(feed("https://private.example/hub/posts", "rsshub"), expected);
	for (const url of ["https://rsshub.app.other.com/posts","https://private.example/hub/posts"]) {
		assert.equal(feed(url), url);
	}
	const [item] = await extraFeeds("https://www.example.com/test", settings, undefined, async url => {
		assert.equal(url,"https://private.example/hub/api/radar/rules/example.com?key=a%26b");
		return Response.json({www:[{source:["/test"],target:"/posts"}]});
	});
	assert.equal(feed(item.link, item.source), expected);
});

test("格式校验、状态与取消后重试", async () => {
	const check = (body, status = 200) => verify("https://example.org/a", undefined, async () =>
		({text: () => body, ok:status === 200, status}));
	assert.ok((await check("<feed/>")).valid);
	assert.ok((await check('{"version":"https://jsonfeed.org/version/1.1","items":[]}')).valid);
	assert.equal((await check("<urlset/>")).valid, false);
	assert.equal((await check("{}")).valid, false);
	assert.equal((await check("", 429)).status, "HTTP 429");
	const controller = new AbortController();
	const old = cached("old", 5000, () => 1, controller.signal);
	controller.abort();
	assert.equal(await cached("old", 5000, () => 2), 2);
	await assert.rejects(old, {name:"AbortError"});
});

test("公开探查逐跳限制，提供空正文也不下载", async () => {
	const env = {DISCOVER_REMOTE_ENABLED:"true"};
	let count = 0;
	const run = (url, res) => handleRequest(new Request("https://example.org/api/discover", {
		method:"POST", body:JSON.stringify({url,res})
	}), env, async () => {
		count++;
		return Response.redirect("https://127.0.0.1/feed");
	});
	for (const url of ["http://localhost","http://[::1]","http://192.168.0.1","http://[::ffff:127.0.0.1]"]) {
		assert.equal((await run(url)).status, 403);
	}
	assert.deepEqual(await (await run("https://example.org","")).json(), []);
	assert.equal(count, 0);
	assert.deepEqual(await (await run("https://example.org")).json(), []);
	assert.equal(count, 1);
});
test("Radar 403 区分鉴权和网关，不展示密钥", async () => {
	for (const [key, body, reason] of [["", "Authentication failed. Access denied.", "未发送"],
		["example-secret", "Authentication failed. Access denied.", "拒绝了已发送"],
		["example-secret", "Just a moment", "网关"]]) {
		let status;
		await extraFeeds("https://bsky.app/profile/test", {rsshubBase:"https://hub.example/" + reason, rsshubAccessKey:key},
			undefined, async () => new Response(body, {status:403}), text => status = text);
		assert.ok(status.includes(reason));
		assert.ok(!status.includes("example-secret"));
	}
});

test("慢 Radar 不阻塞目录，超时单独报告且下次可重试", async () => {
	const options = {rsshubBase:"https://slow.example", feedly:true};
	let fail, status;
	const batches = [];
	const send = async (url, config) => {
		if (url.includes("/api/radar/")) {
			assert.equal(config.timeout, 20000);
			return new Promise((_, reject) => { fail = reject; });
		}
		return Response.json({results:[{feedId:"feed/https://slow.example/rss"}]});
	};
	const page = "https://bsky.app/profile/test";
	const job = extraFeeds(page, options, undefined, send, s => status = s, items => batches.push(items));
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(batches[0][0].source, "feedly");
	fail(new DOMException("timeout", "TimeoutError"));
	await job;
	assert.match(status, /超时/);
	const retry = await extraFeeds(page, {...options, feedly:false}, undefined, async () =>
		Response.json({".":[{source:["/profile/:handle"], target:"/bsky/profile/:handle"}]}));
	assert.equal(retry[0].link, "https://slow.example/bsky/profile/test");
});
