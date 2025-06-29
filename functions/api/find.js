import {enforcer} from "../../server/enforcer.js";

export async function onRequest(context) {
    const { request } = context;
    const uri = new URL(request.url);
    let url = uri.searchParams.get("url");

    console.log("url: " + url)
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
        const feeds = enforcer(url, res);
        return Response.json(feeds, {status: 200});
    }
}