# Xiuhua V5: durable legacy uploads / 菜品图片持久化修复
# Local development only; this legacy application is not production-hardened.
FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /project
COPY pom.xml ./
COPY src ./src
COPY docker/config.properties ./src/main/resources/config.properties
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -DfailIfNoTests=true clean package \
    && test -f target/xiuhua.war

FROM tomcat:9.0-jdk17-temurin
RUN rm -rf /usr/local/tomcat/webapps/*
COPY --from=builder /project/target/xiuhua.war /tmp/xiuhua.war
# Extract before container creation: /upload can now be safely bind-mounted.
RUN mkdir -p /usr/local/tomcat/webapps/xiuhua \
    && cd /usr/local/tomcat/webapps/xiuhua \
    && jar -xf /tmp/xiuhua.war \
    && rm /tmp/xiuhua.war \
    && mkdir -p /opt/xiuhua-default-uploads \
    && cp -a /usr/local/tomcat/webapps/xiuhua/upload/. /opt/xiuhua-default-uploads/
COPY docker/xiuhua-start.sh /usr/local/bin/xiuhua-start.sh
RUN chmod 755 /usr/local/bin/xiuhua-start.sh
EXPOSE 8080
CMD ["/usr/local/bin/xiuhua-start.sh"]
