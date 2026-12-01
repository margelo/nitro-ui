export const systemFontFamily = 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif'

/** Base rules matching native layout defaults: column flexbox, no shrinking, border-box sizing. */
export const styleSheetText = `
:root{color-scheme:light dark}
.rn{display:flex;flex-direction:column;align-items:stretch;align-content:flex-start;flex:0 0 auto;position:relative;box-sizing:border-box;min-width:0;min-height:0;margin:0;padding:0;border:0 solid #000;-webkit-tap-highlight-color:transparent}
.rn-text{display:var(--rn-text-display,block);font-family:${systemFontFamily};font-size:17px;font-weight:400;line-height:normal;color:#000;white-space:pre-wrap;overflow-wrap:break-word;max-width:100%;-webkit-box-orient:vertical;-webkit-line-clamp:var(--rn-text-clamp,none);max-height:min(var(--rn-max-height,1000000px),var(--rn-text-max-height,1000000px));overflow:var(--rn-text-overflow,visible)}
.rn-scroll{overflow:auto;overscroll-behavior:contain}
.rn-scroll-content{flex-shrink:0}
.rn-image{background-repeat:no-repeat;background-position:center;background-size:cover;max-width:100%}
.rn-image[data-rn-tinted]{background-image:none!important}
.rn-image[data-rn-tinted]::after{content:'';position:absolute;inset:0;pointer-events:none;border-radius:inherit;background-color:var(--rn-tint);-webkit-mask:var(--rn-image,linear-gradient(#0000,#0000)) center/var(--rn-image-size,cover) no-repeat;mask:var(--rn-image,linear-gradient(#0000,#0000)) center/var(--rn-image-size,cover) no-repeat}
.rn-input{font-family:${systemFontFamily};font-size:17px;color:light-dark(#000,#fff);background:transparent;outline:none;resize:none;appearance:none;field-sizing:content;max-width:100%}
.rn-input::placeholder{color:light-dark(rgba(60,60,67,0.3),rgba(235,235,245,0.3))}
.rn-screen{background:light-dark(#fff,#000)}
.rn-bar{background:light-dark(rgba(249,249,249,0.94),rgba(29,29,31,0.94));-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%);color:light-dark(#000,#fff)}
.rn-bar-top{border-bottom:0.5px solid light-dark(rgba(0,0,0,0.3),rgba(255,255,255,0.15))}
.rn-bar-bottom{border-top:0.5px solid light-dark(rgba(0,0,0,0.3),rgba(255,255,255,0.15))}
.rn-tint{color:light-dark(#007aff,#0a84ff)}
.rn-bar-button{all:unset;box-sizing:border-box;cursor:pointer}
.rn-bar-button:focus-visible{outline:2px solid light-dark(#007aff,#0a84ff);outline-offset:-2px;border-radius:8px}
.rn-screen:focus{outline:none}
.rn-glass-interactive{transition:scale .2s ease}
.rn-glass-interactive:active{scale:1.04}
.rn-text{pointer-events:none}
.rn-gesture{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.rn-text.rn-gesture{pointer-events:inherit}
.rn-gesture:focus-visible{outline:2px solid #007aff;outline-offset:2px}
.rn-root{position:absolute;inset:0;overflow:hidden}
.rn-spinner{width:22px;height:22px;box-sizing:border-box;border:2.5px solid currentColor;border-right-color:transparent;border-radius:50%}
.rn-refresh{color:#8e8e93}
.rn-spinning{animation:rn-spin .8s linear infinite}
@keyframes rn-spin{to{transform:rotate(360deg)}}
.rn-list-animating [data-rn-slot]{transition:translate .3s ease}
.rn-hide-scrollbar-y::-webkit-scrollbar:vertical{width:0}
.rn-hide-scrollbar-x::-webkit-scrollbar:horizontal{height:0}
@supports not selector(::-webkit-scrollbar){.rn-hide-scrollbar-y,.rn-hide-scrollbar-x{scrollbar-width:none}}
`

let installed = false

/** Adds the base rules to the document once. Rendering on a server can embed {@linkcode styleSheetText} instead. */
export function installStyleSheet(): void {
  if (installed || typeof document === 'undefined') return
  installed = true
  const style = document.createElement('style')
  style.dataset.reactNitro = ''
  style.textContent = styleSheetText
  document.head.prepend(style)
}
