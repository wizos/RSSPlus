{
    find: function (url, res = undefined) {
        const feeds = [];
        function add(title, link) {
            feeds.push({
                "title": title,
                "link": link
            });
            return feeds;
        }
        if (typeof url !== "string") {
            return feeds;
        }

        let parsedUrl;
        try {
            parsedUrl = new URL(url);
        } catch {
            return feeds;
        }
        function matchHost(pattern, ...domains) {
            const hostname = parsedUrl.hostname;
            return domains.some((domain) => hostname === domain || hostname.endsWith("." + domain)) ? url.match(pattern) : null;
        }

        function hasHtml() {
            if (typeof res === "function") res = res();
            return typeof res === "string";
        }
        let m;
        if ((m = matchHost(/36kr\.com\/newsflashes/is, "36kr.com"))) {
            return add("快讯 - 36氪", "https://rsshub.app/36kr/newsflashes");
        }
        if ((m = matchHost(/36kr\.com\/search\/articles\/([^?]+?)(\?|\/|$)/is, "36kr.com"))) {
            return add(m[1] + " - 36氪", "https://rsshub.app/36kr/search/article/" + m[1]);
        }

        //# 【UP主发布的视频】
        // 示例：http://space.bilibili.com/88461692
        // UP主前缀1：https://api.prprpr.me/bilibili2rss/user/，https://rsshub.app/bilibili/user/video/ [作者：github.com/DIYgod]
        // UP主前缀2：https://api.lim-light.com/bilibili/rss/?id=
        // UP主前缀3：https://script.google.com/macros/s/AKfycbzojPIDsSo3fC2sb8xLWnXh9YwSUC_TsvSe9araLFuwnGLd8CXP/exec?mid=
        if ((m = matchHost(/space\.bilibili\.com\/(\d+)/s, "bilibili.com"))) {
            add("UP主的投稿视频", "https://rsshub.app/bilibili/user/video/" + m[1]);
            add("UP主的专栏文章", "https://rsshub.app/bilibili/user/article/" + m[1]);
            add("UP主的动态", "https://rsshub.app/bilibili/user/dynamic/" + m[1]);
            add("UP主的默认收藏夹", "https://rsshub.app/bilibili/user/fav/" + m[1]);
            add("UP主的投币视频", "https://rsshub.app/bilibili/coin/fav/" + m[1]);
            add("UP主的粉丝", "https://rsshub.app/bilibili/followers/fav/" + m[1]);
            add("UP主关注的用户", "https://rsshub.app/bilibili/followings/fav/" + m[1]);
            return feeds;
        }

        // 示例：https://www.bilibili.com/video/av33147686
        if (matchHost(/bilibili\.com\/video\//s, "bilibili.com") && hasHtml()) {
            const tmp = res.match(/class="up-info_right".+?href="\/\/space\.bilibili\.com\/(\d+)"[^>]*>([^<]+)</s);
            if (tmp) {
                return add(tmp[2].trim() + "的投稿视频", "https://rsshub.app/bilibili/user/video/" + tmp[1]);
            }
        }

        //# 【番剧】
        //// 示例：http://bangumi.bilibili.com/anime/5800
        //// 前缀1：https://api.prprpr.me/bilibili2rss/bangumi/{id} （作者：github.com/DIYgod/bilibili2RSS）
        //// 前缀2：https://bilibili2rss.bid/anime/{id} （作者：github.com/wdssmq/Bilibili2RSS）
        if ((m = matchHost(/bangumi\.bilibili\.com\/anime\/(\d+)/s, "bilibili.com"))) {
            return add("该番剧的RSS", "https://rsshub.app/bilibili/bangumi/" + m[1]);
        }
        //# 【直播间】
        ////eg: https://live.bilibili.com/23058
        if ((m = matchHost(/live\.bilibili\.com\/(\d+)/is, "bilibili.com"))) {
            return add("直播间 RSS", "https://rsshub.app/bilibili/live/room/" + m[1]);
        }

        if (matchHost(/binux\.blog/is, "binux.blog")) {
            return add("RSS", "https://binux.blog/atom.xml");
        }

        // 示例：https://blog.csdn.net/u011729865/rss/list
        if ((m = matchHost(/blog\.csdn\.net\/([^?]+?)(\?|\/|$)/s, "csdn.net"))) {
            return add("RSS", "https://blog.csdn.net/" + m[1] + "/rss/list");
        }
        //eg: https://book.qidian.com/info/1010400217
        if ((m = matchHost(/book\.qidian\.com\/info\/(\d+)/is, "qidian.com"))) {
            add("本书讨论区 RSS", "https://rsshub.app/qidian/forum/" + m[1]);
            return add("本书章节更新 RSS", "https://rsshub.app/qidian/chapter/" + m[1]);
        }
        //eg: https://danjuanapp.com/funding/001073?channel=1300100141
        if ((m = matchHost(/danjuanapp\.com\/funding\/(\d+)/s, "danjuanapp.com"))) {
            return add("基金净值更新 RSS", "https://rsshub.app/xueqiu/fund/" + m[1] + "/rss/list");
        }

        // 示例：https://www.douban.com/group/blabla/
        if ((m = matchHost(/douban\.com\/group\/([^?]+?)(\?|\/|$)/s, "douban.com"))) {
            return add("小组 RSS", "https://rsshub.app/douban/group/" + m[1]);
        }

        // https://www.douban.com/people/48007616/
        if ((m = matchHost(/douban\.com\/people\/([^?]+?)(\?|\/|$)/s, "douban.com"))) {

            add("用户的收藏 RSS", "https://www.douban.com/feed/people/" + m[1] + "/interests");
            add("用户的日记 RSS", "https://www.douban.com/feed/people/" + m[1] + "/notes");
            add("用户的广播 RSS", "https://www.douban.com/feed/people/" + m[1] + "/status");

            return feeds;
        }

        // https://book.douban.com/subject/6723066/
        // https://music.douban.com/subject/5958397/
        // https://movie.douban.com/subject/1292063/
        if ((m = matchHost(/douban\.com\/subject\/(\d+)(\?|\/|$)/s, "douban.com"))) {
            return add("该项目 RSS", "https://www.douban.com/feed/subject/" + m[1] + "/reviews");
        }

        //https://rsshub.app/douban/explore/column/2
        if ((m = matchHost(/douban\.com\/explore\/column\/(\d+)(\?|\/|$)/s, "douban.com"))) {
            return add("豆瓣发现 RSS", "https://rsshub.app/douban/explore/column/" + m[1]);
        }

        //#【直播间】
        //eg: https://www.douyu.com/24422
        if ((m = matchHost(/douyu\.com\/(\d+)/is, "douyu.com"))) {
            return add("斗鱼直播间", "https://rsshub.app/douyu/room/" + m[1]);
        }

        // eg:https://dribbble.com/search?q=google
        if ((m = matchHost(/dribbble\.com\/search\?q=([^?]\w+?)(\?|\/|$)/s, "dribbble.com"))) {
            return add("Shots tagged '" + m[1] + "'", "https://rsshub.app/dribbble/keyword/" + m[1]);
        }
        // 示例：https://dribbble.com/Orizon
        if ((m = matchHost(/dribbble\.com\/([^?]\w+?)(\?|\/|$)/s, "dribbble.com"))) {
            return add(m[1] + "'s Shots", "https://rsshub.app/dribbble/user/" + m[1]);
        }

        // 仓库 releases: https://github.com/:owner/:repo/releases.atom
        // 仓库 commits: https://github.com/:owner/:repo/commits.atom
        // 用户动态: https://github.com/:user.atom
        if ((m = matchHost(/github\.com\/([^/?]+)\/([^/?]+)\/discussions(\?|\/|$)/is, "github.com"))) {
            return add("Discussions RSS", "https://github.com/" + m[1] + "/" + m[2] + "/discussions.atom");
        }
        if ((m = matchHost(/github\.com\/([^?]+?)\/([^?]+?)(\?|\/|$)/s, "github.com"))) {
            add("Releases RSS", "https://github.com/" + m[1] + "/" + m[2] + "/releases.atom");
            add("Commits RSS", "https://github.com/" + m[1] + "/" + m[2] + "/commits.atom");
            add("RSS", "https://github.com/" + m[1] + ".atom");

            add("Followers RSS", "https://rsshub.app/github/user/followers/" + m[1]);
            add("Stars RSS", "https://rsshub.app/github/stars/" + m[1] + "/" + m[2]);
            add("Issue RSS", "https://rsshub.app/github/issue/" + m[1] + "/" + m[2]);
            return feeds;
        }

        //#示例：https: //henix.github.io/feeds/weixin.sogou.wxieshuo/index.xml
        if ((m = matchHost(/henix\.github\.io\/feeds\/([^?\/]+?)(\?|\/|$)/s, "henix.github.io"))) {
            return add("RSS", "https://henix.github.io/feeds/" + m[1] + "/index.xml");
        }

        // 【INS】
        // 示例：https://www.instagram.com/adax.l
        // 前缀：http://feed.exileed.com/instagram/feed/{user_name}
        if (matchHost(/instagram\.com\//s, "instagram.com") && !url.match(/instagram\.com\/(accounts|about|developer|legal|explore|directory)(\?|\/|$)/is) && (m = url.match(/instagram\.com\/([^?]+?)(\?|\/|$)/s))) {
            return add("RSS", "https://rsshub.app/instagram/user/" + m[1]);
        }

        if (matchHost(/jandan\.net/is, "jandan.net")) {
            add("煎蛋 RSS", "https://feedex.net/feed/feeds2.feedburner.com/jandan");
            add("煎蛋：无聊图 RSS", "https://rsshub.app/jandan/pic");
            add("煎蛋：妹子图 RSS", "https://rsshub.app/jandan/ooxx");
            add("煎蛋：一周话题 RSS", "http://feeds.feedburner.com/jiandan-hotcomments");

            return feeds;
        }

        if (matchHost(/jianshu\.com/is, "jianshu.com")) {
            add("热门 RSS", "https://rsshub.app/jianshu/trending/weekly");

            if ((m = url.match(/jianshu\.com\/c\/(.+?)(&|\?|\/|$)/s))) {
                add("专题 RSS", "https://rsshub.app/jianshu/collection/" + m[1]);
            } else if((m = url.match(/jianshu\.com\/(u|users)\/(.+?)(&|\?|\/|$)/s))) {
                add("作者 RSS", "https://rsshub.app/jianshu/user/" + m[2]);
            }

            return feeds;
        }

        //eg: https://medium.com/censorship/shadowsocks-all-clients-157d02c15182
        //eg: https://medium.com/@unbiniliumm/%E5%A6%82%E4%BB%8A%E6%88%91%E8%BF%99%E6%A0%B7%E7%A7%91%E5%AD%A6%E4%B8%8A%E7%BD%91-95187ef07ced
        if ((m = matchHost(/medium\.com\/([@\w]+?)(\?|\/|$)/s, "medium.com"))) {
            return add(m[1], "https://medium.com/feed/" + m[1]);
        }

        if ((m = matchHost(/music\.163\.com\/#\/playlist\?id=(\d+)/s, "music.163.com"))) {
            return add("RSS", "https://rsshub.app/ncm/playlist/" + m[1]);
        }

        if (matchHost(/readhub\.cn/is, "readhub.cn")) {
            add("热门话题", "https://rsshub.app/readhub");
            add("科技动态", "https://rsshub.app/readhub/news");
            add("医疗产业", "https://rsshub.app/readhub/medical");
            add("财经快讯", "https://rsshub.app/readhub/financial_express");
            return feeds;
        }

        // http://www.t66y.com/thread0806.php?fid=7
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=7/is, "t66y.com")) {
            add("技术讨论区", "https://rsshub.app/t66y/7");
            add("技术讨论区(过滤摘录的帖子)", "http://feeds.feedburner.com/cl-jstlq");
            add("技术讨论区-周报", "http://feeds.feedburner.com/cl-jstlq-hot");
            return feeds;
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=16/is, "t66y.com")) {
            return add("达盖尔的旗帜", "https://rsshub.app/t66y/16");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=8/is, "t66y.com")) {
            return add("新时代的我们", "https://rsshub.app/t66y/8");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=22/is, "t66y.com")) {
            return add("在线成人区", "https://rsshub.app/t66y/22");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=21/is, "t66y.com")) {
            return add("HTTP 下载区", "https://rsshub.app/t66y/21");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=27/is, "t66y.com")) {
            return add("转帖交流区", "https://rsshub.app/t66y/27");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=26/is, "t66y.com")) {
            return add("中字原创区", "https://rsshub.app/t66y/26");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=25/is, "t66y.com")) {
            return add("国产原创区", "https://rsshub.app/t66y/25");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=5/is, "t66y.com")) {
            return add("动漫原创区", "https://rsshub.app/t66y/5");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=4/is, "t66y.com")) {
            return add("欧美原创区", "https://rsshub.app/t66y/4");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=15/is, "t66y.com")) {
            return add("亚洲有码原创区", "https://rsshub.app/t66y/15");
        }
        if (matchHost(/t66y\.com\/thread0806\.php\?fid=2/is, "t66y.com")) {
            return add("亚洲无码原创区", "https://rsshub.app/t66y/2");
        }

        if ((m = matchHost(/tieba\.baidu\.com\/(f\?kw=|[^(p\/)])(.+?)(&|\?|\/|$)/s, "tieba.baidu.com"))) {
            add("普通帖 RSS", "https://rsshub.app/tieba/forum/" + m[2]);
            add("精品帖 RSS", "https://rsshub.app/tieba/forum/good/" + m[2]);
            return feeds;
        }

        if ((m = matchHost(/tieba\.baidu\.com\/p\/(\d+)/s, "tieba.baidu.com"))) {
            add("帖子动态 RSS", "https://rsshub.app/tieba/post/" + m[1]);
            add("楼主动态 RSS", "https://rsshub.app/tieba/post/" + m[1] + "?see_lz=0");
            return feeds;
        }

        // 示例：https://x.com/Haneristy/with_replies
        if ((m = matchHost(/(?:twitter|x)\.com\/([^/?#]+)(\/with_replies)?(?:[/?#]|$)/is, "twitter.com", "x.com"))) {
            if (/^(?:home|explore|notifications|messages|i|search|settings|compose|login|signup)$/i.test(m[1])) {
                return feeds;
            }
            // add("动态", "http://www.twitrss.me/twitter_user_to_rss/?user=" + m[1]);
            add("动态", "https://rsshub.app/twitter/user/" + m[1] + (m[2] ? "/includeReplies=1" : ""));
            return feeds;
        }

        // 【V2ex节点】
        // 前缀：https://www.v2ex.com/feed/{name}.xml
        // 示例1：https://www.v2ex.com/?tab=apple
        // 示例2：https://www.v2ex.com/go/apple
        if ((m = matchHost(/v2ex\.com\/\?tab=([^?]+?)(\?|\/|$)/s, "v2ex.com")) || (m = matchHost(/v2ex\.com\/go\/([^?]+?)(\?|\/|$)/s, "v2ex.com"))) {
            add("RSS", "https://www.v2ex.com/feed/" + m[1] + ".xml");

            add("最新主题", "https://rsshub.app/v2ex/topics/latest");
            add("最热主题", "https://rsshub.app/v2ex/topics/hot");
            return feeds;
        }

        // 【V2ex帖子】
        // 示例：https://www.v2ex.com/t/423065
        if ((m = matchHost(/v2ex\.com\/t\/(\d+)/s, "v2ex.com"))) {
            add("帖子 RSS", "https://rss.lilydjwg.me/v2ex/" + m[1]);
            add("帖子 RSS", "https://rsshub.app/v2ex/post/" + m[1]);

            add("最新主题", "https://rsshub.app/v2ex/topics/latest");
            add("最热主题", "https://rsshub.app/v2ex/topics/hot");
            return feeds;
        }
        // 【V2ex用户】
        // https://www.v2ex.com/member/xuanwu
        if ((m = matchHost(/v2ex\.com\/member\/([^?]+?)(\?|\/|$)/s, "v2ex.com"))) {
            add("RSS", "https://www.v2ex.com/feed/member/" + m[1] + ".xml");

            add("最新主题", "https://rsshub.app/v2ex/topics/latest");
            add("最热主题", "https://rsshub.app/v2ex/topics/hot");
            return feeds;
        }

        // 示例1：http://weibo.com/u/1452388845
        if ((m = matchHost(/weibo\.(com|cn)\/(u|profile)\/(\d+)/s, "weibo.com", "weibo.cn"))) {
            add("博主 RSS", "https://rsshub.app/weibo/user/" + m[3]);
            return feeds;
        }
        // 示例2：https://weibo.com/kaifulee
        if ((m = matchHost(/weibo\.(com|cn)\/([^?]+?)(\?|\/|$)/s, "weibo.com", "weibo.cn")) && hasHtml() && (m = res.match(/fuid=(\d+)/s))) {
            add("博主 RSS", "https://rsshub.app/weibo/user/" + m[1]);
            return feeds;
        }

        // 【喜玛拉雅】
        // 示例：http: //www.ximalaya.com/renwen/5088879/
        if ((m = matchHost(/ximalaya\.com\/([^?]+?)\/(\d+)(\?|\/|$)/s, "ximalaya.com"))) {
            add("官方 RSS(可能不存在)", "https://www.ximalaya.com/album/" + m[2] + ".xml");
            add("三方 RSS(RSSHub)", "https://rsshub.app/ximalaya/album/" + m[1] + "/" + m[2]);
            return feeds;
        }

        // eg: https://xueqiu.com/u/6654628252
        if ((m = matchHost(/xueqiu\.com\/u\/(\d+)/s, "xueqiu.com"))) {
            add("用户的全部动态", "https://rsshub.app/xueqiu/user/" + m[1]);
            add("用户的原发布", "https://rsshub.app/xueqiu/user/" + m[1] + '/0');
            add("用户的长文", "https://rsshub.app/xueqiu/user/" + m[1] + '/2');
            add("用户的问答", "https://rsshub.app/xueqiu/user/" + m[1] + '/4');
            add("用户的热门", "https://rsshub.app/xueqiu/user/" + m[1] + '/9');
            add("用户的交易", "https://rsshub.app/xueqiu/user/" + m[1] + '/11');
            add("用户的收藏", "https://rsshub.app/xueqiu/favorite/" + m[1]);
            add("用户的自选", "https://rsshub.app/xueqiu/user_stock/" + m[1]);
            return feeds;
        }

        // #【Youtobe频道】
        // 示例：https://www.youtube.com/channel/UCpzx9sMpCwKP_xTwoYZx7lA
        if ((m = matchHost(/youtube\.com\/channel\/([^?]+?)(\?|\/|$)/s, "youtube.com"))) {
            add("Official RSS", "https://www.youtube.com/feeds/videos.xml?channel_id=" + m[1]);
            add("RSSHub", "https://rsshub.app/youtube/channel/" + m[1]);
            return feeds;
        }
        if (matchHost(/youtube\.com\/feeds\/videos\.xml\?channel_id=([^?]+?)(\?|\/|$)/is, "youtube.com")) {
            add("Youtube Channel RSS", url);
            return feeds;
        }

        // #【知乎用户】
        // 示例1：https://www.zhihu.com/people/zhupengfei
        // 示例2：https://www.zhihu.com/org/lao-ba-ping-ce/answers
        if ((m = matchHost(/zhihu\.com\/(people|org)\/([^?]+?)(\?|\/|$)/s, "zhihu.com"))) {
            add("用户的动态", "https://rsshub.app/zhihu/people/activities/" + m[2]);
            add("用户的回答", "https://rsshub.app/zhihu/people/answers/" + m[2]);
            add("用户的想法", "https://rsshub.app/zhihu/people/pins/" + m[2]);

            // add("知乎日报", "https://rsshub.app/zhihu/daily");
            // add("知乎热榜", "https://rsshub.app/zhihu/hotlist");
            // add("知乎新书", "https://rsshub.app/zhihu/bookstore/newest");
            // add("知乎想法-24小时新闻汇总", "https://rsshub.app/zhihu/pin/daily");
            // add("用户的回答", "https://rss.lilydjwg.me/zhihu/" + m[1]);// （只支持回答和文章两种类型)
            return feeds;
        }

        if ((m = matchHost(/zhihu\.com\/collection\/(\d+)(\?|\/|$)/s, "zhihu.com"))) {
            add("收藏夹", "https://rsshub.app/zhihu/collection/" + m[1]);
            return feeds;
        }

        if ((m = matchHost(/zhihu\.com\/question\/(\d+)(\?|\/|$)/s, "zhihu.com"))) {
            add("该问题的RSS", "https://rsshub.app/zhihu/question/" + m[1]);
            return feeds;
        }

        // #【知乎专栏】
        // 示例：https://zhuanlan.zhihu.com/p/28089565?group_id=873134374130970624
        if (matchHost(/zhuanlan\.zhihu\.com\/p\/\d+(\?|\/|$)/s, "zhihu.com") && hasHtml() && (m = res.match(/ColumnPageHeader-TitleColumn.+href="(.+?)"/s))) {
            url = "https://" + m[1].trim() + "/";
        }
        //// 示例：https://zhuanlan.zhihu.com/dingxiangyisheng
        //if( (m=url.match(/zhuanlan\.zhihu\.com\/(?!p\/)([\w][\w-]*)(\?|\/|$)/isU)) ){
        //  //return "https://rss.lilydjwg.me/zhihuzhuanlan/".m[1];
        //  //return "http://zhihurss.miantiao.me/zhihuzhuanlan/".m[1];
        //  add("专栏", "https://rsshub.app/zhihu/zhuanlan/" + m[1]);
        //}
        // 示例：https://zhuanlan.zhihu.com/dingxiangyisheng
        if ((m = matchHost(/zhihu\.com\/column\/([\w][\w-]*)(\?|\/|$)/is, "zhihu.com"))) {
            add("专栏", "https://rsshub.app/zhihu/zhuanlan/" + m[1]);
            return feeds;
        }

        // 示例1：https://zhiy.cc/communitynote
        if ((m = matchHost(/zhiy\.cc\/([^?]+?)(\?|\/|$)/s, "zhiy.cc"))) {
            add("RSS", "https://rsshub.app/zhiy/" + m[1] + "/letter");
            return feeds;
        }

        // https://www.ebay.com/sch/i.html?_from=R40&_trksid=p2380057.m570.l1313&_nkw=%E6%97%A0%E4%BA%BA%E6%9C%BA&_sacat=0&_rss=1
        if (matchHost(/ebay\.com\/sch\/i\.html/s, "ebay.com") && !parsedUrl.searchParams.has("_rss")) {
            parsedUrl.searchParams.set("_rss", "1");
            add("RSS", parsedUrl.toString());
            return feeds;
        }

        // 示例：https://www.reddit.com/r/Anki/top
        if ((m = matchHost(/reddit\.com\/r\/([\w\W]+)(\?|\/|$)/is, "reddit.com"))) {
            let id = m[1];
            id = id.replace(/\/+$/g, "");
            id = id.replace(/\.rss$/g, "");

            add("Community Posts", "https://www.reddit.com/r/" + id + ".rss");
            return feeds;
        }

        //eg: http://search.smzdm.com/?c=home&s=%E5%A5%B3%E8%A3%85&order=time&v=b
        if (matchHost(/search\.smzdm\.com\//is, "smzdm.com") && (m = parsedUrl.searchParams.get("s"))) {
            add("关键词：" + m, "https://rsshub.app/smzdm/keyword/" + encodeURIComponent(m));
            return feeds;
        }

        if (matchHost(/nytimes\.com\/section\/business\/economy(\?|\/|$)/is, "nytimes.com")) {
            add("Business > Economy RSS", "https://rss.nytimes.com/services/xml/rss/nyt/Economy.xml");
            add("Business RSS", "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml");
            return feeds;
        }
        if (matchHost(/nytimes\.com\/section\/business(\?|\/|$)/is, "nytimes.com")) {
            add("Business RSS", "https://rss.nytimes.com/services/xml/rss/nyt/Business.xml");
            return feeds;
        }
        if (matchHost(/nytimes\.com\/ca\/section\/us(\?|\/|$)/is, "nytimes.com")) {
            add("U.S. News RSS", "https://rss.nytimes.com/services/xml/rss/nyt/US.xml");
            return feeds;
        }
        if (matchHost(/nytimes\.com\/ca\/section\/politics(\?|\/|$)/is, "nytimes.com")) {
            add("U.S. > Politics RSS", "https://rss.nytimes.com/services/xml/rss/nyt/Politics.xml");
            return feeds;
        }
        if (matchHost(/compactmag\.com(\?|\/|$)/is, "compactmag.com")) {
            add("Compact Magazine RSS", "https://www.compactmag.com/rss/");
            return feeds;
        }
        // https://podtail.com/podcast/e-o-vencedor-e/
        // https://www.omnycontent.com/d/playlist/b04d3ae5-22c4-41b6-b20a-aa54000ba759/d1e36a33-3aee-419f-95ef-aabc00fcb68a/d79770ab-4309-4a59-b995-aabc00fd8048/podcast.rss
        if (matchHost(/podtail\.com\/podcast\/([^?]+?)(\?|\/|$)/s, "podtail.com") && hasHtml()) {
            const idMatcher = res.match(/traffic.omny.fm\/d\/clips\/([a-zA-Z0-9-]+?)\/([a-zA-Z0-9-]+?)\/.+?in_playlist=([a-zA-Z0-9-]+?)"/);
            const titleMatcher = res.match(/main-title"><a href="\/podcast\/[^"]+"[^>]*>([^<]+)<\//);
            if (idMatcher && titleMatcher) {
                add(titleMatcher[1], `https://www.omnycontent.com/d/playlist/${idMatcher[1]}/${idMatcher[2]}/${idMatcher[3]}/podcast.rss`);
                return feeds;
            }
        }
        // https://radiocomercial.pt/podcasts/ja-se-faz-tarde
        // href="https://rss.podplaystudio.com/3233.xml">
        if (matchHost(/radiocomercial\.pt\/podcasts\/.+?/s, "radiocomercial.pt") && hasHtml() && (m = res.match(/href="https:\/\/rss\.podplaystudio\.com\/(\d+?)\.xml/))) {
            add("RSS", `https://rss.podplaystudio.com/${m[1]}.xml`);
            return feeds;
        }
        return feeds;
    },
    radar: async function radar(url, instance, getDomain, request = fetch, {key, strict = false} = {}) {
	if (!instance) return [];
	try {
		const base = new URL(instance);
		const page = new URL(url);
		if (!/^https?:$/.test(page.protocol) || !/^https?:$/.test(base.protocol) ||
			base.username || base.password || base.search || base.hash ||
			/(^|\.)rsshub\.app\.?$/.test(base.hostname)) return [];
		const domain = getDomain(page.hostname);
		if (!domain) return [];
		const sub = page.hostname === domain ? "." : page.hostname.slice(0, -domain.length - 1);
		const root = base.href.replace(/\/+$/, "");
		const endpoint = new URL(root + "/api/radar/rules/" + domain);
		if (key) endpoint.searchParams.set("key", key);
		const response = await request(endpoint.href, {
			redirect: "error", credentials: "omit", referrerPolicy: "no-referrer",
			cache: "no-store", signal: AbortSignal.timeout(20000)
		});
		if (!response.ok) {
			await response.body?.cancel();
			const denied = [401, 403].includes(response.status);
			throw Object.assign(new Error(denied ? "RSSHub 拒绝访问，请检查密钥和实例权限" : "Radar 请求失败"), {status: denied ? 403 : 502});
		}
		const body = await response.text();
		if (!body.trim()) return [];
		const rules = JSON.parse(body);
		const feeds = new Map();

		// 只解释命名参数，分隔符按字面量匹配。
		function capture(pattern, value, params, encoded = false) {
			if (value == null) return false;
			const parts = pattern.split(/:([a-zA-Z_]\w*)/);
			if (parts.length === 1) return pattern === value;
			if (!value.startsWith(parts[0])) return false;
			let start = parts[0].length;
			for (let i = 1; i < parts.length; i += 2) {
				const separator = parts[i + 1];
				const last = i + 2 === parts.length;
				if (last && !value.endsWith(separator)) return false;
				const end = last ? value.length - separator.length : value.indexOf(separator, start);
				if (end <= start) return false;
				const raw = value.slice(start, end);
				params.set(parts[i], encoded ? decodeURIComponent(raw) : raw);
				start = end + separator.length;
			}
			return true;
		}
		function matchPath(pattern, value, params) {
			const parts = pattern.replace(/\/$/, "").split("/");
			const actual = value.replace(/\/$/, "").split("/");
			return parts.length === actual.length && parts.every((p,i) => capture(p, actual[i], params, true));
		}
		for (const key of [sub, "*"]) {
			if (!Array.isArray(rules[key])) continue;
			for (const rule of rules[key]) {
				const {source, target, title} = rule || {};
				if (!Array.isArray(source) || typeof target !== "string" || !/^\/(?!\/)/.test(target)) continue;
				for (const pattern of source) {
					if (typeof pattern !== "string") continue;
					const params = new Map();
					const [main, hash] = pattern.split("#");
					const [path, query] = main.split("?");
					if (!matchPath(path, page.pathname, params)) continue;
					if (hash && !matchPath(hash, page.hash.slice(1), params)) continue;
					if (![...new URLSearchParams(query)].every(([k,v]) =>
						v ? capture(v, page.searchParams.get(k), params) : [...page.searchParams.keys()].some(name => capture(k, name, params)))) continue;
					let missing = false;
					const route = target.replace(/\/:([a-zA-Z_]\w*)(\?)?(?=\/|$)/g, (_, name, optional) => {
						if (params.has(name)) return "/" + encodeURIComponent(params.get(name));
						if (!optional) missing = true;
						return "";
					});
					if (missing || /[:?#{}*\\]|\/\.{1,2}(\/|$)/.test(route)) continue;
					const link = new URL(root + route).href;
					if (!link.startsWith(root + "/")) continue;
					feeds.set(link, {title: typeof title === "string" ? title : route, link, source: "rsshub"});
				}
			}
		}
		return [...feeds.values()];
	} catch (error) {
		if (strict) throw Object.assign(new Error(error.status === 403 ? error.message : "Radar 查询失败，请检查实例地址或网络"), {
			status: error.status === 403 ? 403 : error.name === "TimeoutError" ? 504 : 502
		});
		return [];
	}
}
}
