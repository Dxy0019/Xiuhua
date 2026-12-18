---
project: "秀华餐厅 Xiuhua Restaurant"
document: "PROJECT_OVERVIEW.md"
software_version: "V14.0 OTP TEST + V13.2 TEST（源码混合基线；Maven 1.0-SNAPSHOT；实际生产版本待确认）"
document_version: "2.0.0"
last_updated: "2026-12-11"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 项目总体介绍

## 1. 项目定位与使用范围

[HISTORY] 为俄罗斯圣彼得堡秀华餐厅建设中俄双语官网及运营后台。分阶段实施：第一阶段公开菜单、真实价格、菜品图片、餐厅信息；顾客交易、登录、注册、支付及配送暂停开放，保留后台和已有数据。第二阶段在权限、个人数据、ЮKassa 正式商户及 ККТ/ФН/ОФД、配送等准备完成后恢复在线点单。仓库 Xiuhua Stock、奶茶 POS、其他项目不是该源码包的组成部分，不可套用其版本和测试结果。

[CODE] 目前源码为传统 SSM/JSP 单体应用改造版，不是纯静态展示站；首页仍含登录、购物车、订单和加购。`compose.yaml` 与 `Dockerfile` 明确标为开发/测试用途，不是可直接上线的安全配置。已部署在新 VPS 的页面目前证据仅为临时 HTML，不是当前 ZIP 的应用运行证明。

| 用户/角色 | 使用场景 | 当前边界 |
|---|---|---|
| 匿名顾客 | 手机/电脑查看菜单、餐厅介绍 | 公开列表可用设计；真实数据与安全需验收 |
| 顾客（`yonghu`） | 账号、地址、购物车、订单、自取/配送 | 旧密码登录及 OTP 测试；正式交易暂停计划未落地 |
| 员工/管理员（`users`） | 菜单、订单、门店、顾客、图片管理 | 传统后台，鉴权及入口仍需整顿 |
| 运维负责人 | Docker 部署、数据保护、证书、网络故障 | 两台业务链路 + 旧站；不删除现有业务数据 |

## 2. 真实版本与规模

| 版本层次 | 实际证据 |
|---|---|
| Maven 制品 | `pom.xml:4–7` `com.jlwl:jspmh50w9:1.0-SNAPSHOT`，WAR |
| OTP 模块 | `README_V14.0_OTP_TEST.txt`、`PhoneOtpTestController.java`、`phone-otp-v14.js`、`phone-test.jsp` 显示 V14.0 |
| 交易、后台 | `front/pages/order/confirm.jsp`、根 `index.jsp`、`jsp/modules/orders/list.jsp` 显示 V13.2 TEST，载入对应 JS |
| 首页缓存 | `front/index.jsp` 仍使用 `site-v4.css?v=20261103-v12`、`site.js?v=7` 等多个历史值 |
| V14.1 Admin Unified TEST | [HISTORY] 曾有交付记录；[CODE] 当前仍存在旧菜单、V13.2 后台入口与标签，未见完整统一版证据，不认定已安装 |
| 实际运行版本 | [UNKNOWN] 旧站镜像、用户本地运行版及新站未来发布版需分别确认 |

源包 SHA-256 见文档首部。ZIP 有 1,891 个条目（含目录），1,530 个文件，解压总字节数 67,557,122；Java 源码 146 个，JSP 173 个（`src` 内 171 个），JS 379 个，CSS 161 个。以上包含第三方库、模板和备份，不能当作自主开发代码量。21 个控制器，静态提取 190 条映射声明，其中 26 条方法标注 `@IgnoreAuth`（其中存在方法内部拒绝逻辑，不能等同于 26 个真正公开可用接口）。15 张初始化业务表 + 1 张测试支付迁移表 + 1 张独立样例表。详细清单见 ARCHITECTURE、DATABASE。

## 3. 技术栈与运行环境（仓库基线）

| 层 | 版本/技术 | 文件 |
|---|---|---|
| 构建 | Maven 3.8.8 + Temurin Java 8 镜像，source/target 1.8，WAR | Dockerfile、pom.xml |
| 服务端 | Spring Framework 5.0.0.RELEASE、Spring MVC、XML 注入及事务、Servlet 3.0、Tomcat 9/JDK8 | pom.xml、WEB-INF/web.xml、spring/*.xml |
| 数据访问 | MyBatis-Plus 2.3、Druid 1.1.0、MySQL Connector/J 5.1.38 | pom.xml、mapper/*.xml |
| 数据库 | MySQL 5.7，InnoDB，主体 utf8，支付迁移 utf8mb4 | compose.yaml、db/*.sql |
| 前端 | JSP、HTML/CSS、原生 JS、Vue（本地 `front/js/vue.js`）、jQuery 3.2.1、Bootstrap、DataTables、Layui/模板资产 | front、jsp、resources |
| JSON/日志 | fastjson 1.2.8、Jackson 2.10.1 及旧 Jackson 1.9.13、Log4j 1.2.17 / SLF4J 1.7.19 | pom.xml、log4j.properties |
| 其他直接依赖 | commons-fileupload 1.3.1、commons-io 2.5、commons-beanutils 1.8.0、commons-lang3 3.0、Hutool 4.0.12、Baidu AIP 4.4.1、JUnit 4.12 | pom.xml |
| 容器/代理 | Docker Compose，Nginx；生产入口为反代/SSH 隧道（历史部署） | compose.yaml、SERVER_CONFIG |

不能将 Docker 镜像 tag 等同于运行容器精确 patch 版本；未运行 `dependency:tree` 或 CVE 扫描。Windows PowerShell 补丁说明可见；macOS/Linux 可按 Docker 方式测试，未执行完整跨平台测试。

## 4. 核心模块索引

| 模块 | 业务职责 | 定位（相对源包 `xiuhua/`） |
|---|---|---|
| MOD-001 | 官网首页、品牌、双语、响应式 | `src/main/webapp/front/index.jsp`、`front/assets/site*.js/css` |
| MOD-002 | 菜品、门店、分类 | `XiaochixinxiController`、`MendianxinxiController`、`XiaochileixingController` |
| MOD-003 | 顾客与管理员认证、个人中心 | `YonghuController`、`UserController`、`PhoneOtpTestController`、`AuthorizationInterceptor`、`TokenServiceImpl` |
| MOD-004 | 地址、购物车、结算、订单 | `AddressController`、`CartController`、`CheckoutController`、`CheckoutServiceImpl`、`OrdersController` |
| MOD-005 | 测试支付、订单支付台账 | `YooKassaTestController`、`AdminPaymentOrdersController`、`db/migrations/V13_yookassa_test.sql` |
| MOD-006 | 后台运营总览、接单、旧管理页面 | `src/main/webapp/index.jsp`、`jsp/modules/`、`resources/js/xiuhua-orders-v13.2.js` |
| MOD-007 | 图片、文件 | `SiteMediaController`、`FileController`、`jsp/media-manager.html`、`front/assets/media-manager.js` |
| MOD-008 | 通用查询、遗留评论/客服/收藏/预约 | `CommonController`、`CommonDao.xml`、其余 CRUD 控制器 |
| MOD-009 | 构建、持久化、数据库 | `pom.xml`、`Dockerfile`、`compose*.yaml`、`db/`、`docker/` |
| MOD-010 | 网络、域名、HTTPS | `SERVER_CONFIG.md`、`NETWORK_TIMEOUT_INCIDENT_20261211.md` |
| MOD-011 | SEO、经营信息及合规 | 首页 meta/品牌配置；完整法律及 SEO 功能尚待实现 |
| MOD-012 | 配送、线下 POS、库存联动 | 未来外部系统集成，当前没有完整实现证据 |

## 5. 目录结构（实际解包）

```text
xiuhua/
├── pom.xml, Dockerfile, Dockerfile.v5
├── compose.yaml, compose.yookassa-test.yaml, compose.otp-test.yaml
├── docker/config.properties, xiuhua-start.sh
├── db/jspmh50w9.sql, migrations/V13_yookassa_test.sql
├── data/uploads/                      # 旧上传及演示图片
├── data/backups/, data/backup-before-v5/
├── .xiuhua-backups/                   # 历史 V12 手机布局备份
├── src/main/java/com/
│   ├── annotation/, config/, interceptor/
│   ├── controller/                   # REST 接口
│   ├── dao/, service/, service/impl/  # MyBatis-Plus / 业务逻辑
│   ├── entity/{dto,model,view,vo}/
│   ├── model/enums/, utils/
├── src/main/resources/
│   ├── config.properties, log4j.properties
│   ├── spring/, mapper/, mybatis/
│   └── doc/sys_user.sql               # 独立旧样例
├── src/main/webapp/
│   ├── front/{index.jsp,preview.html,index.legacy.jsp,assets/,pages/,js/,modules/}
│   ├── index.jsp                      # 管理员总览
│   ├── jsp/{login.jsp,media-manager.html,pay.jsp,modules/,static/,utils/}
│   ├── WEB-INF/{web.xml,pages/}
│   ├── upload/, resources/           # 模板及第三方资源
│   └── *.bak
└── README_*、各版本说明、*.ps1、IDE配置
```

[CODE] 未发现标准 `src/test` 测试目录；`README_*_TEST.txt`、`compose.*-test.yaml` 和测试控制器是功能说明/模拟环境，不是完整自动测试套件。备份、旧确认页、旧图与第三方库不得误当生产主入口。根 ZIP 未见已构建 `target/*.war`。部分 ZIP 文件名含历史乱码及重复编码目录，第三方旧库有非 UTF-8 文件，不能直接全局转码。

## 6. 长期发展方向及交接顺序

1. P0：确定展示版发布边界、安全白名单、真实菜单及后台受限访问，完成可重复构建与备份恢复；保留现有业务数据。
2. P0：完成当前中转架构公网验收、证书自动续期、运维监控及合规数据流确认；独立处理 VDSina 直连故障。
3. P1：统一后台 UI、稳定会话，整理菜单及图片管理；SEO、Yandex Webmaster/Business。
4. P3：正式手机号登录、在线订单、支付/财政小票、配送、厨房、库存/POS 联动；必须采用真实商户与合法业务流程，测试功能不得直接转生产。

后续 AI 先读 PROJECT_STATUS → BUGS/TODO → ARCHITECTURE（含接口索引）→ DATABASE → SERVER_CONFIG；部署故障另读 NETWORK_TIMEOUT_INCIDENT_20261211。版本历史查 CHANGELOG/WORK_LOG。若旧文档有冲突，采用本版源码和最新实测，不以旧结论覆盖新事实。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
