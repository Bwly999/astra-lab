import { themeNames, palette } from './scene.mjs'
import { check, parse, print } from './syntax.mjs'

// Deliberately simple inverse for independent artboards in the supported subset.
// It infers no semantics. Callers must verify equality after decoding.
export function literal(scene) {
  const name=themeNames.find(t=>palette(t).paper===scene.paper)
  check(name,'No matching paper for this artboard')
  const lines=['canvas '+name,'  draw 1440 810']
  for (const m of scene.marks) {
    const b=[m.x,m.y,m.w,m.h]
    let row
    if (m.type==='line') row=['wire',m.stroke,m.width,...m.xy]
    else if (m.type==='poly') row=['poly',m.fill,...m.xy]
    else if (m.type==='text') {
      const value=m.value.startsWith('$')?'$'+m.value:m.value
      row=['text',...b,m.size,m.align,m.fill,JSON.stringify(value)]
      if (m.bold) row.push('bold=yes')
      if (m.font==='serif') row.push('font=serif')
    } else row=[m.type,...b,m.fill]
    lines.push('    '+row.join(' '))
  }
  return print(parse(lines.join('\n')))
}
