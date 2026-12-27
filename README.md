# RSSPlus
For https://greasyfork.org/zh-CN/scripts/373252-rss-show-site-all-rss

规则只维护 `src/rules.js`，油猴源码和元信息在 `src/userscript/`。运行 `npm run build` 生成独立安装包 `userscript/rssplus.user.js`、旧版兼容文件 `Ruler.js` 和站点 `dist/`。不要手改生成文件。发布新规则需同步更新脚本版本、构建再发布；`npm test` 检查两份产物是否与源码一致。

## 油猴脚本与首页

浏览器用原生模板提取 Inoreader 标题，服务端使用 htmlparser2。脚本内置 tldts 的域名后缀数据，不需要额外联网识别主域名。仅二维码库单独压缩，图标从 public/favicon.ico 内嵌。

新版不再运行时下载或执行 Ruler.js。仅本地规则抛异常时才请求旧的 /api/find 兜底；无匹配、目录或 Radar 失败都不触发兜底。脚本直接向目标网站验证候选，每轮最多同时验证 4 个。缓存仅在页面会话内有效，切换 SPA 页面会取消旧任务。

脚本管理器菜单或面板设置中可分别启用 Feedly 和 Inoreader，默认关闭。启用后，自动向对应服务发送当前站点主机名，不发送完整网址和正文，不通过 RSSPlus 中转。第三方目录结果只列候选，不自动访问。配置私有 RSSHub 后，内置路由先换实例再验证；访问密钥用于该实例的 Radar 和订阅请求，复制或向阅读器提交带密钥的订阅链接会一并提供密钥。

首页默认只在本地执行内置规则。网页探查需手动勾选；目录优先直连，请求异常时可回退本站对应的单服务接口。自定义 Radar 仅由浏览器直连，需要实例允许跨域；请求失败不会将密钥交给本站中转。

## 查询

- `/api/find` 保留离线规则和原有的 `{title, link}[]`。
- `/api/feedly?q=github`、`/api/inoreader?q=github` 只查对应目录，也接受 `query` 或 `url`。
- `/api/rsshub` 根据网页 `url` 查询指定 `rsshub` 实例的 Radar 声明，不查询其他来源。
- `/api/cloud?q=github` 搜索第三方目录，支持 `q`、`query` 或 `url`。可用 `providers=feedly,inoreader,rsshub` 选择服务商。Inoreader 的匿名接口可能返回空数组。
- `/api/discover` 仅探查网页声明和订阅格式。推荐 POST JSON，例如 `{"url":"https://example.org/","res":"<link rel='alternate' type='application/rss+xml' href='/feed'>"}`。支持 RSS、Atom、RDF 和 JSON Feed。
- `/api/search` 聚合查询。可用 `sources=discover,rules,cloud` 选择来源。仅传关键词时只查第三方目录。按网页声明、内置规则、Radar、Feedly、Inoreader 的顺序去重，保留路径大小写。第三方结果为候选，未逐条验证。

新接口接受 GET 参数或 POST JSON，返回 `{title, link, source}[]`。来源为 `official`、`rules`、`rsshub`、`feedly` 或 `inoreader`。仅通过 POST 传入网页正文 `res`。指定 `url` 时，目录服务只收到主机名，显式填写的关键词会原样外发。禁用外部目录可用 `sources=rules,discover`。单个上游失败时保留其余结果。

提交 res（包括空字符串）时绝不另行下载。默认关闭主动下载，独立 URL 探查返回 403，聚合查询跳过该来源。需要 URL 查询时设置 `DISCOVER_REMOTE_ENABLED=true`，无需逐站配置。限 HTTP/HTTPS 默认端口、3 次重定向、5 秒及 2 MiB；普通 HTML 可在 head 结束后停止下载。为兼容旧部署，非空 `DISCOVER_ALLOWED_ORIGINS` 仍仅授权列出的 HTTPS 来源，优先于新开关。

Node/Vercel 检查 DNS 并固定连接地址，Cloudflare 依赖[已部署的全局 fetch 公网访问限制](https://developers.cloudflare.com/workers/runtime-apis/fetch/)。不要在缺乏出站限制的模拟器或自定义网络运行时开放远程抓取。建议在部署平台配置访问频率限制。

### 私有 RSSHub

无需预配置实例。默认允许调用方指定公网 HTTPS 实例（默认端口，可含子路径）。可选环境变量 `RSSHUB_ALLOWED_INSTANCES` 非空时仍限制到所列实例，多个地址用逗号分隔。仅开放给有公网出站保护的部署环境，建议配置限流。未指定实例时聚合查询跳过 Radar；不使用公共 rsshub.app 查询 Radar。

`POST /api/rsshub`（Content-Type: application/json）：

```json
{
  "url": "https://bsky.app/profile/example.com",
  "rsshub": "https://hub.example.org",
  "rsshubKey": "YOUR_ACCESS_KEY",
  "includeKey": false
}
```

无需密钥可用 GET 传 url 和 rsshub。密钥和 includeKey 只接受 JSON 正文；有密钥时实例也必须放在同一正文。仅向可信的 RSSPlus 部署提交密钥，服务端会将其作为 key 参数发送给指定实例，不跟随跳转。默认不在结果链接中添加密钥；仅显式传布尔值 true 时为该实例的 Radar 和内置 RSSHub 路由添加密钥。分享链接前注意移除凭据。

`/api/cloud` 和 `/api/search` 支持相同参数，可用 `providers: "rsshub"` 禁用其他目录。Radar 鉴权被拒且没有其他结果时返回 403，其他上游错误返回 502 或 504；有其他结果时照常返回数组，响应头 `X-RSSHub-Status` 标记 Radar 错误。

油猴脚本配置个人实例后直接请求该实例的 `/api/radar/rules/{domain}`，需要在脚本管理器中允许访问该域名。默认公共实例不发起查询。匹配器在 `src/cloud/rsshub.js`，不进入手写规则文件。不执行远程脚本或自定义正则。

## 开发和部署

使用 Node.js 22 或更新版本。运行 `npm ci`、`npm test`、`npm run dev`。本地地址为 `http://127.0.0.1:5173`。构建命令为 `npm run build`，静态输出目录为 `dist`。首页放在 `public/`。构建保留 `/Ruler.js` 和 `/assets/Ruler.js`，仓库根目录的 `Ruler.js` 仍供旧版油猴脚本通过 jsDelivr 加载。

- Vercel 使用 `api/index.js` 和 `vercel.json` 的统一重写。
- Cloudflare Pages 使用 `functions/api/[[path]].js`，控制台设置构建命令和输出目录。可在构建后运行 `npx wrangler pages dev dist`。
- Cloudflare Workers 使用 `wrangler.jsonc`，直接运行 `src/app.js`，静态资源由 Workers Assets 提供。运行 `npx wrangler dev` 本地验证，发布使用 `npx wrangler deploy`。

旧地址 `/api/find.php`、`/api/find.js` 均复用 `/api/find` 的规则。

### 通用客户端规则
仅维护 src/rules.js。新版油猴内嵌同一模块。构建生成 /rules.js（同步 findRules(url, html)，宿主提供 URL 和 searchParams）和旧版 /Ruler.js（仅 find）。Radar 始终独立。手写规则变更后运行 npm run build 和 npm test，提交生成文件。客户端可通过 HTTPS 条件请求更新 /rules.js。
