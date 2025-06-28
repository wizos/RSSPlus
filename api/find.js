// import {handler} from "@/handler.js";
import {handler} from '../dist/handler.js'

export default async function(request, response) {
	// 由于 request.url 得到的是相对链接，所以会报错
	// const { searchParams } = new URL(request.url);
	// let url = searchParams.get('url');
	let url;
	if(request.query){
		url = request.query.url;
	}

	if(!url){
		response.status(500).send("查询参数中缺少 URL 字段");
	}else{
		response.status(200).json(handler(url));
	}
}
