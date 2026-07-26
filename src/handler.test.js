import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";

import {findRSS, handler as sourceHandler} from "./handler.js";
import {findRSS as serverFindRSS, handler as httpHandler} from "../server/handler.js";

test("三个兼容入口共用同一份规则", async () => {
	assert.equal(sourceHandler, findRSS);
	assert.equal(serverFindRSS, findRSS);

	const source = await readFile(new URL("../Ruler.js", import.meta.url), "utf8");
	const ruler = Function(`"use strict"; return (${source})`)();
	assert.deepEqual(ruler.find("https://x.com/Haneristy"), findRSS("https://x.com/Haneristy"));
});

test("Twitter 和 X 用户页", () => {
	assert.equal(findRSS("https://x.com/Haneristy")[0].link, "https://rsshub.app/twitter/user/Haneristy");
	assert.equal(findRSS("https://x.com/Haneristy/with_replies")[0].link, "https://rsshub.app/twitter/user/Haneristy/includeReplies=1");
	assert.equal(findRSS("https://twitter.com/Haneristy/with_replies?lang=zh")[0].link, "https://rsshub.app/twitter/user/Haneristy/includeReplies=1");
	assert.deepEqual(findRSS("https://x.com/home"), []);
});

test("只匹配输入 URL 的真实域名", () => {
	assert.deepEqual(findRSS("https://example.com/?next=https://x.com/Haneristy"), []);
	assert.deepEqual(findRSS("not even a URL twitter.com/Haneristy"), []);
});

test("修复已知规则错误", () => {
	assert.equal(findRSS("https://www.jianshu.com/c/abc123")[1].link, "https://rsshub.app/jianshu/collection/abc123");
	assert.equal(findRSS("https://github.com/orgs/community/discussions")[0].link, "https://github.com/orgs/community/discussions.atom");
	assert.equal(findRSS("https://search.smzdm.com/?s=%E5%A5%B3%E8%A3%85")[0].link, "https://rsshub.app/smzdm/keyword/%E5%A5%B3%E8%A3%85");
	assert.equal(findRSS("https://www.ebay.com/sch/i.html?_nkw=drone")[0].link, "https://www.ebay.com/sch/i.html?_nkw=drone&_rss=1");
	assert.deepEqual(findRSS("https://www.ebay.com/sch/i.html?_rss=1"), []);
	assert.deepEqual(findRSS("https://www.zhihu.com/collection/"), []);
});

test("失效服务使用当前来源或停止返回", () => {
	assert.deepEqual(findRSS("https://readhub.cn/").map(({link}) => link), [
		"https://rsshub.app/readhub",
		"https://rsshub.app/readhub/news",
		"https://rsshub.app/readhub/medical",
		"https://rsshub.app/readhub/financial_express",
	]);
	assert.deepEqual(findRSS("https://weibo.com/u/1452388845"), [
		{title: "博主 RSS", link: "https://rsshub.app/weibo/user/1452388845"},
	]);
	assert.deepEqual(findRSS("https://panda.tv/10300"), []);
	assert.equal(findRSS("https://www.nytimes.com/section/business")[0].link, "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml");
	assert.equal(findRSS("https://compactmag.com/")[0].link, "https://www.compactmag.com/rss/");
});

test("页面 HTML 不匹配时不抛异常", () => {
	assert.deepEqual(findRSS("https://www.bilibili.com/video/BV1xx", "<html></html>"), []);
	assert.deepEqual(findRSS("https://podtail.com/podcast/example/", "<html></html>"), []);
});

test("HTTP 入口同时传递 url 和 res", async () => {
	const body = {
		url: "https://www.bilibili.com/video/BV1xx",
		res: '<div class="up-info_right"><a href="//space.bilibili.com/88461692">UP</a></div>',
	};
	const response = await httpHandler(new Request("https://rssplus.example/api/find", {
		method: "POST",
		headers: {"content-type": "application/json"},
		body: JSON.stringify(body),
	}));

	assert.equal(response.status, 200);
	assert.deepEqual(await response.json(), [{title: "UP的投稿视频", link: "https://rsshub.app/bilibili/user/video/88461692"}]);
});
