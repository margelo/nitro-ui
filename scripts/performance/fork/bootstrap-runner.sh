#!/usr/bin/env bash
# Run as root on a new Ubuntu 24.04 x64 VM before issuing its one-job credential.
set -euo pipefail

export DEBIAN_FRONTEND=noninteractive
apt-get -o Acquire::Retries=3 update -qq
apt-get -o DPkg::Lock::Timeout=180 -o Acquire::Retries=3 install -y --no-install-recommends \
  ca-certificates curl docker.io git iptables jq libicu74 openjdk-21-jdk-headless python3 sudo unzip
systemctl enable --now docker

useradd --create-home --shell /bin/bash --groups docker nitro-runner
printf '%s\n' 'nitro-runner ALL=(root) NOPASSWD: /usr/sbin/iptables' > /etc/sudoers.d/nitro-runner
chmod 0440 /etc/sudoers.d/nitro-runner
visudo --check --file=/etc/sudoers.d/nitro-runner

downloads=$(mktemp -d)
cd "$downloads"
runner=actions-runner-linux-x64-2.338.2.tar.gz
curl --fail --silent --show-error --location --retry 3 -o "$runner" "https://github.com/actions/runner/releases/download/v2.338.2/$runner"
echo "baebf204307bac6193480852732f0aba2ae97b6c5597c244f4d5558390147c40  $runner" | sha256sum --check
runner_dir=/home/nitro-runner/actions-runner
install -d -o nitro-runner -g nitro-runner "$runner_dir"
tar --extract --gzip --file="$runner" --directory="$runner_dir" --no-same-owner
chown -R nitro-runner:nitro-runner "$runner_dir"
rm -- "$runner"

sdk=commandlinetools-linux-15859902_latest.zip
curl --fail --silent --show-error --location --retry 3 -o "$sdk" "https://dl.google.com/android/repository/$sdk"
echo "4e4c464f145a7512b57d088ac6c278c03c9eea610886b35a5e0804e74eedf583  $sdk" | sha256sum --check
mkdir -p /opt/android-sdk/cmdline-tools
unzip -q "$sdk" -d /opt/android-sdk/cmdline-tools
mv /opt/android-sdk/cmdline-tools/cmdline-tools /opt/android-sdk/cmdline-tools/latest
rm -- "$sdk"
cd /
rmdir "$downloads"
chown -R nitro-runner:nitro-runner /opt/android-sdk
# sdkmanager closes its input after the final license. Use its exit status for this pipeline.
(set +o pipefail; yes | runuser -u nitro-runner -- /opt/android-sdk/cmdline-tools/latest/bin/sdkmanager --sdk_root=/opt/android-sdk --licenses >/dev/null)

cat > /usr/local/sbin/nitro-start-runner <<'START'
#!/usr/bin/env bash
set -euo pipefail
cd /home/nitro-runner/actions-runner
exec runuser -u nitro-runner -- env -i \
  HOME=/home/nitro-runner USER=nitro-runner PATH=/usr/local/bin:/usr/bin:/bin \
  JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 ANDROID_HOME=/opt/android-sdk \
  bash -euc '
    ACTIONS_RUNNER_INPUT_JITCONFIG=$(cat)
    test -n "$ACTIONS_RUNNER_INPUT_JITCONFIG"
    export ACTIONS_RUNNER_INPUT_JITCONFIG
    exec ./run.sh
  '
START
chmod 0755 /usr/local/sbin/nitro-start-runner
