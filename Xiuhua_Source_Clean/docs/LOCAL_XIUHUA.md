# 本地完整版启动
更新日期 2026-12-23

应用实际部署目录为 /usr/local/tomcat/webapps/xiuhua，唯一应用路径为 /xiuhua。
旧 /jspmh50w9 路径返回 404。

在 Xiuhua_Source_Clean 目录运行
docker compose -p xiuhua_source_clean -f compose.yaml -f compose.local.yaml up -d --build web

前台 http://127.0.0.1:18096/xiuhua/front/index.jsp
后台 http://127.0.0.1:18096/xiuhua/jsp/login.jsp

现有数据库内部名称保持 jspmh50w9，连接配置无需迁移。不要重新初始化数据库或重复运行 V16。
上传图片及菜品图片的挂载位置已改为 xiuhua，继续沿用现有数据目录、图片配置和持久化媒体卷。
打包文件为 xiuhua.war。启动脚本直接启动 Tomcat，不创建旧路径或符号链接。
后台路由排除导航首项的相对地址，防止分类刷新时误识别为运营总览。