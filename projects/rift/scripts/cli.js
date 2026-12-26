#!/usr/bin/env node
/* Convert an IR from a path or stdin. stdout carries only the requested data. */
'use strict'
const fs=require('node:fs'),R=require('..')
const usage=`RIFT v1
  node scripts/cli.js <input.json|-> <format> [output] [options]
  formats: compact, pack, summary, svg, plate, pptx, csv, walk
  options: --d=4 --r=1 --focus=1 --view=fold --axis=auto --width=760
           --path=5:0,6:+   (walk only, zero-based indices)
  Omitting the output writes to stdout. Existing files are protected.
`
function main(args){
  if(args.includes('--help'))return process.stdout.write(usage)
  const [path,format,...rest]=args
  if(!path||!format)throw Error(usage)
  const ir=R.parse(fs.readFileSync(path==='-'?0:path,'utf8'))
  const opts={},decisions=[]
  let out
  for(const v of rest){
    if(!v.startsWith('--')){
      if(out)throw Error('Only one output path is allowed')
      out=v;continue
    }
    const [key,val]=v.slice(2).split('=')
    if(!val)throw Error('Empty flag '+key)
    if(key==='d')ir.at[0]=Number(val)
    else if(key==='r')ir.at[1]=Number(val)
    else if(key==='focus')ir.focus=Number(val)
    else if(key==='axis')ir.axis=val
    else if(key==='view')ir.view=val
    else if(key==='width'){
      if(!Number.isInteger(+val)||+val<260||+val>5000)throw Error('Use 260–5000 CSS pixels')
      opts.width=+val
    }else if(key==='path'&&format==='walk'){
      for(const spec of val.split(',')){
        const match=/^(\d+):([+0-])$/.exec(spec)
        if(!match)throw Error('Invalid branch path')
        decisions.push([+match[1],match[2]])
      }
    }else throw Error('Unknown option '+key)
  }
  const input=R.parse(ir)
  const actions={
    compact:()=>R.compact(input),pack:()=>R.pack(input),summary:()=>JSON.stringify(R.summary(input),null,2),
    svg:()=>R.svg(input,opts),plate:()=>R.plate(input),pptx:()=>R.pptx(input),csv:()=>R.csv(input),
    walk:()=>JSON.stringify(R.walk(input.rows[input.focus].slice(1),...input.at,decisions),null,2)
  }
  if(!Object.hasOwn(actions,format))throw Error('Unknown format '+format)
  const result=actions[format]()
  if(out)fs.writeFileSync(out,result,{flag:'wx'})
  else{
    if(process.stdout.isTTY&&format==='pptx')throw Error('Supply output path for binary PowerPoint')
    process.stdout.write(result)
    if(process.stdout.isTTY)process.stdout.write('\n')
  }
}
try{main(process.argv.slice(2))}catch(e){console.error('RIFT: '+e.message);process.exitCode=1}
