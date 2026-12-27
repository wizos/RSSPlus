import {request as http} from "node:http";
import {request as https} from "node:https";
import {lookup} from "node:dns/promises";
import {Readable} from "node:stream";
import {publicHost} from "../src/public-web.js";

// 核对 DNS 后直接连接同一地址；保留原主机的 Host、SNI 和证书检查。
export async function publicRequest(url, {signal}) {
	const host = url.hostname.replace(/^\[|\]$/g, "");
	const addresses = await lookup(host, {all: true});
	if (!addresses.length || addresses.some(item => !publicHost(item.address))) throw Error("非公网地址");
	signal.throwIfAborted();
	const {address, family} = addresses[0];
	return new Promise((resolve, reject) => {
		const send = url.protocol === "https:" ? https : http;
		const req = send(url, {
			agent: false, signal, family, autoSelectFamily: false,
			lookup: (_, options, done) => done(null, address, family)
		}, res => {
			const status = res.statusCode;
			if ([204,205,304].includes(status)) res.resume();
			resolve(new Response([204,205,304].includes(status) ? null : Readable.toWeb(res),
				{status, headers: res.headers}));
		});
		req.on("error", reject);
		req.end();
	});
}
