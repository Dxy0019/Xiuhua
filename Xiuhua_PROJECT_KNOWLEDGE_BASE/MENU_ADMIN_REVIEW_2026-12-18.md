# 菜单与后台接口梳理（2026-12-18）

范围：完整业务系统的菜单、菜品分类及相关页面；浏览版 public 未改动。检查基于代码和隔离 Docker 测试数据，不代表整个后台或线上已全面验收。

## 调用关系

- 新顾客首页 `front/index.jsp` 转发至 `front/showcase-business.html`，其 `assets/showcase-business.js` 读取 `xiaochixinxi/list` 显示菜品，并连接商品详情、购物车等功能。
- 旧顾客入口 `front/index.legacy.jsp`、`front/preview.html` 及 `front/pages/xiaochixinxi/` 保留另一套页面；具体页面间关系及是否仍被其他入口引用，删除前需继续确认。
- 后台入口 `index.jsp`、`jsp/login.jsp` 及 `jsp/modules/xiaochixinxi/`，提供菜品列表、查看、新增/编辑、图表；`jsp/modules/xiaochileixing/` 对应分类管理。
- 菜品控制器 `XiaochixinxiController` 的 list/page/lists/query/info/detail、save/add/update/delete、thumbsup 等接口和分类控制器同名接口存在功能交叉。save/add 是分别实现的相似入口，暂保留兼容；尚未合并实现。
- 新增 `/menu/*` 与 `/menu-categories/*` 为原路径的兼容别名；旧路径仍可用。数据库、Java 类、前端调用未整体改名。

## 权限、校验和异常处理

- 菜品及分类的 save/add/update/delete 限管理员，匿名和普通顾客不可写；修复原菜品 add 允许匿名调用的问题。仅修复上述范围，不代表全站其他接口已安全。
- 新增菜品名称、编号、价格及分类名称的基本校验；缺失资源、无效删除列表、投票参数等返回明确错误，避免部分空指针。价格范围及字段长度需在产品规则确定后调整。
- 隔离环境验证：匿名调用写接口被拒、普通顾客写接口 403；管理员测试菜品增查改删成功；空字段、负价格、缺失记录被拒；新旧菜单列表可访问。未覆盖并发、数据库异常、所有边界情况。
- 既有上传接口及其他后台业务权限仍需单独审计；图像压缩、首页管理员编辑及删除确认尚未实现。现有接口返回的中文/俄文消息在自动化输出中出现乱码，需进一步确认响应编码及浏览器表现。

## 页面清单和重复候选（不删除）

以下只表示隔离测试时未经登录的 HTTP 状态；200 不等于浏览器功能正常，权限、脚本、具体数据和历史入口仍需逐一人工确认。404 指测试的指定 URL 不存在，不代表全站链接存在失效。

- `front/index.jsp`：200，新首页。`front/index.legacy.jsp`：200，旧首页。`front/preview.html`：200，预览页。这几个有顾客浏览功能重叠，待用户检查后决定。
- `front/pages/xiaochixinxi/` 下 list、detail、add、center、register：200。与新首页以及后台菜品管理可能重叠，需逐页确认功能和用户角色后决定；其 info、add-or-update、graph 路径测试为 404。
- `jsp/modules/xiaochixinxi/` 下 list、info、add-or-update、graph：200；其 detail、add、center、register 路径测试为 404。后台与旧顾客 add 可能涉及重复管理，但是否可使用、是否必须保留尚未验证。
- `front/pages/xiaochileixing/` 下 list、detail、add、center、register：200；其 info、add-or-update、graph 路径测试为 404。
- `jsp/modules/xiaochileixing/` 下 list、info、add-or-update、graph：200；其 detail、add、center、register 路径测试为 404。
- `index.jsp`、`jsp/login.jsp`、`front/pages/login/login.jsp` 均返回 200；其中后台与顾客登录的身份用途需区分，不能仅按外观认定重复。
- 以上 404 是为了对照同名页面测试而构造的 URL，并非确认项目实际链接指向这些地址。未遍历整个网站的所有页面。

## 下一步

1. 浏览器逐页登录并测试旧页面，列出截图、功能和实际跳转；由用户决定保留与移除，不直接删除。
2. 为首页增加管理员状态识别、编辑弹窗、确认删除以及服务端权限保护；普通顾客不显示管理控件。明确数据约束及删除对订单历史、购物车的影响。
3. 查清并复用原有图片压缩管线，完成上传验证、存储、压缩和异常回滚；现有上传逻辑不可直接视为安全。
4. 逐步迁移前端到语义化新路径，保留旧路径兼容并监控调用；类名、表名等单独制定迁移计划。
5. 继续审计后台其他接口的权限与异常；补充自动化回归测试和服务器测试环境验收。

## 2026-12-18 浏览器复核

在本机隔离容器、合成数据下检查，未操作正式站。服务器 GitHub Actions 上一版 b9d41a0 的 Deploy business staging 运行 50310161037 成功；这个结果证明自动发布脚本完成，不能代替所有服务器业务功能验收。

| 页面 | 实际观察 | 重叠和决策 |
|---|---|---|
| `front/index.jsp` | 菜单显示 64 项（含测试记录），点击菜品可打开详情弹窗，含加入购物车按钮；未完成购买全链路 | 新首页，和以下旧浏览页功能重叠 |
| `front/index.legacy.jsp` | 旧框架可显示导航，直接打开时内容区访问 `/front/null` 返回 404 | 用户检查后决定是否删除；404 原因待查 |
| `front/preview.html` | 显示六个演示菜品与购物车按钮 | 与新首页在展示功能上重叠，数据为演示，是否留作设计样板由用户决定 |
| `front/pages/xiaochixinxi/list.jsp` | 搜索框可见；检查时没有显示列表记录，原因未确定 | 与新首页浏览和搜索重叠，保留待确认 |
| `front/pages/xiaochixinxi/detail.jsp?id=9201` | 页面及购物按钮可见，但检查时菜品字段为空；原因待查 | 与新首页详情弹窗重叠，详情页有收藏、点赞、立即购买等额外按钮，未验证可用性 |
| `front/pages/xiaochixinxi/add.jsp` | 表单可见，含名称、类型、图片、价格、点赞和点击数字段；未提交 | 与后台编辑页存在录入重叠；近期权限修复限制非管理员写入 |
| `front/pages/xiaochileixing/list.jsp` | 分类搜索框可见，检查时未见记录，原因待查 | 与新首页分类筛选及后台分类管理部分重叠 |
| `jsp/modules/xiaochixinxi/list.jsp` | 管理员登录后能显示菜品列表以及查看、修改、删除按钮 | 当前后台管理入口，与旧顾客端添加页部分重叠，不建议先删除 |
| `jsp/modules/xiaochixinxi/add-or-update.jsp` | 从列表点击修改可打开表单，含名称、图片、价格、俄文等字段；未提交或上传 | 与旧顾客添加表单重叠 |
| `jsp/modules/xiaochileixing/list.jsp` | 管理员可打开分类列表和添加按钮，部分行在本次无障碍树内未显示文本 | 同顾客分类列表部分重叠；管理功能应保留 |
| `jsp/modules/xiaochileixing/add-or-update.jsp` | 从分类列表点添加可打开名称表单，未提交 | 管理功能，保留 |
| `jsp/modules/xiaochixinxi/graph.jsp` | 能进入页面，但只观察到标题，没有观察到图表，需继续查证 | 暂不判断重复或删除 |

上述是本轮浏览器检查过的页面，不表示菜单和后台全部页面及每个按钮均已完成测试。历史 HTTP 状态清单见上文。所有重复页面保留，等待用户确认。

## 登录方向和阻塞

管理员登录页移除身份单选和顾客登录提示，前端固定调用 `users/login`，账号密码登录通过本地测试。`yonghu` 账号注册和密码登录逻辑仍存在：当前 `PhoneOtpTestController` 和 `phone-test.jsp` 只是本机模拟验证码，受测试开关及本机地址限制，不发送真实短信，也不是线上服务。真实短信方案、账户与历史订单关联、限流、验证码安全、迁移策略确定并完成测试后再移除旧入口与接口；顾客数据和订单不得当作注册页面一起删除。

## 2026-12-18 用户确认的旧页面清理

用户确认保留新首页和后台菜品管理，并删除旧首页 `front/index.legacy.jsp`、旧预览 `front/preview.html`、旧顾客菜品列表/详情/添加页面 `front/pages/xiaochixinxi/{list,detail,add}.jsp` 及旧顾客分类列表 `front/pages/xiaochileixing/list.jsp`。这些是页面文件，不删除后台管理页面、菜品 API、顾客账户或订单数据。以上旧页面测试返回 404，历史文档中指向它们的说明仅作历史记录。

清理前发现订单确认、收藏、旧首页组件及旧导航存在直接或动态链接。订单返回菜单改到新首页；收藏及旧首页组件改用 `front/index.jsp?dish=<id>#menu`，新首页按编号打开对应菜品详情；旧导航与旧 site.js 的残留链接也改为新入口。其他历史文件与模板仍可能含未发现的动态依赖，后续应按功能继续回归。

本机隔离容器验证：应用构建成功；新首页、后台登录和后台菜品列表 HTTP 200，被删除的六个页面 HTTP 404；打开示例 `?dish=9201#menu` 能显示对应测试菜品详情；测试管理员在浏览器中登录并进入菜品管理。未验证所有旧功能、所有收藏类型及订单完整流程。

登录排查：隔离数据库的 `baseline_admin` 测试账号可通过接口及浏览器登录。用户报告此前不能登录，具体原因未知；`abo` 是用户原有账号，隔离数据库使用独立合成数据，不能凭测试环境推断其在其他环境的状态；未修改该账号或密码。上一版管理员登录修复的服务器 Actions 运行 50315999230 成功。

登录环境补充核对：本机 `http://localhost:18081` 是 Compose 项目 `C:\restaurant\xiuhua`，数据库中存在用户名 `abo`，登录页仍是旧版身份选择；`127.0.0.1:18094` 是 `Documents\Codex\xiuhua-menu-review\Xiuhua_Source_Clean` 的隔离副本和独立数据库，使用 `baseline_admin`，不含原环境账号。没有读取密码、迁移或修改原数据库；是否能够在 18081 使用原密码尚待用户复测。两套环境的代码和数据不能视作自动同步。
