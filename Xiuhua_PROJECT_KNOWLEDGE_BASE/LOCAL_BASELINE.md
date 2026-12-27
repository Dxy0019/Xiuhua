# 完整业务系统本地基线

## 2026-12-27 · 当前基线 local-20261227-v23

14:27:17（UTC+3）起，18096 使用 xiuhua_source_clean_v23 的 web 和 database。对应 GitHub 源码 [684a9ed](https://github.com/Dxy0019/Xiuhua/commit/684a9edd2bc6a4bfa9a09d53daf8fe32aed60344)。V21 已停机保留，旧实例不得同时占用 18096。见[本机启动](../Xiuhua_Source_Clean/docs/LOCAL_XIUHUA.md)及[六阶段整改、验证与复评](SIX_PHASE_2026-12-27.md)。其后章节是历史基线。

## 2026-12-27 · 18096 运行基线已更新

本机从 01:34 起运行 `xiuhua_source_clean_v21-web-1` 与 `xiuhua_source_clean_v21-database-1`。数据库为 `xiuhua`，旧版停止保留。按[新版启动说明](../Xiuhua_Source_Clean/docs/LOCAL_XIUHUA.md)操作。备份、验证和回退见[本地切换记录](LOCAL_UPGRADE_V21_2026-12-27.md)。后面的旧项目名、端口与挂载说明只供追溯。

## 2026-12-27 · 本地完整版新基线

当前源码采用 V21。日常操作见 [本地说明](../Xiuhua_Source_Clean/docs/LOCAL_XIUHUA.md)。本次未重建 18096 实例，旧环境与新数据库之间不能直接切换。下文保留早期记录。

日期：2026-12-18。应用基于本地 GitHub 工作树的 `Xiuhua_Source_Clean`。以工作区中的 `work/local-baseline` 副本构建 Docker 镜像并启动 Tomcat 9 / Java 8 和 MySQL 5.7；Maven 打包层命中缓存。Compose 项目名为 `xiuhua-local-baseline`，使用独立数据卷。旧端口 18081 已被占用，本次仅监听 `127.0.0.1:18089`。测试首页为 `http://127.0.0.1:18089/jspmh50w9/front/index.jsp`。

测试库保留原始表结构，清掉历史 INSERT，使用本机专用的测试管理员、两个分类、两道菜及临时注册的合成顾客。测试数据与日志留在本地。按默认 Compose 启动，未开启 OTP / YooKassa 测试覆盖配置。

| 验证项 | 实测结果 |
|---|---|
| 容器构建与启动 | Compose 解析成功，数据库健康，Tomcat 完成部署。 |
| 公开菜单与页面 | 首页、后台登录页返回 HTTP 200；菜单接口返回两道合成菜品，媒体清单接口成功。 |
| 后台 | 管理员登录、会话查询、菜类及菜品分页、详情查询成功；菜品价格 450 改为 451，读回成功，再恢复为 450。 |
| 顾客与购物车 | 合成顾客注册及登录成功；加入购物车并读回。 |
| 自取订单 | 提交自取测试单并查询顾客、后台订单列表。两轮测试共写入两笔金额为 450 的合成订单，已结算菜品的购物车项目清零。 |
| 后台支付列表 | 基础初始化后返回 HTTP 500。日志确认缺少 `xiuhua_payment_attempts`，对应 BUG-018。只在独立测试库应用现有 `db/migrations/V13_yookassa_test.sql` 后，支付列表复测成功。 |

迁移前 20 项 HTTP 检查中 19 项通过、1 项失败；迁移后 20 项全部通过。页面检查只验证 HTTP 响应，未执行浏览器交互或视觉验收。真实支付、模拟支付完整流程、验证码、配送和上传尚未测。

下一批优先把新建库和已有库的支付表迁移纳入可重复启动流程，并验证全新数据卷。随后按 [菜单与后台接口盘点](MENU_ADMIN_API_INVENTORY.md) 确认第一批重复入口的调用方。此次未修改原业务源码、正式数据库或发布配置。
