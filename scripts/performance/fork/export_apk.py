"""Copy one regular APK from docker cp's stdout to a known host path."""

import shutil
import sys
import tarfile


with tarfile.open(fileobj=sys.stdin.buffer, mode="r|") as archive:
    member = archive.next()
    if member is None or member.name != "app.apk" or not member.isfile() or not 0 < member.size <= 256 * 1024 * 1024:
        raise SystemExit("The build must produce one regular APK of at most 256 MiB.")
    with archive.extractfile(member) as source, open(sys.argv[1], "xb") as target:
        shutil.copyfileobj(source, target)
    if archive.next() is not None:
        raise SystemExit("Unexpected additional entries in the APK export.")
