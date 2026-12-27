---
project: "秀华餐厅 Xiuhua Restaurant"
document: "DATABASE.md"
software_version: "dev-20261228-v24-preview · 本地未发布 · Maven 1.0-SNAPSHOT"
document_version: "2.5.7"
last_updated: "2026-12-28"
source_archive: "xiuhua.zip"
source_sha256: "4c1990b546457469194806e9b9d324c27b29c8592fd829f64f5d7c672333c420"
analysis_basis: "S1/S2 实际源码和配置；H1–H5 历史记录及部署；A1 独立检查"
---

# 数据库结构、字段字典与迁移

## 2026-12-28 · V24 验证范围

开发分支纳入 [V24 迁移脚本](../Xiuhua_Source_Clean/db/migrations/V24_legal_events.sql) 和校验清单。本次仅在隔离环境验证升级、重复执行、订单关联及恢复。18096 仍为 V23，未操作既有数据卷。应用与数据库需配套升级，不能单独将本轮应用覆盖到 V23。

## 2026-12-27 · V24 协议事件（本地预览）

[中俄法律中心与隐私机制](LEGAL_PRIVACY_2026-12-27.md)。新增 `xiuhua_legal_events`，按用户、文档和事件 ID 查询，订单前缀唯一。保存接受或撤回、语言、时间与文档版本。旧用户不自动同意。仅在临时库执行，18096 仍为 V23。MySQL 5.7 的 CHECK 不能代替服务端参数校验，Java 同步校验文档、版本、语言及布尔类型。

## 2026-12-27 · V22 分类关联与 V23 菜品图记录

18096 当前使用 V23。V22 添加 dishes.category_id 与 dish_categories 的外键并验证旧名。V23 增加 xiuhua_dish_media，活动关联唯一，退役对象保留。历史记录为 21、22、23。两份新迁移脚本随源码 [684a9ed](https://github.com/Dxy0019/Xiuhua/commit/684a9edd2bc6a4bfa9a09d53daf8fe32aed60344) 推送。数据库导出、业务图片和回退副本未上传。只迁移校验后的 V21 副本，恢复应同时处理数据库和媒体。详见[六阶段整改、验证与复评](SIX_PHASE_2026-12-27.md)。

## 2026-12-27 · 本机 18096 现用库为 xiuhua

原库 `jspmh50w9` 按 V16 备份并恢复到新卷，在副本依次完成 V17 至 V21。原 16 表 92 行，新 22 表 93 行，新增的 1 行是版本标记。6 个表改名，2 个旧评论表为空，8 个金额列转换无精度损失，59 道菜补录原前端份量。购物车 6 行无重复或失联。原库已停，在原卷保留。后续备份以新库和新媒体卷为准。见[迁移清单及回退条件](LOCAL_UPGRADE_V21_2026-12-27.md)。以下说明按各自记录日期使用。

## 2026-12-27 · V21 本地目标结构

新建库为 xiuhua。V21 对 V20 恢复副本执行，保留旧库，不能对旧库原地运行或仅通过环境变量切换。yonghu → customers，xiaochixinxi → dishes，xiaochileixing → dish_categories，mendianxinxi → restaurants，storeup → favorites，yuyuexinxi → reservations。列名与业务标识保持兼容。升级脚本保留历史结构演进所需的旧名。

购物车按 userid、tablename、goodid 建唯一索引，重复行触发中止。首次补录缺失的展示份量，版本写入 xiuhua_schema_history。旧评论表只在为空时清理。V19 复核迟到明细及订单头一致性。实际旧库尚未迁移。参见 [演练与切换限制](REFACTOR_2026-12-27.md)，以下为历史字典。

## 1. 数据库事实及边界

[CODE] 仓库 Compose 使用 MySQL 5.7，库 `jspmh50w9`，初始化 SQL `db/jspmh50w9.sql`；主要业务表均 InnoDB、utf8，V13 支付表 utf8mb4。连接采用 Druid/MyBatis-Plus，支付及后台聚合另用 JdbcTemplate。仓库连接、账号和密码不等同真实服务器；见 SERVER_CONFIG。

[USER] 12-09 OLD `xiuhua-database-1` MySQL5.7 healthy，实际卷 `xiuhua_mysql_data`，库名 `jspmh50w9`；未做实际 `SHOW CREATE TABLE`、行数/金额校验、迁移执行验证。ORIGIN 尚无本次新版 MySQL 启动记录。以下全部字段来自实际上传包的 DDL，不声明生产 schema 已一致。

- `db/jspmh50w9.sql`：15 张初始化业务表，旧 2021 示例 INSERT，菜品 6 条示例行；含 `DROP TABLE IF EXISTS`，**绝不可直接当增量升级脚本导入非空库**。
- `db/migrations/V13_yookassa_test.sql`：`CREATE TABLE IF NOT EXISTS xiuhua_payment_attempts`；独立迁移，基础 Compose 只挂载主 SQL，不能假设支付表自动存在；IF NOT EXISTS 不会验证已有表结构。
- `src/main/resources/doc/sys_user.sql`：旧模板示例，独立 `sys_user` 表；不在 Compose init 路径内，未发现对应现行业务 Controller/Entity，生产是否存在未知。
- 17 张表定义（包含独立示例）合计 142 字段；未在这些 DDL 中看到显式 FOREIGN KEY，逻辑关系由应用维护。只输出结构及默认值，不输出任何真实或样例个人数据、密码、Token、配置值、订单内容。表的“业务/遗留”分类仅指源码使用场景，不认定生产表在用或可删除。

## 2. 表总览

| 表名 | 类别 | 用途 | 字段数 | DDL 文件及起始行 |
|---|---|---|---:|---|
| `address` | 业务 | 顾客收货地址、收货人/电话、默认地址 | 7 | `db/jspmh50w9.sql:25` |
| `cart` | 业务 | 顾客购物车明细，商品引用及价格快照 | 10 | `db/jspmh50w9.sql:54` |
| `chat` | 遗留业务 | 客服问答；实际启用待确认 | 7 | `db/jspmh50w9.sql:85` |
| `config` | 业务/遗留 | 轮播及通用配置，可能含第三方敏感配置 | 3 | `db/jspmh50w9.sql:114` |
| `discussmendianxinxi` | 遗留业务 | 门店评论及回复 | 7 | `db/jspmh50w9.sql:139` |
| `discussxiaochixinxi` | 遗留业务 | 菜品评论及回复 | 7 | `db/jspmh50w9.sql:168` |
| `mendianxinxi` | 业务 | 门店档案 | 11 | `db/jspmh50w9.sql:197` |
| `orders` | 业务 | 每道菜一行订单；现代订单通过前缀分组 | 16 | `db/jspmh50w9.sql:231` |
| `storeup` | 遗留业务 | 收藏条目 | 7 | `db/jspmh50w9.sql:269` |
| `token` | 业务 | 顾客/管理员 Token 及过期时间；OTP 测试复用 | 8 | `db/jspmh50w9.sql:297` |
| `users` | 业务 | 后台账号 | 5 | `db/jspmh50w9.sql:326` |
| `xiaochileixing` | 业务 | 菜品分类 | 3 | `db/jspmh50w9.sql:353` |
| `xiaochixinxi` | 业务 | 菜品、图片、价格、浏览计数 | 14 | `db/jspmh50w9.sql:378` |
| `yonghu` | 业务 | 顾客账户及旧余额；OTP 测试复用 | 11 | `db/jspmh50w9.sql:415` |
| `yuyuexinxi` | 遗留业务 | 门店预约及审核 | 11 | `db/jspmh50w9.sql:449` |
| `xiuhua_payment_attempts` | 测试迁移 | ЮKassa 测试台账；V13.2 后台依赖 | 10 | `db/migrations/V13_yookassa_test.sql:3` |
| `sys_user` | 独立历史样例 | resources/doc 模板 SQL，非基础 Compose 初始化 | 5 | `src/main/resources/doc/sys_user.sql:24` |

## 3. 全量字段数据字典（源码 DDL）

每表列出字段名、原始类型、NULL/默认值/约束/COMMENT、主键和其他索引。表选项中的自增当前计数不作为 schema；列未声明默认值或 NULL 时保留原 SQL 含义，不能自行推定。下列密码字段及 Token 只是字段名，不包含真实值。

### `address` — 顾客收货地址、收货人/电话、默认地址

来源 `db/jspmh50w9.sql:25`；分类：业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `address` | `varchar(200) NOT NULL COMMENT '地址'` |
| `name` | `varchar(200) NOT NULL COMMENT '收货人'` |
| `phone` | `varchar(200) NOT NULL COMMENT '电话'` |
| `isdefault` | `varchar(200) NOT NULL COMMENT '是否默认地址[是/否]'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='地址'`。

### `cart` — 顾客购物车明细，商品引用及价格快照

来源 `db/jspmh50w9.sql:54`；分类：业务。未发现 INSERT VALUES。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `tablename` | `varchar(200) DEFAULT 'xiaochixinxi' COMMENT '商品表名'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `goodid` | `bigint(20) NOT NULL COMMENT '商品id'` |
| `goodname` | `varchar(200) DEFAULT NULL COMMENT '商品名称'` |
| `picture` | `varchar(200) DEFAULT NULL COMMENT '图片'` |
| `buynumber` | `int(11) NOT NULL COMMENT '购买数量'` |
| `price` | `float DEFAULT NULL COMMENT '单价'` |
| `discountprice` | `float DEFAULT NULL COMMENT '会员价'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='购物车表'`。

### `chat` — 客服问答；实际启用待确认

来源 `db/jspmh50w9.sql:85`；分类：遗留业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `adminid` | `bigint(20) DEFAULT NULL COMMENT '管理员id'` |
| `ask` | `longtext COMMENT '提问'` |
| `reply` | `longtext COMMENT '回复'` |
| `isreply` | `int(11) DEFAULT NULL COMMENT '是否回复'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='客服聊天表'`。

### `config` — 轮播及通用配置，可能含第三方敏感配置

来源 `db/jspmh50w9.sql:114`；分类：业务/遗留。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `name` | `varchar(100) NOT NULL COMMENT '配置参数名称'` |
| `value` | `varchar(100) DEFAULT NULL COMMENT '配置参数值'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='配置文件'`。

### `discussmendianxinxi` — 门店评论及回复

来源 `db/jspmh50w9.sql:139`；分类：遗留业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `refid` | `bigint(20) NOT NULL COMMENT '关联表id'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `nickname` | `varchar(200) DEFAULT NULL COMMENT '用户名'` |
| `content` | `longtext NOT NULL COMMENT '评论内容'` |
| `reply` | `longtext COMMENT '回复内容'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='门店信息评论表'`。

### `discussxiaochixinxi` — 菜品评论及回复

来源 `db/jspmh50w9.sql:168`；分类：遗留业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `refid` | `bigint(20) NOT NULL COMMENT '关联表id'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `nickname` | `varchar(200) DEFAULT NULL COMMENT '用户名'` |
| `content` | `longtext NOT NULL COMMENT '评论内容'` |
| `reply` | `longtext COMMENT '回复内容'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='菜品信息评论表'`。

### `mendianxinxi` — 门店档案

来源 `db/jspmh50w9.sql:197`；分类：业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `mendianbianhao` | `varchar(200) NOT NULL COMMENT '门店编号'` |
| `mendianmingcheng` | `varchar(200) NOT NULL COMMENT '门店名称'` |
| `mendiandizhi` | `varchar(200) DEFAULT NULL COMMENT '门店地址'` |
| `lianxiren` | `varchar(200) DEFAULT NULL COMMENT '联系人'` |
| `lianxidianhua` | `varchar(200) DEFAULT NULL COMMENT '联系电话'` |
| `mendiantupian` | `varchar(200) DEFAULT NULL COMMENT '门店图片'` |
| `faburiqi` | `date DEFAULT NULL COMMENT '发布日期'` |
| `thumbsupnum` | `int(11) DEFAULT '0' COMMENT '赞'` |
| `crazilynum` | `int(11) DEFAULT '0' COMMENT '踩'` |

索引及约束：`PRIMARY KEY (id)`；`UNIQUE KEY mendianbianhao (mendianbianhao)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='门店信息'`。

### `orders` — 每道菜一行订单；现代订单通过前缀分组

来源 `db/jspmh50w9.sql:231`；分类：业务。未发现 INSERT VALUES。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `orderid` | `varchar(200) NOT NULL COMMENT '订单编号'` |
| `tablename` | `varchar(200) DEFAULT 'xiaochixinxi' COMMENT '商品表名'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `goodid` | `bigint(20) NOT NULL COMMENT '商品id'` |
| `goodname` | `varchar(200) DEFAULT NULL COMMENT '商品名称'` |
| `picture` | `varchar(200) DEFAULT NULL COMMENT '商品图片'` |
| `buynumber` | `int(11) NOT NULL COMMENT '购买数量'` |
| `price` | `float NOT NULL DEFAULT '0' COMMENT '价格/积分'` |
| `discountprice` | `float DEFAULT '0' COMMENT '折扣价格'` |
| `total` | `float NOT NULL DEFAULT '0' COMMENT '总价格/总积分'` |
| `discounttotal` | `float DEFAULT '0' COMMENT '折扣总价格'` |
| `type` | `int(11) DEFAULT '1' COMMENT '支付类型'` |
| `status` | `varchar(200) DEFAULT NULL COMMENT '状态'` |
| `address` | `varchar(200) DEFAULT NULL COMMENT '地址'` |

索引及约束：`PRIMARY KEY (id)`；`UNIQUE KEY orderid (orderid)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='订单'`。

### `storeup` — 收藏条目

来源 `db/jspmh50w9.sql:269`；分类：遗留业务。未发现 INSERT VALUES。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `refid` | `bigint(20) DEFAULT NULL COMMENT '收藏id'` |
| `tablename` | `varchar(200) DEFAULT NULL COMMENT '表名'` |
| `name` | `varchar(200) NOT NULL COMMENT '收藏名称'` |
| `picture` | `varchar(200) NOT NULL COMMENT '收藏图片'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='收藏表'`。

### `token` — 顾客/管理员 Token 及过期时间；OTP 测试复用

来源 `db/jspmh50w9.sql:297`；分类：业务。未发现 INSERT VALUES。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `userid` | `bigint(20) NOT NULL COMMENT '用户id'` |
| `username` | `varchar(100) NOT NULL COMMENT '用户名'` |
| `tablename` | `varchar(100) DEFAULT NULL COMMENT '表名'` |
| `role` | `varchar(100) DEFAULT NULL COMMENT '角色'` |
| `token` | `varchar(200) NOT NULL COMMENT '密码'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '新增时间'` |
| `expiratedtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '过期时间'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='token表'`。

### `users` — 后台账号

来源 `db/jspmh50w9.sql:326`；分类：业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `username` | `varchar(100) NOT NULL COMMENT '用户名'` |
| `password` | `varchar(100) NOT NULL COMMENT '密码'` |
| `role` | `varchar(100) DEFAULT '管理员' COMMENT '角色'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '新增时间'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='用户表'`。

### `xiaochileixing` — 菜品分类

来源 `db/jspmh50w9.sql:353`；分类：业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `xiaochileixing` | `varchar(200) NOT NULL COMMENT '菜品类型'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='菜品类型'`。

### `xiaochixinxi` — 菜品、图片、价格、浏览计数

来源 `db/jspmh50w9.sql:378`；分类：业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `xinxibianhao` | `varchar(200) NOT NULL COMMENT '信息编号'` |
| `mendianmingcheng` | `varchar(200) DEFAULT NULL COMMENT '门店名称'` |
| `xiaochimingcheng` | `varchar(200) NOT NULL COMMENT '菜品名称'` |
| `xiaochileixing` | `varchar(200) DEFAULT NULL COMMENT '菜品类型'` |
| `jianjie` | `longtext COMMENT '简介'` |
| `meishitupian` | `varchar(200) DEFAULT NULL COMMENT '美食图片'` |
| `shangjiariqi` | `date DEFAULT NULL COMMENT '上架日期'` |
| `thumbsupnum` | `int(11) DEFAULT '0' COMMENT '赞'` |
| `crazilynum` | `int(11) DEFAULT '0' COMMENT '踩'` |
| `clicktime` | `datetime DEFAULT NULL COMMENT '最近点击时间'` |
| `clicknum` | `int(11) DEFAULT '0' COMMENT '点击次数'` |
| `price` | `float NOT NULL COMMENT '价格'` |

索引及约束：`PRIMARY KEY (id)`；`UNIQUE KEY xinxibianhao (xinxibianhao)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='菜品信息'`。

### `yonghu` — 顾客账户及旧余额；OTP 测试复用

来源 `db/jspmh50w9.sql:415`；分类：业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `gerenzhanghao` | `varchar(200) NOT NULL COMMENT '个人账号'` |
| `mima` | `varchar(200) NOT NULL COMMENT '密码'` |
| `xingming` | `varchar(200) NOT NULL COMMENT '姓名'` |
| `xingbie` | `varchar(200) DEFAULT NULL COMMENT '性别'` |
| `nianling` | `int(11) DEFAULT NULL COMMENT '年龄'` |
| `shenfenzhenghaoma` | `varchar(200) DEFAULT NULL COMMENT '身份证号码'` |
| `shoujihaoma` | `varchar(200) DEFAULT NULL COMMENT '手机号码'` |
| `xiangpian` | `varchar(200) DEFAULT NULL COMMENT '相片'` |
| `money` | `float DEFAULT '0' COMMENT '余额'` |

索引及约束：`PRIMARY KEY (id)`；`UNIQUE KEY gerenzhanghao (gerenzhanghao)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='用户'`。

### `yuyuexinxi` — 门店预约及审核

来源 `db/jspmh50w9.sql:449`；分类：遗留业务。有 INSERT 种子（未输出数据）。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL AUTO_INCREMENT COMMENT '主键'` |
| `addtime` | `timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间'` |
| `yuyuebianhao` | `varchar(200) NOT NULL COMMENT '预约编号'` |
| `mendianmingcheng` | `varchar(200) DEFAULT NULL COMMENT '门店名称'` |
| `mendiandizhi` | `varchar(200) DEFAULT NULL COMMENT '门店地址'` |
| `yuyuezhuangtai` | `varchar(200) DEFAULT NULL COMMENT '预约状态'` |
| `gerenzhanghao` | `varchar(200) DEFAULT NULL COMMENT '个人账号'` |
| `xingming` | `varchar(200) DEFAULT NULL COMMENT '姓名'` |
| `shenqingriqi` | `date DEFAULT NULL COMMENT '申请日期'` |
| `sfsh` | `varchar(200) DEFAULT '否' COMMENT '是否审核'` |
| `shhf` | `longtext COMMENT '审核回复'` |

索引及约束：`PRIMARY KEY (id)`；`UNIQUE KEY yuyuebianhao (yuyuebianhao)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='预约信息'`。

### `xiuhua_payment_attempts` — ЮKassa 测试台账；V13.2 后台依赖

来源 `db/migrations/V13_yookassa_test.sql:3`；分类：测试迁移。未发现 INSERT VALUES。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `BIGINT NOT NULL AUTO_INCREMENT` |
| `order_prefix` | `VARCHAR(40) NOT NULL` |
| `user_id` | `BIGINT NOT NULL` |
| `amount` | `DECIMAL(12,2) NOT NULL` |
| `payment_id` | `VARCHAR(80) DEFAULT NULL` |
| `confirmation_url` | `VARCHAR(1500) DEFAULT NULL` |
| `idempotence_key` | `VARCHAR(36) NOT NULL` |
| `status` | `VARCHAR(32) NOT NULL DEFAULT 'creating'` |
| `created_at` | `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP` |
| `updated_at` | `TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP` |

索引及约束：`PRIMARY KEY (id)`；`UNIQUE KEY uq_xh_payment_order (order_prefix)`；`UNIQUE KEY uq_xh_payment_id (payment_id)`；`UNIQUE KEY uq_xh_payment_idem (idempotence_key)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`。

### `sys_user` — resources/doc 模板 SQL，非基础 Compose 初始化

来源 `src/main/resources/doc/sys_user.sql:24`；分类：独立历史样例。未发现 INSERT VALUES。

| 字段 | DDL 类型、默认值、NULL 与说明 |
|---|---|
| `id` | `bigint(20) NOT NULL COMMENT '用户ID'` |
| `name` | `varchar(50) DEFAULT NULL COMMENT '用户名'` |
| `age` | `int(3) DEFAULT NULL COMMENT '用户年龄'` |
| `type` | `int(1) DEFAULT '0' COMMENT '0、禁用 1、正常, 如果使用tinyint(1)，mysql连接没加tinyInt1isBit=false，默认mysql驱动会把值转成boolean'` |
| `ctime` | `datetime DEFAULT NULL COMMENT '自定义填充的创建时间'` |

索引及约束：`PRIMARY KEY (id)`。

表选项：`ENGINE=InnoDB DEFAULT CHARSET=utf8 COMMENT='系统用户表'`。

## 4. ER 逻辑关系（非物理外键）

图的虚线表示应用层引用/潜在多态字段；不是实际 FK 或级联约束。生产实际基数待查。

```mermaid
erDiagram
 YONGHU ||..o{ ADDRESS : userid
 YONGHU ||..o{ CART : userid
 YONGHU ||..o{ ORDERS : userid
 YONGHU ||..o{ TOKEN : userid_tableName
 USERS ||..o{ TOKEN : userid_tableName
 YONGHU ||..o{ CHAT : userid
 USERS ||..o{ CHAT : adminid
 YONGHU ||..o{ STOREUP : userid
 XIAOCHIXINXI ||..o{ CART : goodid_tablename
 XIAOCHIXINXI ||..o{ ORDERS : goodid_tablename
 XIAOCHIXINXI ||..o{ DISCUSSXIAOCHIXINXI : refid
 MENDIANXINXI ||..o{ DISCUSSMENDIANXINXI : refid
 YONGHU ||..o{ DISCUSSXIAOCHIXINXI : userid
 YONGHU ||..o{ DISCUSSMENDIANXINXI : userid
 XIAOCHILEIXING ||..o{ XIAOCHIXINXI : category_name
 MENDIANXINXI ||..o{ XIAOCHIXINXI : store_name
 MENDIANXINXI ||..o{ YUYUEXINXI : store_name
 YONGHU ||..o{ YUYUEXINXI : account_name
 YONGHU ||..o{ XIUHUA_PAYMENT_ATTEMPTS : user_id
 XIUHUA_PAYMENT_ATTEMPTS o|..o{ ORDERS : order_prefix_and_owner
```

订单组没有独立 header：`orders.orderid` 唯一，现代订单 `XH` + 32 位 hex + 2 位行序号；`xiuhua_payment_attempts.order_prefix` 唯一，按 prefix/userid 连接；旧订单不一定有新格式或台账，不能简单 substring 合并。`token.tablename`、`cart/ orders.tablename`、`storeup.tablename` 表示多态关系，用户/商品 ID 本身不一定全局唯一。`xiaochixinxi.mendianmingcheng/xiaochileixing` 用名称而非外键；更名需要考虑一致性。

## 5. 业务数据流及一致性风险

| 场景 | 当前实现 | 风险与建议 |
|---|---|---|
| 顾客注册与登录 | `yonghu` 唯一账号、密码 PBKDF2；测试 OTP 复用表；普通 Token 过期和替换 | `users.username`、`token.token` 及 `(userid,role)` 无 DDL 唯一索引；多实例竞态、同名账号、重复 token 查询待测；真实手机账号需唯一规范化策略 |
| 购物车 | `cart` 客户端实体，结算重新读取菜价 | 归属/数量校验不完整；缺 `(userid,tablename,goodid)` 唯一约束；重复条目/跨用户写入风险 |
| 地址 | `address.isdefault` 文本“是/否”，控制器先取消旧默认再更新 | 多次 service 调用不在统一 controller 事务内；并发可能出现多个默认或无默认；实际复现未测 |
| 新订单 | `CheckoutServiceImpl` 服务层事务；`orders.orderid` 唯一；首行作幂等查重；订单明细保存地址快照 | 并发重试可能唯一键异常；没有 header，旧接口可修改金额/状态；`id` 自生成跨实例需核验；无库存与配送费用 |
| 金额 | `xiaochixinxi.price`, `cart.price`, `orders.price/total`, `yonghu.money` 为 float；结算先 BigDecimal 再转 float；支付 amount decimal(12,2) | 精度/舍入、金额上限不一致（结算10,000,000，支付1,000,000），零价菜可结算但付款拒绝；未复现。建议金额 DECIMAL 或最小货币单位及迁移核对 |
| 支付 | 一组一行 `xiuhua_payment_attempts`，status 与履约独立，外部 API 再验证 | 取消后覆盖尝试，缺完整支付事件/退款/对账；无 FK；多实例与回调并发待测 |
| 订单履约 | `orders.status` 字符串，现代订单整组事务，旧订单手工已支付 | 旧入口绕过状态机、取消已付款未自动退款；需真实业务规则与权限，保留历史 |
| 图片 | `xiaochixinxi.meishitupian` 引用路径；另有 media 原图映射和 uploads | DB/FS 不是统一事务；文件移动与 DB 更新间失败造成孤立图或失效引用；备份要同步 |
| 个人数据 | `yonghu` 仍有 `shenfenzhenghaoma`、性别、年龄，前端隐藏不等于删除；订单地址含姓名/手机号快照 | 最小化与合法保留期；不擅自删除历史记录；通用查询需限制；数据库备份/日志保护 |
| 编码与索引 | 主体 MySQL utf8（非 utf8mb4），大部分只有主键；少数唯一键 | 四字节 Unicode、分页/关联性能、中文/俄文排序；先检查真实结构、EXPLAIN 及数据量，分阶段升级 |

## 6. 生产结构核实（尚未执行）

使用有权限的只读 DB 账号，在正确服务器、正确库运行，不打印业务明细。以下示例仅返回结构/聚合，敏感表输出不得包含真实密码/Token/个人信息：

```sql
SELECT VERSION();
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
  FROM information_schema.TABLES WHERE TABLE_SCHEMA=DATABASE()
  ORDER BY TABLE_NAME;
SELECT TABLE_NAME,COLUMN_NAME,COLUMN_TYPE,IS_NULLABLE,COLUMN_DEFAULT,EXTRA
  FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
  ORDER BY TABLE_NAME,ORDINAL_POSITION;
SELECT TABLE_NAME,INDEX_NAME,NON_UNIQUE,SEQ_IN_INDEX,COLUMN_NAME
  FROM information_schema.STATISTICS WHERE TABLE_SCHEMA=DATABASE()
  ORDER BY TABLE_NAME,INDEX_NAME,SEQ_IN_INDEX;
SELECT TABLE_NAME,CONSTRAINT_NAME,REFERENCED_TABLE_NAME
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA=DATABASE() AND REFERENCED_TABLE_NAME IS NOT NULL;
```

在隔离副本做孤立订单/购物车/图片引用、重复账号/Token/默认地址、现代分组与支付台账金额、状态、归属核对；所有发现记录数量及修复方案，不将真实内容导入 AI。示例结构可能不等于实际库，先确认 `DATABASE()` 非空及 `xiuhua_payment_attempts` 已存在再进行特定检查。

## 7. 初始化、迁移、备份恢复

- 新空测试库由 `mysql:5.7` entrypoint 挂载 `db/jspmh50w9.sql` 一次初始化；示例数据不能当正式菜单、账号、营业价格。真实业务库不要重新执行。测试 V13 支付在隔离库明确应用 `db/migrations/V13_yookassa_test.sql`，验证实际表、唯一索引和 `AdminPaymentOrdersController` 查询，未迁移时后台会因 LEFT JOIN 缺表失败。
- 生产迁移需要版本化 SQL、预检、备份、校验、幂等与回滚；旧数据保留；不要执行 `DROP`/`TRUNCATE` 或 `down -v`。如用户选择不迁移旧网站图片，仍应保留旧服务器原数据。迁移工具未发现 Flyway/Liquibase；当前为手工 SQL。
- 先按真实 schema 制定备份策略，使用受限账户 `mysqldump --single-transaction --routines --triggers`（安全传凭据），与两个图片存储保持一致快照；恢复至独立容器/卷并核对完整性。新旧业务并行时禁止无协调双写。实际备份及恢复未验证，本次无 DB 操作。

## 证据、版本与维护约定

- **[CODE] 源码确认**：本次直接检查 `xiuhua.zip` 解包副本；标注代码行为不等于运行验证。**[CONFIG] 配置确认**：区分仓库配置和用户提供的真实服务器输出。
- **[HISTORY] 历史记录确认**：旧知识库、历史对话摘要或源码内升级说明曾记载；不等于对应补丁已安装。**[USER] 用户测试确认**：用户实际日志或明确口头确认，保留其范围。**[AUTO] 自动测试确认**：本次实际执行的独立测试，非整站测试。
- **[INFERRED] 合理推断**、**[UNKNOWN] 待确认**、**[PROPOSED] 开发建议**：不可当作已完成事项。状态 `NOT_RUN` 表示未执行，`PASS` 只对所列测试范围有效。
- 证据索引：S1=本次上传 `xiuhua.zip`；S2=包内各版本说明、备份及脚本；H1=历史开发对话及可见摘要；H2=旧知识库（2026-12-10，旧包未能复核）；H3=本对话真实服务器日志及用户确认；H4=`Xiuhua_Website_Launch_and_DNS.md`、`Xiuhua_Prelaunch_Guide.md`（历史规划）；H5=`NETWORK_TIMEOUT_INCIDENT_20261211.md`（同日专项档案，详细日志与交接）；A1=本次静态清单与独立测试。历史资料未必完整，优先使用新证据，生产配置以服务器实际输出为准。
- 维护时保留历史及 MOD/TODO/BUG/TC 编号；旧 `CODE_MAP.md`、`TEST_CASES.md` 和网络故障专项档案本次不覆盖，后续需按本版证据更新。应用补丁必须同步更新软件版本、用户可见版本、静态缓存版本；文档版本单独管理。禁止记录真实密码、Token、密钥、个人信息或订单明细。所有生产写操作、迁移和安全测试须另行授权、备份及验收。
