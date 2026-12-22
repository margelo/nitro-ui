set -e
R=.review-revs
SRC=packages/nitro-ui-renderer/src
rm -rf "$R"
mkdir -p "$R/base/$SRC" "$R/head/$SRC"
if grep -q 'hex3:' "$SRC/normalizeColor.ts"; then SIDE=base; OTHER=head; FLAG=; else SIDE=head; OTHER=base; FLAG=-R; fi
cp "$SRC/ColorValue.ts" "$R/base/$SRC/"
cp "$SRC/ColorValue.ts" "$R/head/$SRC/"
cp "$SRC/normalizeColor.ts" "$R/$SIDE/$SRC/normalizeColor.ts"
cp "$SRC/normalizeColor.ts" "$R/$OTHER/$SRC/normalizeColor.ts"
patch $FLAG --no-backup-if-mismatch "$R/$OTHER/$SRC/normalizeColor.ts" < scripts/review/color.patch
echo "CHECKOUT_SIDE=$SIDE reconstructed=$OTHER"
md5sum "$R/base/$SRC/normalizeColor.ts" "$R/head/$SRC/normalizeColor.ts"
grep -c 'hex3' "$R/base/$SRC/normalizeColor.ts" | sed 's/^/BASE_HEX3_REFS=/'
grep -c 'charCodeAt(0) === 35' "$R/head/$SRC/normalizeColor.ts" | sed 's/^/HEAD_FASTPATH=/'
