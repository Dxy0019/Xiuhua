# 完整业务系统测试环境

该环境位于服务器 `/srv/xiuhua/business-staging`，仅监听 `127.0.0.1:18092`，独立 Docker Compose 项目使用合成测试数据。主展示站与其媒体目录独立。仓库知识库随每次发布放在当前测试版本目录下，不由 Web 服务器公开。

服务器访问外部镜像库有 TLS 超时，工作流在 GitHub Actions 构建测试镜像并与 MySQL 测试镜像一起传输。发布脚本校验包、串行处理、保存先前数据库备份并在启动健康检查失败时尝试恢复旧版。数据库初始化 SQL 或迁移发生改变时，自动发布会停止，需要先审查并执行迁移。请勿在这个测试环境输入真实顾客数据。

SSH 受限账号只执行服务端发布程序，工作流使用单独的 `XIUHUA_BUSINESS_STAGING_SSH_KEY`。通过 SSH 本地转发可以查看测试服务。具体转发命令和端口应使用管理员自行确认的 SSH 账号。

## 2026-12-27 本地 V21 候选

本次只更新本地完整版脚本和离线测试，未安装服务端程序、执行远程命令或发布。正式展示流程独立。脚本不会代替管理员执行迁移，生产和真实商户环境另行审核。

- 新环境必须同时没有当前版本和持久化数据库卷。已有环境必须先备份并在独立的 xiuhua 库完成迁移，保留原 jspmh50w9 与应用供回退。原卷名称与挂载、运行中数据库、新库版本标记和表结构必须通过核对。先前版本连接的数据库用户需有新库的备份权限。
- 对旧库升级须由管理员将复核结果写入受保护的 migration-receipts/v21.json。approved 和 migration_verified 均为布尔真。database 为 xiuhua-business-staging，source_schema 为 jspmh50w9，target_schema 为 xiuhua。previous_revision、new_revision 为前后版本完整提交号。previous_sql、new_sql 取脚本 migration_hash 结果。migration_sha256 为每个变化文件相对 db 的路径及按 LF 归一化的 SHA-256。只允许受审查的增量，旧脚本只允许 V19 的指定变更。
- backup 是 backups 下 pre-v21-字母数字.sql 的文件名，backup_sha256 是完整文件原始摘要。审批凭据和备份文件须由 root 持有，备份仅 root 可读。升级前先独立恢复验证。缺少文件、权限不符、摘要不一致或旧版未升级时停止。
- 程序在启动应用前备份迁移后的库，随后核对健康接口。启动失败时会尝试恢复旧版应用，数据库与真实业务写入需要独立核对和处理。上线前还需在授权环境完成实际恢复、权限和回退演练。

离线验证在 deployment 目录运行 `python -B -m unittest test_xiuhua_business_release`。
