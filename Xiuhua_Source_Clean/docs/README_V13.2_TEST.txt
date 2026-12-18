秀华餐厅 V13.2 TEST — 自动付款跳转 + 后台支付状态联动
适用版本：用户此前提供的 xiuhua(1).zip + V13 + V13.1；已经完成 V13 支付表迁移。

本补丁只替换 3 个 JSP，并新增 3 个 JS 和 1 个只读管理员接口。保留现有 V13 支付接口、Docker Compose、数据库和图片，不包含任何密钥。
- 点击提交并付款：先创建订单，再调用现有支付创建 API，自动跳转 ЮKassa。失败时保留同一订单并显示重试按钮。支付返回/刷新只查询状态，不自动重启支付。
- 后台订单列表和首页：读取 xiuhua_payment_attempts 表，独立显示支付状态；已支付菜单筛选 succeeded；旧版手工已支付状态单独筛选。按整笔订单分页和全局搜索，不截断菜品行。
- 保留已有接单、制作和配送状态及其接口，不将模拟支付改成真实收款，不自动接单或退款。未付款订单仍可通过原人工接单流程处理，界面有明确提示。
- 无新的 SQL 迁移。原 V13 支付表必须已存在。此前成功的测试付款保留。

Windows PowerShell 安装（先关闭正在进行的测试付款）：
cd C:\restaurant\xiuhua
$zip = "$env:USERPROFILE\Downloads\Xiuhua_V13.2_AutoPay_Admin_Fix.zip"
$backup = "C:\restaurant\xiuhua-backup-v132-$(Get-Date -Format yyyyMMdd-HHmmss)"
if (!(Test-Path $zip)) { throw "找不到补丁 ZIP，请检查下载位置和文件名" }
Copy-Item .\src $backup -Recurse -ErrorAction Stop
Expand-Archive -LiteralPath $zip -DestinationPath . -Force -ErrorAction Stop

如需设置测试环境变量（当前 PowerShell 已配置则不必重新输入）：
$env:XIUHUA_YOOKASSA_SHOP_ID = Read-Host "TEST ShopID"
$secure = Read-Host "TEST Secret Key" -AsSecureString
$env:XIUHUA_YOOKASSA_SECRET_KEY = [System.Net.NetworkCredential]::new("", $secure).Password
Remove-Variable secure
$env:XIUHUA_PUBLIC_BASE_URL = "http://localhost:18081"

构建和运行：
docker compose -f compose.yaml -f compose.yookassa-test.yaml build web
if ($LASTEXITCODE -ne 0) { throw "构建失败，不要重建容器" }
docker compose -f compose.yaml -f compose.yookassa-test.yaml up -d --no-deps --force-recreate web

验证：
1. 顾客和后台分别登录，Ctrl+F5 刷新。
2. 后台订单工作台选择“测试已支付”，查之前成功的订单；也可以输入完整订单号搜索。
3. 新建一笔测试订单（建议自取），点击提交并付款，应自动打开 ЮKassa。使用官方测试卡。付款后返回站点，再刷新后台。
4. 在后台确认接单后，付款状态依旧是测试已支付；不要真实出餐或配送测试订单。

测试边界：本补丁通过 Node JS 语法检查以及模拟 API/DOM 测试（自动跳转、失败重试不重复提交、返回查询、后台支付筛选请求、合并订单及双状态展示）；未在本环境实际 Maven 编译、MySQL 5.7 查询和 Docker/YooKassa 端到端运行。支付状态依赖原 V13 经 API 核实后写入的支付表；本地没有公网 webhook 时，顾客关闭付款页且不返回可能暂未同步。现金、СБП、Alfa Pay、配送费、退款、用户个人中心历史订单显示、微信提醒及正式收款合规不在本补丁范围。
