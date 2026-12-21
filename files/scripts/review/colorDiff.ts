import { normalizeColor } from '../../packages/nitro-ui-renderer/src/normalizeColor'

const inputs: string[] = []
const alpha = '0123456789abcdefABCDEFgGzZ@`/:#( )\n.%-+,'
function rec(prefix: string, depth: number) {
  if (depth === 0) { inputs.push(prefix); return }
  for (const c of alpha) rec(prefix + c, depth - 1)
}
for (let d = 0; d <= 4; d++) rec('#', d)
let seed = 12345
function rnd(n: number) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n }
for (let i = 0; i < 200000; i++) {
  const len = rnd(10)
  let s = '#'
  for (let j = 0; j < len; j++) s += alpha[rnd(alpha.length)]
  inputs.push(s)
}
const kw = ['red','transparent','rebeccapurple','tan','aqua','lightgoldenrodyellow','black','white','yellowgreen','', 'Red', ' red', 'red ', 'rgb', 'rgba', 'hsl', 'hwb', 'red(', 'abc(', 'abcd(', 'x', '((((((', '###', '\u0000']
for (const k of kw) { inputs.push(k); inputs.push(k + '('); inputs.push('#' + k) }
const nums = ['0','255','127','-5','300','1.5','.5','50%','0.25','100%','12.5%']
for (const f of ['rgb','rgba','hsl','hsla','hwb','rgb ','RGB']) {
  for (let i = 0; i < 3000; i++) {
    const a = nums[rnd(nums.length)], b = nums[rnd(nums.length)], c = nums[rnd(nums.length)], d = nums[rnd(nums.length)]
    const sep = [', ', ' ', ','][rnd(3)]
    const tail = rnd(3) === 0 ? '' : rnd(2) === 0 ? sep + d : ' / ' + d
    inputs.push(f + '(' + a + sep + b + sep + c + tail + ')')
  }
}
for (let v = 0; v < 4096; v++) inputs.push('#' + v.toString(16).padStart(3, '0'))
for (let v = 0; v < 65536; v += 7) { inputs.push('#' + v.toString(16).padStart(4, '0')); inputs.push('#' + v.toString(16).toUpperCase().padStart(4, '0')) }
for (let v = 0; v < 20000; v++) { const h = ((v * 2654435761) >>> 0).toString(16).padStart(8, '0'); inputs.push('#' + h); inputs.push('#' + h.slice(0, 6)); inputs.push('#' + h.toUpperCase()) }

let hash = 2166136261 >>> 0
let nulls = 0
const lines: string[] = []
for (const s of inputs) {
  const r = normalizeColor(s)
  if (r === null) nulls++
  const t = JSON.stringify(s) + '=' + String(r)
  lines.push(t)
  for (let i = 0; i < t.length; i++) { hash ^= t.charCodeAt(i); hash = Math.imul(hash, 16777619) >>> 0 }
}
await Bun.write((process.env.EVIDENCE_DIR ?? '/tmp') + '/color-results.txt', lines.join('\n'))
const samples = ['#f00','#F0A','#f008','#F0A8','#ggg','#12','#123456','#12345678','#1234567','#ffa50080','red','rgb(1,2,3)','hsla(120, 100%, 50%, 0.5)','hwb(0 0% 0%)','red(','#','']
console.log('SAMPLES ' + samples.map((s) => JSON.stringify(s) + '=' + String(normalizeColor(s))).join(' '))
console.log('COUNT ' + inputs.length + ' NULLS ' + nulls + ' DIGEST ' + hash.toString(16))
