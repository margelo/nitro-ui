# NitroUI Widget Preview

Draws a NitroUI widget inside the app, with the same SwiftUI views WidgetKit shows, at its home screen size. Use it for a widget gallery, onboarding, or to iterate on a widget without adding it to the home screen.

```tsx
import { WidgetPreview } from 'nitro-ui-widget-preview'
import week from '../widgets/Week.widget'

<WidgetPreview widget={week} family="medium" configuration={{ theme: 'forest' }} />
```

- `family` defaults to the widget's first family. Sizes match a 6.1 inch iPhone, and are exported as `widgetSizes`.
- `mode="timeline"`, the default, runs the timeline in the app and draws the first entry, as the widget gallery does. `mode="placeholder"` draws the placeholder redacted.
- `configuration` sets Edit Widget values by parameter name, as strings. Unset parameters use their defaults.
- Buttons and toggles draw their labels only, because their actions run in the widget extension.

The app bundler compiles `*.widget.tsx` and `*.activity.tsx` files with the widgets JSX runtime and skips the React Compiler for them. For type checking in the app, start the widget files the app imports with `/** @jsxImportSource nitro-ui-widgets */`.

iOS only. On Android the component renders nothing.
