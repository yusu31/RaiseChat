# 1段目: ビルド
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
# 依存の取得を先に分け、ソースだけ直したときに取り直さない
COPY gradle/ gradle/
COPY gradlew build.gradle settings.gradle ./
RUN sh ./gradlew dependencies --no-daemon
COPY src/ src/
RUN sh ./gradlew bootJar --no-daemon

# 2段目: 実行。root では動かさない
FROM eclipse-temurin:25-jre
WORKDIR /app
COPY --from=build /app/build/libs/*.jar app.jar
USER 1000
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
