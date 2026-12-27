# RSSPlus
For https://greasyfork.org/zh-CN/scripts/373252-rss-show-site-all-rss

RSS 规则只维护 `src/rules.js`。`src/app.js` 统一分发请求；修改规则后运行 `npm run sync:ruler` 更新兼容旧脚本的 `Ruler.js`，`npm test` 和构建会检查三者是否一致。

## 查询

- `/api/find` 保留离线规则和原有的 `{title, link}[]`。
- `/api/cloud?q=github` 搜索第三方目录，支持 `q`、`query` 或 `url`。可用 `providers=feedly,inoreader,rsshub` 选择服务商。Inoreader 的匿名接口可能返回空数组。
- `/api/discover` 仅探查网页声明和订阅格式。推荐 POST JSON，例如 `{"url":"https://example.org/","res":"<link rel='alternate' type='application/rss+xml' href='/feed'>"}`。支持 RSS、Atom、RDF 和 JSON Feed。
- `/api/search` 聚合查询。可用 `sources=discover,rules,cloud` 选择来源。仅传关键词时只查第三方目录。按网页声明、内置规则、Radar、Feedly、Inoreader 的顺序去重，保留路径大小写。第三方结果为候选，未逐条验证。

新接口接受 GET 参数或 POST JSON，返回 `{title, link, source}[]`。来源为 `official`、`rules`、`rsshub`、`feedly` 或 `inoreader`。仅通过 POST 传入网页正文 `res`。指定 `url` 时，目录服务只收到主机名，显式填写的关键词会原样外发。禁用外部目录可用 `sources=rules,discover`。单个上游失败时保留其余结果。

服务端仅抓取 `DISCOVER_ALLOWED_ORIGINS` 中以逗号分隔的可信 HTTPS 来源（例如 `https://blog.cloudflare.com`，不带尾斜杠），最多 3 次重定向，每一跳都要在名单内，限时 5 秒、限 2 MiB。不要配置内网、管理后台或不受控域名。未授权且没有正文时，独立探查返回 403，聚合查询跳过抓取。

公共服务默认关闭 Radar。Vercel 和 Cloudflare 环境变量 `RSSHUB_ALLOWED_INSTANCES` 仅填写可信 HTTPS 实例根地址，用逗号分隔，不含密钥。请求必须显式指定其中一个实例，未指定、不允许或不可用时跳过。白名单只限制请求目的地，不认证调用者。任何知道实例地址的人都能请求其公开规则，保密实例请勿加入公共服务白名单。

油猴脚本配置个人实例后直接请求该实例的 `/api/radar/rules/{domain}`，需要在脚本管理器中允许访问该域名。默认公共实例不发起查询。匹配器在 `src/cloud/rsshub.js`，修改后也需运行 `npm run sync:ruler`。不执行远程脚本或自定义正则。

## 开发和部署

使用 Node.js 22 或更新版本。运行 `npm ci`、`npm test`、`npm run dev`。本地地址为 `http://127.0.0.1:5173`。构建命令为 `npm run build`，静态输出目录为 `dist`。首页放在 `public/`。构建保留 `/Ruler.js` 和 `/assets/Ruler.js`，仓库根目录的 `Ruler.js` 仍供旧版油猴脚本通过 jsDelivr 加载。

- Vercel 使用 `api/index.js` 和 `vercel.json` 的统一重写。
- Cloudflare Pages 使用 `functions/api/[[path]].js`，控制台设置构建命令和输出目录。可在构建后运行 `npx wrangler pages dev dist`。
- Cloudflare Workers 使用 `wrangler.jsonc`，直接运行 `src/app.js`，静态资源由 Workers Assets 提供。运行 `npx wrangler dev` 本地验证，发布使用 `npx wrangler deploy`。

旧地址 `/api/find.php`、`/api/find.js` 均复用 `/api/find` 的规则。
