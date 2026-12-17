-keep @com.facebook.proguard.annotations.DoNotStrip class * { *; }
-keepclassmembers class * { @com.facebook.proguard.annotations.DoNotStrip *; }
-keep class com.facebook.hermes.intl.** { *; }
-keep class com.margelo.nitroui.runtime.** { *; }

# fbjni resolves its annotated classes and members from native code.
-keep @com.facebook.jni.annotations.DoNotStrip class * { *; }
-keep @com.facebook.jni.annotations.DoNotStripAny class * { *; }
-keepclassmembers class * { @com.facebook.jni.annotations.DoNotStrip *; }
