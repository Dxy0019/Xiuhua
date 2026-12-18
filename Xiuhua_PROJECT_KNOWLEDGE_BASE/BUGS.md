---
project: "秀华餐厅 Xiuhua Restaurant"
document: "BUGS.md"
software_version: "V14.0 OTP TEST + V13.2 TEST（源码混合基线；Maven 1.0-SNAPSHOT；实际生产版本待确认）"
document_version: "2.0.0"
last_updated: "2026-12-11"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 已知问题、风险与修复记录

## 1. 状态定义

保留历史 BUG-001–013，新增 BUG-014–021。**已确认现象**指用户日志；**静态缺陷**指源码直接显示缺少校验/不一致，不代表已成功利用或生产已发生损害；**潜在风险/疑似**须复现才可升级为已确认 Bug。`Critical` 为安全/数据/上线阻塞，`High` 重要业务，`Medium` 部分功能。未验证不标已修复。下列复现/验收描述均只用于授权隔离环境、合成数据，严禁对线上业务做破坏性验证。

| 编号 | 问题 | 严重程度 | 当前状态 |
|---|---|---|---|
| BUG-001 | 公网 HTTP/HTTPS 超时、SSH reset | Critical | 已确认环境故障；中转缓解，原直连 OPEN |
| BUG-002 | DNS 父级仍委派旧 NS / 切换缓存 | High | 历史委派已恢复；A缓存待最后确认 |
| BUG-003 | 源包曾不可读取 | High | 本次文档审查已解除；非产品Bug |
| BUG-004 | 初始化示例菜单/货币错误风险 | High | 示例与币种冲突代码确认；营业数据未核 |
| BUG-005 | 模拟支付成功但后台已支付列表无订单 | High | 历史用户报告；V13.2用户测试通过，当前回归待做 |
| BUG-006 | 后台频繁掉登录 | High | 用户历史现象已确认；源代码有候选原因 |
| BUG-007 | 软件/可见版本/缓存与旧后台入口不一致 | Medium | 静态确认版本混用；历史UI问题回归待做 |
| BUG-008 | 公开写入与旧文件读写安全 | Critical | 静态缺陷确认，未执行漏洞利用/生产验证 |
| BUG-009 | 通用 SQL 和 CORS | Critical | 静态安全缺陷，实际利用未测 |
| BUG-010 | 测试 OTP/支付可能误开放 | Critical | 测试模块与配置已确认；公网误开未证实 |
| BUG-011 | 数据与媒体持久化/迁移不完整 | High | 历史图片问题有V5修复；当前风险待验收 |
| BUG-012 | 历史 Java 编译目标 1.7 不兼容 lambda | High | 历史已确认；本次配置已修正，整站未测 |
| BUG-013 | 旧依赖与硬编码凭据 | Critical | 源码确认默认明文与老旧依赖；生产暴露程度待核 |
| BUG-014 | 普通Token安全性/会话隔离 | High | 静态风险 |
| BUG-015 | 购物车及遗留CRUD对象归属不足 | Critical | 静态缺陷（所有权检查缺失），运行未测 |
| BUG-016 | 旧订单接口和钱包可绕过新结算规则 | Critical | 静态缺陷/潜在业务安全风险 |
| BUG-017 | 支付、金额精度与并发一致性 | High | 静态风险；实际财务错误未证实 |
| BUG-018 | 支付表迁移缺失导致后台查询失败 | High | 条件性风险（未见运行失败日志） |
| BUG-019 | 默认地址、图片与DB原子性 | Medium | 静态潜在并发/失败一致性风险 |
| BUG-020 | 分页及旧模板/移动端兼容 | Medium | 静态疑似缺陷；待实际复现 |
| BUG-021 | 证书续期和隧道长期可用性 | High | 已确认部署风险；不是证书当前失效 |

## 2. 问题明细

### BUG-001 公网 HTTP/HTTPS 超时、SSH reset

- 严重程度/状态：Critical；已确认环境故障；中转缓解，原直连 OPEN。
- 影响范围及代码位置：ORIGIN ens3、Nginx 80/443；NETWORK_TIMEOUT_INCIDENT_20261211.md。
- 复现条件、实际证据及可能原因：从 OLD、EDGE 独立访问 ORIGIN；12-11 双端同一连接 35966：TCP 握手成功、230 bytes TLS 与重传仅旧端看到；HTTP也超时。
- 预期及解决方案：链路/过滤/路由异常为方向，VDSina提TСПУ但未证实。维持现行中转，只读复测，申请额外 IP/不同网段及服务商排查；不重装Nginx。
- 修复版本、验证及关联任务：无应用修复版本；本地与隧道 PASS，直连 FAIL；TC-002/TODO-006。

### BUG-002 DNS 父级仍委派旧 NS / 切换缓存

- 严重程度/状态：High；历史委派已恢复；A缓存待最后确认。
- 影响范围及代码位置：REG.RU、父级 .ru、SERVER_CONFIG。
- 复现条件、实际证据及可能原因：12-09父级 Cloudflare；12-10实际返回 ns1/ns2.reg.ru；12-11 ns1返回EDGE但Google/Cloudflare旧A TTL 76977/84905。
- 预期及解决方案：分别复核权威与递归；不反复修改 NS/A；DNS传播与直连故障不同。
- 修复版本、验证及关联任务：环境，无软件版本；旧委派恢复已验证，A全网未验证；TC-002/TODO-006。

### BUG-003 源包曾不可读取

- 严重程度/状态：High；本次文档审查已解除；非产品Bug。
- 影响范围及代码位置：xiuhua.zip，SHA首部。
- 复现条件、实际证据及可能原因：12-10旧 ZIP 未能打开；本次1530文件可读解包，CRC PASS。
- 预期及解决方案：不同源包/传递环境；今后上传实际最新版、哈希及镜像映射。
- 修复版本、验证及关联任务：文档2.0.0；A1-01 PASS；TODO-001。

### BUG-004 初始化示例菜单/货币错误风险

- 严重程度/状态：High；示例与币种冲突代码确认；营业数据未核。
- 影响范围及代码位置：db/jspmh50w9.sql、front/assets/brand-config.js:5、site.js:38–41。
- 复现条件、实际证据及可能原因：空库导入2021例子（6道示例菜）；brand currency RMB，money()显示 ₽；支付硬编码 RUB。
- 预期及解决方案：UI币种不等于换算；核准真实菜单与RUB数据、统一配置，禁止覆盖旧业务库。
- 修复版本、验证及关联任务：未修复；实际菜单 NOT_RUN；TODO-004。

### BUG-005 模拟支付成功但后台已支付列表无订单

- 严重程度/状态：High；历史用户报告；V13.2用户测试通过，当前回归待做。
- 影响范围及代码位置：AdminPaymentOrdersController.java::page、checkout-v13.2.js、xiuhua-orders-v13.2.js、迁移SQL。
- 复现条件、实际证据及可能原因：历史模拟付款与状态筛选不一致；当前代码以台账succeeded筛选并按组聚合。
- 预期及解决方案：确认迁移、回调/API核实、过滤与整单分页；分离支付/履约、保留历史。
- 修复版本、验证及关联任务：V13.2历史修复，用户确认范围未知；本次无E2E；TODO-014/016。

### BUG-006 后台频繁掉登录

- 严重程度/状态：High；用户历史现象已确认；源代码有候选原因。
- 影响范围及代码位置：TokenServiceImpl.java::generateToken/getTokenEntity、index.jsp、xiuhua-admin-login.js、AuthorizationInterceptor。
- 复现条件、实际证据及可能原因：普通Token固定1小时且按userid+role覆盖；admin sessionStorage；多标签/重新登录/过期条件。
- 预期及解决方案：与实际浏览器、时钟、token行、会话隔离核对；安全可撤销续期、管理员会话策略，避免无期限token。
- 修复版本、验证及关联任务：未确认修复；独立限流测试PASS不等于登录集成；TODO-010。

### BUG-007 软件/可见版本/缓存与旧后台入口不一致

- 严重程度/状态：Medium；静态确认版本混用；历史UI问题回归待做。
- 影响范围及代码位置：pom.xml:7、index.jsp:50/71、front/pages/login/phone-test.jsp、jsp/utils/menu.jsp、front/index.jsp:12。
- 复现条件、实际证据及可能原因：POM SNAPSHOT，OTP14.0、后台/支付13.2、首页v12/7；旧入口仍在，历史 V14.1 未见完整基线。
- 预期及解决方案：统一版本常量、资源缓存版本；统一管理导航和图片路径；测试乱码、多端刷新。
- 修复版本、验证及关联任务：未修复；静态确认，运行NOT_RUN；TODO-001/010。

### BUG-008 公开写入与旧文件读写安全

- 严重程度/状态：Critical；静态缺陷确认，未执行漏洞利用/生产验证。
- 影响范围及代码位置：XiaochixinxiController.java:156–164、MendianxinxiController.java:150–160、FileController.java:40–81、AuthorizationInterceptor。
- 复现条件、实际证据及可能原因：菜品/门店/add有IgnoreAuth且直接insert；旧upload仅Token、扩展名由文件名取，未限制内容；公开download用fileName拼接路径未见规范化/根目录校验。
- 预期及解决方案：白名单/RBAC/方法限制；上传仅业务需要的安全类型、目录隔离、不执行；下载安全ID及范围检查；仅隔离测试匿名请求/非法路径和文件类型被拒。
- 修复版本、验证及关联任务：未修复；静态风险/缺失检查证实，不宣称攻击已成功；TODO-003。

### BUG-009 通用 SQL 和 CORS

- 严重程度/状态：Critical；静态安全缺陷，实际利用未测。
- 影响范围及代码位置：CommonController.java:115–247、mapper/CommonDao.xml:6–54、AuthorizationInterceptor.java:34–40、MPUtil.sort。
- 复现条件、实际证据及可能原因：公开通用表列路径直接传动态${table}/${column}，未见表列白名单；CORS反射Origin且allow-credentials=true；排序需进一步核查。
- 预期及解决方案：删除公开通用访问或固定DTO/表列白名单，绑定值、权限矩阵；可信Origin和HTTP方法；隔离验证拒绝越权读取。
- 修复版本、验证及关联任务：未修复；不声称具体数据已泄漏；TODO-003。

### BUG-010 测试 OTP/支付可能误开放

- 严重程度/状态：Critical；测试模块与配置已确认；公网误开未证实。
- 影响范围及代码位置：compose.otp-test.yaml、compose.yookassa-test.yaml、PhoneOtpTestController、TestPhoneOtp、YooKassaTestController。
- 复现条件、实际证据及可能原因：OTP返回随机testCode，Host检查仅 localhost/127.0.0.1；支付要求test flag及密钥，公开notify有内部检查。
- 预期及解决方案：生产默认拒绝所有test路由与override，启动失败保护、真实商户前不传正式密钥；测试仅隔离网络/合成账号。
- 修复版本、验证及关联任务：未修复为正式流程；A1-04 helper PASS，路由及环境NOT_RUN；TODO-002/003/014。

### BUG-011 数据与媒体持久化/迁移不完整

- 严重程度/状态：High；历史图片问题有V5修复；当前风险待验收。
- 影响范围及代码位置：Dockerfile、xiuhua-start.sh、compose.yaml、SiteMediaController、db SQL。
- 复现条件、实际证据及可能原因：两个媒体存储；启动只补缺失默认图；备份遗漏、DB与文件失配、DROP脚本或卷误删均可能损失。
- 预期及解决方案：同步备份/恢复演练；非破坏迁移；保留旧站；模拟容器重建后图片与数据校验。
- 修复版本、验证及关联任务：V5历史修复；当前回归NOT_RUN；TODO-004/005/009。

### BUG-012 历史 Java 编译目标 1.7 不兼容 lambda

- 严重程度/状态：High；历史已确认；本次配置已修正，整站未测。
- 影响范围及代码位置：pom.xml:266–267、LoginThrottle.java。
- 复现条件、实际证据及可能原因：历史 10-23 编译报错；本次source/target=1.8，3个工具类以--release 8编译通过。
- 预期及解决方案：使用真实Java8/Maven镜像全量构建、JSP联调；首次本次独立编译目录编码问题已通过临时ASCII路径重试。
- 修复版本、验证及关联任务：修复版本未知；A1-04 PASS，完整Maven NOT_RUN；TODO-005/013。

### BUG-013 旧依赖与硬编码凭据

- 严重程度/状态：Critical；源码确认默认明文与老旧依赖；生产暴露程度待核。
- 影响范围及代码位置：pom.xml、compose.yaml、docker/config.properties、src/main/resources/config.properties。
- 复现条件、实际证据及可能原因：默认明文DB配置且构建复制入WAR；旧Spring/Fastjson/Log4j/JDBC等；历史root截图曾暴露，轮换不明。
- 预期及解决方案：安全扫描、secret运行时注入及轮换、权限最小化、升级兼容性；不记录任何真实值；不虚构具体CVE利用。
- 修复版本、验证及关联任务：未修复；未做完整SCA/secret扫描；TODO-003/013。

### BUG-014 普通Token安全性/会话隔离

- 严重程度/状态：High；静态风险。
- 影响范围及代码位置：TokenServiceImpl.java:48–76、CommonUtil.java:12–17、AuthorizationInterceptor。
- 复现条件、实际证据及可能原因：普通Token使用java.util.Random、存DB明文；按userid+role非tablename查，缺唯一约束；session共用，旧客户端存储JS可读。
- 预期及解决方案：CSPRNG、哈希Token/最小暴露、身份键完整、可撤销刷新、并发与XSS防护；保留旧登录迁移路径。
- 修复版本、验证及关联任务：未修复；运行未测；TODO-003/010。

### BUG-015 购物车及遗留CRUD对象归属不足

- 严重程度/状态：Critical；静态缺陷（所有权检查缺失），运行未测。
- 影响范围及代码位置：CartController.java:73–164、ChatController/StoreupController/Discuss*等。
- 复现条件、实际证据及可能原因：Cart /list不限本人，/add接受客户端userid，/info/update/delete不查归属；其他旧CRUD需逐方法确认。
- 预期及解决方案：归属从Token取得；DTO数量/商品校验，查询过滤、拒绝跨账号、管理员专用；用两个合成账号隔离回归。
- 修复版本、验证及关联任务：未修复；NOT_RUN；TODO-003/016。

### BUG-016 旧订单接口和钱包可绕过新结算规则

- 严重程度/状态：Critical；静态缺陷/潜在业务安全风险。
- 影响范围及代码位置：OrdersController.java:214–261、YonghuController.java:281–302、CheckoutServiceImpl。
- 复现条件、实际证据及可能原因：旧/save/add接受实体价格/状态等；非现代订单update路径保留；本人资料update可改money（源码注释非真实支付安全）。
- 预期及解决方案：停用旧写入，统一服务器价格、状态机、余额事务及权限；不要以支付UI替代服务端控制。
- 修复版本、验证及关联任务：未修复；隔离负向用例NOT_RUN；TODO-003/016。

### BUG-017 支付、金额精度与并发一致性

- 严重程度/状态：High；静态风险；实际财务错误未证实。
- 影响范围及代码位置：CheckoutServiceImpl、YooKassaTestController.expectedTotal/create/synchronizePayment、orders、xiuhua_payment_attempts。
- 复现条件、实际证据及可能原因：float存储、零价/上限不一致，重复提交先查后写；controller synchronized仅单JVM，取消支付覆盖历史台账；notify可重复，生产密钥误用先请求后检查test。
- 预期及解决方案：统一DECIMAL/金额规则，DB级幂等/事务、回调对账与事件历史、退款财政一致性；仅沙箱验证。
- 修复版本、验证及关联任务：未修复；NOT_RUN；TODO-016/017。

### BUG-018 支付表迁移缺失导致后台查询失败

- 严重程度/状态：High；条件性风险（未见运行失败日志）。
- 影响范围及代码位置：compose.yaml、db/migrations/V13_yookassa_test.sql、AdminPaymentOrdersController.java:24–52。
- 复现条件、实际证据及可能原因：基础compose仅主SQL，未创建支付表；后台payment-page始终LEFT JOIN该表；新空库未迁移时预期SQL错误。
- 预期及解决方案：隔离库按版本化迁移后验收；展示模式下按需求停用支付后台查询或确保兼容迁移，不覆盖生产。
- 修复版本、验证及关联任务：未修复；MySQL NOT_RUN；TODO-005/009。

### BUG-019 默认地址、图片与DB原子性

- 严重程度/状态：Medium；静态潜在并发/失败一致性风险。
- 影响范围及代码位置：AddressController.java:102–129、SiteMediaController.java:333–375、spring-mybatis.xml。
- 复现条件、实际证据及可能原因：默认地址多次独立service写；媒体文件及DB更新不是同一事务；失败/同时修改可能不一致。
- 预期及解决方案：统一领域事务、默认唯一策略、文件补偿/备份、并发与故障注入测试。
- 修复版本、验证及关联任务：未修复；NOT_RUN；TODO-009/012/016。

### BUG-020 分页及旧模板/移动端兼容

- 严重程度/状态：Medium；静态疑似缺陷；待实际复现。
- 影响范围及代码位置：PageUtils.java::PageUtils(Map)、Query.java、MPUtil.java、front/index.legacy.jsp、site-v4.css。
- 复现条件、实际证据及可能原因：空分页构造器new另一个对象未给this赋值；未确认使用路径；旧页面可能引用废弃接口，手机CSS存在多段覆盖，图片/菜单全页拉取。
- 预期及解决方案：定位调用、空/非法/超大分页边界，清点引用、移动跨设备及性能测试；保留备份不随意删除。
- 修复版本、验证及关联任务：未修复；NOT_RUN；TODO-012/013。

### BUG-021 证书续期和隧道长期可用性

- 严重程度/状态：High；已确认部署风险；不是证书当前失效。
- 影响范围及代码位置：SERVER_CONFIG、ORIGIN/EDGE证书目录、systemd。
- 复现条件、实际证据及可能原因：证书有效至2027-03-10；ORIGIN certbot无证书；复制到EDGE，服务重启已确认但整机/断网/自动续期待证实。
- 预期及解决方案：找签发工具、自动续期+安全同步及reload、证书监控；在维护窗口测试整机重启/中断恢复。
- 修复版本、验证及关联任务：无软件修复版本；当前证书/临时隧道PASS；长期验收NOT_RUN；TODO-006。

## 3. 额外待检查范围

生产 Nginx 真实访问权限、真实 DB schema/索引/数据量、旧评论/收藏/预约/聊天权限、用户资料隐私、第三方资源及许可、错误码和 HTTP status 一致性、中文/俄文编码与表单、客户端 BIGINT 精度、时间/时区、文件缓存与 SEO、分页性能、实际 Java8 依赖兼容、真实支付及配送重试。没有充分证据的问题不认定为已发生故障。A1 测试结果见 PROJECT_STATUS。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
