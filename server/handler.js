import {findRSS} from "../src/handler.js";

export {findRSS};

export async function handler(request) {
  const uri = new URL(request.url);
  let url = uri.searchParams.get("url");
  let res;

  if (request.body) {
    let body;
    try {
      body = await request.json();
    } catch {
      return new Response("请求正文必须是 JSON", {status: 400});
    }
    if (body && typeof body === "object") {
      url ??= body.url;
      res = body.res;
    }
  }

  if (typeof url !== "string" || !url) {
    return new Response("查询参数中缺少 URL 字段", {status: 400});
  }
  return Response.json(findRSS(url, res), {status: 200});
}
