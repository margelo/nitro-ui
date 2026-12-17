#!/usr/bin/env bash
set -euo pipefail

arm=$1
root="$GITHUB_WORKSPACE"
benchmark="$root/trusted/scripts/performance"
docker build --tag nitro-fork-builder - < "$benchmark/fork/build.Dockerfile"
# Block runner, private networks and the cloud instance metadata endpoint. Public
# registries remain reachable for npm, Gradle and anonymous Git submodules.
docker network create --ipv6=false -o com.docker.network.bridge.name=nitro-build nitro-build
sudo iptables -I INPUT -i nitro-build -j DROP
for network in 0.0.0.0/8 10.0.0.0/8 100.64.0.0/10 127.0.0.0/8 169.254.0.0/16 172.16.0.0/12 192.168.0.0/16 168.63.129.16/32; do
  sudo iptables -I DOCKER-USER -i nitro-build -d "$network" -j DROP
done

# stdout is controlled by the fork. Disable Actions workflow commands in this log.
marker=$(cat /proc/sys/kernel/random/uuid)
printf '::stop-commands::%s\n' "$marker"
trap 'printf "::%s::\n" "$marker"' EXIT
docker run --name nitro-fork-arm --network nitro-build --cap-drop ALL \
  --security-opt no-new-privileges --pids-limit 4096 \
  --mount "type=bind,src=$root/source,dst=/source,readonly" \
  --mount "type=bind,src=$benchmark,dst=/benchmark,readonly" \
  --mount "type=bind,src=$root/trusted/scripts/android/maven-central-mirror.init.gradle,dst=/home/ubuntu/.gradle/init.d/maven-central-mirror.init.gradle,readonly" \
  --mount "type=bind,src=$ANDROID_HOME,dst=/opt/android,readonly" \
  --mount "type=bind,src=$(realpath "$(command -v bun)"),dst=/usr/local/bin/bun,readonly" \
  nitro-fork-builder bash /benchmark/fork/build-arm.sh "$arm"

docker cp nitro-fork-arm:/home/ubuntu/app.apk - | python3 -I "$benchmark/fork/export_apk.py" "$RUNNER_TEMP/exported.apk"
bash "$benchmark/fork/sign-apk.sh" "$arm" "$RUNNER_TEMP/exported.apk" "$RUNNER_TEMP/$arm.apk"
