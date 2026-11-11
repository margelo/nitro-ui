# Example font

[Abel Regular](https://github.com/google/fonts/tree/main/ofl/abel) by Matthew Desmond is distributed unchanged under the SIL Open Font License 1.1. The copyright notice and license are in `OFL.txt`.

The Typography example selects its exact PostScript name, `Abel-Regular`. On iOS, the font is bundled with the target and registered in `UIAppFonts`. The Android build copies this directory into `assets/fonts`, where the renderer loads `fonts/Abel-Regular.ttf`. A missing custom face throws instead of silently selecting another font.

`fontFamily` selects a complete font face, including its weight. To select another custom weight, bundle and name that face explicitly. `fontWeight` applies to system fonts; non-regular system weights require Android 9 or later.
