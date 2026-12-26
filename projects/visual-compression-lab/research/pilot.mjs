// An intentionally small, separate decoder. No dependencies on the full compiler.
import assert from 'node:assert/strict'
import { size } from './tokens.mjs'

const keys = {
  r: ['kind','x','y','w','h','fill'],
  t: ['kind','x','y','value','fill'],
  l: ['kind','x','y','toX','toY','stroke'],
}
const unpack = v => Object.fromEntries(keys[v[0]].map((k,i) => [k,v[i]]))
const bars = (x,y,values,selected=-1) =>
  values.map((v,i) => ['r', x,y+15*i,v,10,i===selected?'red':'blue'])
const rules = blocks => blocks.flatMap(([op,...args]) =>
  op === 'bars' ? bars(...args) : [[op,...args]])
const routes = {
  objects: rows => rows.map(o => keys[o.kind].map(k => o[k])),
  tuples: rows => rows,
  preset: values => bars(10,10,values),
  composable: rules,
  hybrid: ([mode,...xs]) => mode === 'p' ? bars(10,10,xs) : rules(xs)
}
// Reference coordinates are literal. The two encodings are checked against them.
const pilot = [
  {
    id:'repeat',
    rows: [['r',10,10,31,10,'blue'],['r',10,25,52,10,'blue'],['r',10,40,60,10,'blue'],['r',10,55,26,10,'blue']],
    preset: [31,52,60,26],
    program: [['bars',10,10,[31,52,60,26]]],
  },
  {
    id:'exception',
    rows: [['r',10,10,31,10,'blue'],['r',10,25,52,10,'red'],['r',10,40,60,10,'blue'],['r',10,55,26,10,'blue'],['l',62,25,80,14,'red']],
    program: [['bars',10,10,[31,52,60,26],1],['l',62,25,80,14,'red']],
  },
  {
    id:'nested',
    rows: [['t',10,10,'A','blue'],['r',10,15,41,10,'blue'],['r',10,30,62,10,'blue'],['r',10,45,29,10,'blue'],
           ['t',80,10,'B','blue'],['r',80,15,15,10,'blue'],['r',80,30,50,10,'blue'],['r',80,45,34,10,'blue']],
    program: [['t',10,10,'A','blue'],['bars',10,15,[41,62,29]],['t',80,10,'B','blue'],['bars',80,15,[15,50,34]]],
  },
  {
    id:'novel',
    rows: [['l',20,6,87,34,'red'],['l',87,34,7,59,'blue'],['l',7,59,20,6,'red'],['t',26,28,'Q','blue']],
    program: [['l',20,6,87,34,'red'],['l',87,34,7,59,'blue'],['l',7,59,20,6,'red'],['t',26,28,'Q','blue']],
  },
]

function render(rows) {
  const shapes = rows.map(([kind,x,y,a,b,c]) => {
    if (kind==='l') return `<line x1="${x}" y1="${y}" x2="${a}" y2="${b}" stroke="${c}"/>`
    if (kind==='r') return `<rect x="${x}" y="${y}" width="${a}" height="${b}" fill="${c}"/>`
    return `<text x="${x}" y="${y}" fill="${b}">${a}</text>`
  })
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 75">'+shapes.join('')+'</svg>'
}
const result = {}
for (const {id,rows,preset,program} of pilot) {
  const choices = {objects:rows.map(unpack), tuples:rows, preset, composable:program,
                   hybrid:preset ? ['p',...preset] : ['c',...program]}
  result[id] = {}
  for (const [name,decode] of Object.entries(routes)) {
    const code = JSON.stringify(choices[name])
    if (!code) { result[id][name]=null; continue }
    const decoded = decode(JSON.parse(code))
    assert.deepEqual(decoded,rows)
    assert.equal(render(decoded),render(rows))
    result[id][name] = size(code).tokens
  }
}
const total = Object.fromEntries(Object.keys(routes).map(k => {
  const v = Object.values(result).map(r=>r[k]).filter(Number.isFinite)
  return [k,{covered:v.length,tokens:v.reduce((a,b)=>a+b,0)}]
}))
console.table(result)
console.table(total)
