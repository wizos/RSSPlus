import {handler} from "../../src/handler";

export async function onRequest(context) {
    const { request } = context;
    let url = request.searchParams.get("url") ?? request.query.url;

    let res = undefined;
    if(!url){
        const obj = await context.request.json();
        if (obj && obj.url){
            url = obj.url;
        }
    }

    if(!url){
        return new Response("查询参数中缺少 URL 字段", {status: 500});
    }else{
        const feeds = handler(url, res);
        return Response.json(feeds, {status: 200});
    }
}