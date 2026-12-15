set -e
cp apps/example/android/gradlew cc-fixture/
cp -r apps/example/android/gradle cc-fixture/
chmod +x cc-fixture/gradlew cc-fixture/run.sh
cd cc-fixture
mkdir -p input/svg input/drawable-hdpi input/font
SVG='<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="#000000"/></svg>'
printf '%s' "$SVG" > input/svg/a.svg
printf '%s' "$SVG" > input/svg/.hidden.svg
printf '\x00\x05\x16\x07\x00\x02\x00\x00Mac OS X        garbage' > input/svg/._a.svg
printf '\x00\x05\x16\x07' > input/drawable-hdpi/._x.png
printf '\x89PNG\r\n\x1a\nfake' > input/drawable-hdpi/x.png
printf 'fontbytes' > input/font/f.ttf
./gradlew --no-daemon --version > /dev/null