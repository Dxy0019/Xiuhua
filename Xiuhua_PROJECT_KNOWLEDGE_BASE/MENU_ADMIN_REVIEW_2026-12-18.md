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
