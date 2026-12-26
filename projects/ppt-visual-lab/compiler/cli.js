#!/usr/bin/env node
'use strict'
const fs = require('node:fs')
const path = require('node:path')
const { parseArgs } = require('node:util')
const { compile } = require('./index')

async function main() {
  const { values: args } = parseArgs({options: {
    input: {type:'string', short:'i'}, out:{type:'string', short:'o', default:'dist'},
    theme:{type:'string', short:'t'}, asset:{type:'string', multiple:true, default:[]},
    help:{type:'boolean', short:'h'}
  }})
  if (args.help) {
    console.log('node cli.js [--input example.js|intent.json] [--theme signal|paper] [--asset hero=file.png] [--out dist]')
    return
  }
  const assets = Object.create(null)
  for (const spec of args.asset) {
    const k = spec.indexOf('=')
    if (k < 1 || k === spec.length - 1) throw Error('Expected --asset slot=path.png')
    const slot = spec.slice(0, k)
    if (Object.hasOwn(assets, slot)) throw Error('Duplicate slot: ' + slot)
    assets[slot] = path.resolve(spec.slice(k + 1))
  }
  const input = args.input ? path.resolve(args.input) : path.join(__dirname,'example.js')
  const data = input.endsWith('.json') ? JSON.parse(fs.readFileSync(input, 'utf8')) : require(input)
  const result = await compile(data, {theme:args.theme, assets, out:args.out})
  console.log(JSON.stringify({slides:result.pageCount, theme:result.theme, checks:result.status,
    manifest:path.resolve(args.out, 'manifest.json')}))
}
main().catch(e => { console.error(e.message); process.exitCode = 1 })
