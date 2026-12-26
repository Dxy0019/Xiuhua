---
project: "秀华餐厅 Xiuhua Restaurant"
document: "ARCHITECTURE.md"
software_version: "local-20261227-v21 · 本地未发布 · Maven 1.0-SNAPSHOT"
document_version: "2.3.0"
last_updated: "2026-12-27"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 系统架构、模块关系与 API 索引

## 2026-12-27 · 当前本地完整版 V21

- 顾客入口 `front/index.jsp` 组装 `WEB-INF/storefront/*.jspf`。静态资源在 `front/assets/`，首页初始化、导航、轮播、目录、卡片、收藏、购物车与结账分开维护。后台入口为 `index.jsp`，真实业务模块由工作台或受控嵌入页提供。旧订单链接返回 303。
- 控制器保留 HTTP 与权限边界，`PagedService` 复用默认分页。写入集中在 DishEditor、AddressBookService、DishFavoritesService、CartOperationsService、CheckoutService、OrderWorkflow 和 CommerceService。查询参数与返回结构由 Query、MPUtil 和 PageUtils 维护。
- Java 类型及六张实体表改用业务名称。历史接口路径与兼容 JSON、令牌身份、购物车 tablename 值仍保留。固定的兼容分类查询继续使用 CommonDao。恢复演练与接口测试见 [七项整改](REFACTOR_2026-12-27.md)。以下为历史架构。

## 1. 系统架构与请求链路

[CODE] SSM 单 WAR 单体；传统 JSP 页面及客户端 JS 直连 REST；无独立 SPA API gateway，客户端会话兼容多个历史入口。请求由 Tomcat context `/jspmh50w9` 进入 `WEB-INF/web.xml` DispatcherServlet `/`；静态 `.js/.css/.html` 和 `/upload/*` 由 default servlet，JSP 自行渲染；Spring MVC 拦截器映射 `/**`（exclude `/upload`），非 HandlerMethod 直接放行，故 JSP 入口隐藏不等于 API 安全。

```mermaid
flowchart TD
 C[浏览器 顾客] --> F[front JSP 原生 JS / Vue]
 A[管理员] --> B[index.jsp / jsp/modules / jQuery]
 F --> I[Spring MVC AuthorizationInterceptor]
 B --> I
 I --> CT[21 REST Controllers]
 CT --> SV[Service / ServiceImpl]
 SV --> DAO[MyBatis Plus DAO / mapper XML]
 DAO --> DB[(MySQL jspmh50w9)]
 CT --> JDBC[JdbcTemplate 支付/后台]
 JDBC --> DB
 CT --> FS[SiteMedia / legacy upload]
 CT --> Y[ЮKassa TEST]
 CT -. 旧模板 .-> BA[Baidu API]
```

部署层另见 SERVER_CONFIG；新公网入口实际只运行临时 HTML，不是已部署上述 WAR。`spring.xml` 及 `spring-mybatis.xml` 配置 Service/DAO、Druid、MapperScanner、XML mapper 及事务切面 `execution(* com.service..*.*(..))`；普通 service 调用 REQUIRED，get/find/load/search 等 read-only；Controller 不由该切面直接涵盖。`OrdersController.adminTransition` 显式 `TransactionTemplate`，`CheckoutServiceImpl.createCheckout` 由 service 事务涵盖。多个独立 Controller 读写不当然原子。

## 2. 页面路由和核心文件映射

以下路径相对 `src/main/webapp/`；浏览器真实 URL 带 `/jspmh50w9` context，公网映射未来需设计，不以源码 `index.jsp` 推断公网站点根。

| 页面 | 实际路径 | JS/CSS/数据 |
|---|---|---|
| 顾客首页 | `front/index.jsp` | `assets/site.js`、`site-v4.js/css`、`menu-cart.css`、`brand-config.js`、`cart-images.js`；`xiaochixinxi/list`、`site-media/manifest`、`cart`/`yonghu/session` |
| 离线预览/旧首页 | `front/preview.html`、`front/index.legacy.jsp` | `site.js` demoMenu 分支；不是正式菜单 |
| 顾客登录/注册 | `front/pages/login/login.jsp`、`front/pages/yonghu/register.jsp` | `auth.js`，`yonghu/login/register`；启用测试 flag 且本地 Host 时登录 JSP 重定向 phone-test.jsp |
| OTP 模拟 | `front/pages/login/phone-test.jsp` | `phone-otp-v14.js`，`phone-test/send/verify` |
| 个人中心 | `front/pages/account/hub.jsp`、`front/pages/yonghu/center.jsp`、`front/pages/order/list.jsp` | `account.js`；资料/订单/地址/收藏，旧入口与跳转需联调 |
| 购物车 | `front/pages/cart/list.jsp` | `cart-page.js`、`cart-images.js`；cart/list/add/update/delete |
| 结算 | `front/pages/order/confirm.jsp` | `checkout-v13.2.js` + `yookassa-test-v13.js`（核对具体载入）；`checkout/submit`、`payments/yookassa/*` |
| 旧结算 | `front/pages/order/confirm-legacy.jsp`、根 `confirm-v13-backup.jsp` | 历史备份/旧流程，不视为生产支持 |
| 后台登录/首页 | `jsp/login.jsp`、`index.jsp` | `resources/js/xiuhua-admin-login.js`、`xiuhua-dashboard-v13.2.js`、`jsp/static/head.jsp`/`foot.jsp` |
| 后台订单 | `jsp/modules/orders/list.jsp` | `xiuhua-orders-v13.2.js`、`xiuhua-orders-v11.css`；`orders/admin/payment-page`/`transition` |
| 后台菜品/顾客/门店 | `jsp/modules/{xiaochixinxi,yonghu,mendianxinxi}/list.jsp` 及 add-or-update/info/graph | 通用 CRUD、旧图片上传路径 |
| 图片管理 | `jsp/media-manager.html` | `front/assets/media-manager.js/css`；`site-media/admin/*` |
| 菜单/导航 | `jsp/utils/menu.jsp`、`jsp/static/setMenu.js`、`topNav.jsp` | 旧配置仍包含预约、评论、客服、轮播、订单状态；不能只依赖 UI 按钮控制权限 |
| 历史模板 | `front/pages/{forum,exampaper,examrecord,cuotiben,news,recharge,...}`、`WEB-INF/pages/` | 文件存在并非业务有效；缺对应 Controller 时可能不能运行 |

**功能—文件—函数—接口—表**（Java 相对 `src/main/java/com/`）：

| 功能 | 文件/类/函数 | API | 数据 |
|---|---|---|---|
| 菜品展示 | `front/assets/site.js::loadMenu/renderMenu/openDish`；`controller/XiaochixinxiController.java::list/detail` | `/xiaochixinxi/list`, `/detail/{id}`（detail 需 Token） | `xiaochixinxi`，分类/门店字段 |
| 顾客认证 | `controller/YonghuController.java::login/register/changePassword`；`service/impl/TokenServiceImpl.java::generateToken/getTokenEntity` | `/yonghu/login/register/session/changePassword/logout` | `yonghu`, `token` |
| 管理员认证 | `controller/UserController.java::login`；`utils/PasswordSecurity.java`、`LoginThrottle.java` | `/users/login/session/changePassword/logout` | `users`, `token` |
| OTP | `controller/PhoneOtpTestController.java::send/verify`；`utils/TestPhoneOtp.java::issue/verify` | `/phone-test/send`, `/verify` | 内存挑战 + `yonghu`, `token` |
| 顾客地址 | `controller/AddressController.java::add/update/defaultAddress/delete`；`account.js::loadAddresses/saveAddress` | `/address/*` | `address` |
| 购物车 | `site.js::loadCart/changeQuantity`、`CartController.java::list/add/update/delete` | `/cart/*` | `cart`, `xiaochixinxi` |
| 新结算 | `controller/CheckoutController.java::submit`、`service/impl/CheckoutServiceImpl.java::createCheckout`、`entity/dto/CheckoutRequest.java` | POST `/checkout/submit` | `orders`, `cart`, `address`, `xiaochixinxi` |
| 测试支付 | `YooKassaTestController.java::create/status/notify/synchronizePayment` | `/payments/yookassa/*` | `orders`, `xiuhua_payment_attempts` |
| 后台整单 | `AdminPaymentOrdersController.java::page`、`OrdersController.java::adminTransition/transitionOrderGroup` | `/orders/admin/payment-page`, `/transition` | `orders` + `xiuhua_payment_attempts` |
| 图片 | `SiteMediaController.java::manifest/siteImage/dishImage/dishUpload/dishReset` | `/site-media/*` | media volume、`dish-originals.properties`、`xiaochixinxi.meishitupian` |
| 旧上传 | `FileController.java::upload/download` | `/file/*` | WAR upload bind；部分 config 更新 |
| 通用数据 | `CommonController.java`、`CommonServiceImpl.java`、`mapper/CommonDao.xml` | `/option`, `/follow`, `/sh`, `/remind`, `/cal`, `/group`, `/value` | 动态指定表/列（高风险） |
| 门店/预约/评论/收藏/客服 | 对应 Controller/Entity/DAO、mapper、模板 JSP | `/mendianxinxi`, `/yuyuexinxi`, `/discuss*`, `/storeup`, `/chat` | 同名表 |

## 3. 认证、安全和会话

- `AuthorizationInterceptor.java:34–100` 在 HandlerMethod 取 `@IgnoreAuth`，先设置 CORS（反射 Origin、credentials true），再按 `Token` header 调 `TokenService.getTokenEntity`；合法 Token 填 HttpSession 的 `userId/role/tableName/username`。未登录通常返回 JSON `code=401` 而不是 HTTP 401；部分管理员拒绝 HTTP 403。非 HandlerMethod 和 IgnoreAuth 直接放行。只针对 `/users/` 与若干 `/yonghu/...` 做 adminOnly 列表，其他 Controller 必须单独校验。详见 BUG-008/009/015/016。
- `TokenServiceImpl.generateToken` 按 `userid+role` 查询并覆盖既有 Token，普通 Token 1 小时固定过期；旧 `CommonUtil.getRandomString` 使用 `java.util.Random`。后台 `sessionStorage` 存 `token/accountTableName/username/role`；顾客 `localStorage` 存 `Token/userTable/sessionTable/userid/...`。刷新/重新登录/标签页切换可能不同；用户历史频繁掉登录，未定位所有因素。`UserController`/`YonghuController` 注销删除 Token 并 invalidate session，修改密码后删除该身份 Token。
- `PasswordSecurity` PBKDF2WithHmacSHA256，180000 rounds，16 字节随机盐，256bit key；旧明文账号登录后升级。`LoginThrottle` 6 次失败阻断、10 分钟窗口，JVM 内存；`UserEntity`/`YonghuEntity` 密码字段 Jackson WRITE_ONLY（不是所有通用 SQL 输出都适用）。管理员公开 `/users/register` 明确拒绝；旧 resetPass 禁用。JWT/OAuth/HttpOnly session 尚无统一实现。
- OTP 采用随机挑战、内存 Map、摘要、5 分钟、5 次尝试、60 秒重发、独立 30 天 Token；测试号码限定，不发 SMS；Host 判定不能替代网络隔离。生产默认拒绝所有测试路由。
- 图片新接口管理员 role+table 校验，写操作 sameOrigin；`validateAndEncode` 校验 JPG/PNG，8MB 输入，100–8000像素且≤36MP，重新编码，原子文件替换，`dish-originals.properties` 恢复旧路径。旧 `FileController` 缺内容/路径/角色校验，不应视作同一安全层。

## 4. 核心业务流程

```mermaid
sequenceDiagram
 participant C as 顾客前端
 participant B as CheckoutController
 participant S as CheckoutServiceImpl
 participant D as MySQL
 participant P as YooKassaTestController
 participant Y as ЮKassa TEST
 C->>B: POST checkout/submit (requestId, mode, items)
 B->>S: createCheckout(payload, token userId)
 S->>D: 验证地址/购物车归属, 从菜品取价
 S->>D: 事务内创建未支付明细并删除对应购物车
 S-->>C: orderId, subtotal, deliveryFee=null
 C->>P: create(orderId)
 P->>D: 校验归属/金额, 写入或复用支付台账
 P->>Y: 沙箱创建 (idempotence key)
 Y-->>P: confirmation URL
 P-->>C: 跳转付款
 Y-->>P: notify / 顾客主动 status
 P->>Y: GET payment 核验 test/金额/ID/metadata
 P->>D: 更新支付台账, 不自动改履约状态
```

- 新结算：UUID requestId 去连字符 32 hex，订单号 `XH` + 大写 32 hex + 两位行序号；1–30菜、每道1–99份；拒绝重复商品及 cartId；服务器价取 DB `price`，BigDecimal 两位舍入，写回 float，合计限额 10,000,000；自取姓名/电话，外卖从本用户地址取，`orders.address` 保存文本快照（200字符）；配送费 `null`，不扣余额、不预留库存。已存在首行检查归属并返回 `alreadySubmitted`，并发竞态/DB唯一键处理待测。
- 支付：`expectedTotal` 重算订单明细，限制金额 >0 且 ≤1,000,000 RUB；一整单一台账，唯一 order_prefix/payment_id/idempotence_key；`create/status` 需顾客 Token；`notify` 公开但向官方 API 二次验证，拒绝非 test；成功不被旧回调降级；取消后新 attempt 覆盖同一行，非完整支付事件历史。注意创建 API 先向第三方请求，随后检查 `test=true`，不能用真实密钥验证。无已确认退款/对账/财政小票能力。
- 履约：`orders/admin/transition` 请求 `orderid, action`，仅 `users`；整单校验所有明细归属及状态。`未支付→已接单→制作中→配送中→已完成`，前几阶段允许 cancel（见具体源码）；支付状态独立，测试未支付也可人工接单，禁止用于自动确认真实收款。旧 `/orders/add/save/update` 仍接受实体，不具备同等级保护。
- 图片流：manifest 返回 5 个槽（hero, intro-left, intro-right, feature, logo），自定义图优先，默认静态图回退；菜品 `dish/{id}` 返回 custom 图，数据库图片字段与恢复文件关联；旧 `/upload` 另挂载，图片管理可能经不同路径。

## 5. API 契约说明

**以下表是当前 21 个 Controller 190 条静态映射完整提取**，不等同运行时接口文档/真实权限。路径为 context 相对路径，实际本地前缀 `/jspmh50w9`。`不限（未声明）` 表示 `@RequestMapping` 未限定方法，不是推荐 GET 写操作。`公开注解` 仅代表 `@IgnoreAuth`；部分方法内部禁用或需 test flag。`Token` 只表示拦截器要求 Token，是否管理员/对象归属需逐方法确认。所有 `R` 为 `code`（成功0）及可选 `msg`、表列出的附加字段；分页 `PageUtils` 有 `total/pageSize/totalPage/currPage/list`。参数列保留 Java 声明（省略 servlet 注入参数）；实体字段详见 DATABASE，对 `Map` 输入详见重点契约。响应列为静态提取 `R.ok().put` 键或 return 类型，方法内部 Map/异常等需另核，非正式 JSON schema。行号以本次 SHA 的源文件为准。

### 5.1 重点接口补充契约

| 路径 | 输入与权限 | 返回/副作用 |
|---|---|---|
| POST `/users/login`, `/yonghu/login` | `username,password` 表单参数；限流 | `code,token`；旧账号成功登录后升级哈希 |
| POST `/yonghu/register` | YonghuEntity，按方法校验账号、密码、姓名、电话等 | `R`；建顾客账号，不接受客户端余额作为初始值 |
| POST `*/changePassword` | JSON `currentPassword,newPassword`；本人 | 修改哈希，清相关 Token；需重新登录 |
| POST `/phone-test/send` | JSON `phone`；测试开关及本地 Host | `challengeId,testCode,expiresIn,resendAfter` |
| POST `/phone-test/verify` | JSON `phone,challengeId,code` | `token,userid,account,expiresAt`，仅测试 |
| POST `/checkout/submit` | JSON `requestId,mode,addressId,name,phone,items[{tablename,goodid,buynumber,cartId}]`，顾客 | `data:{orderId,count,subtotal,deliveryFee,status,alreadySubmitted}`（重复时部分字段） |
| POST `/payments/yookassa/create` | JSON `orderId`，顾客及测试配置 | `data:{status,confirmationUrl,test,amount}`，已成功等分支字段较少 |
| GET `/payments/yookassa/status` | query `orderId` | `data:{status,test,amount}`，无台账时 not_started |
| POST `/payments/yookassa/notify` | JSON `object.id`，无 Token；test flag | HTTP 200 ok / 400 / 404 / 503；第三方验证后更新台账 |
| GET `/orders/admin/payment-page` | `page=1,limit=20,filter=all,search=""`；管理员 | `data:{list,total,totalPage,currPage}`，整单分组分页，list为明细带 paymentStatus/paymentAmount/paymentTracked |
| POST `/orders/admin/transition` | JSON `orderid,action`（accept/prepare/dispatch/complete/cancel） | `R` 带 `orderId,status,items`；整组事务 |
| GET `/site-media/manifest` | 无 Token | `data.slots[]` key/title/titleRu/note/imageUrl/defaultUrl/custom/updatedAt |
| POST `/site-media/admin/upload` | multipart `slot,file`，管理员 | `url`，媒体文件保存 |
| POST `/site-media/admin/dish-upload` | multipart `id,file`，管理员 | `url`，保存图及菜品引用 |
| GET `/site-media/image/{slot}`、`/dish/{id}` | 路径变量；公开 | 图片流/404，不是 R |

### 5.2 全量静态接口索引

#### `AddressController.java`（12 条）

文件：`src/main/java/com/controller/AddressController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 61 | 不限（未声明） | `/address/page` | Token | `page(@RequestParam Map<String, Object> params, AddressEntity address)` | `R`；`data；data 来源表达式：page` |
| 69 | 不限（未声明） | `/address/list` | Token | `list(@RequestParam Map<String, Object> params, AddressEntity address)` | `R`；`data；data 来源表达式：page` |
| 77 | 不限（未声明） | `/address/lists` | Token | `lists(AddressEntity address)` | `R`；`data；data 来源表达式：addressService.selectList(new EntityWrapper<AddressEntity>(` |
| 83 | 不限（未声明） | `/address/query` | Token | `query(AddressEntity address)` | `R`；`data；data 来源表达式：addressService.selectOne(new EntityWrapper<AddressEntity>().eq("id", address.getId(` |
| 89 | 不限（未声明） | `/address/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`code/msg；详见方法` |
| 95 | 不限（未声明） | `/address/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`code/msg；详见方法` |
| 98 | 不限（未声明） | `/address/save` | Token | `save(@RequestBody AddressEntity address)` | `R`；`code/msg；详见方法` |
| 101 | 不限（未声明） | `/address/add` | Token | `add(@RequestBody AddressEntity address)` | `R`；`data；data 来源表达式：address` |
| 115 | 不限（未声明） | `/address/update` | Token | `update(@RequestBody AddressEntity changes)` | `R`；`code/msg；详见方法` |
| 131 | 不限（未声明） | `/address/default` | Token | `defaultAddress(无显式业务参数)` | `R`；`data；data 来源表达式：address` |
| 139 | 不限（未声明） | `/address/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 146 | 不限（未声明） | `/address/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String column, @PathVariable("type") String type, @RequestParam Map<String, Object> params)` | `R`；`count` |

#### `AdminPaymentOrdersController.java`（1 条）

文件：`src/main/java/com/controller/AdminPaymentOrdersController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 27 | GET | `/orders/admin/payment-page` | Token | `page(@RequestParam(value="page",defaultValue="1") int page, @RequestParam(value="limit",defaultValue="20") int limit, @RequestParam(value="filter",defaultValue="all") String filter, @RequestParam(value="search",defaultValue="") String search)` | `R`；`data；data 来源表达式：data` |

#### `CartController.java`（11 条）

文件：`src/main/java/com/controller/CartController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/cart/page` | Token | `page(@RequestParam Map<String, Object> params,CartEntity cart)` | `R`；`data；data 来源表达式：page` |
| 73 | 不限（未声明） | `/cart/list` | Token | `list(@RequestParam Map<String, Object> params,CartEntity cart)` | `R`；`data；data 来源表达式：page` |
| 84 | 不限（未声明） | `/cart/lists` | Token | `list(CartEntity cart)` | `R`；`data；data 来源表达式：cartService.selectListView(ew` |
| 94 | 不限（未声明） | `/cart/query` | Token | `query(CartEntity cart)` | `R`；`data；data 来源表达式：cartView` |
| 105 | 不限（未声明） | `/cart/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：cart` |
| 114 | 不限（未声明） | `/cart/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：cart` |
| 126 | 不限（未声明） | `/cart/save` | Token | `save(@RequestBody CartEntity cart)` | `R`；`code/msg；详见方法` |
| 139 | 不限（未声明） | `/cart/add` | Token | `add(@RequestBody CartEntity cart)` | `R`；`code/msg；详见方法` |
| 151 | 不限（未声明） | `/cart/update` | Token | `update(@RequestBody CartEntity cart)` | `R`；`code/msg；详见方法` |
| 162 | 不限（未声明） | `/cart/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 171 | 不限（未声明） | `/cart/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `ChatController.java`（11 条）

文件：`src/main/java/com/controller/ChatController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/chat/page` | Token | `page(@RequestParam Map<String, Object> params,ChatEntity chat)` | `R`；`data；data 来源表达式：page` |
| 73 | 不限（未声明） | `/chat/list` | Token | `list(@RequestParam Map<String, Object> params,ChatEntity chat)` | `R`；`data；data 来源表达式：page` |
| 88 | 不限（未声明） | `/chat/lists` | Token | `list(ChatEntity chat)` | `R`；`data；data 来源表达式：chatService.selectListView(ew` |
| 98 | 不限（未声明） | `/chat/query` | Token | `query(ChatEntity chat)` | `R`；`data；data 来源表达式：chatView` |
| 109 | 不限（未声明） | `/chat/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：chat` |
| 118 | 不限（未声明） | `/chat/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：chat` |
| 130 | 不限（未声明） | `/chat/save` | Token | `save(@RequestBody ChatEntity chat)` | `R`；`code/msg；详见方法` |
| 151 | 不限（未声明） | `/chat/add` | Token | `add(@RequestBody ChatEntity chat)` | `R`；`code/msg；详见方法` |
| 173 | 不限（未声明） | `/chat/update` | Token | `update(@RequestBody ChatEntity chat)` | `R`；`code/msg；详见方法` |
| 184 | 不限（未声明） | `/chat/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 193 | 不限（未声明） | `/chat/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `CheckoutController.java`（1 条）

文件：`src/main/java/com/controller/CheckoutController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 18 | POST | `/checkout/submit` | Token | `submit(@RequestBody CheckoutRequest payload)` | `R`；`data；data 来源表达式：checkoutService.createCheckout(payload, (Long) uid` |

#### `CommonController.java`（9 条）

文件：`src/main/java/com/controller/CommonController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 54 | 不限（未声明） | `/location` | Token | `location(String lng,String lat)` | `R`；`data；data 来源表达式：map` |
| 73 | 不限（未声明） | `/matchFace` | Token | `matchFace(String face1, String face2)` | `R`；`data；data 来源表达式：com.alibaba.fastjson.JSONObject.parse(res.get("result").toString(` |
| 115 | 不限（未声明） | `/option/{tableName}/{columnName}` | 公开注解 | `getOption(@PathVariable("tableName") String tableName, @PathVariable("columnName") String columnName,String level,String parent)` | `R`；`data；data 来源表达式：data` |
| 137 | 不限（未声明） | `/follow/{tableName}/{columnName}` | 公开注解 | `getFollowByOption(@PathVariable("tableName") String tableName, @PathVariable("columnName") String columnName, @RequestParam String columnValue)` | `R`；`data；data 来源表达式：result` |
| 154 | 不限（未声明） | `/sh/{tableName}` | Token | `sh(@PathVariable("tableName") String tableName, @RequestBody Map<String, Object> map)` | `R`；`code/msg；详见方法` |
| 169 | 不限（未声明） | `/remind/{tableName}/{columnName}/{type}` | 公开注解 | `remindCount(@PathVariable("tableName") String tableName, @PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |
| 205 | 不限（未声明） | `/cal/{tableName}/{columnName}` | 公开注解 | `cal(@PathVariable("tableName") String tableName, @PathVariable("columnName") String columnName)` | `R`；`data；data 来源表达式：result` |
| 218 | 不限（未声明） | `/group/{tableName}/{columnName}` | 公开注解 | `group(@PathVariable("tableName") String tableName, @PathVariable("columnName") String columnName)` | `R`；`data；data 来源表达式：result` |
| 231 | 不限（未声明） | `/value/{tableName}/{xColumnName}/{yColumnName}` | 公开注解 | `value(@PathVariable("tableName") String tableName, @PathVariable("yColumnName") String yColumnName, @PathVariable("xColumnName") String xColumnName)` | `R`；`data；data 来源表达式：result` |

#### `ConfigController.java`（8 条）

文件：`src/main/java/com/controller/ConfigController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 37 | 不限（未声明） | `/config/page` | Token | `page(@RequestParam Map<String, Object> params,ConfigEntity config)` | `R`；`data；data 来源表达式：page` |
| 48 | 不限（未声明） | `/config/list` | 公开注解 | `list(@RequestParam Map<String, Object> params,ConfigEntity config)` | `R`；`data；data 来源表达式：page` |
| 58 | 不限（未声明） | `/config/info/{id}` | Token | `info(@PathVariable("id") String id)` | `R`；`data；data 来源表达式：config` |
| 68 | 不限（未声明） | `/config/detail/{id}` | 公开注解 | `detail(@PathVariable("id") String id)` | `R`；`data；data 来源表达式：config` |
| 77 | 不限（未声明） | `/config/info` | Token | `infoByName(@RequestParam String name)` | `R`；`data；data 来源表达式：config` |
| 86 | POST | `/config/save` | Token | `save(@RequestBody ConfigEntity config)` | `R`；`code/msg；详见方法` |
| 96 | 不限（未声明） | `/config/update` | Token | `update(@RequestBody ConfigEntity config)` | `R`；`code/msg；详见方法` |
| 106 | 不限（未声明） | `/config/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |

#### `DiscussmendianxinxiController.java`（11 条）

文件：`src/main/java/com/controller/DiscussmendianxinxiController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/discussmendianxinxi/page` | Token | `page(@RequestParam Map<String, Object> params,DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`data；data 来源表达式：page` |
| 71 | 不限（未声明） | `/discussmendianxinxi/list` | 公开注解 | `list(@RequestParam Map<String, Object> params,DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`data；data 来源表达式：page` |
| 82 | 不限（未声明） | `/discussmendianxinxi/lists` | Token | `list(DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`data；data 来源表达式：discussmendianxinxiService.selectListView(ew` |
| 92 | 不限（未声明） | `/discussmendianxinxi/query` | Token | `query(DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`data；data 来源表达式：discussmendianxinxiView` |
| 103 | 不限（未声明） | `/discussmendianxinxi/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：discussmendianxinxi` |
| 112 | 不限（未声明） | `/discussmendianxinxi/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：discussmendianxinxi` |
| 124 | 不限（未声明） | `/discussmendianxinxi/save` | Token | `save(@RequestBody DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`code/msg；详见方法` |
| 136 | 不限（未声明） | `/discussmendianxinxi/add` | Token | `add(@RequestBody DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`code/msg；详见方法` |
| 148 | 不限（未声明） | `/discussmendianxinxi/update` | Token | `update(@RequestBody DiscussmendianxinxiEntity discussmendianxinxi)` | `R`；`code/msg；详见方法` |
| 159 | 不限（未声明） | `/discussmendianxinxi/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 168 | 不限（未声明） | `/discussmendianxinxi/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `DiscussxiaochixinxiController.java`（11 条）

文件：`src/main/java/com/controller/DiscussxiaochixinxiController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/discussxiaochixinxi/page` | Token | `page(@RequestParam Map<String, Object> params,DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`data；data 来源表达式：page` |
| 71 | 不限（未声明） | `/discussxiaochixinxi/list` | 公开注解 | `list(@RequestParam Map<String, Object> params,DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`data；data 来源表达式：page` |
| 82 | 不限（未声明） | `/discussxiaochixinxi/lists` | Token | `list(DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`data；data 来源表达式：discussxiaochixinxiService.selectListView(ew` |
| 92 | 不限（未声明） | `/discussxiaochixinxi/query` | Token | `query(DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`data；data 来源表达式：discussxiaochixinxiView` |
| 103 | 不限（未声明） | `/discussxiaochixinxi/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：discussxiaochixinxi` |
| 112 | 不限（未声明） | `/discussxiaochixinxi/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：discussxiaochixinxi` |
| 124 | 不限（未声明） | `/discussxiaochixinxi/save` | Token | `save(@RequestBody DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`code/msg；详见方法` |
| 136 | 不限（未声明） | `/discussxiaochixinxi/add` | Token | `add(@RequestBody DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`code/msg；详见方法` |
| 148 | 不限（未声明） | `/discussxiaochixinxi/update` | Token | `update(@RequestBody DiscussxiaochixinxiEntity discussxiaochixinxi)` | `R`；`code/msg；详见方法` |
| 159 | 不限（未声明） | `/discussxiaochixinxi/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 168 | 不限（未声明） | `/discussxiaochixinxi/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `FileController.java`（2 条）

文件：`src/main/java/com/controller/FileController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 38 | 不限（未声明） | `/file/upload` | Token | `upload(@RequestParam("file") MultipartFile file, String type)` | `R`；`file` |
| 65 | 不限（未声明） | `/file/download` | 公开注解 | `download(@RequestParam String fileName)` | `void`；`void` |

#### `MendianxinxiController.java`（12 条）

文件：`src/main/java/com/controller/MendianxinxiController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/mendianxinxi/page` | Token | `page(@RequestParam Map<String, Object> params,MendianxinxiEntity mendianxinxi)` | `R`；`data；data 来源表达式：page` |
| 71 | 不限（未声明） | `/mendianxinxi/list` | 公开注解 | `list(@RequestParam Map<String, Object> params,MendianxinxiEntity mendianxinxi)` | `R`；`data；data 来源表达式：page` |
| 82 | 不限（未声明） | `/mendianxinxi/lists` | Token | `list(MendianxinxiEntity mendianxinxi)` | `R`；`data；data 来源表达式：mendianxinxiService.selectListView(ew` |
| 92 | 不限（未声明） | `/mendianxinxi/query` | Token | `query(MendianxinxiEntity mendianxinxi)` | `R`；`data；data 来源表达式：mendianxinxiView` |
| 103 | 不限（未声明） | `/mendianxinxi/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：mendianxinxi` |
| 112 | 不限（未声明） | `/mendianxinxi/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：mendianxinxi` |
| 123 | 不限（未声明） | `/mendianxinxi/thumbsup/{id}` | Token | `vote(@PathVariable("id") String id,String type)` | `R`；`code/msg；详见方法` |
| 138 | 不限（未声明） | `/mendianxinxi/save` | Token | `save(@RequestBody MendianxinxiEntity mendianxinxi)` | `R`；`code/msg；详见方法` |
| 151 | 不限（未声明） | `/mendianxinxi/add` | 公开注解 | `add(@RequestBody MendianxinxiEntity mendianxinxi)` | `R`；`code/msg；详见方法` |
| 163 | 不限（未声明） | `/mendianxinxi/update` | Token | `update(@RequestBody MendianxinxiEntity mendianxinxi)` | `R`；`code/msg；详见方法` |
| 174 | 不限（未声明） | `/mendianxinxi/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 183 | 不限（未声明） | `/mendianxinxi/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `OrdersController.java`（12 条）

文件：`src/main/java/com/controller/OrdersController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 81 | POST | `/orders/admin/transition` | Token | `adminTransition(@RequestBody Map<String, String> body)` | `R`；`code/msg；详见方法` |
| 137 | 不限（未声明） | `/orders/page` | Token | `page(@RequestParam Map<String, Object> params,OrdersEntity orders)` | `R`；`data；data 来源表达式：page` |
| 153 | 不限（未声明） | `/orders/list` | Token | `list(@RequestParam Map<String, Object> params,OrdersEntity orders)` | `R`；`data；data 来源表达式：page` |
| 165 | 不限（未声明） | `/orders/lists` | Token | `list(OrdersEntity orders)` | `R`；`data；data 来源表达式：ordersService.selectListView(ew` |
| 176 | 不限（未声明） | `/orders/query` | Token | `query(OrdersEntity orders)` | `R`；`data；data 来源表达式：ordersView` |
| 188 | 不限（未声明） | `/orders/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：orders` |
| 198 | 不限（未声明） | `/orders/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：orders` |
| 211 | 不限（未声明） | `/orders/save` | Token | `save(@RequestBody OrdersEntity orders)` | `R`；`code/msg；详见方法` |
| 224 | 不限（未声明） | `/orders/add` | Token | `add(@RequestBody OrdersEntity orders)` | `R`；`code/msg；详见方法` |
| 238 | 不限（未声明） | `/orders/update` | Token | `update(@RequestBody OrdersEntity orders)` | `R`；`code/msg；详见方法` |
| 264 | 不限（未声明） | `/orders/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 274 | 不限（未声明） | `/orders/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `PhoneOtpTestController.java`（2 条）

文件：`src/main/java/com/controller/PhoneOtpTestController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 32 | POST | `/phone-test/send` | 公开注解 | `send(@RequestBody Map<String,String> input)` | `R`；`challengeId / expiresIn / resendAfter / testCode` |
| 42 | POST | `/phone-test/verify` | 公开注解 | `verify(@RequestBody Map<String,String> input)` | `R`；`account / expiresAt / token / userid` |

#### `SiteMediaController.java`（9 条）

文件：`src/main/java/com/controller/SiteMediaController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 101 | GET | `/site-media/manifest` | 公开注解 | `manifest(无显式业务参数)` | `R`；`data；data 来源表达式：data` |
| 135 | GET | `/site-media/image/{slot}` | 公开注解 | `siteImage(@PathVariable("slot") String slot)` | `void`；`void` |
| 156 | GET | `/site-media/dish/{id}` | 公开注解 | `dishImage(@PathVariable("id") Long id)` | `void`；`void` |
| 184 | GET | `/site-media/admin/status` | Token | `status(无显式业务参数)` | `R`；`code/msg；详见方法` |
| 251 | POST | `/site-media/admin/upload` | Token | `upload(@RequestParam("slot") String slot, @RequestParam("file") MultipartFile file)` | `R`；`url` |
| 262 | POST | `/site-media/admin/reset` | Token | `reset(@RequestParam("slot") String slot)` | `R`；`code/msg；详见方法` |
| 310 | GET | `/site-media/admin/dishes` | Token | `dishes(无显式业务参数)` | `R`；`data；data 来源表达式：result` |
| 333 | POST | `/site-media/admin/dish-upload` | Token | `dishUpload(@RequestParam("id") Long id, @RequestParam("file") MultipartFile file)` | `R`；`url` |
| 357 | POST | `/site-media/admin/dish-reset` | Token | `dishReset(@RequestParam("id") Long id)` | `R`；`code/msg；详见方法` |

#### `StoreupController.java`（11 条）

文件：`src/main/java/com/controller/StoreupController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/storeup/page` | Token | `page(@RequestParam Map<String, Object> params,StoreupEntity storeup)` | `R`；`data；data 来源表达式：page` |
| 73 | 不限（未声明） | `/storeup/list` | Token | `list(@RequestParam Map<String, Object> params,StoreupEntity storeup)` | `R`；`data；data 来源表达式：page` |
| 88 | 不限（未声明） | `/storeup/lists` | Token | `list(StoreupEntity storeup)` | `R`；`data；data 来源表达式：storeupService.selectListView(ew` |
| 98 | 不限（未声明） | `/storeup/query` | Token | `query(StoreupEntity storeup)` | `R`；`data；data 来源表达式：storeupView` |
| 109 | 不限（未声明） | `/storeup/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：storeup` |
| 118 | 不限（未声明） | `/storeup/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：storeup` |
| 130 | 不限（未声明） | `/storeup/save` | Token | `save(@RequestBody StoreupEntity storeup)` | `R`；`code/msg；详见方法` |
| 143 | 不限（未声明） | `/storeup/add` | Token | `add(@RequestBody StoreupEntity storeup)` | `R`；`code/msg；详见方法` |
| 156 | 不限（未声明） | `/storeup/update` | Token | `update(@RequestBody StoreupEntity storeup)` | `R`；`code/msg；详见方法` |
| 167 | 不限（未声明） | `/storeup/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 176 | 不限（未声明） | `/storeup/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `UserController.java`（12 条）

文件：`src/main/java/com/controller/UserController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 52 | POST | `/users/login` | 公开注解 | `login(String username, String password)` | `R`；`token` |
| 73 | POST | `/users/register` | 公开注解 | `register(@RequestBody UserEntity user)` | `R`；`code/msg；详见方法` |
| 78 | GET/POST | `/users/logout` | Token | `logout(无显式业务参数)` | `R`；`code/msg；详见方法` |
| 89 | 不限（未声明） | `/users/resetPass` | Token | `resetPass(无显式业务参数)` | `R`；`code/msg；详见方法` |
| 94 | POST | `/users/changePassword` | Token | `changePassword(@RequestBody Map<String, String> data)` | `R`；`code/msg；详见方法` |
| 112 | 不限（未声明） | `/users/page` | Token | `page(@RequestParam Map<String, Object> params,UserEntity user)` | `R`；`data；data 来源表达式：page` |
| 122 | 不限（未声明） | `/users/list` | Token | `list(UserEntity user)` | `R`；`data；data 来源表达式：userService.selectListView(ew` |
| 132 | 不限（未声明） | `/users/info/{id}` | Token | `info(@PathVariable("id") String id)` | `R`；`data；data 来源表达式：user` |
| 141 | 不限（未声明） | `/users/session` | Token | `getCurrUser(无显式业务参数)` | `R`；`data；data 来源表达式：user` |
| 151 | POST | `/users/save` | Token | `save(@RequestBody UserEntity user)` | `R`；`code/msg；详见方法` |
| 166 | 不限（未声明） | `/users/update` | Token | `update(@RequestBody UserEntity user)` | `R`；`code/msg；详见方法` |
| 186 | 不限（未声明） | `/users/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |

#### `XiaochileixingController.java`（11 条）

文件：`src/main/java/com/controller/XiaochileixingController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/xiaochileixing/page` | Token | `page(@RequestParam Map<String, Object> params,XiaochileixingEntity xiaochileixing)` | `R`；`data；data 来源表达式：page` |
| 70 | 不限（未声明） | `/xiaochileixing/list` | Token | `list(@RequestParam Map<String, Object> params,XiaochileixingEntity xiaochileixing)` | `R`；`data；data 来源表达式：page` |
| 81 | 不限（未声明） | `/xiaochileixing/lists` | Token | `list(XiaochileixingEntity xiaochileixing)` | `R`；`data；data 来源表达式：xiaochileixingService.selectListView(ew` |
| 91 | 不限（未声明） | `/xiaochileixing/query` | Token | `query(XiaochileixingEntity xiaochileixing)` | `R`；`data；data 来源表达式：xiaochileixingView` |
| 102 | 不限（未声明） | `/xiaochileixing/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：xiaochileixing` |
| 111 | 不限（未声明） | `/xiaochileixing/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：xiaochileixing` |
| 123 | 不限（未声明） | `/xiaochileixing/save` | Token | `save(@RequestBody XiaochileixingEntity xiaochileixing)` | `R`；`code/msg；详见方法` |
| 135 | 不限（未声明） | `/xiaochileixing/add` | Token | `add(@RequestBody XiaochileixingEntity xiaochileixing)` | `R`；`code/msg；详见方法` |
| 147 | 不限（未声明） | `/xiaochileixing/update` | Token | `update(@RequestBody XiaochileixingEntity xiaochileixing)` | `R`；`code/msg；详见方法` |
| 158 | 不限（未声明） | `/xiaochileixing/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 167 | 不限（未声明） | `/xiaochileixing/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `XiaochixinxiController.java`（13 条）

文件：`src/main/java/com/controller/XiaochixinxiController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/xiaochixinxi/page` | Token | `page(@RequestParam Map<String, Object> params,XiaochixinxiEntity xiaochixinxi)` | `R`；`data；data 来源表达式：page` |
| 71 | 不限（未声明） | `/xiaochixinxi/list` | 公开注解 | `list(@RequestParam Map<String, Object> params,XiaochixinxiEntity xiaochixinxi)` | `R`；`data；data 来源表达式：page` |
| 82 | 不限（未声明） | `/xiaochixinxi/lists` | Token | `list(XiaochixinxiEntity xiaochixinxi)` | `R`；`data；data 来源表达式：xiaochixinxiService.selectListView(ew` |
| 92 | 不限（未声明） | `/xiaochixinxi/query` | Token | `query(XiaochixinxiEntity xiaochixinxi)` | `R`；`data；data 来源表达式：xiaochixinxiView` |
| 103 | 不限（未声明） | `/xiaochixinxi/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：xiaochixinxi` |
| 115 | 不限（未声明） | `/xiaochixinxi/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：xiaochixinxi` |
| 129 | 不限（未声明） | `/xiaochixinxi/thumbsup/{id}` | Token | `vote(@PathVariable("id") String id,String type)` | `R`；`code/msg；详见方法` |
| 144 | 不限（未声明） | `/xiaochixinxi/save` | Token | `save(@RequestBody XiaochixinxiEntity xiaochixinxi)` | `R`；`code/msg；详见方法` |
| 157 | 不限（未声明） | `/xiaochixinxi/add` | 公开注解 | `add(@RequestBody XiaochixinxiEntity xiaochixinxi)` | `R`；`code/msg；详见方法` |
| 169 | 不限（未声明） | `/xiaochixinxi/update` | Token | `update(@RequestBody XiaochixinxiEntity xiaochixinxi)` | `R`；`code/msg；详见方法` |
| 180 | 不限（未声明） | `/xiaochixinxi/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 189 | 不限（未声明） | `/xiaochixinxi/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |
| 234 | 不限（未声明） | `/xiaochixinxi/autoSort` | 公开注解 | `autoSort(@RequestParam Map<String, Object> params,XiaochixinxiEntity xiaochixinxi,String pre)` | `R`；`data；data 来源表达式：page` |

#### `YonghuController.java`（17 条）

文件：`src/main/java/com/controller/YonghuController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 65 | POST | `/yonghu/login` | 公开注解 | `login(String username, String password)` | `R`；`token` |
| 88 | POST | `/yonghu/register` | 公开注解 | `register(@RequestBody YonghuEntity input)` | `R`；`code/msg；详见方法` |
| 119 | GET/POST | `/yonghu/logout` | Token | `logout(无显式业务参数)` | `R`；`code/msg；详见方法` |
| 130 | 不限（未声明） | `/yonghu/session` | Token | `getCurrUser(无显式业务参数)` | `R`；`data；data 来源表达式：user` |
| 140 | 不限（未声明） | `/yonghu/resetPass` | Token | `resetPass(无显式业务参数)` | `R`；`code/msg；详见方法` |
| 146 | POST | `/yonghu/changePassword` | Token | `changePassword(@RequestBody Map<String, String> data)` | `R`；`code/msg；详见方法` |
| 167 | 不限（未声明） | `/yonghu/page` | Token | `page(@RequestParam Map<String, Object> params,YonghuEntity yonghu)` | `R`；`data；data 来源表达式：page` |
| 180 | 不限（未声明） | `/yonghu/list` | Token | `list(@RequestParam Map<String, Object> params,YonghuEntity yonghu)` | `R`；`data；data 来源表达式：page` |
| 191 | 不限（未声明） | `/yonghu/lists` | Token | `list(YonghuEntity yonghu)` | `R`；`data；data 来源表达式：yonghuService.selectListView(ew` |
| 201 | 不限（未声明） | `/yonghu/query` | Token | `query(YonghuEntity yonghu)` | `R`；`data；data 来源表达式：yonghuView` |
| 212 | 不限（未声明） | `/yonghu/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：yonghu` |
| 222 | 不限（未声明） | `/yonghu/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：yonghu` |
| 241 | 不限（未声明） | `/yonghu/save` | Token | `save(@RequestBody YonghuEntity yonghu)` | `R`；`code/msg；详见方法` |
| 260 | 不限（未声明） | `/yonghu/add` | Token | `add(@RequestBody YonghuEntity yonghu)` | `R`；`code/msg；详见方法` |
| 279 | 不限（未声明） | `/yonghu/update` | Token | `update(@RequestBody YonghuEntity yonghu)` | `R`；`code/msg；详见方法` |
| 312 | 不限（未声明） | `/yonghu/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 321 | 不限（未声明） | `/yonghu/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

#### `YooKassaTestController.java`（3 条）

文件：`src/main/java/com/controller/YooKassaTestController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 131 | POST | `/payments/yookassa/create` | Token | `create(@RequestBody Map<String,String> input)` | `R`；`data；data 来源表达式：Collections.singletonMap("status","succeeded"` |
| 199 | GET | `/payments/yookassa/status` | Token | `status(@RequestParam("orderId") String orderId)` | `R`；`data；data 来源表达式：Collections.singletonMap("status","not_started"` |
| 221 | POST | `/payments/yookassa/notify` | 公开注解 | `notify(@RequestBody String body)` | `ResponseEntity<String>`；`ResponseEntity<String>` |

#### `YuyuexinxiController.java`（11 条）

文件：`src/main/java/com/controller/YuyuexinxiController.java`。

| 行 | HTTP 方法 | 路径 | 注解层鉴权 | 方法 / 参数（Java） | 返回（静态） |
|---:|---|---|---|---|---|
| 57 | 不限（未声明） | `/yuyuexinxi/page` | Token | `page(@RequestParam Map<String, Object> params,YuyuexinxiEntity yuyuexinxi)` | `R`；`data；data 来源表达式：page` |
| 74 | 不限（未声明） | `/yuyuexinxi/list` | Token | `list(@RequestParam Map<String, Object> params,YuyuexinxiEntity yuyuexinxi)` | `R`；`data；data 来源表达式：page` |
| 85 | 不限（未声明） | `/yuyuexinxi/lists` | Token | `list(YuyuexinxiEntity yuyuexinxi)` | `R`；`data；data 来源表达式：yuyuexinxiService.selectListView(ew` |
| 95 | 不限（未声明） | `/yuyuexinxi/query` | Token | `query(YuyuexinxiEntity yuyuexinxi)` | `R`；`data；data 来源表达式：yuyuexinxiView` |
| 106 | 不限（未声明） | `/yuyuexinxi/info/{id}` | Token | `info(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：yuyuexinxi` |
| 115 | 不限（未声明） | `/yuyuexinxi/detail/{id}` | Token | `detail(@PathVariable("id") Long id)` | `R`；`data；data 来源表达式：yuyuexinxi` |
| 127 | 不限（未声明） | `/yuyuexinxi/save` | Token | `save(@RequestBody YuyuexinxiEntity yuyuexinxi)` | `R`；`code/msg；详见方法` |
| 139 | 不限（未声明） | `/yuyuexinxi/add` | Token | `add(@RequestBody YuyuexinxiEntity yuyuexinxi)` | `R`；`code/msg；详见方法` |
| 151 | 不限（未声明） | `/yuyuexinxi/update` | Token | `update(@RequestBody YuyuexinxiEntity yuyuexinxi)` | `R`；`code/msg；详见方法` |
| 162 | 不限（未声明） | `/yuyuexinxi/delete` | Token | `delete(@RequestBody Long[] ids)` | `R`；`code/msg；详见方法` |
| 171 | 不限（未声明） | `/yuyuexinxi/remind/{columnName}/{type}` | Token | `remindCount(@PathVariable("columnName") String columnName, @PathVariable("type") String type,@RequestParam Map<String, Object> map)` | `R`；`count` |

## 6. 第三方服务、耦合及演进建议

- ЮKassa 测试：`YooKassaTestController` 使用 `HttpURLConnection`、Basic 凭据、JSON、10/15秒超时；API 固定 `https://api.yookassa.ru/v3/payments`，仅 test override，回跳拼固定 context；支付审核详见 BUG-017。真实 API、配送、ККТ、通知均待设计。
- Baidu API：`CommonController.location/matchFace`、`utils/BaiduUtil`、`config` 表；旧模板功能，实际使用情况未知，不得作为俄罗斯配送地图接入。评估个人数据、密钥、弃用路径。
- 旧 CRUD 为实体直传、通用表名/字段、状态中文字符串及地址快照；模块强耦合；`orders` 以每道菜行模拟整单，缺订单 header、独立支付事件和审计。拆分 DTO、领域服务、RBAC、状态机、数据库迁移及测试，保留历史接口兼容直至迁移完成。
- `Query/MPUtil` 动态排序、范围筛选；`CommonDao.xml` `${table}/${column}`，须严格白名单或移除公共路由。`PageUtils` 空构造器疑似未复制分页属性；详见 BUGS。
- 前端旧/新 JSP、不同 token storage、重复图片上传和历史 CSS 会造成入口不一致，统一配置和静态版本；客户端 API 调用错误、跨 context、长 ID JavaScript 精度等需回归。不可用物理删文件代替后端停用。
- 建议上线时默认拒绝：公开首页/静态资源、经过 DTO 审核的菜品读、品牌图片；后台通过受限网络和服务器端鉴权；所有测试、旧交易、通用查询、旧上传写入路由按阶段关闭。页面路由、Nginx 与后端共三层验收。未实施。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
