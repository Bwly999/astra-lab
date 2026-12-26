// Film stock palette for the painted wood and metal miniatures.
// All light calculations use linear RGB. The last pass maps to the display.
export const vertex = `
attribute vec4 _finish;
varying vec3 pointWS, normalWS, dye;
varying vec4 coat;
void main(){
  vec4 point=modelMatrix*vec4(position,1.);
  pointWS=point.xyz;
  normalWS=mat3(modelMatrix)*normal;
  coat=_finish;
  dye=color.rgb;
  gl_Position=projectionMatrix*viewMatrix*point;
}`
export const fragment=`
uniform float moment;
uniform vec3 bulb;
uniform float shutter;
uniform vec3 bird;
uniform float birdGlow;
uniform vec3 p0, p1, p2;
uniform sampler2D shadowFloor;
varying vec3 pointWS, normalWS, dye;
varying vec4 coat;
const vec3 blue=vec3(.21,.55,.77);
const vec3 lamp=vec3(1.,.51,.196);
const vec3 soft=vec3(.99,.69,.41);
float sq(float a){return a*a;}
float sat(float a){return clamp(a,0.,1.);}
vec3 stock(vec3 c){
    c=max(vec3(0.),c);
    c=(c*(2.01*c+.042))/(c*(1.92*c+.69)+.174);
    return clamp(c,0.,1.);
}
float tint(vec3 N,vec3 ray){
    return max(.0,dot(N,normalize(ray)));
}
vec3 localLight(vec3 pos,vec3 N,vec3 source,vec3 hue,float power){
    vec3 dir=source-pos;
    float d2=dot(dir,dir);
    return hue*power*(.08+.92*sat(.11+dot(N,dir)*inversesqrt(d2+.001)))/(.42+d2);
}
float penumbra(vec2 a,vec2 p){
    vec2 l=(a-p)*vec2(.84,1.14);
    float d=dot(l,l);
    return (1.-.48*exp(-d*4.))*(1.-.51*exp(-d*24.));
}
float lineTile(float a,float w){
    float dx=max(fwidth(a),.0001);
    return 1.-smoothstep(w-dx*.3,w+dx,abs(fract(a+.5)-.5));
}
void main(){
    vec3 P=pointWS;
    vec3 N=normalize(normalWS+vec3(.00001));
    vec3 V=normalize(cameraPosition-P);
    if(dot(N,V)<0.)N=-N;
    vec3 R=reflect(-V,N);
    float nv=sat(dot(N,V));
    float f=pow(1.-nv,3.);
    vec3 base=dye;
    float metal=coat.x;
    float lit=coat.y;
    float occ=1.-coat.z*.68;
    vec3 outC=vec3(0.);
    float distanceToEye=length(P-cameraPosition);
    float alpha=1.;
    #ifdef GLASS
        float glint=pow(abs(dot(R,normalize(vec3(.68,.22,-.79)))),32.);
        float streak=pow(sat(1.-abs(R.x-.31)),45.)+pow(sat(1.-abs(R.x+.66)),47.);
        alpha=.044+.38*f+.212*streak+.113*glint;
        outC=mix(vec3(.116,.432,.56),vec3(.73,1.,.97),sat(f+streak+glint));
    #else
        float sg=P.x<0.?-1.:1.;
        vec3 lamps=localLight(P,N,vec3(sg*3.14,4.45,2.12),lamp,3.4);
        lamps+=localLight(P,N,vec3(sg*2.43,3.71,-4.21),lamp,2.62);
        lamps+=localLight(P,N,vec3(sg*6.42,3.58,-4.2),lamp,1.8);
        lamps+=localLight(P,N,vec3(sg*5.446,1.57,3.18),soft,1.56);
        lamps+=localLight(P,N,vec3(0.,2.33,0.),lamp,1.45);
        lamps+=localLight(P,N,vec3(0.,5.37,-3.92),lamp,1.8);
        lamps+=localLight(P,N,bird,soft,birdGlow);
        lamps+=localLight(P,N,bulb,vec3(.77,.91,1.),shutter*13.);
        vec3 sky=mix(vec3(.042,.048,.065),vec3(.201,.266,.363),N.y*.5+.5);
        float window=pow(sat(1.-abs(abs(P.x)-4.45)*.31),2.);
        vec3 rim=vec3(.21,.65,.985)*(.44+1.03*window)*tint(N,vec3(-sg*.41,.51,-.942));
        float key=tint(N,vec3(-.4,.826,.59));
        vec3 lights=(sky+rim+key*vec3(.376,.266,.203)+lamps*.881)*occ;
        vec3 highlight=vec3(.0);
        float lineA=pow(sat(1.-abs(R.x-.58)),15.);
        float lineB=pow(sat(1.-abs(R.x+.67)),26.);
        float rail=pow(sat(1.-abs(R.y-.53)),17.);
        float high=pow(sat(dot(R,normalize(vec3(-.42,.77,.52)))),19.);
        float low=pow(sat(dot(R,normalize(vec3(.45,.38,-.81)))),31.);
        vec3 shine=((lineA+lineB*.66)*vec3(.42,.83,1.)*(.5-.26*R.z)+rail*soft*.87+high*vec3(1.47,1.02,.66)+low*vec3(.51,.85,1.));
        highlight=(shine+.41*f*vec3(.49,.73,.95))*occ;
        #ifdef GROUND
          if(P.y<-.001){
            vec2 q=mat2(.707,.707,-.707,.707)*P.xz/.86;
            vec2 id=floor(q);
            float alt=mod(id.x+id.y,2.);
            float seam=max(lineTile(q.x,.005),lineTile(q.y,.005));
            float edge=max(lineTile(q.x+.014,.002),lineTile(q.y+.014,.002));
            float grain=.025*sin(P.z*31.+sin(P.x*13.))+.035*sin(P.x*9.+P.z*11.21);
            base=mix(vec3(.055,.123,.131),vec3(.099,.195,.195),alt)+grain*.26;
            base*=.88+.2*edge-.65*seam;
            float d=length(P.xz);
            if(d<2.49)base=mix(vec3(.021,.074,.086),vec3(.069,.118,.146),alt)*(.92-.53*seam);
            if(d>2.54 && d<2.86)base*=.38;
            float ao=texture2D(shadowFloor,P.xz/vec2(16.,14.)+.5).r;
            float h=penumbra(P.xz,p0.xz)*penumbra(P.xz,p1.xz)*penumbra(P.xz,p2.xz);
            lights*=ao*h;
            float reflection=pow(sat(1.-abs(abs(P.x)-3.8)*.34),3.);
            float rows=.76+.19*sin(P.z*101.+sin(P.x*6.))+grain;
            highlight=(.14*vec3(.33,.72,1.0)*reflection*max(0.,R.y+f)+shine*.09)*rows*ao*h;
          }
        #endif
        vec3 varnish=mix(vec3(.043),base*1.31+vec3(.081),metal);
        vec3 c=base*lights*(1.-.26*metal)+highlight*varnish;
        c+=f*(1.-metal)*vec3(.013,.036,.059)*occ;
        c=mix(c,base*(1.62+lit*.54)+vec3(.059,.022,.0),lit);
        if(P.z < -6.35){
          c=base*mix(vec3(.104,.267,.405),vec3(1.04,.909,.688),smoothstep(.34,.81,lit));
          c=mix(c,vec3(.067,.18,.38),sat((-P.z-8.)*.019)*.63);
        }else{
          float mist=smoothstep(5.,22.,distanceToEye)*.236;
          c=mix(c,vec3(.02,.062,.086),mist);
          c+=vec3(.089,.189,.308)*window*sat((-P.z-1.)*.26)*smoothstep(.47,4.,P.y)*.27;
        }
        float pool=1.-.31*smoothstep(2.4,7.32,length(P.xz*vec2(.93,1.03)));
        c*=mix(pool,1.,lit);
        c*=1.-.33*smoothstep(4.85,8.54,P.y)*(1.-lit);
        outC=stock(c*.754);
    #endif
    gl_FragColor=vec4(outC,alpha);
    #include <colorspace_fragment>
}`
