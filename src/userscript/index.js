import qrcode from "qrcode-generator";
import {request, localFeeds, extraFeeds, resolveFeed, verify, cached} from "./network.js";

// 属性名、历史 GM 存储键、表单控件、默认值。
const fields = [
  ["subscriptionService", "rss_service", "subscription-service", "feedly"],
  ["rsshubBase", "rsshub_domain", "rsshub-base", "https://rsshub.app"],
  ["rsshubAccessKey", "rsshub_access_key", "rsshub-access-key", ""],
  ["tinytinyrssDomain", "tinytinyrss_domain", "tinytinyrss-domain", ""],
  ["freshrssDomain", "freshrss_domain", "freshrss-domain", ""],
  ["minifluxDomain", "miniflux_domain", "miniflux-domain", ""],
  ["enableQRCode", "enable_qr_code", "enable-qrcode", true],
  ["feedly", "lookup_feedly", "feedly", false],
  ["inoreader", "lookup_inoreader", "inoreader", false],
];

// 1.2.2  从主分支加载内置规则，支持查询自定义 RSSHub 实例的 Radar 规则。
// 2025.10.09_1.2.1  增加适应浅色、深色主题，去掉整体阴影效果。
// 2025.10.06_1.2.0  1.将iframe框架改为shadow DOM，防止主网页的CSS干扰本控件。2.计数按钮支持长按后拖动位置，释放后自动贴边。3.在RSS列表关闭按钮的左侧增加设置按钮，点击后弹出对话框。4.整体保持响应式设计。5.根据按钮位置调整展开方向，始终保证容器在可视区域内。
// 2025.09.23_1.1.5  1.调整匹配 RSS 网址的正则，使其兼容性强、更容易理解；2.所有发现的 RSS 源都进行有效性检测，并处理重定向。
// 2025.06.29_1.1.4  1.由于流量过大，增加 rssplus.pages.dev, rssfind.val.run, rssplus.deno.dev, rssplus.mdict.workers.dev 域名。2.修复无法使用自定义 RSSHub 域名。3.增加 Folo 订阅。
// 2025.04.05_1.1.3  1.修复火狐136版本无法查看 RSS 问题。2. 支持 NewsBlur 和 The Old Reader。3. 全屏时隐藏图标。4. 保持订阅源 URL 大小写。
// 2025.01.16_1.1.2  1.使用 TTP 给元素增加 innerHTML。2、增加识别 feed.json。
// 2024.10.20_1.1.1  1.修复未开启远程规则的问题。2.增加更多的网站适配。
// 2024.10.08_1.0.9  1.增加支持葡萄牙语和法语（感谢Filipe Mota (BlackSpirits)提供的翻译）。2.支持 RSSHub 访问密钥。3.重构代码。
// 2022.10.18_1.0.8  1.修复 TinyTinyRSS 订阅地址错误问题。2.修复 Bug。
// 2022.07.04_1.0.7  支持用Miniflux订阅（感谢Sevichecc提供的代码https://gist.github.com/Sevichecc/f5608c4ad52e71d98f6fcf74110369df）
// 2022.07.04_1.0.6  修复火狐上因为GSAP库导致无法使用问题
// 2022.05.20_1.0.5  1.解决 jsdelivr 在中国被墙的问题。2.修复bilibili video页面获取feed标题异常问题。
// 2022.04.18_1.0.4  修复导致网页加载卡顿的问题。
// 2022.04.05_1.0.2  1.受unsafe-eval影响，无法本地执行规则时使用远程规则，改用 rssplus.vercel.app 接口。2.调整 UI，每次获取到新 RSS 都同步到 UI 中。3.精简设置项。4.监听 URL 变化，同步获取新的 RSS。
// 2022.04.02_1.0.0  1.将远程规则放到 GitHub。2.修复订阅 RSS 网址的转义问题。
// 2021.12.17_0.9.2  1.支持设置 FreshRSS 一键订阅。2.支持设置带端口的网址。
// 2021.02.24_0.9.1  1.支持开启/关闭二维码。
// 2021.02.19_0.9.0  1.支持鼠标悬停在订阅链接上时展示其二维码，方便扫码订阅。
// 2021.02.05_0.8.1  1.url参数用base64编码，防止服务端获取url参数时，漏掉query部分的数据。
// 2021.02.03_0.8.0  1.支持小屏幕展示。2.支持设置 TinyTinyRSS 服务的域名。
// 2021.01.05_0.7.3  1.改用 GM_xmlhttpRequest。2.改用 rssfinder.vercel.app 接口。
// 2020.12.16_0.7.2  1.修复 bug。
// 2020.12.06_0.7.1  1.调整搞定。2.优化代码。
// 2020.11.16_0.7.0  1.支持设置 InoReader 服务的域名。2.在打印页面时隐藏。3.修复影响页面样式的问题。
// 2020.09.11_0.6.4  1.支持 RSSHub 服务器为 IP 地址。2.被识别的 RSS 地址不再转换为小写（因为 news.google.com 的小写地址打不开）
// 2020.04.28_0.6.3  修复改了脚本name导致无法更新的bug。
// 2020.04.27_0.6.2  修复rsshub domain默认为undefined的bug。
// 2020.04.26_0.6.1  支持设置 RSSHub 服务的域名。
// 2020.03.01_0.6    1.可设置点击"订阅"时打开的rss服务商(feedly,inoreadly)。2.修复火狐浏览器下无法展示的问题。
// 2019.09.29_0.5    增加hexo站点的rss嗅探规则。
// 2019.04.26_0.4.2  1.修复默认圆圈状态下宽度太宽，导致遮挡下层页面事件触发的问题。2.将icon由字体改为svg形式，修复部分站点无法显示icon的问题。3.优化RSS没有title时的默认名称。
// 2018.11.10_0.4.1  关闭发现RSS后的h5通知
// 2018.10.29_0.4    1.在无法链接服务器时也能展示本地的RSS；2.针对开启 Content-Security-Policy 的网站直接展示本地的RSS；3.发现RSS后，进行h5通知
// 2018.10.23_0.4    1.增加识别为 wordpress 站点时，尝试使用/feed后缀；2.增加多语言支持
// 2018.10.16_0.3    1.改为iframe方式显示，兼容性更好；2.改为post方式传递页面地址；
// 2018.10.14_0.2    第一版 RSS+ 成型；
// 2018.09.16_0.1    在 RSS+Atom Feed Subscribe Button Generator 脚本基础上增加连接后端获取feed的方式；


(function() {
  'use strict';

  // 过滤掉明确不包含 RSS 源的URL
  if (location.href.match(/(api\.wizos\.me)|(feedly\.com\/i\/subscription)|(inoreader\.com\/feed\/http)/i)) {
    return;
  }

  // 常量定义
  const CONSTANTS = {
    // 国际化文本
    I18N: {
      zh: {
        noTitle: "无标题",
        copied: "已复制",
        copy: "复制",
        follow: "订阅",
        found: "发现 ",
        feed: "订阅源数量：",
        clickToView: "点击右下角的数字查看",
        subscriptionMode: "订阅方式",
        settingRSShubDomain: "设置 RSSHub 的域名",
        settingRSShubAccessKey: "设置 RSSHub 的访问密钥",
        settingTinytinyrssDomain: "设置 Tiny Tiny RSS 的域名",
        settingFreshrssDomain: "设置 FreshRSS 的域名",
        settingMinifluxDomain: "设置 Miniflux 的域名",
        domainIsWrong: "服务器地址格式有误，请检查",
        enableQRCode: "启用二维码",
        setting: "设置",
        confirm: "确认",
        close: "关闭"
      },
      en: {
        noTitle: "Untitled",
        copied: "Copied",
        copy: "Copy",
        follow: "Subscribe",
        found: "Found ",
        feed: "Number of feeds: ",
        clickToView: "Click the number in the bottom right to view",
        subscriptionMode: "Subscription mode",
        settingRSShubDomain: "Set RSSHub domain",
        settingRSShubAccessKey: "Set RSSHub access key",
        settingTinytinyrssDomain: "Set Tiny Tiny RSS domain",
        settingFreshrssDomain: "Set FreshRSS domain",
        settingMinifluxDomain: "Set Miniflux domain",
        domainIsWrong: "Error in domain name format. Please check",
        enableQRCode: "Enable QR code",
        setting: "Setting",
        confirm: "Confirm",
        close: "Close"
      }
    },

    // RSS后缀
    FEED_SUFFIXES: [
      '/feed', '/rss', '/rss.xml', '/atom.xml', '/feed.xml', '/rss.json', '/atom.json', '/feed.json',
      '/?feed=rss', '/?feed=rss2', '/blog/feed', '/blog/rss', '/latest/rss',
      '/news/atom', '/feed/index.xml'
    ],

    // 代理列表
    PROXY_LIST: [
      "https://rssplus.vercel.app/",
      "https://rssplus.pages.dev/",
      "https://rssfind.val.run/",
      "https://rssplus.deno.dev/",
      "https://rssplus.mdict.workers.dev/"
    ],

    // RSS模式 - 借鉴附件中的正则表达式
    RSS_PATTERNS: [
      // 子域名风格
      /(?:https?:\/\/)?(?:feeds?|rss2?|atom2?)\.[a-z0-9-]+\.[a-z]{2,}(?::\d{2,5})?(?:\/[^\s?#]*)?(?:[\s?#][^\s]*)?/i,
      // 路径/文件名风格（相对/绝对均可）
      /(^|[\/.])(feeds?|rss2?|atom2?)(?=[\/?#]|\.(json|xml|rdf|jsp|aspx|php)|$)/i,
      // 有些站点写的比较特殊，会用 index.xml, index.json 作为 rss 源
      /(^|[\/.])index(?=\.(json|xml|rdf)([\/?#]|$)|[\/?#])/i,
      // 查询参数风格
      /[?&](feeds?|format)=(rss2?|atom2?|rdf)(?:&|$)/i
    ],

  };

  // RSS检测器主类
  class RSSPlusDetector {
    constructor() {
      this.state = {
        foundRSS: new Set(),
        results: new Map(),
        settings: Object.fromEntries(fields.map(([name, key, , fallback]) => [name, GM_getValue(key, fallback)])),
        maxZIndex: 2147483640,
        isDragging: false,
        dragStartX: 0,
        dragStartY: 0,
        hasMoved: false
      };

      // 获取当前语言 - 修复i18n问题
      const browserLang = navigator.language || navigator.userLanguage || 'en';
      this.lang = browserLang.toLowerCase().replace('-', "");
      this.t = CONSTANTS.I18N[this.lang] || CONSTANTS.I18N[browserLang.split('-')[0]] || CONSTANTS.I18N.en;

      this.init();
    }

    init() {
      this.createUI();
      GM_registerMenuCommand("RSS Plus · " + this.t.setting, () => this.showSettings());
      this.detectRSS();
      this.setupMutationObserver();
      this.setupUrlObserver();
    }

    // 创建UI
    createUI() {
      // 创建Shadow DOM
      this.shadowHost = document.createElement('rss-plus');
      this.shadowHost.id = 'rss-plus-shadow-host';
      document.body.appendChild(this.shadowHost);
      this.shadowRoot = this.shadowHost.attachShadow({ mode: 'closed' });

      // 添加样式
      const style = document.createElement('style');
      style.textContent = `
* {
margin: 0;
padding: 0;
box-sizing: border-box;
}
:host {
all: initial;
/* 1. 让影子根支持两套配色，浏览器会先换好默认 Canvas/CanvasText */
color-scheme: light dark;

/* 2. 核心语义变量 —— 全部用 light-dark() 定义 */
--fg:               light-dark(#1f2937, #f3f4f6);          /* 主文字 */
--bg:               light-dark(#ffffff, #111827);          /* 主背景 */
--sub-fg:           light-dark(#6b7280, #9ca3af);          /* 次要文字 */
--accent:           light-dark(#4f46e5, #818cf8);          /* 主强调色 */
--accent-hover:     light-dark(#4338ca, #a5b4fc);          /* 强调色-hover */
--border:           light-dark(rgba(0,0,0,.08), rgba(255,255,255,.08));
--dash-border: light-dark(#d1d9e0, #737d87);
--header-bg:        light-dark(rgba(249,250,251,.8), rgba(31,41,55,.8));
--item-hover:       light-dark(rgba(249,250,251,.8), rgba(55,65,81,.8));
--input-bg:         light-dark(#ffffff, #1f2937);
--input-border:     light-dark(#d1d5db, #4b5563);
--input-focus-ring: light-dark(0 0 0 3px rgba(79,70,229,.1), 0 0 0 3px rgba(165,180,252,.3));
--modal-bg:         light-dark(#ffffff, #1f2937);
--overlay-bg:       light-dark(rgba(0,0,0,.6), rgba(0,0,0,.75));
--btn-secondary-bg: light-dark(#f3f4f6, #374151);
--btn-secondary-hover: light-dark(#e5e7eb, #4b5563);
--scroll-thumb:     light-dark(rgba(156,163,175,.3), rgba(75,85,99,.5));
--scroll-thumb-hover: light-dark(rgba(156,163,175,.5), rgba(75,85,99,.7));
}
body {
font-family: -system-ui;
-webkit-font-smoothing: antialiased;
-moz-osx-font-smoothing: grayscale;
}
/* ---------- 通用文字色 ---------- */
body,
#rss-counter,
#rss-container,
#rss-list,
.rss-item,
.rss-item-title,
.rss-item-url,
.setting-label,
.setting-input,
.setting-select,
.btn-secondary {
color: var(--fg);
background-color: transparent;   /* 背景由父级统一给 */
}

/* ---------- 悬浮球 ---------- */
#rss-counter {
position: fixed;
bottom: 20px;
right: 20px;
width: 30px;
height: 30px;
border-radius: 50%;
background: var(--bg);
backdrop-filter: blur(12px);
-webkit-backdrop-filter: blur(12px);
border: 2px solid var(--border);
color: var(--accent);
display: flex;
align-items: center;
justify-content: center;
font-size: 12px;
cursor: pointer;
box-shadow: var(--shadow);
z-index: ${this.state.maxZIndex + 1};
transition: all .2s ease;
user-select: none;
}
#rss-counter:hover {
transform: translateY(-2px);
box-shadow: var(--shadow-hover);
background: var(--bg);
}
#rss-counter:active {
transform: translateY(0);
}

/* ---------- 主面板 ---------- border: 1px solid var(--border); box-shadow: var(--shadow); */
#rss-container {
position: fixed;
width: 380px;
max-height: 70vh;
background: var(--bg);
backdrop-filter: blur(20px);
-webkit-backdrop-filter: blur(20px);
border-radius: 12px;

border: 2px dashed var(--dash-border);

z-index: ${this.state.maxZIndex + 1};
display: none;
overflow: hidden;
}

#rss-header {
padding: 10px 18px;
border-bottom: 1px solid var(--border);
display: flex;
justify-content: space-between;
align-items: center;
background: var(--header-bg);
border-radius: 12px 12px 0 0;
}

#rss-title {
font-size: 15px;
}

#rss-title-count {
font-weight: bold;
color: #ef4444;          /* 固定醒目红，不随主题变 */
}

/* ---------- 按钮组 ---------- */
.rss-buttons {
display: flex;
gap: 6px;
}
.rss-btn {
width: 32px;
height: 32px;
border: none;
background: transparent;
cursor: pointer;
display: flex;
align-items: center;
justify-content: center;
border-radius: 6px;
transition: background .2s;
}
.rss-btn:hover {
background: var(--item-hover);
}

/* ---------- 列表 ---------- */
#rss-list {
max-height: calc(70vh - 56px);
overflow-y: auto;
padding: 0;
background: var(--bg);
}
.rss-item {
padding: 10px 18px;
position: relative;
transition: background .2s;
border-bottom: 1px solid var(--border);
display: flex;
align-items: center;
min-height: 50px;
}
.rss-item:last-child {
border-bottom: none;
}
.rss-item:hover {
background: var(--item-hover);
}
.rss-item.invalid {
opacity: .6;
}
.rss-item.invalid .rss-item-title,
.rss-item.invalid .rss-item-url {
text-decoration: line-through;
}

.rss-item-content {
flex: 1;
min-width: 0;
margin-right: 10px;
}
.rss-item-title {
font-weight: 500;
font-size: 14px;
white-space: nowrap;
overflow: hidden;
text-overflow: ellipsis;
}
.rss-item-url {
font-size: 12px;
white-space: nowrap;
display: block;
overflow: hidden;
text-overflow: ellipsis;
color: var(--sub-fg);
}
.rss-item-url:hover {
color: var(--accent);
text-decoration: underline;
}

.rss-item-actions {
display: flex;
gap: 6px;
flex-shrink: 0;
}

/* ---------- QR 弹窗 ---------- */
.qr-code {
position: fixed;
background: var(--bg);
border-radius: 8px;
box-shadow: var(--shadow);
z-index: ${this.state.maxZIndex + 2};
display: none;
border: 1px solid var(--border);
}

/* ---------- 设置模态框 ---------- */
#settings-modal {
position: fixed;
top: 50%;
left: 50%;
transform: translate(-50%, -50%);
background: var(--modal-bg);
padding: 24px;
border-radius: 12px;
box-shadow: 0 15px 35px rgba(0,0,0,.2);
z-index: ${this.state.maxZIndex + 3};
display: none;
width: 420px;
max-height: 85vh;
overflow-y: auto;
border: 1px solid var(--border);
}
.modal-overlay {
position: fixed;
inset: 0;
background: var(--overlay-bg);
z-index: ${this.state.maxZIndex + 2};
display: none;
backdrop-filter: blur(4px);
}

/* ---------- 表单 ---------- */
.setting-group {
margin-bottom: 10px;
}
.setting-label {
display: block;
margin-bottom: 8px;
font-weight: 500;
font-size: 14px;
}
.setting-input,
.setting-select {
width: 100%;
padding: 10px 14px;
border: 1px solid var(--input-border);
border-radius: 8px;
font-size: 14px;
background: var(--input-bg);
transition: border .2s, box-shadow .2s;
}
.key-field {
position: relative;
}
.key-field input { padding-right: 44px; }
.key-field button {
position: absolute;
right: 3px;
top: 50%;
transform: translateY(-50%);
display: grid;
place-items: center;
width: 34px;
height: 32px;
background: transparent;
border: none;
border-radius: 6px;
color: var(--sub-fg);
cursor: pointer;
}
.key-field button:hover { color: var(--accent); background: var(--item-hover); }
.key-field button[aria-pressed="false"] .eye-slash { display: none; }
.setting-input:focus,
.setting-select:focus {
border-color: var(--accent);
outline: none;
box-shadow: var(--input-focus-ring);
}
.required-star {
color: #e53e3e;
margin-right: 4px;
}
.setting-input.error {
border-color: #e53e3e;
}
.error-tip {
color: #e53e3e;
font-size: 12px;
margin-top: 4px;
display: none;
}
.checkbox-wrapper {
display: flex;
align-items: center;
flex-wrap: wrap;
gap: 10px 24px;
color: var(--fg);
font-size: 14px;
}
.checkbox-wrapper label {
display: inline-flex;
align-items: center;
gap: 8px;
white-space: nowrap;
cursor: pointer;
}
.directory-note {
display: block;
margin: 7px 0 16px;
color: var(--sub-fg);
font-size: 12px;
line-height: 1.5;
overflow-wrap: anywhere;
}
.checkbox-wrapper input[type="checkbox"] {
flex: none;
margin: 0;
width: 18px;
height: 18px;
accent-color: var(--accent);
}

/* ---------- 按钮 ---------- */
.modal-buttons {
display: flex;
gap: 12px;
justify-content: flex-end;
margin-top: 10px;
}
.btn-primary {
padding: 10px 18px;
background: linear-gradient(135deg, #60a5fa 0%, #3b82f6 100%);
color: white;
border: none;
border-radius: 8px;
cursor: pointer;
font-weight: 500;
transition: all .2s;
box-shadow: 0 2px 4px rgba(59,130,246,.2);
}
.btn-primary:hover {
transform: translateY(-1px);
box-shadow: 0 4px 8px rgba(59,130,246,.3);
}
.btn-secondary {
padding: 10px 18px;
background: var(--btn-secondary-bg);
color: var(--fg);
border: none;
border-radius: 8px;
cursor: pointer;
font-weight: 500;
transition: all .2s;
box-shadow: 0 1px 2px rgba(0,0,0,.05);
}
.btn-secondary:hover {
background: var(--btn-secondary-hover);
transform: translateY(-1px);
}

.domain-setting {
display: none;
}
.domain-setting.active {
display: block;
}

/* ---------- 滚动条 ---------- */
#rss-list::-webkit-scrollbar {
width: 6px;
}
#rss-list::-webkit-scrollbar-track {
background: transparent;
}
#rss-list::-webkit-scrollbar-thumb {
background: var(--scroll-thumb);
border-radius: 3px;
}
#rss-list::-webkit-scrollbar-thumb:hover {
background: var(--scroll-thumb-hover);
}

/* ---------- 响应式 ---------- */
@media (max-width: 480px) {
#rss-container {
  width: calc(100vw - 40px);
  max-width: 380px;
}
#settings-modal {
  width: calc(100vw - 40px);
  max-width: 380px;
}
}

/* ---------- 打印隐藏 ---------- */
@media print {
:host {
  display: none;
}
}
          `;
      this.shadowRoot.appendChild(style);

      // 创建计数按钮
      this.counter = document.createElement('div');
      this.counter.id = 'rss-counter';
      this.counter.textContent = '0';
      this.counter.style.display = 'none';
      this.shadowRoot.appendChild(this.counter);

      // 创建容器
      this.container = document.createElement('div');
      this.container.id = 'rss-container';
      this.container.innerHTML = `
              <div id="rss-header">
                  <div id="rss-title">${this.t.feed}0</div>
                  <div class="rss-buttons">
                      <button class="rss-btn" id="settings-btn" title="${this.t.setting}">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                              <circle cx="12" cy="12" r="3"></circle>
                              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
                          </svg>
                      </button>
                      <button class="rss-btn" id="close-btn" title="${this.t.close}">
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                              <line x1="18" y1="6" x2="6" y2="18"></line>
                              <line x1="6" y1="6" x2="18" y2="18"></line>
                          </svg>
                      </button>
                  </div>
              </div>
              <div id="rss-list"></div>
          `;
      this.shadowRoot.appendChild(this.container);

      this.rssList = this.shadowRoot.getElementById('rss-list');

      // 创建二维码容器
      this.qrCode = document.createElement('div');
      this.qrCode.className = 'qr-code';
      this.shadowRoot.appendChild(this.qrCode);

      // 创建设置模态框
      this.modalOverlay = document.createElement('div');
      this.modalOverlay.className = 'modal-overlay';
      this.shadowRoot.appendChild(this.modalOverlay);

      this.settingsModal = document.createElement('div');
      this.settingsModal.id = 'settings-modal';
      this.settingsModal.innerHTML = `
              <h3 style="margin-bottom: 10px; font-size: 18px; color: #1f2937;">${this.t.setting}</h3>
              <div class="setting-group">
                  <label class="setting-label">${this.t.subscriptionMode}</label>
                  <select class="setting-select" id="subscription-service">
                      <option value="feedly">Feedly</option>
                      <option value="inoreader">Inoreader</option>
                      <option value="tinytinyrss">Tiny Tiny RSS</option>
                      <option value="freshrss">Fresh RSS</option>
                      <option value="miniflux">Miniflux</option>
                      <option value="folo">Folo</option>
                      <option value="newsblur">NewsBlur</option>
                      <option value="theoldreader">The Old Reader</option>
                  </select>
              </div>


              <div class="setting-group domain-setting required-domain" id="tinytinyrss-domain-setting">
                  <label class="setting-label"><span class="required-star">*</span>${this.t.settingTinytinyrssDomain}</label>
                  <input type="text" class="setting-input validate-url" id="tinytinyrss-domain" placeholder="https://tt-rss.org">
                  <div class="error-tip"></div>
              </div>

              <div class="setting-group domain-setting required-domain" id="freshrss-domain-setting">
                  <label class="setting-label"><span class="required-star">*</span>${this.t.settingFreshrssDomain}</label>
                  <input type="text" class="setting-input validate-url" id="freshrss-domain" placeholder="https://freshrss.org">
                  <div class="error-tip"></div>
              </div>

              <div class="setting-group domain-setting required-domain" id="miniflux-domain-setting">
                  <label class="setting-label"><span class="required-star">*</span>${this.t.settingMinifluxDomain}</label>
                  <input type="text" class="setting-input validate-url" id="miniflux-domain" placeholder="https://miniflux.app">
                  <div class="error-tip"></div>
              </div>

              <div class="setting-group">
                  <label class="setting-label">${this.t.settingRSShubDomain}</label>
                  <input type="text" class="setting-input" id="rsshub-base" placeholder="https://rsshub.app">
                  <small class="directory-note" id="radar-status"></small>
              </div>

              <div class="setting-group">
                  <label class="setting-label">${this.t.settingRSShubAccessKey}</label>
                  <div class="key-field">
                      <input type="password" class="setting-input" id="rsshub-access-key" autocomplete="off" spellcheck="false" autocapitalize="none">
                      <button type="button" id="toggle-key" aria-controls="rsshub-access-key">
                        <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                          <circle cx="12" cy="12" r="3"/>
                          <path class="eye-slash" d="M3 3l18 18"/>
                        </svg>
                      </button>
                  </div>
              </div>

              <div class="setting-group">
                  <div class="checkbox-wrapper">
                      <label><input type="checkbox" id="feedly"> Feedly</label>
                      <label><input type="checkbox" id="inoreader"> Inoreader</label>
                  </div>
                  <small class="directory-note">${this.lang.startsWith("zh") ? "开启后，会将当前站点域名发送给所选服务自动查询。" : "Send the site hostname to selected services for automatic lookup."}</small>
                  <div class="checkbox-wrapper">
                      <label><input type="checkbox" id="enable-qrcode"> ${this.t.enableQRCode}</label>
                  </div>
              </div>

              <div class="modal-buttons">
                  <button class="btn-secondary" id="cancel-settings">${this.t.close}</button>
                  <button class="btn-primary" id="save-settings">${this.t.confirm}</button>
              </div>
          `;
      this.shadowRoot.appendChild(this.settingsModal);
      const toggle = this.settingsModal.querySelector('#toggle-key');
      toggle.addEventListener('mousedown', event => event.preventDefault());
      toggle.addEventListener('click', () => {
        this.setKeyVisible(this.settingsModal.querySelector('#rsshub-access-key').type === 'password');
      });

      // 绑定事件
      this.bindEvents();
    }

    // 绑定事件
    bindEvents() {
      // 拖动功能
      this.setupDrag();

      // 关闭按钮
      this.container.querySelector('#close-btn').addEventListener('click', () => {
        this.hideContainer();
      });

      // 设置按钮
      this.container.querySelector('#settings-btn').addEventListener('click', () => {
        this.showSettings();
      });

      // 设置模态框
      this.modalOverlay.addEventListener('click', () => {
        this.hideSettings();
      });

      this.settingsModal.addEventListener('click', (e) => {
        e.stopPropagation();
      });

      this.settingsModal.querySelector('#cancel-settings').addEventListener('click', () => {
        this.hideSettings();
      });

      // this.settingsModal.querySelector('#save-settings').addEventListener('click', () => {
      //   this.saveSettingsFromModal();
      // });
      this.settingsModal.querySelector('#save-settings').addEventListener('click', () => {
        if (!this.validateRequiredDomains()) return;   // 阻断非法输入
        this.saveSettingsFromModal();
      });

      // 订阅服务切换事件
      const subscriptionSelect = this.settingsModal.querySelector('#subscription-service');
      subscriptionSelect.addEventListener('change', (e) => {
        this.toggleDomainSettings(e.target.value);
        this.validateRequiredDomains();   // 实时把非必填的报错清掉
      });
    }

    // 切换域名设置显示
    toggleDomainSettings(service) {
      for (const el of this.settingsModal.querySelectorAll('.domain-setting')) {
        el.classList.toggle('active', el.id === service + '-domain-setting');
      }
    }

    // 设置计数按钮拖动
    setupDrag() {
      const dragThreshold = 5;          // 像素阈值
      let pressTimer       = null;      // 长按定时器
      let dragStartedHere = false;   // ★ 新增：标记拖动是否由按钮发起

      /* ---------- 启动拖动 ---------- */
      const startDrag = (x, y) => {
        dragStartedHere = true;
        this.state.isDragging = true;
        this.state.hasMoved    = false;
        this.state.dragStartX  = x;
        this.state.dragStartY  = y;
        const rect = this.counter.getBoundingClientRect();
        this.state.initialX = rect.left;
        this.state.initialY = rect.top;
        this.counter.style.cursor      = 'grabbing';
        this.counter.style.transition  = 'none';
        // console.log("开始拖动：" + dragStartedHere + " - " + handled);
      };

      /* ---------- 移动处理 ---------- */
      const moveHandler = (x, y) => {
        if (!this.state.isDragging) return;

        const dx = x - this.state.dragStartX;
        const dy = y - this.state.dragStartY;
        if (Math.abs(dx) > dragThreshold || Math.abs(dy) > dragThreshold) {
          this.state.hasMoved = true;
        }
        if (this.state.hasMoved) {
          this.counter.style.left = `${this.state.initialX + dx}px`;
          this.counter.style.top  = `${this.state.initialY + dy}px`;
          this.counter.style.right = 'auto';
          this.counter.style.bottom = 'auto';
        }
      };

      /* ---------- 结束处理 ---------- */
      const endHandler = (e) => {
        // console.log("结束处理器：" + dragStartedHere + " - " + handled);
        clearTimeout(pressTimer);
        document.removeEventListener('mousemove', onMoveMouse);
        document.removeEventListener('mouseup', onEndMouse);
        document.removeEventListener('touchmove', onMoveTouch);
        document.removeEventListener('touchend', onEndTouch);
        // if(!dragStartedHere || handled) return;
        // handled = true;
        // cleanup();
        if (this.state.hasMoved) {
          this.snapToEdge();
        } else {
          this.showContainer();
        }

        this.state.isDragging = false;
        this.state.hasMoved = false;
        dragStartedHere = false;
        // handled = false;
        this.counter.style.cursor = 'pointer';
        this.counter.style.transition = 'all .2s ease';
      };
      /* ========== 鼠标事件 ========== */
      const onMoveMouse = (e) => moveHandler(e.clientX, e.clientY);
      const onEndMouse = (e) => {
        // console.log("鼠标结束");
        e.preventDefault();
        endHandler();
      };
      this.counter.addEventListener('mousedown', (e) => {
        e.preventDefault();
        pressTimer = setTimeout(() => {
          startDrag(e.clientX, e.clientY);
          document.addEventListener('mousemove', onMoveMouse);
        }, 200);
        document.addEventListener('mouseup', onEndMouse);
      });

      /* ========== 触屏事件 ========== */
      const onMoveTouch = (e) => {
        e.preventDefault();
        if (e.touches.length > 0) {
          moveHandler(e.touches[0].clientX, e.touches[0].clientY);
        }
      };
      const onEndTouch = (e) => {
        e.preventDefault();
        endHandler();
      };
      this.counter.addEventListener('touchstart', (e) => {
        e.preventDefault();
        const t = e.touches[0];
        pressTimer = setTimeout(() => startDrag(t.clientX, t.clientY), 200);
        document.addEventListener('touchmove', onMoveTouch, { passive: false });
        document.addEventListener('touchend', onEndTouch);
      });

      /* ========== 意外中断 ========== */
      // this.counter.addEventListener('touchcancel', cleanup);
      this.counter.addEventListener('touchcancel', () => {
        // console.log("cleanup" + onMoveMouse + " moved" + onMoveTouch);
        clearTimeout(pressTimer);
        document.removeEventListener('touchmove', onTouchMove);
        document.removeEventListener('touchend', onTouchEnd);
        this.state.isDragging = false;
        this.state.hasMoved = false;
        dragStartedHere = false;
        this.counter.style.cursor = 'pointer';
        this.counter.style.transition = 'all 0.2s ease';
      });
    }

    // 修复后的贴边方法
    snapToEdge() {
      const pad = 20;
      const counterRect = this.counter.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const centerX = counterRect.left + counterRect.width / 2;

      let newLeft, newTop;

      // 水平方向贴边
      if (centerX < viewportWidth / 2) {
        newLeft = pad; // 左边贴边
      } else {
        newLeft = viewportWidth - counterRect.width - pad; // 右边贴边
      }

      // 垂直方向处理(保持当前位置,但确保不超出边界)
      newTop = counterRect.top;

      // 检查上边界
      if (newTop < pad) {
        newTop = pad;
      }

      // 检查下边界
      if (newTop + counterRect.height > viewportHeight - pad) {
        newTop = viewportHeight - counterRect.height - pad;
      }

      // 应用新位置
      this.counter.style.left = `${newLeft}px`;
      this.counter.style.top = `${newTop}px`;
      this.counter.style.right = 'auto';
      this.counter.style.bottom = 'auto';
    }

    // 显示容器
    showContainer() {
      const pad = 20;
      // 获取计数按钮位置
      const counterRect = this.counter.getBoundingClientRect();
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // 判断计数按钮在左侧还是右侧
      const isOnLeft = (counterRect.left + (counterRect.width / 2)) < (viewportWidth / 2);
      const isOnTop = (counterRect.top + counterRect.height / 2) < (viewportHeight / 2);

      // 重置容器位置
      this.container.style.height = '';

      // 设置容器位置
      if (isOnLeft) {
        // 在左侧，以左下角为基准展开
        this.container.style.left = counterRect.left + 'px';
        this.container.style.right = '';
      } else {
        // 在右侧，以右下角为基准展开
        this.container.style.left = '';
        this.container.style.right = (viewportWidth - counterRect.right) + 'px';
      }

      if (isOnTop){
        this.container.style.top = counterRect.top + 'px';
        this.container.style.bottom = '';
        this.container.style.maxHeight = viewportHeight - counterRect.height - pad;
        this.rssList.style.maxHeight = viewportHeight - counterRect.bottom - pad - 52;
      } else {
        this.container.style.top = '';
        this.container.style.bottom = (viewportHeight - counterRect.bottom) + 'px';
        this.container.style.maxHeight = counterRect.bottom;
        this.rssList.style.maxHeight = counterRect.top - pad - 52;
      }

      // 显示容器
      this.counter.style.display = 'none';
      this.container.style.display = 'block';

      // 确保容器在可视区域内
      // setTimeout(() => {
      //   this.ensureContainerInViewport();
      // }, 10);
    }

    // 隐藏容器
    hideContainer() {
      this.container.style.display = 'none';
      this.counter.style.display = 'flex';
    }

    // 调整容器高度
    adjustContainerHeight() {
      const listContainer = this.container.querySelector('#rss-list');
      const headerHeight = this.container.querySelector('#rss-header').offsetHeight;
      const viewportHeight = window.innerHeight;
      const containerBottom = parseInt(this.container.style.bottom) || 0;

      // 计算可用高度
      const availableHeight = viewportHeight - containerBottom - headerHeight - 40; // 40为边距

      // 获取列表内容高度
      const listContentHeight = listContainer.scrollHeight;

      // 设置容器高度
      if (listContentHeight < availableHeight) {
        this.container.style.height = (listContentHeight + headerHeight) + 'px';
        this.container.style.maxHeight = '';
      } else {
        this.container.style.height = '';
        this.container.style.maxHeight = availableHeight + 'px';
      }
    }

    setKeyVisible(visible) {
      const button = this.settingsModal.querySelector('#toggle-key');
      this.settingsModal.querySelector('#rsshub-access-key').type = visible ? 'text' : 'password';
      button.title = this.lang.startsWith('zh') ? (visible ? '隐藏密钥' : '显示密钥') : (visible ? 'Hide key' : 'Show key');
      button.setAttribute('aria-label', button.title);
      button.setAttribute('aria-pressed', String(visible));
    }

    showSettings() {
      this.setKeyVisible(false);
      for (const [name, , id] of fields) {
        const input = this.settingsModal.querySelector("#" + id);
        input[input.type === "checkbox" ? "checked" : "value"] = this.state.settings[name];
      }
      // 切换域名设置显示
      this.toggleDomainSettings(this.state.settings.subscriptionService);

      this.modalOverlay.style.display = 'block';
      this.settingsModal.style.display = 'block';
    }

    // 隐藏设置
    hideSettings() {
      this.setKeyVisible(false);
      this.modalOverlay.style.display = 'none';
      this.settingsModal.style.display = 'none';
    }

    // 保存设置
    saveSettingsFromModal() {
      for (const [name, key, id] of fields) {
        const input = this.settingsModal.querySelector("#" + id);
        const value = input.type === "checkbox" ? input.checked : input.value;
        if (value !== this.state.settings[name]) GM_setValue(key, value);
        this.state.settings[name] = value;
      }
      this.hideSettings();
      this.detectRSS();
    }
    // 简单的 URL 合法性检查
    isValidUrl(str) {
      try {
        const u = new URL(str);
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    }

    // 统一校验必填 + 格式
    validateRequiredDomains() {
      const hub = this.settingsModal.querySelector("#rsshub-base");
      const value = hub.value.trim();
      if (value) {
        if (!this.isValidUrl(value) || /[?#]/.test(value) || new URL(value).username || new URL(value).password) {
          this.showToast(this.t.domainIsWrong);
          hub.focus();
          return false;
        }
        hub.value = value.replace(/\/+$/, "");
      }
      const required = [
        { id: 'tinytinyrss-domain',  service: 'tinytinyrss' },
        { id: 'freshrss-domain',     service: 'freshrss' },
        { id: 'miniflux-domain',     service: 'miniflux' }
      ];
      let ok = true;

      required.forEach(({ id, service }) => {
        const input  = this.settingsModal.querySelector(`#${id}`);
        const tip    = input.parentElement.querySelector('.error-tip');
        const value  = input.value.trim();

        // 如果当前选中的服务就是它，则必填
        const currentService = this.settingsModal.querySelector('#subscription-service').value;
        const isRequired = currentService === service;

        input.classList.remove('error');
        tip.style.display = 'none';

        if (isRequired) {
          if (!value) {
            tip.textContent = '此项为必填';
            tip.style.display = 'block';
            input.classList.add('error');
            ok = false;
          } else if (!this.isValidUrl(value)) {
            tip.textContent = '请输入正确的 URL（带 http/https）';
            tip.style.display = 'block';
            input.classList.add('error');
            ok = false;
          }
        }
      });

      return ok;
    }

    // 1. 查找已声明的RSS - 借鉴用户代码中的逻辑
    findFeedsFromMeta() {
      const links = document.getElementsByTagName("link");
      const rssLinks = [];

      for (const link of links) {
        const { href, type, title } = link;
        if (type && (type.match(/.+\/(rss|rdf|atom|feed\+json)/i) || type.match(/^text\/xml$/i))) {
          rssLinks.push({
            url: href,
            title: title || document.title || this.t.noTitle,
            reliable: true
          });
        }
      }

      return rssLinks;
    }

    // 2. 查找页面上链接中带有rss特征
    findFeedsFromLinks(links = []) {
      const rssLinks = [];

      for (const link of links) {
        const href = link.href;
        // 非url的舍去
        if(!/^(?:(?:https?:)?\/\/)?(?:[^\/\s:@]+(?::[^\/\s:@]+)?@)?(?:\[[0-9a-f:]+\]|(?:\d{1,3}\.){3}\d{1,3}|(?:[a-z0-9-]+\.)+[a-z0-9-]+)(?::\d{2,5})?(?:\/[^\s?#]*)?(?:\?[^\s#]*)?(?:#\S*)?$/i.test(href)
          && !/^\/[^\s#]*$/i.test(href)
        ){
          continue;
        }

        // 使用附件中的正则表达式
        if (CONSTANTS.RSS_PATTERNS.some(pattern => pattern.test(href))) {
          rssLinks.push({
            url: href,
            title: link.title || link.textContent || document.title || this.t.noTitle,
            reliable: true
          });
        }
      }

      return rssLinks;
    }

    // 3. 检查特定平台
    checkFeedForPlatform(selector, regex) {
      const links = document.querySelectorAll(selector);
      for (const link of links) {
        if (regex.test(link.href)) {
          return true;
        }
      }
      return false;
    }

    // 4. 根据页面特征猜测可能的RSS源
    findFeedsFromGuess() {
      const origin = location.origin || `${location.protocol}//${location.host}`;
      const guessedRSS = [];

      // 检查特定平台
      if (this.checkFeedForPlatform("html > head > link", /(wp-content)/i)) { // WordPress
        CONSTANTS.FEED_SUFFIXES.forEach(suffix => {
          guessedRSS.push({
            url: origin + suffix,
            title:  document.title || this.t.noTitle,
            reliable: false
          });
        });
      }

      if (this.checkFeedForPlatform("html > body footer a", /(bitcron\.com|typecho\.org|hexo\.io)/i)) { // Blog platforms
        CONSTANTS.FEED_SUFFIXES.forEach(suffix => {
          guessedRSS.push({
            url: origin + suffix,
            title: document.title || this.t.noTitle,
            reliable: false
          });
        });
      }

      if (document.querySelectorAll("a.footer-copyright-halo, head > meta[name=generator][content*='Halo']").length > 0) { // Halo
        guessedRSS.push({
          url: `${origin}/rss.xml`,
          title: document.title || this.t.noTitle,
          reliable: false
        });
      }

      return guessedRSS;
    }

    async detectRSS() {
      this.controller?.abort();
      this.controller = new AbortController();
      const {signal} = this.controller;
      this.settingsModal.querySelector("#radar-status").textContent = "";
      const {settings, foundRSS, results} = this.state;
      foundRSS.clear();
      results.clear();
      this.declared = null;
      this.queue = [];
      this.active = 0;
      this.updateUI();
      const page = location.href;
      const rules = await localFeeds(page, () => document.documentElement.outerHTML, async url => {
        const proxy = CONSTANTS.PROXY_LIST[Math.floor(Math.random() * CONSTANTS.PROXY_LIST.length)];
        const response = await request(proxy + "api/find?url=" + encodeURIComponent(url), {signal});
        const items = response.ok ? await response.json() : [];
        return Array.isArray(items) ? items : [];
      }).catch(() => []);
      if (signal.aborted) return;
      const candidates = [
        ...rules.map(item => ({url: item.link, title: item.title, reliable: true, source: "rules"})),
        ...this.declaredFeeds(),
        ...this.findFeedsFromLinks(document.links)
      ];
      if (!candidates.length) candidates.push(...this.findFeedsFromGuess().slice(0, 4));
      this.enqueue(candidates, signal);
      this.updateUI();
      await extraFeeds(page, settings, signal, request, message => {
        if (!signal.aborted) this.settingsModal.querySelector("#radar-status").textContent = message;
      }, items => this.addExtraFeeds(items, signal));
    }

    addExtraFeeds(extra, signal) {
      if (signal.aborted) return;
      const {foundRSS, results} = this.state;
      for (const item of extra) {
        if (item.source === "rsshub") {
          this.enqueue([{url: item.link, title: item.title, reliable: true, source: "rsshub"}], signal);
        } else if (!foundRSS.has(item.link)) {
          if (!results.has(item.link)) results.set(item.link, {directory: true, title: item.title});
        }
      }
      this.updateUI();
    }

    declaredFeeds() {
      const feeds = this.findFeedsFromMeta().map(feed => ({...feed, url: resolveFeed(feed, this.state.settings)})).filter(feed => feed.url);
      this.declared = new Set(feeds.map(feed => feed.url));
      return feeds.map(feed => ({...feed, declared: true}));
    }

    syncDeclared() {
      const signal = this.controller.signal;
      if (signal.aborted || !this.declared) return;
      const previous = this.declared;
      const feeds = this.declaredFeeds();
      for (const url of previous) {
        if (this.declared.has(url)) continue;
        this.state.foundRSS.delete(url);
        for (const [key, item] of this.state.results) {
          if (item.declared && (item.originalUrl || key) === url) this.state.results.delete(key);
        }
      }
      this.enqueue(feeds, signal);
      this.updateUI();
    }

    checkNewLinksForRSS(links) {
      this.enqueue(this.findFeedsFromLinks(links), this.controller.signal);
    }

    enqueue(items, signal) {
      if (signal.aborted) return;
      for (const item of items) {
        const url = resolveFeed(item, this.state.settings);
        if (!url || this.state.foundRSS.has(url) || this.queue.length >= 64) continue;
        this.state.foundRSS.add(url);
        // 网页提供的跨域链接不可借用自定义实例所需的 GM 跨域权限。
        if (!item.source && new URL(url).origin !== location.origin) {
          if (item.reliable) this.state.results.set(url, {declared: item.declared, title: item.title});
          continue;
        }
        this.queue.push({...item, url});
      }
      while (this.active < 4 && this.queue.length) {
        this.active++;
        this.drain(signal);
      }
    }

    async drain(signal) {
      while (!signal.aborted && this.queue.length) {
        const {url, title, reliable, source, declared} = this.queue.shift();
        const result = await cached("feed:" + url, 6 * 3600000, () => verify(url, signal, request, !!source), signal)
          .catch(() => ({valid: false, status: "暂不可用"}));
        if (signal.aborted) return;
        if (declared && !this.declared.has(url)) continue;
        if (result.valid) {
          this.state.results.set(result.targetUrl, {valid: true, title: title || document.title, originalUrl: url, declared});
        } else if (reliable && !this.state.results.get(url)?.valid) {
          this.state.results.set(url, {declared, title: title || document.title});
        }
        this.updateUI();
      }
      if (!signal.aborted) this.active--;
    }

    updateUI() {
      const {results} = this.state;
      this.counter.style.display = results.size ? "flex" : "none";
      this.counter.textContent = results.size;
      this.rssList.replaceChildren();
      if (!results.size) return;
      this.container.querySelector("#rss-title").innerHTML =
        `${this.t.feed}<span id="rss-title-count">${results.size}</span>`;
      // 已验证的网页声明优先，未验证的目录结果最后展示。
      const rank = item => item.valid ? (item.declared ? 0 : 1) : (item.directory ? 3 : 2);
      const ordered = [...results].sort((a, b) => rank(a[1]) - rank(b[1]));
      for (const [url, info] of ordered) {
        this.rssList.appendChild(this.createRSSItem(url, info.title, !info.valid));
      }
      this.adjustContainerHeight();
    }

    // 创建RSS列表项
    createRSSItem(url, title, isInvalid) {
      const item = document.createElement('div');
      item.className = 'rss-item' + (isInvalid ? ' invalid' : '');

      // 创建内容区域（用于显示二维码）
      const contentArea = document.createElement('div');
      contentArea.className = 'rss-item-content';

      // 创建标题和链接
      const titleDiv = document.createElement('div');
      titleDiv.className = 'rss-item-title';
      titleDiv.textContent = title || document.title;

      const linkElement = document.createElement('a');
      linkElement.className = 'rss-item-url';
      linkElement.href = url;
      linkElement.target = '_blank';
      linkElement.rel = 'noopener noreferrer';
      linkElement.textContent = url;

      // 将标题和链接添加到内容区域
      contentArea.appendChild(titleDiv);
      contentArea.appendChild(linkElement);

      // 创建按钮区域
      const actionsDiv = document.createElement('div');
      actionsDiv.className = 'rss-item-actions';
      actionsDiv.innerHTML = `
              <button class="rss-btn copy-btn" title="${this.t.copy}">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                  </svg>
              </button>
              <button class="rss-btn subscribe-btn" title="${this.t.follow}">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                      <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path>
                  </svg>
              </button>
          `;

      // 将内容区域和按钮区域添加到项目
      item.appendChild(contentArea);
      item.appendChild(actionsDiv);

      // 绑定事件
      const copyBtn = actionsDiv.querySelector('.copy-btn');
      copyBtn.addEventListener('click', () => {
        this.copyToClipboard(url);
      });

      const subscribeBtn = actionsDiv.querySelector('.subscribe-btn');
      subscribeBtn.addEventListener('click', () => {
        this.subscribeToRSS(url);
      });

      // 二维码显示 - 只在内容区域显示
      if (this.state.settings.enableQRCode) {
        contentArea.addEventListener('mouseenter', (e) => {
          this.showQRCode(e, url);
        });

        contentArea.addEventListener('mouseleave', () => {
          this.hideQRCode();
        });

        contentArea.addEventListener('mousemove', (e) => {
          this.updateQRCodePosition(e);
        });
      }

      return item;
    }

    // 复制到剪贴板
    async copyToClipboard(text) {
      try {
        await navigator.clipboard.writeText(text);
        this.showToast(this.t.copied);
      } catch (error) {
        console.error('复制失败:', error);
      }
    }

    // 订阅RSS
    subscribeToRSS(url) {
      const encoded = encodeURIComponent(url);
      const serviceUrls = {
        feedly: `https://feedly.com/i/subscription/feed/${encoded}`,
        inoreader: `https://www.inoreader.com/?add_feed=${encoded}`,
        tinytinyrss: `${this.state.settings.tinytinyrssDomain}/public.php?op=bookmarklets--subscribe&feed_url=${encoded}`,
        freshrss: `${this.state.settings.freshrssDomain}/i/?c=feed&a=add&url_rss=${encoded}`,
        miniflux: `${this.state.settings.minifluxDomain}/bookmarklet?uri=${encoded}`,
        folo: `follow://add?url=${encoded}`,
        newsblur: `https://www.newsblur.com/?url=${encoded}`,
        theoldreader: `https://theoldreader.com/feeds/subscribe?url=${encoded}`
      };

      const subscribeUrl = serviceUrls[this.state.settings.subscriptionService];
      if (subscribeUrl) {
        window.open(subscribeUrl, '_blank');
      }
    }

    // 生成二维码
    async generateQRCode(text) {
      const qr = qrcode(0, 'L');
      qr.addData(text);
      qr.make();
      return qr.createDataURL();
    }

    // 显示二维码
    async showQRCode(e, url) {
      try {
        const dataURL = await this.generateQRCode(url);
        this.qrCode.innerHTML = `<img src="${dataURL}">`;
        //this.qrCode.innerHTML = qrCode;
        this.qrCode.style.display = 'block';
        this.updateQRCodePosition(e);
      } catch (error) {
        console.error('生成二维码失败:', error);
      }
    }

    // 隐藏二维码
    hideQRCode() {
      this.qrCode.style.display = 'none';
    }

    // 更新二维码位置
    updateQRCodePosition(e) {
      const qrWidth = 90; // 二维码宽度
      const qrHeight = 90; // 二维码高度
      const padding = 2; // 边距

      let x = e.clientX + 2;
      let y = e.clientY + 2;

      // 确保不超出右边界
      if (x + qrWidth + padding > window.innerWidth) {
        x = e.clientX - qrWidth - 2;
      }

      // 确保不超出下边界
      if (y + qrHeight + padding > window.innerHeight) {
        y = e.clientY - qrHeight - 2;
      }

      // 确保不超出左边界
      if (x < padding) {
        x = padding;
      }

      // 确保不超出上边界
      if (y < padding) {
        y = padding;
      }

      this.qrCode.style.left = x + 'px';
      this.qrCode.style.top = y + 'px';
    }

    // 设置MutationObserver防止控件被删除
    setupMutationObserver() {
      const observer = new MutationObserver(async (mutations) => {
        const newLinks = [];
        for (const mutation of mutations) {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (node.tagName === 'A') {
                newLinks.push(node);
              } else if (node.querySelectorAll){
                node.querySelectorAll('a').forEach(a => newLinks.push(a));
              }
            }
          });

          mutation.removedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (node.tagName === 'rss-plus') {
                // 检查控件是否被删除
                if (!document.getElementById('rss-plus-shadow-host')) {
                  document.body.appendChild(this.shadowHost);
                }
              }
            }
          });

          // 处理属性变化（href变化）
          if (mutation.type === 'attributes' &&
            mutation.target.tagName === 'A' &&
            mutation.attributeName === 'href') {
            newLinks.push(mutation.target);
          }
        }

        if (newLinks.length > 0) {
          await this.checkNewLinksForRSS(newLinks);
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["href"],
        attributeOldValue: true
      });

      // SPA 在脚本启动之后才可能写入订阅声明。只处理 link 变化，不扫描整个正文。
      const headObserver = new MutationObserver(records => {
        if (!records.some(record => record.target.tagName === "LINK" ||
          [...record.addedNodes, ...record.removedNodes].some(node => node.nodeName === "LINK"))) return;
        this.syncDeclared();
      });
      headObserver.observe(document.head, {subtree: true, childList: true, attributes: true,
        attributeFilter: ["href", "type", "rel"]});


    }

    setupUrlObserver() {
      const _historyWrap = function(type) {
        const orig = history[type];
        const e = new Event(type);
        return function() {
          const rv = orig.apply(this, arguments);
          e.arguments = arguments;
          window.dispatchEvent(e);
          return rv;
        };
      };
      history.pushState = _historyWrap('pushState');
      history.replaceState = _historyWrap('replaceState');

      window.addEventListener('pushState', () => {
        window.dispatchEvent(new Event('locationchange'));
      });
      window.addEventListener('replaceState', () => {
        window.dispatchEvent(new Event('locationchange'));
      });
      window.addEventListener('popstate', () => {
        window.dispatchEvent(new Event('locationchange'));
      });
      window.addEventListener('hashchange', function() {
        window.dispatchEvent(new Event('locationchange'));
      }, false);
      window.addEventListener('locationchange', ()=> {
        this.controller.abort();
        clearTimeout(this.navigationTimer);
        this.navigationTimer = setTimeout(() => this.detectRSS(), 100);
      });
    }

    // 显示提示
    showToast(message) {
      const toast = document.createElement('div');
      toast.style.cssText = `
              position: fixed;
              bottom: 100px;
              left: 50%;
              transform: translateX(-50%);
              background: rgba(0, 0, 0, 0.8);
              color: white;
              padding: 12px 24px;
              border-radius: 24px;
              font-size: 14px;
              z-index: ${this.state.maxZIndex + 4};
              animation: fadeInOut 2s ease-in-out;
          `;
      toast.textContent = message;

      const style = document.createElement('style');
      style.textContent = `
              @keyframes fadeInOut {
                  0% { opacity: 0; transform: translateX(-50%) translateY(10px); }
                  20% { opacity: 1; transform: translateX(-50%) translateY(0); }
                  80% { opacity: 1; transform: translateX(-50%) translateY(0); }
                  100% { opacity: 0; transform: translateX(-50%) translateY(10px); }
              }
          `;
      document.head.appendChild(style);

      document.body.appendChild(toast);

      setTimeout(() => {
        toast.remove();
        style.remove();
      }, 2000);
    }

  }

  // 启动RSS检测器
  if (!window.rssPlusDetectorInstance) {
    window.rssPlusDetectorInstance = true;
    let detector;
    // 闭合 Shadow DOM 外部只看到宿主节点。早于站点快捷键监听，保留输入框原生编辑行为。
    function isolateSettings(event) {
      if (!detector || event.target !== detector.shadowHost) return;
      const focused = detector.shadowRoot.activeElement;
      if (focused && detector.settingsModal.contains(focused)) event.stopImmediatePropagation();
    }
    for (const type of ['keydown', 'keypress', 'keyup']) {
      window.addEventListener(type, isolateSettings, true);
    }
    const start = () => { detector = new RSSPlusDetector(); };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, {once: true});
    } else {
      start();
    }
  }
})();
