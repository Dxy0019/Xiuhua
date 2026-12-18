# 菜单与后台接口盘点

更新日期：2026-12-18。范围为完整业务系统的菜单、后台及关联账户、媒体、门店、订单和购物车。以下 140 条映射来自 `Xiuhua_Source_Clean/src/main/java/com/controller`。路径省略应用前缀 `/jspmh50w9`；“未限定”表示源码注解未限定 HTTP 方法。“常规拦截”只说明未标注 `IgnoreAuth`，具体角色和数据权限仍需按拦截器与业务代码核实。

- 首页 `front/assets/site.js` 使用 `xiaochixinxi/list` 获取菜单，并请求 `site-media/manifest`。旧菜单页面另有 `autoSort` 调用。
- 后台菜品表单 `jsp/modules/xiaochixinxi/add-or-update.jsp` 使用分类选项、菜品详情和保存/更新接口。分类表单使用自己的详情、保存及更新接口。
- 优先核对 `page/list/lists/query`、`info/detail`、`save/add` 的调用方与行为差异。分类选项与分类列表也是清理候选，迁移前保留实际使用的入口。

### XiaochixinxiController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/xiaochixinxi/page` | 未限定 | 常规拦截 | 57 |
| `/xiaochixinxi/list` | 未限定 | IgnoreAuth | 71 |
| `/xiaochixinxi/lists` | 未限定 | 常规拦截 | 82 |
| `/xiaochixinxi/query` | 未限定 | 常规拦截 | 92 |
| `/xiaochixinxi/info/{id}` | 未限定 | 常规拦截 | 103 |
| `/xiaochixinxi/detail/{id}` | 未限定 | 常规拦截 | 115 |
| `/xiaochixinxi/thumbsup/{id}` | 未限定 | 常规拦截 | 129 |
| `/xiaochixinxi/save` | 未限定 | 常规拦截 | 144 |
| `/xiaochixinxi/add` | 未限定 | IgnoreAuth | 157 |
| `/xiaochixinxi/update` | 未限定 | 常规拦截 | 169 |
| `/xiaochixinxi/delete` | 未限定 | 常规拦截 | 180 |
| `/xiaochixinxi/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 189 |
| `/xiaochixinxi/autoSort` | 未限定 | IgnoreAuth | 234 |

### XiaochileixingController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/xiaochileixing/page` | 未限定 | 常规拦截 | 57 |
| `/xiaochileixing/list` | 未限定 | 常规拦截 | 70 |
| `/xiaochileixing/lists` | 未限定 | 常规拦截 | 81 |
| `/xiaochileixing/query` | 未限定 | 常规拦截 | 91 |
| `/xiaochileixing/info/{id}` | 未限定 | 常规拦截 | 102 |
| `/xiaochileixing/detail/{id}` | 未限定 | 常规拦截 | 111 |
| `/xiaochileixing/save` | 未限定 | 常规拦截 | 123 |
| `/xiaochileixing/add` | 未限定 | 常规拦截 | 135 |
| `/xiaochileixing/update` | 未限定 | 常规拦截 | 147 |
| `/xiaochileixing/delete` | 未限定 | 常规拦截 | 158 |
| `/xiaochileixing/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 167 |

### SiteMediaController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/site-media/manifest` | GET | IgnoreAuth | 101 |
| `/site-media/image/{slot}` | GET | IgnoreAuth | 135 |
| `/site-media/dish/{id}` | GET | IgnoreAuth | 156 |
| `/site-media/admin/status` | GET | 常规拦截 | 184 |
| `/site-media/admin/upload` | POST | 常规拦截 | 251 |
| `/site-media/admin/reset` | POST | 常规拦截 | 262 |
| `/site-media/admin/dishes` | GET | 常规拦截 | 310 |
| `/site-media/admin/dish-upload` | POST | 常规拦截 | 333 |
| `/site-media/admin/dish-reset` | POST | 常规拦截 | 357 |

### FileController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/file/upload` | 未限定 | 常规拦截 | 38 |
| `/file/download` | 未限定 | IgnoreAuth | 65 |

### ConfigController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/config/page` | 未限定 | 常规拦截 | 37 |
| `/config/list` | 未限定 | IgnoreAuth | 48 |
| `/config/info/{id}` | 未限定 | 常规拦截 | 58 |
| `/config/detail/{id}` | 未限定 | IgnoreAuth | 68 |
| `/config/info` | 未限定 | 常规拦截 | 77 |
| `/config/save` | POST | 常规拦截 | 86 |
| `/config/update` | 未限定 | 常规拦截 | 96 |
| `/config/delete` | 未限定 | 常规拦截 | 106 |

### UserController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/users/login` | POST | IgnoreAuth | 52 |
| `/users/register` | POST | IgnoreAuth | 73 |
| `/users/logout` | GET/POST | 常规拦截 | 78 |
| `/users/resetPass` | 未限定 | 常规拦截 | 89 |
| `/users/changePassword` | POST | 常规拦截 | 94 |
| `/users/page` | 未限定 | 常规拦截 | 112 |
| `/users/list` | 未限定 | 常规拦截 | 122 |
| `/users/info/{id}` | 未限定 | 常规拦截 | 132 |
| `/users/session` | 未限定 | 常规拦截 | 141 |
| `/users/save` | POST | 常规拦截 | 151 |
| `/users/update` | 未限定 | 常规拦截 | 166 |
| `/users/delete` | 未限定 | 常规拦截 | 186 |

### YonghuController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/yonghu/login` | POST | IgnoreAuth | 65 |
| `/yonghu/register` | POST | IgnoreAuth | 88 |
| `/yonghu/logout` | GET/POST | 常规拦截 | 119 |
| `/yonghu/session` | 未限定 | 常规拦截 | 130 |
| `/yonghu/resetPass` | 未限定 | 常规拦截 | 140 |
| `/yonghu/changePassword` | POST | 常规拦截 | 146 |
| `/yonghu/page` | 未限定 | 常规拦截 | 167 |
| `/yonghu/list` | 未限定 | 常规拦截 | 180 |
| `/yonghu/lists` | 未限定 | 常规拦截 | 191 |
| `/yonghu/query` | 未限定 | 常规拦截 | 201 |
| `/yonghu/info/{id}` | 未限定 | 常规拦截 | 212 |
| `/yonghu/detail/{id}` | 未限定 | 常规拦截 | 222 |
| `/yonghu/save` | 未限定 | 常规拦截 | 241 |
| `/yonghu/add` | 未限定 | 常规拦截 | 260 |
| `/yonghu/update` | 未限定 | 常规拦截 | 279 |
| `/yonghu/delete` | 未限定 | 常规拦截 | 312 |
| `/yonghu/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 321 |

### OrdersController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/orders/admin/transition` | POST | 常规拦截 | 81 |
| `/orders/page` | 未限定 | 常规拦截 | 137 |
| `/orders/list` | 未限定 | 常规拦截 | 153 |
| `/orders/lists` | 未限定 | 常规拦截 | 165 |
| `/orders/query` | 未限定 | 常规拦截 | 176 |
| `/orders/info/{id}` | 未限定 | 常规拦截 | 188 |
| `/orders/detail/{id}` | 未限定 | 常规拦截 | 198 |
| `/orders/save` | 未限定 | 常规拦截 | 211 |
| `/orders/add` | 未限定 | 常规拦截 | 224 |
| `/orders/update` | 未限定 | 常规拦截 | 238 |
| `/orders/delete` | 未限定 | 常规拦截 | 264 |
| `/orders/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 274 |

### AdminPaymentOrdersController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/orders/admin/payment-page` | GET | 常规拦截 | 27 |

### CartController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/cart/page` | 未限定 | 常规拦截 | 57 |
| `/cart/list` | 未限定 | 常规拦截 | 73 |
| `/cart/lists` | 未限定 | 常规拦截 | 84 |
| `/cart/query` | 未限定 | 常规拦截 | 94 |
| `/cart/info/{id}` | 未限定 | 常规拦截 | 105 |
| `/cart/detail/{id}` | 未限定 | 常规拦截 | 114 |
| `/cart/save` | 未限定 | 常规拦截 | 126 |
| `/cart/add` | 未限定 | 常规拦截 | 139 |
| `/cart/update` | 未限定 | 常规拦截 | 151 |
| `/cart/delete` | 未限定 | 常规拦截 | 162 |
| `/cart/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 171 |

### CheckoutController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/checkout/submit` | POST | 常规拦截 | 18 |

### CommonController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/location` | 未限定 | 常规拦截 | 54 |
| `/matchFace` | 未限定 | 常规拦截 | 73 |
| `/option/{tableName}/{columnName}` | 未限定 | 常规拦截 | 115 |
| `/follow/{tableName}/{columnName}` | 未限定 | IgnoreAuth | 137 |
| `/sh/{tableName}` | 未限定 | IgnoreAuth | 154 |
| `/remind/{tableName}/{columnName}/{type}` | 未限定 | 常规拦截 | 169 |
| `/cal/{tableName}/{columnName}` | 未限定 | IgnoreAuth | 205 |
| `/group/{tableName}/{columnName}` | 未限定 | IgnoreAuth | 218 |
| `/value/{tableName}/{xColumnName}/{yColumnName}` | 未限定 | IgnoreAuth | 231 |

### MendianxinxiController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/mendianxinxi/page` | 未限定 | 常规拦截 | 57 |
| `/mendianxinxi/list` | 未限定 | IgnoreAuth | 71 |
| `/mendianxinxi/lists` | 未限定 | 常规拦截 | 82 |
| `/mendianxinxi/query` | 未限定 | 常规拦截 | 92 |
| `/mendianxinxi/info/{id}` | 未限定 | 常规拦截 | 103 |
| `/mendianxinxi/detail/{id}` | 未限定 | 常规拦截 | 112 |
| `/mendianxinxi/thumbsup/{id}` | 未限定 | 常规拦截 | 123 |
| `/mendianxinxi/save` | 未限定 | 常规拦截 | 138 |
| `/mendianxinxi/add` | 未限定 | IgnoreAuth | 151 |
| `/mendianxinxi/update` | 未限定 | 常规拦截 | 163 |
| `/mendianxinxi/delete` | 未限定 | 常规拦截 | 174 |
| `/mendianxinxi/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 183 |

### DiscussxiaochixinxiController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/discussxiaochixinxi/page` | 未限定 | 常规拦截 | 57 |
| `/discussxiaochixinxi/list` | 未限定 | IgnoreAuth | 71 |
| `/discussxiaochixinxi/lists` | 未限定 | 常规拦截 | 82 |
| `/discussxiaochixinxi/query` | 未限定 | 常规拦截 | 92 |
| `/discussxiaochixinxi/info/{id}` | 未限定 | 常规拦截 | 103 |
| `/discussxiaochixinxi/detail/{id}` | 未限定 | 常规拦截 | 112 |
| `/discussxiaochixinxi/save` | 未限定 | 常规拦截 | 124 |
| `/discussxiaochixinxi/add` | 未限定 | 常规拦截 | 136 |
| `/discussxiaochixinxi/update` | 未限定 | 常规拦截 | 148 |
| `/discussxiaochixinxi/delete` | 未限定 | 常规拦截 | 159 |
| `/discussxiaochixinxi/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 168 |

### YuyuexinxiController

| 路径 | 方法 | 标注 | 源码行 |
|---|---|---|---:|
| `/yuyuexinxi/page` | 未限定 | 常规拦截 | 57 |
| `/yuyuexinxi/list` | 未限定 | 常规拦截 | 74 |
| `/yuyuexinxi/lists` | 未限定 | 常规拦截 | 85 |
| `/yuyuexinxi/query` | 未限定 | 常规拦截 | 95 |
| `/yuyuexinxi/info/{id}` | 未限定 | 常规拦截 | 106 |
| `/yuyuexinxi/detail/{id}` | 未限定 | 常规拦截 | 115 |
| `/yuyuexinxi/save` | 未限定 | 常规拦截 | 127 |
| `/yuyuexinxi/add` | 未限定 | 常规拦截 | 139 |
| `/yuyuexinxi/update` | 未限定 | 常规拦截 | 151 |
| `/yuyuexinxi/delete` | 未限定 | 常规拦截 | 162 |
| `/yuyuexinxi/remind/{columnName}/{type}` | 未限定 | 常规拦截 | 171 |

