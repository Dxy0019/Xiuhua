# 完整业务系统测试环境

该环境位于服务器 `/srv/xiuhua/business-staging`，仅监听 `127.0.0.1:18092`，独立 Docker Compose 项目使用合成测试数据。主展示站与其媒体目录独立。仓库知识库随每次发布放在当前测试版本目录下，不由 Web 服务器公开。

服务器访问外部镜像库有 TLS 超时，工作流在 GitHub Actions 构建测试镜像并与 MySQL 测试镜像一起传输。发布脚本校验包、串行处理、保存先前数据库备份并在启动健康检查失败时尝试恢复旧版。数据库初始化 SQL 或迁移发生改变时，自动发布会停止，需要先审查并执行迁移。请勿在这个测试环境输入真实顾客数据。

SSH 受限账号只执行服务端发布程序，工作流使用单独的 `XIUHUA_BUSINESS_STAGING_SSH_KEY`。通过 SSH 本地转发可以查看测试服务；具体转发命令和端口应使用管理员自行确认的 SSH 账号。

## V16 reviewed release

The release script continues to reject changes to the SQL tree by default. For V16 it accepts only a new V16 SQL file, a root-owned receipt, the expected schema in the running staging database, and a verified pre-V16 backup. It never executes V16 itself. Install this reviewed script through the server administrator workflow before publishing the branch to main.

Create /srv/xiuhua/business-staging/migration-receipts/v16.json as root, in a root-owned non-writable-to-others directory. Record database as xiuhua-business-staging, previous_sql and new_sql as the release script migration_hash values, migration_sha256 as the LF-normalized V16 file SHA-256, backup as the pre-V16 dump basename, and backup_sha256 as the dump SHA-256. Derive these from the reviewed checkout, deployed version and actual backed-up file. Existing published releases are not edited.
