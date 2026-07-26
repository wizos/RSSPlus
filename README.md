# RSSPlus
For https://greasyfork.org/zh-CN/scripts/373252-rss-show-site-all-rss

RSS 规则只维护 `src/handler.js`。`server/handler.js` 直接复用它；修改规则后运行 `npm run sync:ruler` 更新兼容旧脚本的 `Ruler.js`，`npm test` 和构建会检查三者是否一致。
