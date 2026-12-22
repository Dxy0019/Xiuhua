---
project: "秀华餐厅 Xiuhua Restaurant"
document: "SERVER_CONFIG.md"
software_version: "V14.0 OTP TEST + V13.2 TEST（源码混合基线；Maven 1.0-SNAPSHOT；实际生产版本待确认）"
document_version: "2.0.0"
last_updated: "2026-12-22"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 服务器部署配置及运维交接

## 正式站移动端联系入口

2026-12-22 更新。公开浏览版的预订号码集中于页眉电话下拉，联系区采用紧凑双列，地图使用单行俄文链接并保留原 Yandex 地址。发布以 GitHub main 的最新版菜品图片配置为准，保留价格后的重量。

2026-12-22 更新。手机页眉的电话和导航下拉互斥，点击外部收起。导航面板宽 180px。发布验收时应检查两条电话、打开和关闭状态，以及菜品图片与价格后的重量。

## 正式菜单图片发布规则

每次修改秀华公开菜单或发布正式站，都必须以 GitHub main 最新版 public/index.html 的菜品图片关联及 public/assets/site-images/dish-*.webp 为准。旧版页面和本地发布包只能提供要合并的业务改动。由于本地发布包不包含照片，打包时必须保留 GitHub 上的最新版图片关联与对应文件。发布前检查图片路径和文件是否一一对应，发布后在正式站打开菜品卡片验收。


## 1. 分清仓库配置与生产实况

[CODE] 仓库默认仅供开发/测试；[USER] 服务器输出为 2026-12-09–11 历史快照，后续操作先重查。不要把本地 `compose.yaml` 默认密码、数据库地址或版本当作当前生产实参。本次没有登录服务器、部署或修改配置。

| 标识 | 主机/IP/SSH | 用途 | 已知环境 |
|---|---|---|---|
| OLD | `VM-342370`，`79.137.162.27:55971`，内网 `192.168.20.136`，eth0 | 保留旧餐厅应用及 DB；共享/NAT IPv4；诊断客户端 | Ubuntu 24.04.4 LTS（用户登录输出），MySQL5.7 healthy（12-09） |
| EDGE | `VM-571925`，`191.223.140.73:22` | 共享公网 Nginx、餐厅反代及 SSH 隧道接收；其他业务不能停 | Nginx active、80/443 占用；物理位置及精确系统版本待确认 |
| ORIGIN | `v3327234` / `v3327234.hosted-by-vdsina.ru`，`212.193.11.225:22`，ens3 | 新 VDSina，未来正式餐厅站及 DB | 莫斯科，Ubuntu 24.04，4核/8GB/150GB（历史）；Docker 29.1.3、Compose 2.40.3、Certbot 2.9.0、Nginx 1.24.0、systemd 255 |
| DEV | 本地 Windows PowerShell/Docker Desktop，Mac | 独立开发、测试 | 用户已有 Windows 测试流程；本地实际版本待核 |

ORIGIN 既往网关 `212.193.11.1`，无分配公网 IPv6；UFW 当时 inactive，iptables/nft 检查未发现导致直连失败的宿主机规则。不能仅因此断言防火墙长期安全。旧服务器维护/更新、升级 Ubuntu 不在本次范围。

## 2. 目录、容器及端口

| 位置 | 实际/规划 | 说明 |
|---|---|---|
| OLD `/srv/xiuhua/compose.yaml` | 12-09 实测 | project `xiuhua`；容器 `xiuhua-web-1`、`xiuhua-database-1` |
| OLD web | 12-09 实测 `127.0.0.1:18081 -> 8080/tcp` | WAR context `/jspmh50w9` |
| OLD `xiuhua_mysql_data` | 12-09 实测 | `/var/lib/mysql`；旧业务库 `jspmh50w9`；不得删除卷 |
| OLD `xiuhua_xiuhua_media` | 12-09 实测 | `/var/lib/xiuhua-media`；另有 `./data/uploads` → Tomcat `/upload` |
| ORIGIN `/srv/xiuhua/{restaurant,stock,backups}` | 已创建（历史） | 目标新应用目录；备份目录曾设700；未见新版应用启动记录 |
| ORIGIN `/var/www/xiuhuarestaurant/index.html` | 本地与隧道实测 | 临时 375 字节 HTML，非 Java 业务 |
| ORIGIN `/etc/nginx/sites-available/xiuhuarestaurant` | 已配置 | 80、443；证书与 TLS；链接至 sites-enabled |
| EDGE `/etc/nginx/sites-available/xiuhua-restaurant-tunnel` | 用户确认已配置 | 独立域名 vhost；HTTPS 转发 `127.0.0.1:18444`（最后切换用户确认，待重新核对） |
| EDGE `127.0.0.1:18443` | 旧手动隧道 | 曾 curl 成功，预计已停止，需 ss 复核 |
| EDGE `127.0.0.1:18444` | 常驻 SSH listener | 不对公网暴露；不要与其他项目端口冲突 |

EDGE 历史 `sites-enabled` 有 `emily-vpn-preview`、`perevezti-v2`、`vesper-ink`、`xisongtang-ip`、`xiuhua-ip`、`xiuhua-stock`；后加 `xiuhua-restaurant-tunnel`。旧配置端口 8097→8096、默认80、8088→8767、8089→19081、443 default→19090，Vesper→8787 等为用户 `nginx -T` 旧快照，真实用途/证书不能凭名称断定。仅操作餐厅独立配置；不修改其他站点和全局 TLS（ORIGIN 全局变更是已有历史）。

## 3. 当前网络拓扑及证书

```mermaid
flowchart LR
 U[顾客] -->|DNS A / HTTPS| E[EDGE 191.223.140.73 Nginx 443]
 E -->|验证上游证书| L[127.0.0.1:18444]
 L -->|Reverse SSH| O[ORIGIN 212.193.11.225 127.0.0.1:443]
 O --> S[临时静态 HTML]
 O -. 待部署 .-> W[Tomcat 127.0.0.1:18081]
 W -. Compose 内网 .-> D[(MySQL 3306)]
 U -. 直连失败 .-> O
 OLD[旧业务 OLD] -. 保留 .-> DB[(旧 MySQL)]
```

SSH 发起方向 ORIGIN → EDGE:22；网页双向经通道返回。公网 TLS 在 EDGE 终止，EDGE 再用 HTTPS 连接 ORIGIN（通过 SSH）；不是仅 TCP passthrough。代理可接触个人数据，核实 EDGE 实际所在地、日志/缓存、服务商与合规要求，见 TODO-007；不得将 IP 注册国当作数据中心所在地。

DNS 现有权威 NS `ns1.reg.ru` / `ns2.reg.ru`，12-10 父级验证成功。A `@` 旧 `212.193.11.225`，12-11 已改 `191.223.140.73`（ns1 实测）；www CNAME `xiuhuarestaurant.ru.` 为历史配置，最新待查；Google/Cloudflare 末次仍旧 IP，TTL 76,977 / 84,905 秒。用户曾手动清缓存，最终全网传播未核实。勿反复切换 NS/A 或将故障 IP 并列 A。

| 证书 | 位置/状态 |
|---|---|
| 餐厅 ORIGIN | `/etc/nginx/ssl/xiuhuarestaurant.ru/{fullchain.pem,privkey.pem}`；Let's Encrypt YE2；SAN 主域+www；有效期 2026-12-10 15:06:38 UTC 至 2027-03-10 15:06:37 UTC；本地证书校验通过 |
| 餐厅 EDGE | 同路径（按步骤 SSH 安全复制；用户确认配置测试完成）；实际有效期/指纹待复核 |
| Certbot | ORIGIN `certbot certificates` 返回 No certificates found，签发工具及自动续期待查；EDGE 的其他项目 Certbot 名称不能认为管理餐厅证书 |

ORIGIN 初次 TLS1.3/HTTP1.1 本地 200，后将 `/etc/nginx/nginx.conf` 全局和站点 `ssl_protocols TLSv1.2;`，站点 `listen 443 ssl http2;`（Nginx 1.24.0 语法）。历史备份 `/srv/xiuhua/backups/nginx-20261211/`。本地 h2/TLS1.2 200 已验证，直接公网 TLS 仍超时。兼容性实验不是永久关闭 TLS1.3 的理由；网络恢复后按安全策略重新评估，保留禁用 TLS1.0/1.1。证书到期前必须核实自动续期并同步/重载两台服务器，不能依赖现有其他项目 timer。

EDGE 餐厅 vhost 关键配置基线（用户确认；下次以 `nginx -T` 为准）：

```nginx
server {
    listen 80;
    server_name xiuhuarestaurant.ru www.xiuhuarestaurant.ru;
    return 301 https://$host$request_uri;
}
server {
    listen 443 ssl;
    server_name xiuhuarestaurant.ru www.xiuhuarestaurant.ru;
    ssl_certificate /etc/nginx/ssl/xiuhuarestaurant.ru/fullchain.pem;
    ssl_certificate_key /etc/nginx/ssl/xiuhuarestaurant.ru/privkey.pem;
    location / {
        proxy_pass https://127.0.0.1:18444;
        proxy_ssl_server_name on;
        proxy_ssl_name xiuhuarestaurant.ru;
        proxy_ssl_verify on;
        proxy_ssl_verify_depth 4;
        proxy_ssl_trusted_certificate /etc/ssl/certs/ca-certificates.crt;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto https;
        proxy_connect_timeout 15s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }
}
```

该示例不承诺 EDGE 前端 h2 已启用；测试看到的 h2 是 ORIGIN 直接/隧道连接。完整应用部署时须单独设计 `/` → `/jspmh50w9/front/index.jsp`、资源路径、Host、可信代理及 API 白名单；不能直接把根 `index.jsp` 管理员总览公开。保持上游证书校验开启，不能使用 `proxy_ssl_verify off` 作为修复。

## 4. SSH 隧道运维（已建，运行状态待定期核对）

ORIGIN `/etc/systemd/system/xiuhua-restaurant-tunnel.service`，`User=xiuhua-tunnel`，`Wants/After=network-online.target`，`Restart=always`、`RestartSec=5`、`WantedBy=multi-user.target`，SSH 参数包含 `BatchMode=yes`、`IdentitiesOnly=yes`、`StrictHostKeyChecking=yes`、`ExitOnForwardFailure=yes`、`ServerAliveInterval=20`、`ServerAliveCountMax=3`、`ConnectTimeout=10`、`-NT` 与 `-R 127.0.0.1:18444:127.0.0.1:443`，目标 EDGE `xiuhua-tunnel@191.223.140.73`。专用身份、known_hosts 由管理员安全管理，不记录其内容。EDGE `/etc/ssh/sshd_config.d/90-xiuhua-tunnel.conf`：仅 publickey，`AllowTcpForwarding remote`、`GatewayPorts no`、`PermitListen 127.0.0.1:18444`、`PermitOpen none`、`MaxSessions 0`、禁用 TTY/agent/X11/streamlocal，authorized_keys 额外限制。用户确认常驻服务启动/重启测试成功，整机重启/实际断网恢复未证实。

只读检查（按对应主机执行）：

```bash
# ORIGIN
hostname; systemctl status xiuhua-restaurant-tunnel.service --no-pager
systemctl is-enabled xiuhua-restaurant-tunnel.service
journalctl -u xiuhua-restaurant-tunnel.service -n 50 --no-pager
nginx -t; ss -lntp | grep -E ':(80|443|18081)\s'
# EDGE
ss -lntp | grep -E ':(18443|18444)\s'
nginx -t
curl -4 -v --noproxy '*' --max-time 20 --connect-to xiuhuarestaurant.ru:443:127.0.0.1:18444 https://xiuhuarestaurant.ru/
# 客户端，正常入口与独立 origin 检测
curl -4 -I --noproxy '*' --resolve xiuhuarestaurant.ru:443:191.223.140.73 --max-time 20 https://xiuhuarestaurant.ru/
curl -4 -I --noproxy '*' --resolve xiuhuarestaurant.ru:443:212.193.11.225 --max-time 20 https://xiuhuarestaurant.ru/
dig @ns1.reg.ru xiuhuarestaurant.ru A +noall +answer
dig @ns2.reg.ru xiuhuarestaurant.ru A +noall +answer
dig @8.8.8.8 xiuhuarestaurant.ru A +noall +answer
dig @1.1.1.1 xiuhuarestaurant.ru A +noall +answer
```

证书检查 `openssl x509 -in /etc/nginx/ssl/xiuhuarestaurant.ru/fullchain.pem -noout -subject -issuer -dates -ext subjectAltName`；仅公开证书元数据，勿输出私钥。必要时先备份配置、`nginx -t && systemctl reload nginx`，不应直接重启共享 EDGE。`systemctl restart xiuhua-restaurant-tunnel.service` 仅经授权测试，正在使用的站点会短暂中断。

## 5. 仓库 Docker/配置与环境变量（非生产实参）

| 文件 | 作用及细节 |
|---|---|
| `Dockerfile` | multi-stage，`maven:3.8.8-eclipse-temurin-8` 执行 `mvn -B -DskipTests clean package`，复制 docker/config.properties 到 classpath；`tomcat:9.0-jdk8-temurin`，展开 WAR 到 `/usr/local/tomcat/webapps/jspmh50w9`，保存缺省 uploads，再执行 `xiuhua-start.sh` |
| `docker/xiuhua-start.sh` | `cp -a -n` 只补缺失默认上传文件，`exec catalina.sh run` |
| `compose.yaml` | `database: mysql:5.7`，utf8/utf8_general_ci，healthcheck 查询 users；`web` depends_on healthy，`127.0.0.1:18081:8080`；restart unless-stopped；DB 无 host ports；`mysql_data`、`xiuhua_media` 命名卷和 uploads bind |
| `compose.yookassa-test.yaml` | 隔离支付测试 override（生产禁用） |
| `compose.otp-test.yaml` | 隔离本地 OTP override（生产禁用） |
| `docker/config.properties` | `jdbc_url=jdbc:mysql://database:3306/jspmh50w9?...useSSL=false`；`jdbc_username`、`jdbc_password`、driver；构建时覆盖资源文件 |
| `src/main/resources/config.properties` | 本地 `127.0.0.1:3307`，另有注释 SQLServer 模板；不是 Docker 实际配置 |
| `src/main/resources/spring/spring-mybatis.xml` | Druid datasource 从 `${jdbc_*}` 配置取值、事务、分页 |
| `db/jspmh50w9.sql` | 仅空 MySQL 数据目录 init；包含 DROP TABLE，严禁导入既有库当升级脚本 |
| `db/migrations/V13_yookassa_test.sql` | 单独支付测试迁移；基础 Compose 不自动挂载迁移；按需在隔离 DB 审核执行 |

| 环境变量或属性 | 用途/安全 |
|---|---|
| `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD` | DB 初始化凭据，源码含默认明文；文档不记录值，生产独立注入并轮换 |
| `MYSQL_DATABASE`, `MYSQL_USER` | `jspmh50w9`、`restaurant` 为仓库默认账号（非生产凭据）；DB 已初始化后改环境变量不自动改账号 |
| `TZ` | Compose web `Europe/Moscow` |
| `XIUHUA_MEDIA_DIR` | `/var/lib/xiuhua-media`（默认；未设置回退用户 home `.xiuhua-media`） |
| `XIUHUA_YOOKASSA_TEST_ONLY` | 测试支付开关，生产不得启用 |
| `XIUHUA_YOOKASSA_SHOP_ID`, `XIUHUA_YOOKASSA_SECRET_KEY` | 仅测试环境注入，值用 `<TEST_SHOP_ID>`、`<SECRET>` 占位；不分享真实值 |
| `XIUHUA_PUBLIC_BASE_URL` | 测试回跳基址，不能尾随 `/`；代码拼接 `/jspmh50w9/front/...` |
| `XIUHUA_OTP_TEST_ONLY` | 仅本地测试，生产禁用 |
| `jdbc_url`, `jdbc_username`, `jdbc_password` | 资源属性而非自动读取的环境变量，当前密码烘焙入 WAR 风险；改运行时 secret 注入需开发 |

Baidu legacy 配置 `baidu_ditu_ak`、`APIKey`、`SecretKey` 从 `config` 表取，避免在公开通用配置 API 暴露；是否在生产使用未知。不得把 `docker compose config` 的含密钥输出发到公开聊天。

## 6. 启停、更新、备份与回滚（参考，尚未执行）

**只在独立测试目录**并确认 Compose project name 与卷隔离后运行：

```bash
# 新基线本地；确认环境、镜像与配置后
# 不使用生产密钥，不打开公共代理
docker compose config --services
docker compose build web
docker compose up -d
docker compose ps
docker compose logs --tail 100 web database
curl -I http://127.0.0.1:18081/jspmh50w9/front/index.jsp
# web 单独更新（先成功构建及备份）
docker compose up -d --no-deps --force-recreate web
# 如需停机，仅操作确认的本项目容器
docker compose stop web
docker compose start web
```

正式上线必须先实现展示版与安全配置，再部署新 `restaurant` 目录，确认相对路径与实际 Nginx upstream；不能把当前开发包直接公网暴露。历史用户决定不迁移旧网站代码及旧菜品图片，完成新版后分别上传两台服务器；旧 DB 按需导出。该决定不是取消旧站备份保护。旧站和新站同时写入业务时需明确唯一写主库及迁移窗口。

备份建议：以真实 Compose 服务名、DB 账户和实际卷为准，先生成加密/受限存储的 `mysqldump --single-transaction --routines --triggers`（不要在命令行、日志中写真实密码；使用权限600的临时 client config 或交互凭据），对 `data/uploads` 和 `xiuhua_media` 同步备份；保留数据库 dump、应用包/镜像摘要、Nginx/systemd 非敏感配置、迁移记录。恢复先在独立 DB/卷做演练，核对表数量、行数、金额与图片路径；恢复前避免导入含 DROP 的种子。禁止 `docker compose down -v`、`docker volume rm`、覆盖真实 SQL/图片及误用 `docker system prune --volumes`。证书私钥单独受控，不放项目知识库。备份与恢复本次未实测。

## 7. 原始公网故障与后续排查

[USER] 12-09 HTTP 80、8088 TCP 握手后 0 bytes，Windows/旧 VPS失败；12-11 旧 VPS 和 EDGE 至 443 握手后 TLS 超时。旧端抓到 230 字节 Client Hello 与重复发送，ORIGIN ens3 同连接只有 SYN/SYN-ACK/ACK；VDSina 表示其俄罗斯骨干有 ТСПУ，否认自身限制。不能确认过滤者或准确位置，也不能因为隧道成功认为根因修复。已确认临时和常驻隧道缓解，后续只读复测、不同网络、与 VDSina 协调另 IP/网段（未实施）。不影响现有代理或 DNS，测试与正式流量分开。完整原话、抓包及恢复流程见独立 `NETWORK_TIMEOUT_INCIDENT_20261211.md`。

## 8. 部署验收与待补信息

- 证书签发工具/续期、EDGE 物理地点、真实服务器 OS/软件、现有隧道配置及 port、root 历史凭据轮换状态待核；新站实际应用部署尚无证据。
- 真实服务器 DNS 主/www，俄罗斯不同宽带及手机测试、隧道重连和整机重启、反代站点隔离、真实访问日志及监控、证书到期报警。
- 如直连恢复：先独立 `--resolve` 验证主/www、不同网络持续稳定、正确证书及应用，再经批准调整 A；保留 EDGE 直到旧 DNS 缓存消退，不停止其他业务隧道。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
