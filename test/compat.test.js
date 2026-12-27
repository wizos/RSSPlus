import assert from "node:assert/strict";
import test from "node:test";
import worker from "../src/app.js";
import vercel from "../api/index.js";
import {onRequest} from "../functions/api/[[path]].js";

test("三个平台保留旧 URL、同步规则结果和未知路径 404", async t => {
	const network = t.mock.method(globalThis, "fetch", () => { throw Error("unexpected request"); });
	for (const send of [worker.fetch, vercel.fetch, request => onRequest({request, env: {}})]) {
		for (const path of ["find", "find.php", "find.js"]) {
			const response = await send(new Request("https://example.org/api/" + path + "?url=https://x.com/Test/with_replies"));
			assert.equal(response.status, 200);
			assert.deepEqual(await response.json(), [{title: "动态", link: "https://rsshub.app/twitter/user/Test/includeReplies=1"}]);
		}
		for (const path of ["unknown", "old", "old.js", "vercel-nodejs", "vercel-nodejs.js"]) {
			assert.equal((await send(new Request("https://example.org/api/" + path))).status, 404);
		}
		assert.equal((await send(new Request("https://example.org/api/find", {method: "OPTIONS"}))).status, 204);
	}
	assert.equal(network.mock.callCount(), 0);
});
