import {publicRequest} from "./public-request.js";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {handleRequest} from "../src/app.js";

const files = new Map([
	["/home.js", ["dist/home.js", "text/javascript; charset=utf-8"]],
	["/rssplus.user.js", ["userscript/rssplus.user.js", "text/javascript; charset=utf-8"]],
	["/", ["public/index.html", "text/html; charset=utf-8"]],
	["/favicon.ico", ["public/favicon.ico", "image/x-icon"]],
	["/rules.js", ["rules.js", "text/javascript; charset=utf-8"]],
	["/Ruler.js", ["Ruler.js", "text/javascript"]],
	["/assets/Ruler.js", ["Ruler.js", "text/javascript"]],
]);
const port = Number(process.env.PORT || 5173);
const origin = "http://127.0.0.1:" + port;
createServer(async (req, res) => {
	try {
		const url = new URL(req.url, origin);
		const file = files.get(url.pathname) || (/^\/assets\/[\w.-]+-[A-Z0-9]{8}\.js$/.test(url.pathname)
			? ["dist" + url.pathname, "text/javascript; charset=utf-8"] : null);
		if (file) return res.writeHead(200, {"Content-Type": file[1]}).end(await readFile(file[0]));
		const request = new Request(url, {method: req.method, headers: req.headers, duplex: "half",
			body: ["GET", "HEAD"].includes(req.method) ? undefined : req});
		const response = await handleRequest(request, process.env, publicRequest);
		res.writeHead(response.status, Object.fromEntries(response.headers)).end(await response.text());
	} catch (error) {
		console.error(error);
		if (!res.headersSent) res.writeHead(500);
		res.end();
	}
}).listen(port, "127.0.0.1", () => console.log(origin));
