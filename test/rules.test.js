import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";

import {findRules} from "../src/rules.js";
import {handleRequest as httpHandler} from "../src/app.js";

test("旧版 Ruler.find 与内置规则一致", async () => {
	const source = await readFile(new URL("../Ruler.js", import.meta.url), "utf8");
	const ruler = Function(`"use strict"; return (${source})`)();
	assert.deepEqual(ruler.find("https://x.com/Haneristy"), findRules("https://x.com/Haneristy"));
});

test("Twitter 和 X 用户页", () => {
	assert.equal(findRules("https://x.com/Haneristy")[0].link, "https://rsshub.app/twitter/user/Haneristy");
	assert.equal(findRules("https://x.com/Haneristy/with_replies")[0].link, "https://rsshub.app/twitter/user/Haneristy/includeReplies=1");
	assert.equal(findRules("https://twitter.com/Haneristy/with_replies?lang=zh")[0].link, "https://rsshub.app/twitter/user/Haneristy/includeReplies=1");
	assert.deepEqual(findRules("https://x.com/home"), []);
});

test("只匹配输入 URL 的真实域名", () => {
	assert.deepEqual(findRules("https://example.com/?next=https://x.com/Haneristy"), []);
	assert.deepEqual(findRules("not even a URL twitter.com/Haneristy"), []);
});

test("修复已知规则错误", () => {
	assert.equal(findRules("https://www.jianshu.com/c/abc123")[1].link, "https://rsshub.app/jianshu/collection/abc123");
	assert.equal(findRules("https://github.com/orgs/community/discussions")[0].link, "https://github.com/orgs/community/discussions.atom");
	assert.equal(findRules("https://search.smzdm.com/?s=%E5%A5%B3%E8%A3%85")[0].link, "https://rsshub.app/smzdm/keyword/%E5%A5%B3%E8%A3%85");
	assert.equal(findRules("https://www.ebay.com/sch/i.html?_nkw=drone")[0].link, "https://www.ebay.com/sch/i.html?_nkw=drone&_rss=1");
	assert.deepEqual(findRules("https://www.ebay.com/sch/i.html?_rss=1"), []);
	assert.deepEqual(findRules("https://www.zhihu.com/collection/"), []);
});

test("失效服务使用当前来源或停止返回", () => {
	assert.deepEqual(findRules("https://readhub.cn/").map(({link}) => link), [
		"https://rsshub.app/readhub",
		"https://rsshub.app/readhub/news",
		"https://rsshub.app/readhub/medical",
		"https://rsshub.app/readhub/financial_express",
	]);
	assert.deepEqual(findRules("https://weibo.com/u/1452388845"), [
		{title: "博主 RSS", link: "https://rsshub.app/weibo/user/1452388845"},
	]);
	assert.deepEqual(findRules("https://panda.tv/10300"), []);
	assert.equal(findRules("https://www.nytimes.com/section/business")[0].link, "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml");
	assert.equal(findRules("https://compactmag.com/")[0].link, "https://www.compactmag.com/rss/");
});

test("页面 HTML 不匹配时不抛异常", () => {
	assert.deepEqual(findRules("https://www.bilibili.com/video/BV1xx", "<html></html>"), []);
	assert.deepEqual(findRules("https://podtail.com/podcast/example/", "<html></html>"), []);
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

test("独立脚本只导出手写规则，与模块和旧版一致", async () => {
    const read = file => readFile(new URL("../" + file, import.meta.url), "utf8");
    const source = await read("rules.js");
    assert.doesNotMatch(source, /\b(fetch|radar|async|import|export|window|document)\b/);
    const find = Function('"use strict";' + source + ';return findRules')();
    const legacy = Function("return (" + await read("Ruler.js") + ")")();
    assert.deepEqual(Object.keys(legacy), ["find"]);
    for (const url of ["https://x.com/abc", "https://github.com/a/b", "https://weibo.com/abc"]) {
        assert.deepEqual(find(url, "fuid=123"), findRules(url, "fuid=123"));
        assert.deepEqual(legacy.find(url, "fuid=123"), findRules(url, "fuid=123"));
    }
});
