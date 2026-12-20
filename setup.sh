set -e
mkdir -p glass-a11y-probe/Sources/GlassA11y
cp packages/nitro-ui-glass/ios/GlassAccessibility.swift glass-a11y-probe/Sources/GlassA11y/GlassAccessibility.swift
xcodebuild -version