---
project: "秀华餐厅 Xiuhua Restaurant"
document: "CHANGELOG.md"
software_version: "dev-20261228-v24-preview · 本地未发布 · Maven 1.0-SNAPSHOT"
document_version: "2.5.7"
last_updated: "2026-12-28"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 版本及修改记录

## 2026-12-28 · 完整版开发分支 · 文档 2.5.7

- 第一笔共 78 个文件。纳入 V24 协议事件、中俄法律中心、隐私与 Cookie 选择，归档菜单布局、桌面与手机轮播、菜图占位、后台上传和相关测试。前后台共享 `menu.css` 与 `menu.js` 更新为 v30。末分类较短、搜索改变可见分组或页面提前到达底部时，修正侧栏位置与分类高亮。
- 第二笔仅含后台登录、个人资料、修改密码的 JSP。三页统一 `locale.js` v25，登录页同步 `static-copy.js` v26。
- 详见[工作日志](WORK_LOG.md)。本次未迁移 18096，也未更新正式浏览版。

## 2026-12-27 · 正式浏览版 `6d00e4d` · 文档 2.5.6

- 2026-12-25 的 `ed5dd96` 增加手机菜单分类分区。12 月 27 日依次发布 `93146ef`、`9730838`、`9acdea5`、`6d00e4d`，完成手机轮播、导航简化及桌面菜单布局，移除两端「О нас」。
- 本轮改动涉及 `public/index.html` 和新增的 `public/assets/site-images/taste-of-china.jpg`。保留原有菜品、图片关联和联系方式，无数据库迁移、交易接口或完整版发布。
- [发布及验收说明](SHOWCASE_UI_2026-12-27.md) · [逐次提交与工作流](WORK_LOG.md)

## 2026-12-27 · local-20261227-v24-preview · 文档 2.5.0

[中俄法律中心与隐私机制](LEGAL_PRIVACY_2026-12-27.md)。10 篇中俄草案、Cookie 选择与撤回、账户条款、公开要约和营销偏好。18097 临时预览。18096、18081 和正式浏览版未切换。

## 2026-12-27 · local-20261227-v23 · 文档 2.4.0

本地六阶段整改，统一购物车与订单判断、后台菜单编辑、会话及积分规则，增加分类外键、菜品图片历史、故障测试和覆盖率门槛。18096 验收通过。源码 [684a9ed](https://github.com/Dxy0019/Xiuhua/commit/684a9edd2bc6a4bfa9a09d53daf8fe32aed60344) 已推送至 `codex/menu-weights`，未发布。迁移脚本随源码归档，数据库和图片备份保留本机。见[六阶段整改、验证与复评](SIX_PHASE_2026-12-27.md)。

## 2026-12-27 · 文档 2.3.2 与 V21 完整版归档

开发分支 `codex/menu-weights` 的[源码提交 f297ea6](https://github.com/Dxy0019/Xiuhua/commit/f297ea66a66dc5aa1098eb141d50378eff02d65e)归档七项整改、本地运行与迁移配置和隔离回归。新增[复评与验收缺口](V21_REVIEW_2026-12-27.md)。本次未部署。

## 2026-12-27 · local-20261227-v21 已在本机 18096 启用

`compose.local.yaml` 固定独立项目、三个外部卷、本机回环端口和 V21 健康检查，移除已不存在的启动命令。原 V16 实例离线保留。详见[切换验收](LOCAL_UPGRADE_V21_2026-12-27.md)。

## 2026-12-27 · 本地未发布 local-20261227-v21

清理旧界面、插件、模板图片与冗余对象，拆分首页资源并统一后台入口。优化分页、默认地址、收藏、库存、结账报价复核与并发删除。V21 在隔离副本完成迁移和回退演练。详见 [整改与验证](REFACTOR_2026-12-27.md)。

## [Unreleased / 待批准] — 展示版及安全升级

[PROPOSED] 建议先确认当前源包和最新运行镜像，再选择新发布号（历史 V14.1 已出现，可考虑 V14.2，但本次不分配或修改应用版本）。新增展示模式、公开只读 API、管理员独立入口及安全策略；保留所有历史数据。SQL/API 变化待设计，不能先删表。要求软件/UI/静态版本同步并提供迁移、回滚、测试记录。

## 2026-12-11 — 文档与运维记录（非软件发布）

- 本次以 `xiuhua.zip` 直接审查建立混合基线；生成 9 份文档，文档版本 2.0.0，原始软件不改。
- 历史本日 HTTPS 证书验证、HTTP/2 + TLS1.2 试验、双端抓包、反向 SSH 18443/18444、systemd、EDGE Nginx 独立虚拟主机及 A 记录切换；直连未修复，应用未部署至新站的证据仍缺失。
- [AUTO] 18 个 JS 语法、22 XML、3 YAML、17 个独立 Java 断言通过；完整编译/运行未执行。数据库结构和 API 本次无修改。

## [V14.1 Admin Unified TEST] — 历史 2026-12-07

[HISTORY] 旧对话/CHANGELOG 记载 `Xiuhua_V14.1_Admin_Unified_TEST.zip`，目标统一后台左右入口、图片管理、解决乱码、顾客/管理员会话隔离，保留全部订单/顾客/菜品/支付数据，称无 SQL 迁移。发布日期/实际安装未知；当前 S1 仍显示 V13.2 并使用旧菜单，不认定该补丁已经安装或修复 BUG-006/007。完整端到端测试记录缺失。

## [V14.0 OTP TEST] — 历史 2026-12-07，代码存在

[CODE/S2] `README_V14.0_OTP_TEST.txt`：基于 V13.2，Windows 本地开发测试；新 `PhoneOtpTestController`、`TestPhoneOtp`、`phone-test.jsp`、`phone-otp-v14.js`、`compose.otp-test.yaml`；`/phone-test/send`、`/verify`。随机六位码直接回显，不接短信。60 秒重发、5 分钟有效、5 次尝试；30 天固定 Token、不同浏览器独立行，无自动续期；复用 `yonghu/token` 无 SQL 迁移。通过测试开关关闭后拒绝测试 Token。旧账号不绑定测试号码。首页特意保留 V12 移动布局；兼容旧 Token/localStorage。管理员登录保留 OTP 顾客凭证，完整隔离未保证。当前只执行工具类自动测试，页面及 DB NOT_RUN。

## [V13.2 TEST] — 历史 2026-12-07，代码存在

[CODE/S2] `README_V13.2_TEST.txt`、`checkout-v13.2.js`、`xiuhua-orders-v13.2.js`、`xiuhua-dashboard-v13.2.js`。提交订单后自动调用测试付款，失败留订单重试；返回/刷新查询而非重开支付；后台 `/orders/admin/payment-page` 根据台账独立筛选测试已支付，整单分组搜索与分页；履约状态独立保留，旧手工已支付另筛。无新增 SQL 迁移，依赖 V13 支付表。README 声称 JS/模拟 API/DOM 测试通过、未运行 Maven/MySQL/Docker/YooKassa E2E；[USER] 历史用户称 V13.2 测试通过，范围未详。真实回调、退款、配送费、其他支付方式、微信及正式收款合规不在此版范围。

## [V13.1 TEST] — 日期未知，代码/说明存在

`README_V13.1_TEST.txt`：仅修复付款 UI、直接 Vue 按钮、刷新恢复已提交订单、返回查状态、版本标签；`checkout-v13.1.js` 保留但现页面加载 v13.2。依赖 V13 迁移与测试 override；无 DB/后端改变声明，历史真实测试未知。

## [V13 TEST] — 日期未知，代码存在

引入 `YooKassaTestController` `/payments/yookassa/create|status|notify`，`compose.yookassa-test.yaml`，`db/migrations/V13_yookassa_test.sql` 建 `xiuhua_payment_attempts`，测试商户 API 校验、台账和幂等。仅 RUB 沙箱，明确拒绝非 test 返回，绝非正式收款。旧历史文档中 `/api/payment/yookassa/test/webhook` 路径不适用于当前包；实际路径以控制器为准。

## [V12] — 2026-12-03 文件时间线索，发布日期未知

`fix-mobile-two-columns-v12.ps1`、`.xiuhua-backups/mobile-two-columns-v12-20261203-190357/`、`site-v4.css` 的 `XIUHUA_MOBILE_2COL_V12`，600px 及以下菜单强制双列；首页缓存 `v=20261103-v12`。日期来自备份命名，不代表软件发布日期；手机实际回归待做。

## [V11 / V10] — 日期/完整发布记录缺失

当前有 `xiuhua-orders-v11.js`、`xiuhua-orders-v11.css`、履约状态机代码，V13.2 加载新版 JS 仍复用 V11 CSS。V10 具体功能和发布日期未知，不根据编号虚构。管理员接受/制作/配送等实际接口见 ARCHITECTURE。

## [V9] — 日期未知，说明及代码存在

`秀华餐厅_V9_个人中心升级说明.md`：统一个人中心，订单/地址/资料等分区，隐藏身份证输入（数据库字段仍在），移动端改造。`account/hub.jsp`、`account.js`，旧中心入口需核对。历史说明非运行证据；本次无 DB 变更。

## [V8] — 基于 2026-10-27 源包，发布日期未知

`秀华餐厅_V8_安装说明.md`：新结算与收货地址，自取/配送、俄罗斯手机格式、地址归属、服务端读取菜价、订单按每道菜一行、待支付；`POST /checkout/submit`，`CheckoutServiceImpl`，`AddressController`。无 SQL 迁移声明；保留 `confirm-legacy.jsp`，不扣余额、不自动配送费、不接地图或真实支付。当前实现存在，未回归。

## [V7] — 日期未知

`秀华餐厅_V7_升级说明.md`：后台总览、登录安全和 UI 改造、订单访问控制、历史保留。当前 `PasswordSecurity`、`LoginThrottle`、`UserController`/`YonghuController`、订单权限逻辑存在，但仍有通用接口和权限缺口。历史测试范围以说明为准，不等于此包测试。

## [V6 / V5 / V4] — 2026-10 至 11 月历史线索

- V6：`site-v4.css` 有账号导航注释，完整变更记录缺失。
- V5：`V5_图片持久化修复说明.md`、`Dockerfile.v5`、当前 Dockerfile 与 `docker/xiuhua-start.sh`：展开 WAR、挂载 legacy upload、只补缺失默认图片，新增/保留 media volume。V5 备份名称含 2026-10-20/22；不代表精确发布日期。历史图片问题的当前回归待做。
- V4：存在 `site-v4.js/css`，具体独立发布内容及日期缺失。

## [V3 / V2] — 日期未知

- V3 `秀华餐厅_V3_图片管理使用说明.md`：后台首页五个图片槽和菜品图片上传、预览及恢复，JPG/PNG、8MB；`SiteMediaController`，持久化目录独立。实际当前行为见 ARCHITECTURE。
- V2 `秀华餐厅_V2_使用说明.md`：红色品牌 logo、移除旧展示段、菜单单页分页加载及弹窗、保留加购、中俄双语；历史手机单列已被 V12 双列目标覆盖。旧模板内页未全面翻译。
- V1 及原始 2021 模板：初始发布记录缺失，`db/jspmh50w9.sql` 是旧演示结构与种子，不能当作餐厅真实数据。

## 其他已知历史补丁

- 2026-10-23：历史 `xiuhua_cart_patch_20261023.zip`（购物车数量同步、归零删除、卢布显示、图片路径/结算同步），曾报告 Java1.7 target 与 lambda 不兼容。当前 POM 为1.8；完整编译仍待验收。
- 2026-12-03：历史旧服务器 `xiuhua-web-update.tar` 修改时间，不能推出实际软件版本。旧 ZIP `xiuhua(1).zip`/`xiuhua(2).zip` 不等同本次源包。

## 发布规则

每次发布记录真实日期、来源版本及目标版本、ZIP/镜像 SHA256、变更文件、数据库迁移顺序/备份、接口契约变更、用户可见及缓存版本、兼容性与实际测试范围、回滚方法。历史声明与用户/自动测试分列，未通过不写“已修复”。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
