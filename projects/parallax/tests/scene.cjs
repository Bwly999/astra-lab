const fs=require('node:fs'),path=require('node:path');
function read(name){return fs.readFileSync(path.join(__dirname,'..',name),'utf8')}
const code=['logic','levels','mesh','instruments','architecture','stage','picking'].map(f=>read('src/'+f+'.js')).join('\n');
module.exports=new Function('FORMS',code+'\nreturn {levels,buildWorld,locations,cameraFor,targets,pick,solve,state0,choices,stateKey,graph,paths,shade,walkHeight,dy,land,seam,project,basis,norm,sub,nextHint,poseVisibility,crossing,socket}')(
  JSON.parse(read('art/models.json')));
