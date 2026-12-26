/* Public CommonJS entry. Core-only consumers can import ./src/rift.js directly. */
'use strict'
const core=require('./src/rift')
const view=require('./src/view')
const branch=require('./src/branch')
const files=require('./src/export')
function summary(input,options={}){
  const model=view.compile(input,options)
  return model.rows.map(a=>({
    row:a.i,name:a.name,...a.t,
    plan:core.plan(a.cells,model.d,model.r)
  }))
}
module.exports={
  ...core,walk:branch.walk,summary,
  compile:view.compile,render:view.render,svg:view.svg,
  pages:files.pages,plate:files.svg,pptx:files.pptx,
  csv:(input,options={})=>files.csv(view.compile(input,options))
}
