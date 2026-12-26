;(function(){
 'use strict'
 const {modal,$,state,download}=Lab
 function menu(){
   const m=Lab.model
   const size=Lab.scene.areas.length
   const scope=state.view==='forest'?'森林图导出当前选中行的全部工况。':'图版包含当前页的 '+size+' 行及选中行的工况依据。'
   modal('导出当前实验',`<p>${scope} SVG 和 PowerPoint 使用同一套可编辑矢量图元。CSV 保留整表和当前判定。JSON 会把暂时移除项存成缺失，保留当前模拟。</p>
     <div class="modal-options"><button data-file="svg">可编辑 SVG<small>纵向排布图版，点、线、字和色块独立。</small></button>
     <button data-file="pptx">PowerPoint 演示文稿<small>16∶9 原生形状和文本框，含工况依据。</small></button>
     <button data-file="json">可读 JSON<small>完整场景，可用“数据”重新载入。</small></button>
     <button data-file="packed">无损短码 JSON<small>适合传递给脚本。若超出精确编码范围，自动保存可读版。</small></button>
     <button data-file="csv">明细 CSV<small>整表展开，每个项目和工况一行。</small></button></div><div class="fine">超长数值或名称在图版中可能省略。请用 JSON 核查完整精度。文件在本机生成。</div>
     <div class="error" role="alert" id="exportError"></div>`)
   for(const b of document.querySelectorAll('[data-file]'))b.onclick=()=>{
     try{
       const ext=b.dataset.file,opt={focus:state.focus,mode:state.mode,omit:state.omit,indices:Lab.scene.areas.map(a=>a.i)},ir=Lab.activeInput()
       const name='RIFT-'+state.view+'-r'+state.r+'.'+(ext==='packed'?'packed.json':ext)
       if(ext==='json'||ext==='packed'){
         for(const row of ir.rows)for(const i of state.omit)row[i+1]=null
         if(state.omit.length)ir.note=('已将移除的 '+state.omit.map(RiftView.id).join('、')+' 记作 null。'+ir.note).slice(0,240)
         download(name,ext==='packed'?Rift.pack(ir):Rift.compact(ir),'application/json')
       }
       if(ext==='svg')download(name,RiftFiles.svg(ir,opt),'image/svg+xml;charset=utf-8')
       if(ext==='pptx')download(name,RiftFiles.pptx(ir,opt),RiftFiles.unit)
       if(ext==='csv')download(name,RiftFiles.csv(m),'text/csv;charset=utf-8')
     }catch(e){$('#exportError').textContent=e.message}
   }
 }
 window.RiftExport={menu}
})()
