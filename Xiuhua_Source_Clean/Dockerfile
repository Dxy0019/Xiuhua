# Xiuhua V5: durable legacy uploads / 菜品图片持久化修复
# Local development only; this legacy application is not production-hardened.
FROM maven:3.8.8-eclipse-temurin-8 AS builder
WORKDIR /project
COPY pom.xml ./
COPY src ./src
COPY docker/config.properties ./src/main/resources/config.properties
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -DskipTests clean package \
    && test -f target/jspmh50w9.war

FROM tomcat:9.0-jdk8-temurin
RUN rm -rf /usr/local/tomcat/webapps/*
COPY --from=builder /project/target/jspmh50w9.war /tmp/jspmh50w9.war
# Extract before container creation: /upload can now be safely bind-mounted.
RUN mkdir -p /usr/local/tomcat/webapps/jspmh50w9 \
    && cd /usr/local/tomcat/webapps/jspmh50w9 \
    && jar -xf /tmp/jspmh50w9.war \
    && rm /tmp/jspmh50w9.war \
    && mkdir -p /opt/xiuhua-default-uploads \
    && cp -a /usr/local/tomcat/webapps/jspmh50w9/upload/. /opt/xiuhua-default-uploads/
COPY docker/xiuhua-start.sh /usr/local/bin/xiuhua-start.sh
RUN chmod 755 /usr/local/bin/xiuhua-start.sh
EXPOSE 8080
CMD ["/usr/local/bin/xiuhua-start.sh"]
