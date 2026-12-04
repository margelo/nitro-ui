import { systemFontFamily } from 'nitro-ui-renderer/web'

export const headerHeight = 44
export const tabBarHeight = 49
export const systemTint = '#007aff'

const css = `
.nitro-nav-host { position: absolute; inset: 0; overflow: hidden; }
.nitro-nav-inactive { visibility: hidden; content-visibility: hidden; }
.nitro-nav-header {
  position: absolute; left: 0; right: 0; top: 0; z-index: 2; box-sizing: border-box;
  display: flex; align-items: flex-end; justify-content: center;
  background: Canvas; color: CanvasText; border-bottom: 0.5px solid rgb(128 128 128 / 0.3);
  font: 600 17px ${systemFontFamily};
}
.nitro-nav-title { height: ${headerHeight}px; line-height: ${headerHeight}px; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.nitro-nav-leading { position: absolute; left: 8px; bottom: 0; height: ${headerHeight}px; display: flex; align-items: center; gap: 4px; }
.nitro-nav-button {
  appearance: none; border: 0; background: none; padding: 0 8px; height: ${headerHeight}px;
  font: 400 17px ${systemFontFamily}; color: inherit; cursor: pointer; white-space: nowrap;
  max-width: 160px; overflow: hidden; text-overflow: ellipsis;
}
.nitro-tab-bar {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 2; box-sizing: border-box;
  display: flex; background: Canvas; border-top: 0.5px solid rgb(128 128 128 / 0.3);
}
.nitro-tab {
  appearance: none; border: 0; background: none; padding: 0; flex: 1; height: ${tabBarHeight}px; position: relative;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  font: 500 10px ${systemFontFamily}; color: rgb(142 142 147); cursor: pointer;
}
.nitro-tab canvas { width: 25px; height: 25px; }
.nitro-tab-badge {
  position: absolute; top: 2px; left: calc(50% + 6px); min-width: 18px; height: 18px; padding: 0 5px; box-sizing: border-box;
  border-radius: 9px; background: rgb(255 59 48); color: white; font: 500 13px/18px ${systemFontFamily}; text-align: center;
}
.nitro-sheet-backdrop { position: absolute; inset: 0; z-index: 10; background: rgb(0 0 0 / 0.3); }
.nitro-sheet {
  position: absolute; bottom: 0; z-index: 10; overflow: hidden; background: Canvas;
  box-shadow: 0 0 20px rgb(0 0 0 / 0.2);
}
.nitro-sheet .nitro-nav-header, .nitro-sheet-grabber { touch-action: none; }
.nitro-sheet-dragging { user-select: none; -webkit-user-select: none; cursor: grabbing; }
.nitro-sheet-grabber { position: absolute; top: 5px; left: calc(50% - 18px); width: 36px; height: 5px; border-radius: 2.5px; background: rgb(128 128 128 / 0.5); z-index: 3; }
.nitro-split-column { position: absolute; top: 0; bottom: 0; overflow: hidden; }
.nitro-split-separator { box-shadow: 0.5px 0 0 rgb(128 128 128 / 0.3); }
.nitro-split-overlay { box-shadow: 0 0 20px rgb(0 0 0 / 0.25); z-index: 3; }
`

let installed = false

export function installNavigationStyles() {
  if (installed) return
  installed = true
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
}

export function hostElement(className = 'nitro-nav-host') {
  installNavigationStyles()
  const element = document.createElement('div')
  element.className = className
  return element
}

export const slideTiming: KeyframeAnimationOptions = { duration: 350, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
