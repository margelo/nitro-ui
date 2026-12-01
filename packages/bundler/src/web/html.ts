/** Options for the page that hosts a web bundle. */
export interface WebPageOptions {
  title: string
  /** The base URL that relative asset paths resolve against. */
  base?: string
  /** Classic scripts loaded in order, such as the dev client and the dev bundle. */
  scripts?: string[]
  /** The release entry module. */
  module?: string
  /** Chunks the entry imports, preloaded in parallel with it. */
  preloads?: string[]
}

function escape(value: string): string {
  return value.replace(/[&<>"]/g, (character) => {
    if (character === '&') return '&amp;'
    if (character === '<') return '&lt;'
    if (character === '>') return '&gt;'
    return '&quot;'
  })
}

/** The HTML page for a React Nitro web app. The app mounts into `#root`, which fills the viewport. */
export function webPage(options: WebPageOptions): string {
  const preloads = (options.preloads ?? []).map((file) => `<link rel="modulepreload" href="${escape(file)}">`).join('')
  const scripts = (options.scripts ?? []).map((file) => `<script src="${escape(file)}"></script>`).join('')
  const module = options.module === undefined ? '' : `<script type="module" src="${escape(options.module)}"></script>`
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${escape(options.title)}</title>
${options.base === undefined ? '' : `<base href="${escape(options.base)}">`}
<style>html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;-webkit-text-size-adjust:100%}#root{position:fixed;inset:0}</style>
${preloads}
</head>
<body>
<div id="root"></div>
${scripts}${module}
</body>
</html>
`
}
