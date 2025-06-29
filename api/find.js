import {enforcer} from '../server/enforcer.js'

async function handle(request) {
  // 由于 request.url 得到的是相对链接，所以会报错
  // const { searchParams } = new URL(request.url);
  // let url = searchParams.get('url');
  // let url;
  // if(request.query){
  //   url = request.query.url;
  // }

  const uri = new URL(request.url);
  let url = uri.searchParams.get("url");

  console.log("url: " + request.url);
  // console.log("url: " + request.url + ", " + request.query.url);
  let res = undefined;
  if(!url){
    const obj = await request.json();
    if (obj){
      if (obj.url){
        url = obj.url;
      } else if (obj.res){
        res = obj.res;
      }
    }
  }

  if(!url){
    return new Response("查询参数中缺少 URL 字段", { status: 500 });
  }else{
    return Response.json(enforcer(url, res), { status: 200 });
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