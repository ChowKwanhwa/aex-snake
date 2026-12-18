# AEX Snake

[网页试玩](https://snake.aexchange.online/) · [Telegram Mini App](https://t.me/AEXSnakeBot/play) · [机器人](https://t.me/AEXSnakeBot)

V1 运行在 Web 和 Telegram 两个独立环境。游戏服务验证对局并汇总成绩。当前开放试玩，未发放 AXON。AEX App 的 UID 登录、邀请关系同步、任务直奖和三榜结算仍在方案阶段。

## AEX App 技术交接

- [AEX Snake｜App 接入技术交接文档](https://docs.google.com/document/d/1OXDjcAGDxRykt-mUpKKoyqQynMMQPevWlTQ7LeaAn4s/view)
- [AEX Snake｜现行机制与 App 任务奖励方案](https://docs.google.com/document/d/1z_5ph7ox-gmURDhxm8sEiivs-8wN8sByd5UQgeQX4ls/view)
- [AEX Snake｜首季空投预算与规则讨论稿](https://docs.google.com/document/d/1HjZotnGDkftOdbIB6pEGlkycGWO-WO36W3fq4AJ-BD4/view)

## 获取源码

[公开仓库](https://github.com/ChowKwanhwa/aex-snake) 的主分支为 `main`。技术交接文档以 [V1 提交 6565d01](https://github.com/ChowKwanhwa/aex-snake/tree/6565d010423d5a66d15b0c14e47ef8a6b64bba43) 为准，也可以直接[下载该版本 ZIP](https://github.com/ChowKwanhwa/aex-snake/archive/6565d010423d5a66d15b0c14e47ef8a6b64bba43.zip)。

```sh
git clone https://github.com/ChowKwanhwa/aex-snake.git
cd aex-snake
```

已克隆的工作副本可在工作区干净的 `main` 分支执行 `git pull --ff-only`。建议在单独的功能分支开发，通过 Pull Request 评审。提交问题或日志时请删除账号、令牌、钱包地址及用户记录。

## 本地开发

使用 Node.js 26、npm、Wrangler CLI 4.170.0 和 Chrome 稳定版。在仓库根目录执行以下命令。已经安装对应版本的 Wrangler 时可跳过第一行。

```sh
npm install --global wrangler@4.170.0
npm ci
npm run check
npm test
npm run build
npm run integration
node scripts/test-rewards.mjs
```

在两个终端分别运行 `npm run dev` 和 `npm run dev-mini`。前者监听 [8787](http://127.0.0.1:8787)，后者监听 [8788](http://127.0.0.1:8788)。运行集成测试前请停止这两个服务，测试会使用相同的端口。

开发和集成测试使用 `wrangler.local.jsonc` 和 `mini.local.jsonc`，仅需本地测试数据。测试使用模拟身份，分享入口仍指向正式机器人。无需连接生产数据库或输入真实密钥。

## 代码导航

| 路径 | 内容 |
| --- | --- |
| `src/`、`public/` | React、Canvas、结算页、邀请分享与游戏素材 |
| `shared/` | 双端共用的游戏引擎、模拟器和积分规则 |
| `server/`、`schema.sql` | Worker、身份校验、Arena 对局实例、D1 与赛季结算 |
| `tests/`、`scripts/integration.mjs` | 单元测试和本地联调 |
| `scripts/` | 运营台、发布工具与验证脚本 |
| `brand/`、`originals/` | 机器人头像、封面和游戏美术原图 |

## 运营与发布边界

本地开发配置不能用于发布。实际部署使用独立的 `wrangler.jsonc` 和 `mini.jsonc`。两者及 `.env.operator`、机器人凭据、数据库和报表均已排除在版本控制之外。发布前通过团队受限渠道取得正确配置，核对账号、目标环境和数据库绑定。

`npm run admin` 连接正式网页服务。下文的运营台、发布和机器人配置只供获授权的运营或部署人员使用。首次执行 `scripts/release.mjs` 时如缺失本机运营配置，会生成新凭据，请勿用新凭据覆盖已有生产环境。

## 上线状态与开赛

目前开放试玩。网页可免登录练习，也可在支持 BSC 的注入式钱包浏览器内验证地址，参加试玩榜。试玩不获得正式奖励。Telegram 游戏独立运行，提供五关、皮肤、好友挑战及荣誉榜。两个环境分别使用独立 Worker、D1、Durable Objects、身份和积分记录。

双击本目录的 **启动运营后台.command**。保持终端打开，在本机浏览器使用 [运营台](http://127.0.0.1:8791)。结束时在终端按 Control+C。也可在项目内运行 `npm run admin`。

1. 核对 BSC 主网 AXON 合约、代币精度、已备妥的整数奖池、北京时间开赛日期。运营台只校验输入格式，未接管财库，也不校验链上余额。
2. 展开「设置并锁定创世赛季」，五关 AP 可调整，总计固定为 2,000。确认信息准确后按提示输入 `GENESIS`。最早次日零点生效，本赛季参数锁定。
3. 赛中可发布公告、暂停新挑战、查看活跃及异常账号。暂停期间训练仍可使用。公开任务完成后自动记账。
4. 第 28 天结束后进入 72 小时复核期。玩家从网页「奖励」提交申诉。查阅后台记录，填写玩家 ID、处理结果与原因。待复核状态会阻止核定。
5. 确认结果后输入 `FINALIZE`，下载 CSV。文件按地址列出通关、活跃、排名、邀请、社区和总额，单位均为 AXON。用文本方式读取金额，避免表格软件舍入。合约地址和精度保存在锁定配置中。核定只生成清单，后续由运营另行发放。

## 竞赛与分配

比赛每天北京时间 00:00 重置。每人每天五次挑战，允许无限练习。60 秒为一局，开场保护 5 秒。生存至少 5 秒、达到 120 分并有效转向至少两次方可记入榜单。中断可在 15 秒内尝试恢复，计时继续。对局按开局日记录。

| 奖池 | 份额 | 计分 |
| --- | ---: | --- |
| 首次通关 | 30% | 5 秒 120 分、10 秒 300 分、20 秒 600 分、40 秒 1200 分、60 秒 1800 分。默认 100、200、300、500、900 AP |
| 活跃任务 | 20% | 每天一局、三局、单局 500 分、累计三次拦截各 20、30、30、20 AP。每周活跃三、五、七天各 100、150、200 AP，可叠加 |
| 周排行榜 | 25% | 四周平分。每周取不同日期的最高三局。第 1、2、3、4–10、11–30、31–100 名分别按当周奖池的 10%、7%、5%、3%、1.1%、0.5% 分配给每人 |
| 直接邀请 | 20% | 账号首次登录绑定。好友通过第二关且有两个不同日期的有效表现后计入，邀请人 250 AP，好友 100 AP。全通额外 250 和 100 AP。最多 50 位。3、5、10、20、50 人另得 200、400、1000、2000、5000 AP |
| 社区 | 5% | 产品、生态、安全各 100 AP，规则 50 AP，每周问答 100 AP。X 自愿关注，无付费互动 |

非排名奖励按分类积分占比分配，每人每个分类最多领取该池 1%。以最小单位整数计算，向下取整。空缺名次及余量保留。周榜平分依次比较最高单局、计入的击败总数、完成时间和比赛 ID。复核前展示的数额均为预估。

## 配置和维护

- `wrangler.jsonc` 配置网页，`mini.jsonc` 配置 Telegram。小游戏托管在 [独立地址](https://aex-snake-play.realdeal.workers.dev/)。主应用和菜单均已设置。机器人支持 `/start`、`/play`、`/rank`、`/help`。
- 保管本机 `.env.operator`，文件仅限本机用户读取，包含运营服务凭证、盐值及 Webhook 校验值。不要外发、提交或复制到静态目录。机器人令牌从上一级的 `.env` 读取。线上使用 Worker Secrets。运营台只监听回环地址，要求同源及防伪请求校验。Worker 也支持配置 Cloudflare Access 的 ACCESS_TEAM 和 ACCESS_AUD，部署前请核对实际 Access 策略。
- 使用 Node 26、npm 与 Wrangler CLI。安装依赖用 `npm ci`。本地运行 `npm run dev`，小程序另用 `npm run dev-mini`。本地模拟不需要真实签名资金或充值。
- 检查顺序为 `npm run check`、`npm test`、`npm run build`、`npm run integration`。集成脚本使用本机 Chrome、独立模拟数据库与临时测试身份。再次发布前确认当前 Cloudflare 账号及目标域名。网页发布用 `wrangler deploy -c wrangler.jsonc`，小程序用 `wrangler deploy -c mini.jsonc`。上线后执行 `node scripts/verify.mjs` 和 `node scripts/telegram.mjs` 只读检查配置并测试公开练习。
- `shared/engine.js` 移植自提供的 newplay-v3-kge 贪吃蛇引擎。网页和服务端共用固定步长模拟。只启用免费操作，客户端无法直接提交分数。反作弊信号用于复核，不能证明每个地址都代表不同自然人。
- 正式活动前建议按预期并发和规模压测。当前按赛季汇总重算榜单，游客查询缓存 15 秒，运营清单通过后台生成。未进行真实资产转账或大规模并发测试。


## 结算明细与分享

- 结算页显示本局新增积分、累计积分、周排名和任务明细。挑战以服务器记录为准。练习新增为零。网页试玩仅记录试玩积分，Telegram 荣誉积分不兑换代币。
- 网页正式赛季显示本局 AXON 预估变化和赛季预估总额。按同一批玩家、同一时刻的奖池份额，对比计入和不计入本局两种结果。该值不是已转账金额。
- 原竞技榜继续使用 0–4。积分榜使用 board=5，按本期任务积分合计排序。邀请榜使用 board=6，按有效直邀人数排序，最多 50 人。同分比较单局最高分，再按内部编号稳定排序。新增榜单不改变奖池分配。
- 复制邀请和 Telegram 分享包含挑战文案及个人链接。Telegram 链接采用 https://t.me/AEXSnakeBot/play?startapp=邀请码。海报二维码保留可直接打开的链接。
