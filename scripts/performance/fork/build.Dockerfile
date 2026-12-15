FROM ubuntu:24.04@sha256:562111b88caa79c71391c0c4d3c2114a7d5c35915c20561fd893cb1e07929e6b
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends \
    build-essential ca-certificates clang cmake curl file git jq libicu-dev libreadline-dev zlib1g-dev ninja-build nodejs \
    openjdk-17-jdk-headless python3 rsync unzip zip && rm -rf /var/lib/apt/lists/*
ENV ANDROID_HOME=/opt/android JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64 \
    CC=clang CXX=clang++ CMAKE_BUILD_PARALLEL_LEVEL=2
USER ubuntu
WORKDIR /home/ubuntu
