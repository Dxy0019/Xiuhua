# 餐厅官网改版 · V1（视觉改版）

这是从你提供的 `jspmh50w9` JSP/Java/MySQL 系统修改的前端第一版。**后端、门店数据表和后台管理保留原样**。

## 最简单的预览（不需要 Docker）

打开 `src/main/webapp/front/preview.html`。它展示完整的首页设计、手机适配与轻量动画，但菜单使用演示数据，购物车不能提交。

## Windows / macOS 本地运行

1. 先启动 Docker Desktop，等 Docker Engine 运行。
2. 用 VS Code 打开这个 `jspmh50w9` 文件夹，在 Terminal 中执行：

   ```bash
   docker compose up -d --build
   docker compose ps
   ```

3. 在浏览器访问：`http://localhost:18080/jspmh50w9/front/index.jsp`
4. 后台：`http://localhost:18080/jspmh50w9/jsp/login.jsp`

Docker 端口默认仅绑定 `127.0.0.1:18080`。如果之前有数据库 volume，Compose **不会重新导入** SQL（这是正常的，也能保护已有数据）。

### 关机后再次运行

```bash
docker compose up -d
```

关闭容器：`docker compose down`（不要随便加 `-v`，那会删除数据库 volume）。

## 本次改了什么

- `src/main/webapp/front/index.jsp`：新的完整单页官网，去除 iframe 框架，门店信息不在前台展示。
- `src/main/webapp/front/index.legacy.jsp`：原版入口页备份。
- `src/main/webapp/front/preview.html`：可双击打开的离线视觉预览。
- `src/main/webapp/front/assets/site.css`：全新排版、配色、响应式与轻动画。
- `src/main/webapp/front/assets/site.js`：菜品从 `/xiaochixinxi/list` 实时读取，分类筛选和购物车入口。
- `src/main/webapp/front/assets/brand-config.js`：品牌名称、英文副标题、价格币种。
- `src/main/webapp/front/js/config.js`：仅隐藏旧前台导航中的门店入口；不动后台菜单。

### 图片与价格

目前图片全部来自你原项目的 `/upload/`，与包子主题参考图并不匹配。**请用你餐厅的正式照片替换**，不要直接把这些旧示例图发布到俄罗斯官网。

数据库中仍是 2021 年演示数据、演示菜品和人民币价格。`brand-config.js` 默认 `currency: 'RMB'`；**必须先将数据库中的菜品价格更新为真实卢布价格，再改为 `RUB`**，否则只换货币符号会造成错误定价。

旧数据库里某些图片 URL 写死为 `http://localhost:8080/...`，新首页已兼容；旧详情页和后台若图片打不开，后续需要一起修复数据里的 URL。

### 本阶段功能边界

首页菜品从原 API 读取，加入购物车调用原 `/cart/list` 与 `/cart/save` 接口；用户需要先登录。购物车、订单、用户登录和管理后台仍然是原版页面，尚未完成全站统一风格改造，亦未通过完整端到端验证。

**不要直接上线公网**：原系统的 MySQL 5.7、Java 8 和旧版框架存在过时依赖，部分密码明文存储，且有不安全的密码重置接口。正式上线前必须先修复身份认证、支付、订单价格校验、隐私与部署安全。

### 关于“隐藏门店”

除新首页外，还移除了旧版前台首页的门店板块、旧版前台导航的门店入口、旧版菜品列表的门店筛选和菜品详情中的门店名称。`mendianxinxi`、`yuyuexinxi` 等数据库表、Java Controller 和管理后台没有删除。
