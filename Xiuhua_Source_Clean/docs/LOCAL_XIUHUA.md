# 秀华本地完整版 · 2026-12-27

本机 18096 已切换到 local-20261227-v21。Java 17、Tomcat 9、MySQL 5.7，应用路径为 `/xiuhua`，数据库为 `xiuhua`。仅供本机开发。正式展示站和 18081 不在本次操作范围内。

- [餐厅前台](http://localhost:18096/xiuhua/front/index.jsp)
- [管理后台](http://localhost:18096/xiuhua/index.jsp) · [登录页](http://localhost:18096/xiuhua/jsp/login.jsp)
- [切换、备份、校验和回退记录](../../Xiuhua_PROJECT_KNOWLEDGE_BASE/LOCAL_UPGRADE_V21_2026-12-27.md) · [协作规则](../AGENTS.md)

## 在这台机器上运行

进入 `Xiuhua_Source_Clean` 后用以下命令查看状态。需要支持 `!override` 的 Docker Compose。保留两个参数文件的顺序，使用配置内的项目名 `xiuhua_source_clean_v21`，不要设置旧项目名或只运行默认配置。

```powershell
docker compose -f compose.yaml -f compose.local.yaml ps
```

恢复已停止的同一实例时使用已有镜像和已有外部卷。

```powershell
docker compose -f compose.yaml -f compose.local.yaml up -d --no-build --pull never
```

如需应用后续源码变更，先按协作规则验证兼容性、备份并确认数据库版本。只改应用且与当前 V21 兼容时，确认数据库正在运行且健康后执行以下命令。

```powershell
docker compose -f compose.yaml -f compose.local.yaml up -d --build --no-deps web
```

编辑源文件不会自动更新镜像。当前应用容器为 `xiuhua_source_clean_v21-web-1`，数据库容器为 `xiuhua_source_clean_v21-database-1`。本地配置使用镜像自带的 Tomcat 启动命令，数据库健康检查要求版本记录为 21。

## 数据和图片

数据库、后台媒体和上传文件分别位于 `xiuhua_18096_v21_mysql`、`xiuhua_18096_v21_media`、`xiuhua_18096_v21_upload` 三个独立外部卷。本地配置不挂载示例建库脚本。不能把空卷或旧卷作为这三个卷使用。换电脑须单独恢复数据和媒体。

历史 `data/uploads` 仍供旧实例回退，当前上传内容写入新卷。按菜名匹配的本地照片继续只读挂载 `src/main/webapp/front/assets/dishes`，该目录由新旧版本共享，改动前要另存。旧版应用和旧版数据库均已停止，不要误启动或清理旧卷。

## 本地验证

在本目录运行 `node qa/check.cjs` 与 `git diff --check`。完整候选运行 `node qa/check.cjs --commercial`。需要 Docker Compose、Node 与 Chrome。写入测试只使用脚本创建的合成账号、随机回环端口、临时数据库和媒体卷。检查结果见 `data/qa`。不要把本机的业务备份用作测试样例。
