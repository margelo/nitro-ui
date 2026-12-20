set -e
mkdir -p glass-a11y-probe/Sources/GlassA11y
if [ -f packages/nitro-ui-glass/ios/GlassAccessibility.swift ]; then
  cp packages/nitro-ui-glass/ios/GlassAccessibility.swift glass-a11y-probe/Sources/GlassA11y/GlassAccessibility.swift
else
  echo 'BASE: GlassAccessibility.swift absent (AccessibleEffectView does not exist on base)'
  touch glass-a11y-probe/BASE_MARKER
fi
xcodebuild -version
xcrun simctl list runtimes 2>&1 | grep -i ios | head -5 || true