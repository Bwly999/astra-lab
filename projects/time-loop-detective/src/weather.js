import * as T from 'three'

// No frame accumulation. The same instant always has precisely the same rain.
export function weather(scene,uniforms){
  let seed=174121
  const roll=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const vtx=`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  const sky=new T.Mesh(new T.PlaneGeometry(160,100),new T.ShaderMaterial({
    vertexShader:vtx,fragmentShader:`
      varying vec2 u;
      void main(){
        float sky=smoothstep(.49,.73,u.y);
        vec3 c=mix(vec3(.20,.407,.59),vec3(.025,.094,.203),sky);
        c+=.09*pow(max(0.,1.-distance(u,vec2(.4,.61))*9.),3.);
        gl_FragColor=vec4(c,1.);
      }`
  }))
  sky.position.set(0,0,-45);sky.userData.pass=true;scene.add(sky)
  const rain=new T.Mesh(new T.PlaneGeometry(24,12),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,vertexShader:vtx,fragmentShader:`
      uniform float moment;
      varying vec2 u;
      float noise(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 s=vec2(u.x-.059*u.y,u.y)*vec2(370.,11.);
        float row=noise(vec2(floor(s.x),4.921));
        s.y+=moment*(7.13+row*6.)+row*438.;
        float streak=smoothstep(.0,.13,fract(s.y))*(1.-smoothstep(.13,.34,fract(s.y)));
        float drop=(1.-smoothstep(.013,.13,abs(fract(s.x)-.5)))*streak;
        float a=drop*(.07+.25*noise(floor(s)))*step(.52,row);
        gl_FragColor=vec4(.44,.82,1.,a);
      }`
  }))
  rain.position.set(0,4.5,-5.48);rain.userData.pass=true;scene.add(rain)
  const dots=[]
  for(let j=0;j<318;j++)dots.push(roll()*13-6.5,.39+roll()*6,roll()*8-4)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(dots,3))
  const dust=new T.Points(geo,new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float moment;
    varying float alpha;
    void main(){
      vec3 p=position;
      p+=.126*vec3(sin(p.z+moment*.52),cos(moment*.64+p.x*3.),cos(p.x*.63+moment*.29));
      vec4 view=modelViewMatrix*vec4(p,1.);
      float d=-view.z;
      alpha=(.36+.21*sin(moment*1.61+p.y*12.))*smoothstep(.43,2.,d);
      gl_Position=projectionMatrix*view;
      gl_PointSize=clamp(18./d,1.4,6.);
    }`,
    fragmentShader:`varying float alpha;
    void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.99,.746,.41,alpha*(1.-smoothstep(.05,.49,d)));}`
  }))
  dust.frustumCulled=false;dust.userData.pass=true;scene.add(dust)
}
