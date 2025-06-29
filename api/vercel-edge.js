import {handler} from '../server/handler.js'

async function handle(request) {
  // 由于 request.url 得到的是相对链接，所以会报错
  // const { searchParams } = new URL(request.url);
  // let url = searchParams.get('url');
  let url;
  if(request.query){
    url = request.query.url;
  }

  if(!url){
    return new Response("查询参数中缺少 URL 字段", { status: 500 });
  }else{
    return Response.json(handler(url), { status: 200 });
  }
}
export const runtime = "edge";
export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
export const HEAD = handle;
export const OPTIONS = handle;