---
project: "秀华餐厅 Xiuhua Restaurant"
document: "PROJECT_STATUS.md"
software_version: "V14.0 OTP TEST + V13.2 TEST（源码混合基线；Maven 1.0-SNAPSHOT；实际生产版本待确认）"
document_version: "2.2.1"
last_updated: "2026-12-27"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 当前开发进度与测试状态

## 2026-12-27 · 商业完整版版本记录

[源码提交 34c9963](https://github.com/Dxy0019/Xiuhua/commit/34c996396910166b7d4e32c53128f5a115d440d5) 位于 `codex/menu-weights`，对应本地候选 `local-20261227-v20`。本次归档包括五阶段整改的本地工作、分级检查、手机首页首图与轮播测试、管理员页面背景调整。范围限商业完整版及配套资料，未合并至 main，未部署展示站或切换现有数据库。

[第一阶段](PHASE1_2026-12-25.md) · [第 2–5 阶段复判](PHASE2-5_2026-12-27.md) · [五阶段计划](REMEDIATION_2026-12-25_五阶段整改计划.md)。本地 L4 已通过。商户联调、短信和收银服务、经营规则、独立复核与上线审批仍待完成。

## 2026-12-27 · 本地候选 local-20261227-v20

[本地整改及复判](PHASE2-5_2026-12-27.md)。第二、三阶段有本地代码及隔离验证，第四阶段仅做模拟，已选 ЮKassa，未联调外部商户。第五阶段已做合成数据恢复、菜单延迟测量及双语 Chrome 检查。**暂缓商业上线**。尚需独立技术复核、真实经营规则和服务商、合规与上线签署。现有 18096 未迁移或切换，正式展示站未动。

本地恢复 30 张表、6 条订单明细和 23 个文件，耗时 1430 ms。菜单串行 20 次 p95 为 33 ms，并发 4、共 20 次 p95 为 46 ms，两组均 0 错误。

## 2026-12-25 手机首页轮播 · d465085 本地工作区

首图现使用网站原版红色秀华标志，图片版本为 d9ed4760。

完整版手机首页首图为「地道中国味」双语海报，后续四张原图顺序不变。已同步至本机 18096 开发容器，未更改桌面首屏、独立展示站或线上环境。海报价格为图片内文字，菜价调整时需同步更新。隔离 L3 已通过，既有 DB01 仍开放。

## 2026-12-25 分级检查与精简日志

[执行规则](../Xiuhua_Source_Clean/AGENTS.md) · [验证记录](QA_LEVELS_2026-12-25.md)。本地默认按最后成功快照选 L1–L4，检查失败保留旧快照。日志本机保留最近 20 份，终端只读摘要。商业预检 DB01 仍为阻塞。未推送，未触发正式展示站发布。

## 2026-12-25 第一阶段本地整改

[工程基线与运行手册](PHASE1_2026-12-25.md) · [菜单核对](MENU_CHECK_2026-12-25.md)。基于 d465085 保留原差异，新增隔离 Compose、JUnit、接口与浏览器回归，构建执行测试，商业测试工作流设置前置检查。独立目录复跑退出 0，故意失败与 DB01 严格检查均按预期退出 1。未推送、未部署。待独立复核、真实账号停用与会话撤销、云端验证。第二阶段优先 SEC01–06，第三阶段处理 DB01。以下旧记录按日期理解。


## 2026-12-24 — 完整版资源清理和前台调整

- 源码提交 [4b60f29](https://github.com/Dxy0019/Xiuhua/commit/4b60f29)。清除 317 个文件，涵盖未使用的 My97DatePicker、旧支付页及标识、模板素材和备份。保留仍有引用的编辑器和初始图片。
- 购物车单价与合计省略整数末尾的 ,00，非整数保留两位小数。
- 首页地址在中俄两版均显示俄语原文。顶部语言下拉提供 Русский 和中文，标记并记住所选语言。
- 本地验证主要入口、已删除路径、金额格式及双向语言切换。改动提交到 codex/menu-weights。


## 2026-12-24 — 完整版旧代码清理

- 源码提交 [f7a808b](https://github.com/Dxy0019/Xiuhua/commit/f7a808b)。删除 18 个废弃文件，涵盖旧后台备选主题、旧版首页和结算资源、旧总览脚本及移动端补丁。
- 移除公共页头对旧绿色主题的引用和模板切换代码。保留仍有入口的结算兼容页面和图片管理页。
- 本地 18096 验证首页、后台入口、后台登录和结算页均可访问，抽查废弃资源返回 404。


## 2026-12-24 — 完整版界面与下单流程

- 源码提交 [72c0dd2](https://github.com/Dxy0019/Xiuhua/commit/72c0dd2)，分支 codex/menu-weights。
- 新增菜品收藏、侧滑购物车和数量更新状态，重做结算与地址弹窗。支付和预约时间为界面预留，配送与自提沿用订单流程。
- 统一中俄语言偏好及后台视觉，原生管理模块替换旧页面。本地入口统一为 /xiuhua。
- 本地浏览器检查覆盖菜单、购物车、结算、个人中心及后台主要模块。正式浏览版不在本次发布范围内。
- 后台俄语字体入口为 src/main/webapp/resources/css/xiuhua-admin-base.css。共享西里尔字体在 front/assets/cyrillic-font.css。


## 1. 当前阶段与结论

**当前源码是含 V14.0 OTP TEST 与 V13.2 TEST 的开发基线，不满足正式上线条件。** 已有核心交易和后台功能代码，但不是生产就绪版本；纯展示版尚未落地。新服务器的静态 HTML 与中转架构经阶段性测试，不代表应用已部署。实际生产版本未知。

| 模块 | 实现状态（源码） | 验证状态 | 依据及下一步 |
|---|---|---|---|
| MOD-001 首页 | 已实现中俄展示、菜单弹窗、旧交易入口 | 静态确认；JS 语法 PASS；浏览器 NOT_RUN | `front/index.jsp`、`site.js`、`site-v4.css`；真实站需 TC-003/004 |
| MOD-002 菜品 | 已实现列表、详情、后台 CRUD；仍为通用接口 | 代码确认；真实菜单未测 | `XiaochixinxiController`；6 条历史示例种子；BUG-004/008 |
| MOD-002 手机双列 | V12 CSS 覆盖存在 | 源码确认，未跑多设备 | `site-v4.css` 209 行附近，独立 `xiuhua-mobile-grid.css`；历史用户需求 |
| MOD-003 密码账号 | POST 登录、注册、修改密码、PBKDF2、限流、Token | 独立工具测试 PASS；全链路 NOT_RUN | `UserController`/`YonghuController`；会话 1 小时，BUG-006/014 |
| MOD-003 手机 OTP | **模拟**；随机六位码回传本地页面，非 SMS；30 天固定过期 | OTP 工具测试 PASS；数据库与登录页面 NOT_RUN | `PhoneOtpTestController`、`TestPhoneOtp`，测试开关默认未配置 |
| MOD-003 个人中心 | 资料、地址、订单、收藏 UI | JS 语法 PASS；运行 NOT_RUN | `front/pages/account/hub.jsp`、`account.js`；历史用户需求直接展示订单 |
| MOD-004 地址 | CRUD、归属检查、默认地址 | 代码确认，实际并发 NOT_RUN | `AddressController`；BUG-019 |
| MOD-004 购物车 | API + 首页数量交互 + 购物车页面 | JS 语法 PASS；跨账号权限未测 | `CartController` 归属约束不完整；BUG-015 |
| MOD-004 新结算 | 服务端取价、自取/配送、幂等请求、事务、未支付明细 | 源码确认；MySQL 事务 NOT_RUN | `CheckoutServiceImpl`、`CheckoutController`；无实际配送费与库存扣减 |
| MOD-004 订单 | 接单、制作、配送、完成及取消；旧订单 API 保留 | 源码确认，状态机运行 NOT_RUN | `OrdersController`；旧写入口有风险 BUG-016 |
| MOD-005 ЮKassa | **测试支付** 创建/查询/回调；订单分组和支付台账 | [USER] V13.2 历史测试通过；本次 JS 语法 PASS；真实支付 NOT_RUN | `YooKassaTestController`、迁移 SQL；正式商户及回调仍未验收 |
| MOD-006 后台 | V13.2 总览/订单管理，旧入口仍在 | 当前未浏览器测试 | `index.jsp`、`jsp/utils/menu.jsp`、`topNav.jsp`；V14.1 历史补丁未证实安装 |
| MOD-007 图片 | 五个品牌位置+菜品图片上传/恢复；另有旧 File API | 源码确认；存储和重建回归 NOT_RUN | `SiteMediaController`、`FileController`；双存储，BUG-008/011 |
| MOD-008 旧模块 | 门店预约、收藏、客服、评论、通用统计；模板考试/论坛等页面 | 存在文件/API；业务启用状态未知 | 禁止未经审计公开旧接口，BUG-009 |
| MOD-009 数据库/构建 | Dockerfile/Compose/DDL 存在 | ZIP/XML/YAML/独立 Java 测试 PASS；完整 Maven/Docker/MySQL NOT_RUN | 旧服务器 MySQL healthy 历史；新服务器仅基础环境 |
| MOD-010 DNS | 父级 REG.RU 已生效；A 改中转 IP | [USER] 权威 ns1 新 IP，递归仍旧 IP | BUG-002 历史委派已恢复；DNS 缓存待最后确认 |
| MOD-010 HTTPS | 有效 Let's Encrypt 证书；本地 h2/TLS1.2 | [USER] HTTP/2 200、证书校验 PASS | 证书到 2027-03-10；自动续期待确认 |
| MOD-010 直连 | 公网 HTTP/TLS 超时 | [USER] FAIL，双端抓包 230 字节未到达 | BUG-001 开放；TСПУ 未证实 |
| MOD-010 中转 | 临时 18443 → 常驻 18444 systemd + Nginx | [USER] 临时完整日志 PASS；常驻、强制解析、服务重启口头 PASS | 最终端口、全网 DNS、俄罗斯手机、重启恢复需核查 |
| MOD-011 法律/SEO | 有基础 meta/品牌；法律页面及经营资料未确认完整 | NOT_RUN | 先核实俄罗斯经营主体、数据流、日志；TODO-007/011 |
| MOD-012 外部集成 | 无完整正式配送、财政小票、库存接口 | NOT_RUN | 计划；已有线下 ККТ/ФН 不代表线上合规 |

## 2. 模拟、旧版与暂停范围

- [CODE] OTP 依赖 `XIUHUA_OTP_TEST_ONLY=true` 且本地 Host 检查，仅两个保留测试号；返回 `testCode`，不发短信；随机不是固定码。生产不得仅依赖 Host 保护，必须关闭测试 override、网关拒绝测试路由。
- [CODE] YooKassa 仅 `XIUHUA_YOOKASSA_TEST_ONLY` 开关，要求测试商户及 base URL，并检查返回 `test=true`；不能使用正式密钥尝试。关闭开关不等于前端不显示付款按钮。`jsp/pay.jsp`、`front/pages/order/confirm-legacy.jsp`、`recharge/recharge.jsp` 为需隔离的历史流程。
- [CODE] `front/index.legacy.jsp`、旧模板 JSP（forum/examrecord/exampaper 等）、独立 `sys_user.sql`、旧 JS/CSS 仍存在；是否被实际调用需路由/引用测试。不因未使用就删除。
- [HISTORY] 用户要求上线第一阶段无顾客登录/注册、购物车、点单及付款。当前代码仍有入口，尚无 `SHOWCASE` 模式实现证据；后台需独立保护，不删除任何交易表或订单。

## 3. 本次自动检查（A1）

| 编号 | 操作与范围 | 结果 | 限制 |
|---|---|---|---|
| A1-01 | ZIP CRC `testzip` + 文件清单 + SHA256 | PASS，无同名 ZIP 条目 | 不等同源码无缺陷 |
| A1-02 | Python XML 解析（pom、resources XML、web.xml）22 个；PyYAML 解析 3 个 Compose | 25/25 PASS | 不等同 Spring Bean 初始化或 Docker schema/环境替换验证 |
| A1-03 | `node --check`：front/assets 的 13 个 JS + resources/js 的 5 个 xiuhua JS | 18/18 PASS | Node 22.16.0；不含 JSP 内联 JS、第三方库及浏览器运行 |
| A1-04 | `javac --release 8` 编译 3 个无外部依赖工具类和临时测试 harness，OpenJDK 21.0.12.1 运行 | 17/17 断言 PASS | 只验证 PBKDF2、OTP、登录限流；未验证 Java 8 实际镜像、Spring/DB/网络 |
| A1-05 | Java 控制器映射与 SQL DDL 提取 | 21 类、190 映射、17 表、142 字段 | 文本静态扫描，不是运行时 Swagger；动态条件及数据形状需联调 |
| A1-06 | 全项目 Maven 编译、JSP 编译、MySQL、Docker、真实第三方、UI、授权安全、压力及 E2E | NOT_RUN | 当前审查环境未发现 Maven/Docker；未联网下载依赖或访问生产 |

独立 Java 测试覆盖：密码正确/错误、随机盐、旧明文兼容、长度校验；验证码六位、重发限制、一次性、过期、5 次错误尝试后拒绝、号码/Host helper；6 次失败阻断及 success 清除。首次在含 Unicode 文件名目录编译时因运行环境路径编码报错；移至纯 ASCII 临时目录、UTF-8 locale 后编译和测试通过。这不是产品编译失败，也不代表整项目构建成功。

## 4. 版本与历史冲突清单

| 冲突 | 最新依据 / 处理 |
|---|---|
| 旧知识库标记源码不可读、版本 unknown | 本次 S1 已可读，建立混合版本基线；真实生产版本仍 UNKNOWN |
| 历史 V14.1 管理后台补丁 vs V13.2 页面 | 当前 `index.jsp`、订单 JSP 为 V13.2，仍使用旧菜单；不能断言 V14.1 安装 |
| 旧指南为双服务器，12-09 决定直连 | 12-11 直连失败、恢复中转；新记录优先 |
| 旧文档写证书未签发 | 新日志确认有效证书、Nginx 本地 200，Certbot 不管理该路径 |
| 旧记录称固定 OTP | 源码 `SecureRandom` 随机码，页面回显；并非固定码 |
| 卢布 UI vs `brand-config.js` RMB 标识和 2021 示例数据 | 不能认为已换算或真实售价；需核对菜单和统一币种 |
| 旧 Java 1.7 编译报错 | 当前 pom 1.8、工具类编译通过；整项目构建仍需回归 |
| 旧文档称未执行双端抓包 | 12-11 同一 TCP 连接双端完整日志已取得，原始根因仍未知 |

## 5. 上线门槛及当前阻塞

- P0 安全：公开写入、通用 SQL、文件、购物车跨账号、旧订单/钱包、凭据和测试开关先整改。管理员后台须独立保护，拒绝匿名及非管理员。
- P0 数据：正式菜单、价格/币种、真实数据库 schema 与迁移、上传卷恢复、测试数据隔离，验收非破坏更新。
- P0 部署：完成可重复构建、软件/UI/cache 统一、代理与 context 路由、证书续期和跨网访问、回滚。必须检查代理不会把后台默认页公开到域名根。
- P0 合规：经营主体和政策核准、个人数据申报适用性、EDGE 地理位置及数据流、日志/备份保护。当前仅为计划，不提供法律合规已通过保证。
- 交易开放前额外门槛：正式 SMS、ЮKassa、财政小票、配送报价、退款/幂等/支付回调、并发与财务一致性测试。当前不开放。

已有 TEST_CASES.md 的 TC-001–016 为旧计划，需更新其依据与状态，不能直接继承 PASS。完整验收任务见 TODO、BUGS。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
