import {canRead} from "./public-web.js";
import {findRules} from "./rules.js";
import {webUrl} from "./discover.js";
import {search} from "./search.js";
import {allowedHub} from "./cloud/index.js";

const headers = {"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers": "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version",
	"Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS", "Cache-Control": "private, no-store"};
const list = value => String(value || "").split(",").map(s => s.trim()).filter(Boolean);

export async function handleRequest(request, env = {}, pageRequest = fetch) {
	const {pathname, searchParams: params} = new URL(request.url);
	const mode = pathname.match(/^\/api\/(find(?:\.php)?|cloud|rsshub|feedly|inoreader|discover|search)(?:\.js)?\/?$/)?.[1];
	if (!mode) return new Response("Not Found", {status: 404, headers});
	if (request.method === "OPTIONS") return new Response(null, {status: 204, headers});
	const legacy = mode === "find" || mode === "find.php";
	const error = (message, status = 400) => legacy
		? new Response(message, {status, headers})
		: Response.json({error: message}, {status, headers});
	if (!legacy && !["GET", "POST"].includes(request.method)) return error("仅支持 GET 和 POST", 405);
	let body = {};
	if (request.body) {
		const reader = request.body.getReader();
		const decoder = new TextDecoder();
		let text = "", size = 0;
		try {
			while (true) {
				const {done, value} = await reader.read();
				if (done) break;
				if ((size += value.length) > 4 * 1024 * 1024) {
					await reader.cancel();
					return error("请求过大", 413);
				}
				text += decoder.decode(value, {stream: true});
			}
			body = JSON.parse(text + decoder.decode());
		} catch { return error("请求正文必须是 JSON"); }
	}
	if (!body || typeof body !== "object" || Array.isArray(body)) return error("请求正文必须是 JSON");
	if (body.res != null && typeof body.res !== "string") return error("res 必须是字符串");
	if (body.res?.length > 2 ** 21) return error("网页过大", 413);
	const get = name => params.get(name) ?? body[name];
	if (legacy) {
		const input = get("url");
		if (typeof input !== "string" || !input) return error("查询参数中缺少 URL 字段");
		return Response.json(findRules(input, body.res), {headers});
	}
	const url = webUrl(get("url"));
	const keyword = get("q") ?? get("query") ?? "";
	if (typeof keyword !== "string" || keyword.length > 512 || (get("url") != null && !url)) return error("查询参数无效");
	if (!url && (!keyword.trim() || mode === "discover" || mode === "rsshub")) return error("需要网页 URL 或搜索关键词");
	const single = ["feedly", "inoreader", "rsshub"].includes(mode);
	const sources = single ? ["cloud"] : list(mode === "search" ? get("sources") ?? "rules,discover,cloud" : mode);
	const providers = single ? [mode] : list(get("providers") ?? "feedly,inoreader,rsshub");
	if (!sources.length || sources.some(s => !["rules","cloud","discover"].includes(s)) ||
		!providers.length || providers.some(p => !["feedly","inoreader","rsshub"].includes(p))) return error("未知查询来源");
	if (params.has("rsshubKey") || params.has("includeKey")) return error("密钥和 includeKey 仅接受 POST JSON");
	const {rsshubKey: key, includeKey = false} = body;
	if ((key !== undefined && (typeof key !== "string" || key.length > 2048)) || typeof includeKey !== "boolean") {
		return error("rsshubKey 必须为字符串，includeKey 必须为布尔值");
	}
	// 密钥必须与实例绑定在同一请求体中，不能让查询字符串覆盖目的地址。
	if (key && (!body.rsshub || params.has("rsshub"))) return error("请在同一 JSON 正文中指定 rsshub 和 rsshubKey");
	const instance = allowedHub(get("rsshub"), list(env.RSSHUB_ALLOWED_INSTANCES));
	if ((mode === "rsshub" || key || includeKey) && !instance) return error("请指定允许访问的公网 HTTPS RSSHub 实例");
	if (key && (!url || !["cloud","search","rsshub"].includes(mode))) return error("密钥仅用于带网页 URL 的 RSSHub 查询");
	const hub = {instance, key, outputKey: includeKey ? key : undefined};
	const origins = list(env.DISCOVER_ALLOWED_ORIGINS);
	const policy = {
		origins, request: pageRequest,
		enabled: env.DISCOVER_REMOTE_ENABLED === "true"
	};
	const canFetch = canRead(url, policy);
	if (url && body.res == null && !canFetch && sources.length === 1 && sources[0] === "discover") {
		return error("此站点未授权抓取，请通过 POST 提供 res", 403);
	}
	const results = await search({url, keyword, res: body.res, sources, providers, policy, hub});
	if (hub.error) {
		if (!results.length) return error(hub.error.message, hub.error.status);
		return Response.json(results, {headers: {...headers, "X-RSSHub-Status": String(hub.error.status),
			"Access-Control-Expose-Headers": "X-RSSHub-Status"}});
	}
	return Response.json(results, {headers});
}

export default {fetch: (request, env) => handleRequest(request, env)};
