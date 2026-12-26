/* Optional test-only bootstrap when a local Chromium is missing. */
const fs=require('node:fs'),z=require('node:zlib')
const {pipeline}=require('node:stream/promises')
const src='.test-runtime/node_modules/@sparticuz/chromium/bin/chromium.br'
const out='.test-runtime/chromium'
pipeline(fs.createReadStream(src),z.createBrotliDecompress(),fs.createWriteStream(out,{mode:0o755})).catch(err=>{console.error(err);process.exitCode=1})
