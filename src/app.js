import {findRules} from "./rules.js";
import {webUrl} from "./discover.js";
import {search} from "./search.js";

const headers = {"Access-Control-Allow-Origin": "*",
	"Access-Control-Allow-Headers": "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version",
	"Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS", "Cache-Control": "private, no-store"};
const list = value => String(value || "").split(",").map(s => s.trim()).filter(Boolean);

export async function handleRequest(request, env = {}) {
	const {pathname, searchParams: params} = new URL(request.url);
	const mode = pathname.match(/^\/api\/(find(?:\.php)?|cloud|discover|search)(?:\.js)?\/?$/)?.[1];
	if (!mode) return new Response("Not Found", {status: 404, headers});
	if (request.method === "OPTIONS") return new Response(null, {status: 204, headers});
	const legacy = mode === "find" || mode === "find.php";
	const error = (message, status = 400) => legacy
		? new Response(message, {status, headers})
		: Response.json({error: message}, {status, headers});
	if (!legacy && !["GET", "POST"].includes(request.method)) return error("仅支持 GET 和 POST", 405);
	const body = request.body ? await request.json().catch(() => null) : {};
	if (!body || typeof body !== "object" || Array.isArray(body)) return error("请求正文必须是 JSON");
	const get = name => params.get(name) ?? body[name];
	if (legacy) {
		const input = get("url");
		if (typeof input !== "string" || !input) return error("查询参数中缺少 URL 字段");
		return Response.json(findRules(input, body.res), {headers});
	}
	const url = webUrl(get("url"));
	const keyword = get("q") ?? get("query") ?? "";
	if (typeof keyword !== "string" || keyword.length > 512 || (get("url") != null && !url)) return error("查询参数无效");
	if (!url && (!keyword.trim() || mode === "discover")) return error("需要网页 URL 或搜索关键词");
	if (body.res != null && typeof body.res !== "string") return error("res 必须是字符串");
	if (body.res?.length > 2 ** 21) return error("网页过大", 413);
	const sources = list(mode === "search" ? get("sources") ?? "rules,discover,cloud" : mode);
	const providers = list(get("providers") ?? "feedly,inoreader,rsshub");
	if (!sources.length || sources.some(s => !["rules","cloud","discover"].includes(s)) ||
		!providers.length || providers.some(p => !["feedly","inoreader","rsshub"].includes(p))) return error("未知查询来源");
	const origins = list(env.DISCOVER_ALLOWED_ORIGINS);
	const canFetch = url?.protocol === "https:" && origins.includes(url.origin);
	if (url && body.res == null && !canFetch && sources.length === 1 && sources[0] === "discover") {
		return error("此站点未授权抓取，请通过 POST 提供 res", 403);
	}
	const results = await search({url, keyword, res: body.res, sources, providers,
		origins, instance: get("rsshub"), allowed: list(env.RSSHUB_ALLOWED_INSTANCES)});
	return Response.json(results, {headers});
}

export default {fetch: handleRequest};
