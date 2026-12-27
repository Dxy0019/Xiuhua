# Local development only; this legacy application is not production-hardened.
FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /project
COPY pom.xml ./
COPY src ./src
COPY docker/config.properties ./src/main/resources/config.properties
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -DfailIfNoTests=true clean package \
    && test -f target/xiuhua.war \
    && awk -F, 'NR>1 {miss+=$8;hit+=$9;if($3 ~ /^OrderRules/) {rm+=$8;rh+=$9}} END {printf "UNIT line coverage %d/%d OrderRules %d/%d\n",hit,hit+miss,rh,rh+rm;if(!rh || rh/(rh+rm)<0.90)exit 1}' target/site/jacoco/jacoco.csv

# Independent QA target. Neither the agent nor the report tools go into the WAR or runtime.
FROM builder AS coverage
RUN --mount=type=cache,target=/root/.m2 \
    mkdir /coverage && cd /root/.m2/repository && \
    cp org/jacoco/org.jacoco.agent/0.8.12/*-runtime.jar /coverage/agent.jar && \
    cp org/jacoco/org.jacoco.core/0.8.12/*.jar /coverage/ && \
    cp org/ow2/asm/asm*/9.7/*.jar /coverage/
COPY qa/Coverage.java /coverage/
RUN javac -cp '/coverage/*' /coverage/Coverage.java

FROM tomcat:9.0-jdk17-temurin
RUN rm -rf /usr/local/tomcat/webapps/*
COPY --from=builder /project/target/xiuhua.war /tmp/xiuhua.war
# Extract before container creation: /upload can now be safely bind-mounted.
RUN mkdir -p /usr/local/tomcat/webapps/xiuhua \
    && cd /usr/local/tomcat/webapps/xiuhua \
    && jar -xf /tmp/xiuhua.war \
    && rm /tmp/xiuhua.war \
    && mkdir -p /usr/local/tomcat/webapps/xiuhua/upload
EXPOSE 8080
CMD ["/usr/local/tomcat/bin/catalina.sh", "run"]
