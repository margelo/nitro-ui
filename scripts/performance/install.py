import re
import subprocess
import time
from xml.etree import ElementTree


PLAY_PROTECT = "com.android.vending/com.google.android.finsky.protectdialogs.activity.PlayProtectDialogsActivity"


def upload_consent_button(xml):
    try:
        screen = ElementTree.fromstring(xml)
    except ElementTree.ParseError:
        return None
    nodes = screen.findall(".//node[@package='com.android.vending']")
    labels = {node.get("text"): node for node in nodes}
    if "Send app for a security check?" not in labels or "Don't send" not in labels:
        return None
    button = labels["Don't send"]
    bounds = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", button.get("bounds", ""))
    if bounds is None or button.get("enabled") != "true":
        return None
    left, top, right, bottom = map(int, bounds.groups())
    return (left + right) // 2, (top + bottom) // 2


def focused_window(adb):
    return subprocess.check_output([*adb, "shell", "dumpsys window | sed -n '/mCurrentFocus/p'"], timeout=10, text=True)


def decline_optional_upload(adb):
    focus = focused_window(adb)
    if PLAY_PROTECT not in focus:
        return
    path = "/data/local/tmp/nitro-install-consent.xml"
    dump = f"rm -f {path} && uiautomator dump {path} >/dev/null && cat {path}"
    try:
        snapshot = subprocess.run([*adb, "shell", dump], capture_output=True, timeout=15)
    except subprocess.TimeoutExpired:
        return
    if snapshot.returncode:
        return
    button = upload_consent_button(snapshot.stdout)
    if button is not None and focused_window(adb) == focus:
        x, y = button
        subprocess.run([*adb, "shell", "input", "tap", str(x), str(y)], check=True, timeout=10)
        print("Declined optional Play Protect APK upload", flush=True)


def install(adb, apk):
    deadline = time.monotonic() + 300
    command = [*adb, "install", "-r", apk]
    with subprocess.Popen(command) as process:
        try:
            while time.monotonic() < deadline:
                try:
                    status = process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    decline_optional_upload(adb)
                    continue
                if status:
                    raise subprocess.CalledProcessError(status, command)
                return
            raise TimeoutError(f"Android did not finish installing {apk} within 300 seconds")
        finally:
            if process.poll() is None:
                process.kill()
