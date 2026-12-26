(function(){
"use strict";
// The sky and sea are ray shaded. Four ridged meshes fill the channel on both sides.
// Shader coordinates are measured from the bottom left. Depth increases toward the horizon.
const common = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 size, view, center;
uniform float elapsed, radius, tide, arrival, mirror, ringAngle;
uniform vec3 camera;
// Optical center, relative focal length, homepage flag and western moon offset.
uniform vec4 lens;
uniform highp sampler2D grainMap;
float sat(float x) { return clamp(x,0.,1.); }
float sq(float x) { return x*x; }
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
float noise(vec2 p) {
  vec2 f = fract(p);
  return textureLod(grainMap,(floor(p)+f*f*(3.-2.*f)+.5)/256.,0.).r;
}
float fbm(vec2 p) {
  float sum = 0., amp = .52;
  for(int i=0;i<4;i++){
    sum += amp*noise(p);
    p = mat2(1.79,1.08,-1.08,1.79)*p+17.28;
    amp *= .49;
  }
  return sum;
}
float film(vec2 p) {return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
`;
const screen = `
out vec2 coords;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  coords=p;
  gl_Position = vec4(p*2.-1.,1.,1.);
}`;
const night = `
in vec2 coords;
out vec4 frag;
uniform highp sampler2D reflectionMap;
const vec3 dusk=vec3(.18,.205,.46), blue=vec3(.26,.46,1.);
const vec3 sun=vec3(-.722,.56,-.429);
vec3 hash(vec2 p){
  vec3 h=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  h+=dot(h,h.yxz+33.33);
  return fract((h.xxy+h.yzz)*h.zyx);
}
float stars(vec2 p, float scale, float rare) {
  vec2 uv=p*scale;
  vec3 o=hash(floor(uv));
  vec2 off=fract(uv)-(.08+.84*o.xy);
  float r=length(off)*size.y/scale;
  float b=pow(o.z,rare);
  float intensity=.69+.25*cos(elapsed*(.51+o.x)+o.y*97.);
  float beam=exp(-r*.58-abs(off.y*off.x)*380.);
  return b*intensity*(exp(-r*r*1.35)+.072*exp(-r*.77)+.55*step(.97,b)*beam);
}
// A planet, its atmosphere and the oblique rings share one light direction.
// Intersect the ring plane on both sides of the sphere for correct occultation.
vec3 saturn(vec3 sky, vec2 p) {
  if(dot(p,p)>6.76)return sky;
  float incline=.34+.072*view.x+.069*sin(elapsed*.29)-.17*arrival+ringAngle;
  float tilt=.236+.053*view.y+.056*sin(elapsed*.39)+.105*arrival;
  vec2 q=turn(-incline)*p;
  vec3 light=vec3(turn(-incline)*sun.xy,sun.z);
  float d=length(q), z=sqrt(max(0.,1.-d*d));
  float glow=sat(dot(normalize(p),sun.xy)+.18), edge=abs(d-1.);
  vec3 atmosphere=mix(vec3(.16,.27,.68),vec3(.78,.74,1.),glow);
  vec3 col=sky+atmosphere*(.075+.65*glow*glow)*(exp(-edge*5.)*.41+exp(-edge*43.)*.58);
  float aa=1.25/radius;
  if(d<1.+aa){
    vec3 n=normalize(vec3(q,z));
    float l=dot(n,light);
    vec3 local=n;
    local.yz=turn(-tilt)*local.yz;
    vec2 uv=vec2(atan(local.x,local.z)*2.1+elapsed*.116,local.y*7.);
    float gas=fbm(uv*2.8+vec2(0.,fbm(uv*1.4)*1.65));
    float lat=local.y+.035*(gas-.5)+.011*sin(uv.x*3.+local.y*13.);
    float bands=.75*noise(vec2(7.,lat*18.))+.19*noise(vec2(4.,lat*77.))+.08*noise(vec2(1.,lat*287.));
    float textureAmount=mix(gas,bands,.61);
    vec3 coat=mix(vec3(.18,.22,.42),vec3(.91,.92,1.),textureAmount);
    vec3 nightSide=vec3(.012,.017,.034)+vec3(.026,.034,.075)*textureAmount;
    float phase=pow(sat(l+.14),.78);
    vec3 lit=nightSide+phase*coat*mix(vec3(.98,1.08,1.48),vec3(1.46,1.18,1.04),phase);
    // The broad ring also shadows the gas bands.
    vec3 ray=light;
    ray.yz=turn(-tilt)*ray.yz;
    float t=-local.y/ray.y;
    float shadowRadius=length(local.xz+t*ray.xz);
    if(t>0.)lit*=1.-.57*smoothstep(1.25,1.45,shadowRadius)*(1.-smoothstep(1.78,1.98,shadowRadius));
    lit+=atmosphere*(.075+.83*glow)*pow(1.-z,3.8);
    lit+=vec3(.27,.23,.6)*pow(1.-z,1.4)*(.12+.29*glow);
    lit+=blue*pow(1.-z,14.)*.36;
    col=mix(lit,col,smoothstep(1.-aa,1.+aa,d));
  }
  float rz=-q.y/tan(tilt);
  float r=length(vec3(q,rz));
  if(r>1.13 && r<2.58 && (d>1. || rz>z)){
    float blur=aa*mix(1.,1./tilt,abs(rz)/r);
    float n=.49*noise(vec2(r*32.,1.))+.33*noise(vec2(r*15.,1.))+.18*mix(noise(vec2(r*93.,5.)),.5,sat(blur*35.));
    float density=.64*smoothstep(1.21,1.52,r)*(1.-smoothstep(1.72,1.748,r));
    density+=.43*smoothstep(1.76,1.78,r)*(1.-smoothstep(1.79,2.05,r));
    density+=.21*smoothstep(2.02,2.08,r)*(1.-smoothstep(2.09,2.32,r));
    density+=.38*exp(-sq((r-1.19)/(.009+blur)))+.3*exp(-sq((r-1.68)/(.011+blur)))
            +.44*exp(-sq((r-1.99)/(.008+blur)))+.27*exp(-sq((r-2.27)/(.008+blur)))+.16*exp(-sq((r-2.46)/(.005+blur)));
    vec3 ring=vec3(q,rz);
    float shadow=length(ring-light*min(0.,dot(light,ring)));
    float brightness=(.16+.84*smoothstep(.95,1.04,shadow))*(.84+.23*sat(-q.x));
    vec3 tone=mix(vec3(.31,.39,.81),vec3(1.17,1.08,1.34),n);
    tone=mix(tone,vec3(1.36,1.09,.97),.38*smoothstep(.4,2.,-q.x));
    col=mix(col,tone*brightness,sat((.43+1.28*n)*density));
  }
  return col;
}

// A smaller satellite travels in front of the planet, then behind it.
vec3 moon(vec3 sky,vec2 q,float depth){
  float r=.089+.022*depth;
  vec2 p=q/r;
  float d=length(p), aa=1.15/(radius*r);
  if(d>1.+aa)return sky;
  vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
  float lit=sat(dot(n,sun)+.11);
  vec3 rock=vec3(.035,.039,.085)+vec3(.91,.82,.98)*sqrt(lit)*(.48+.75*fbm(n.xy*6.));
  return mix(rock+blue*.33*pow(1.-n.z,4.),sky,smoothstep(1.-aa,1.+aa,d));
}
vec3 meteor(vec2 uv){
  float beat=elapsed/6.7+.035;
  float u=fract(beat)*4.8;
  if(u>1.)return vec3(0.);
  vec3 seed=hash(vec2(floor(beat)+7.,11.));
  vec2 dir=normalize(vec2(-1.,-.28-.40*seed.x));
  vec2 head=vec2((.12+.58*seed.y)*size.x/size.y,.34+.24*seed.x)+dir*.51*u;
  vec2 delta=head-uv;
  float along=dot(delta,dir);
  float across=abs(dot(delta,vec2(dir.y,-dir.x)))*size.y;
  float tail=smoothstep(-.004,.006,along)*exp(-max(along,0.)*23.);
  float core=exp(-440.*length(delta));
  return vec3(.72,.85,1.)*(tail*(exp(-sq(across))+.15*exp(-across*.38))+core)
      *smoothstep(0.,.14,u)*(1.-smoothstep(.54,.98,u));
}
// A cold, crescent-lit moon beyond the western pass.
vec3 crescent(vec3 sky,vec2 q){
  vec2 p=q/.087;
  float d=length(p);
  if(d>3.)return sky;
  vec3 light=normalize(vec3(.68,.35,-.68));
  float edge=abs(d-1.), glow=sat(dot(p,light.xy)+.12);
  vec3 ice=vec3(.43,.74,1.);
  sky+=ice*(.045+.54*glow)*(exp(-edge*4.)*.44+exp(-edge*34.)*.63);
  if(d>1.05)return sky;
  vec3 n=vec3(p,sqrt(max(0.,1.-d*d)));
  float maria=fbm(n.xy*4.8+n.z*1.7);
  float rock=.44+.77*maria+.26*noise(n.xy*67.);
  vec3 ground=vec3(.035,.046,.116)+vec3(.82,.91,1.)*sqrt(sat(dot(n,light)+.045))*rock;
  ground+=ice*pow(1.-n.z,3.)*(.18+glow);
  float aa=12./(size.y*lens.y);
  return mix(ground,sky,smoothstep(1.-aa,1.+aa,d));
}
// Several folds of light share a slowly drifting curtain of vertical rays.
vec3 aurora(vec2 p){
  float t=.071*elapsed;
  float u=p.x+.09*p.y+.044*sin(8.*p.x-t)+.014*sin(29.*p.x-1.4*t);
  float fold=.09*sin(3.3*u+t)+.046*sin(7.5*u+1.7*t)+.025*sin(17.*u-t)+.017*noise(vec2(u*32.,t));
  float edge=.75+fold-.32*smoothstep(.52,1.46,p.x);
  float y=p.y-edge;
  if(y<-.14||y>.48)return vec3(0.);
  float rays=noise(vec2(u*172.+t,t))*.42+noise(vec2(u*46.,t))*.58;
  float density=noise(vec2(u*5.6,t*.68));
  float curtain=smoothstep(-.014,.016,y)*exp(-max(0.,y)*10.);
  float ribbon=exp(-abs(y+.061+.032*sin(11.*u+t))*34.);
  vec3 light=mix(vec3(.18,.84,.77),vec3(.39,.19,.96),smoothstep(-.035,.165,y));
  return light*(.68*curtain+.22*ribbon+.12*exp(-7.*abs(y)))
    *(.24+1.38*rays*rays)*(.23+1.02*density)*smoothstep(-.43,.4,p.x);
}
vec3 sky(vec2 st,float height){
  vec2 p=(st*size-center)/radius;
  // The sky extends beyond the viewport. Looking around reveals new directions
  // in the same star field, including in the reflected pass.
  st.x=.5+(st.x-lens.x)/lens.y;
  height/=lens.y;
  st.y=mix(st.y,.343+height,lens.z);
  vec2 uv=(st-.5)*size/size.y+.012*view+vec2(.003*elapsed,(tide-.343)*(1.-lens.z));
  float band=exp(-3.5*abs(uv.y-uv.x*.38-.025));
  float cloud=fbm(uv*4.5+1.5*fbm(uv*3.4));
  float haze=band*pow(cloud,3.);
  vec3 color=vec3(.009,.014,.034)+dusk*(.028+sq(cloud)*.21)+vec3(.16,.18,.41)*haze;
  if(lens.z>0.){
    float high=smoothstep(.52,.84,height);
    float east=smoothstep(.86,1.17,st.x);
    if(max(high,east)>0.)color+=aurora(vec2(st.x,height))*max(high,east);
    float dust=exp(-sq((height-.68-.29*st.x+.18*(cloud-.5))/.125));
    color+=vec3(.34,.27,.64)*dust*cloud*cloud*high;
  }
  color+=vec3(.86,.91,1.)*(stars(uv,31.,12.)+stars(turn(.74)*uv,73.,14.)*.50+stars(turn(.47)*uv,129.,13.)*.28);
  float x=st.x*size.x/size.y;
  color+=meteor(vec2(x,height));
  if(lens.z>0.&&st.x<.18)color=crescent(color,vec2(x+lens.w*size.x/size.y,height-.283));
  float phase=elapsed*.207+.05, z=sin(phase), mx=-1.48*cos(phase);
  vec2 satellite=p-vec2(mx,.55*z+.29+.07*mx);
  if(z<0.)color=moon(color,satellite,z);
  color=saturn(color,p);
  if(z>=0.)color=moon(color,satellite,z);

  float wave=.151+.049*sin(x*4.8+elapsed*.42)+.031*sin(x*8.8-elapsed*.34);
  float beam=noise(vec2(x*21.+elapsed*.6,16.+elapsed*.23));
  float wisps=exp(-abs(height-wave)*mix(13.,35.,beam));
  color+=vec3(.084,.19,.30)*wisps*(.32+beam*.61)*(1.-smoothstep(.46,.96,st.x));
  float halo=exp(-height*7.7);
  float horizon=exp(-sq((st.x-.55)*3.1));
  float banks=fbm(vec2(uv.x*3.,height*25.)+vec2(elapsed*.019,3.));
  color+=vec3(.14,.19,.45)*halo*(.85+banks);
  color+=mix(vec3(.15,.30,.64),vec3(.87,.46,.55),horizon)*exp(-height*14.)*(.68+banks);
  return color+vec3(.53,.44,.42)*exp(-height*23.)*horizon;
}

vec3 water(vec2 st,float depth){
  // Project swells onto the sea plane. The reflection comes from a second
  // camera pass, so even the closest cliffs and the moon move with the waves.
  float z=camera.z*lens.y/(depth+.005);
  float across=(st.x-lens.x)/lens.y;
  vec2 surface=camera.xy+z*vec2(across*size.x/size.y,1.);
  float t=elapsed;
  float swell=noise(surface*vec2(1.5,7.)+vec2(.27*t,.43*t))-.50;
  float chop=noise(surface*vec2(6.,26.)+vec2(-.49*t,.82*t)+1.8*swell)-.5;
  float detail=noise(surface*vec2(24.,122.)+vec2(.54*t,1.21*t)+chop*2.)-.5;
  float wave=swell*.5+chop*.4+detail*.21;
  float strength=smoothstep(.005,.19,depth);
  vec2 bend=vec2(.038*chop+.017*swell,wave*.15)*strength;
  vec2 sampleAt=st+bend;
  sampleAt.y=min(tide-.004,sampleAt.y);
  vec3 reflection=texture(reflectionMap,sampleAt).rgb;
  vec3 sea=mix(vec3(.057,.089,.192),vec3(.009,.019,.048),strength);
  vec3 color=sea+reflection*(.81-.32*strength+.16*wave);
  float glitter=exp(-sq((across-.05+.037*chop)/(.032+.29*depth)));
  color+=vec3(1.,.65,.58)*glitter*(.35+strength)*smoothstep(.12,.39,wave+.41*detail);
  color+=vec3(.23,.31,.55)*smoothstep(.24,.50,wave+.36*detail)*(.32+.53*strength);
  color+=vec3(.027,.041,.073)*wave;
  color*=1.-.61*smoothstep(.10,.4,depth);
  // Shallow water lights up on the crests, using the same waves as the reflection.
  if(lens.z>0.&&depth>.215*lens.y){
    float nearShore=smoothstep(.215,.48,depth/lens.y);
    float foam=smoothstep(.095,.34,wave+.35*detail);
    float shoal=noise(surface*vec2(4.,9.)+.22*swell+.02*t);
    float glints=smoothstep(.64,.94,noise(surface*vec2(188.,247.)+.14*t));
    color+=nearShore*(.23+.77*shoal)*(.17+foam+1.45*glints*foam)*vec3(.15,.51,.77);
  }
  return color;
}

void main(){
  vec2 st=coords;
  if(mirror<0.)st.y=2.*tide-st.y;
  float height=st.y-tide;
  vec3 color;
  if(height>=0.||mirror<0.) color=sky(st,max(0.,height));
  else color=water(st,-height);
  frag=vec4(color+film(gl_FragCoord.xy)*.016,1.);
}`;

const mountains = `
layout(location=0) in vec3 position;
layout(location=1) in vec2 octNormal;
uniform vec2 terrainScale;
out vec3 world,faceNormal;
void main(){
  world=position*vec3(terrainScale.x,1.,terrainScale.y);
  vec2 n=octNormal;
  faceNormal=normalize(vec3(n.x*1.77778/terrainScale.x,n.y,(1.-abs(n.x)-abs(n.y))/terrainScale.y));
  vec3 delta=world-camera;
  delta.z=world.z*mirror-camera.z;
  vec2 pos=delta.xz*vec2(size.y/size.x,1.)*lens.y/delta.y+vec2(lens.x,tide);
  gl_Position=vec4(pos*2.-1.,1.-.43/delta.y,1.)*delta.y;
}`;
const stone = `
in vec3 world,faceNormal;
out vec4 frag;
void main(){
  if(world.z<0.)discard;
  vec3 n=normalize(faceNormal);
  vec3 eye=normalize(camera-world);
  vec3 sun=normalize(vec3(.055*world.y*size.x/size.y-world.x,world.y*.27,.4*world.y));
  vec2 coord=(world.xy*vec2(2.,1.)+world.z*vec2(.68,1.65))*35.;
  float fissure=noise(coord)+.58*noise(coord*3.2)+.34*noise(coord*9.6)-.96;
  float h=world.z/world.y;
  float lit=smoothstep(-.08,1.,dot(n,sun)+.32*fissure);
  float frost=smoothstep(.13,.235,h+.047*n.z+.052*fissure);
  float rim=pow(1.-sat(dot(n,eye)),3.);
  vec3 slate=vec3(.012,.016,.042)+vec3(.08,.104,.21)*lit*lit;
  slate+=vec3(.32,.42,.63)*lit*lit*frost*(.8+.2*fissure);
  slate+=vec3(.13,.14,.28)*rim*lit;
  slate*=.79+.36*fissure;
  float fog=1.-exp(-.073*world.y);
  float bank=exp(-world.z*3.2);
  float x=world.x/world.y*size.y/size.x+.5;
  float warmth=exp(-sq(4.*(x-.55)));
  vec3 haze=mix(vec3(.19,.23,.55),vec3(.89,.62,.79),warmth);
  vec3 col=mix(slate,haze*(.58+.57*bank),fog);
  col+=vec3(.076,.09,.18)*bank*(.24+.76*fog);
  col+=vec3(.21,.12,.10)*warmth*pow(lit,3.)*rim;
  float distanceFade=smoothstep(.80,4.6,world.y);
  col*=mix(.19,1.,distanceFade);
  if(lens.z>0.){
    // Cold skylight along the outer mountain ridges.
    float outer=smoothstep(.40,.72,abs(x-.5));
    col+=outer*(.08+.92*lit)*vec3(.085,.14,.24)*(.38+.62*frost);
    // Tiny clusters of warm light on the low slopes, also drawn in the mirror.
    float shore=1.-smoothstep(.012,.058,h);
    if(shore>0.&&world.y<5.){
      vec2 site=world.xy*vec2(6.,13.)+world.z*vec2(3.,9.);
      float cluster=smoothstep(.49,.76,noise(site*.53));
      vec2 cells=site*8.;
      float lamp=smoothstep(.67,.90,noise(floor(cells)));
      float d=length(fract(cells)-.5);
      float strength=shore*cluster*lamp*smoothstep(.24,.51,abs(x-.5));
      col+=vec3(1.,.67,.37)*strength*(1.8*exp(-sq(7.*d))+.22*exp(-sq(2.6*d)));
    }
  }
  frag=vec4(col+film(gl_FragCoord.xy)*.012,1.);
}`;

// Cubic interpolation between the Blender samples. Wrap at the end of the
// figure eight, skipping the initial four-second approach on subsequent laps.
function sampleFlight({track,rate,intro},time) {
  const first=intro*rate, period=track.length-first;
  const raw=time*rate;
  const frame=raw<first?raw:first+(raw-first)%period;
  const base=Math.floor(frame), f=frame-base;
  const index=n=>n>=track.length?first+n-track.length:Math.max(0,n);
  // On the first approach, match the incoming slope of the descent. Only
  // subsequent laps arrive from the last sample of the figure eight.
  const a=track[base===first&&raw>=track.length?track.length-1:index(base-1)], b=track[base];
  const c=track[index(base+1)], d=track[index(base+2)];
  return b.map((v,i)=>{
    const v0=(c[i]-a[i])*.5, v1=(d[i]-v)*.5;
    return v+f*(v0+f*(3*(c[i]-v)-2*v0-v1+f*(2*(v-c[i])+v0+v1)));
  });
}

// Decode the Blender grid once. Both the vertex buffer and the two hillside
// beacons use these exact positions, including the widened outer columns.
function unpackTerrain({cols,rows,depths,vertices}) {
  const bytes=Uint8Array.from(atob(vertices),ch=>ch.charCodeAt(0));
  const points=new Float32Array(cols*rows*depths.length*5);
  for(let i=0;i<points.length/5;i++){
    const layer=Math.floor(i/(cols*rows));
    const row=Math.floor(i/cols)%rows;
    const [near,far]=depths[layer];
    const depth=near+(far-near)*row/(rows-1);
    const u=(i%cols/(cols-1)-.5)*1.38;
    const offset=u+Math.sign(u)*Math.max(0,Math.abs(u)-.37)**2*7.5;
    const height=(bytes[4*i]+256*bytes[4*i+1])/131070-.01;
    points[5*i]=offset*depth;
    points[5*i+1]=depth;
    points[5*i+2]=height*depth;
    points[5*i+3]=bytes[4*i+2]*2/255-1;
    points[5*i+4]=bytes[4*i+3]*2/255-1;
  }
  return points;
}

// Replace the flat margins beyond the original shot with two mountain passes.
// The existing grid and its ridged noise continue through the new silhouettes.
// Each crest stores horizontal position, height, half-width and depth fraction.
const passes=[
  [[-.83,.26,.12,.48],[-.62,.14,.08,.41],[.60,.17,.09,.46],[.86,.27,.12,.43]],
  [[-.87,.29,.09,.61],[-.77,.19,.06,.41],[-.57,.16,.07,.40],
   [.60,.22,.07,.55],[.654,.32,.065,.48],[.692,.384,.092,.55],
   [.751,.31,.058,.33],[.82,.21,.072,.56]],
  [[-.81,.19,.086,.62],[-.577,.19,.08,.53],[.58,.17,.10,.48],[.77,.13,.082,.60]],
  [[-.83,.10,.06,.38],[-.69,.054,.048,.66],[.71,.068,.041,.44],[.83,.11,.074,.58]]
];
function extendTerrain({cols,rows},points){
  for(let layer=0;layer<passes.length;layer++){
    const start=layer*cols*rows*5;
    for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
      const i=start+5*(row*cols+col), depth=points[i+1];
      const u=points[i]/depth;
      if(Math.abs(u)<=.475)continue;
      // Redistribute the wide border cells for more detail on the outer peaks.
      const x=Math.sign(u)*(.475+(Math.abs(u)-.475)*.61);
      const t=row/(rows-1), rough=points[i+3]*.014+points[i+4]*.009;
      // Sample the fine ridges from the interior cliffs, removing their
      // broad profile so the new peaks have their own silhouette.
      const inner=col<cols/2?col+49:col-49;
      const j=5*((2*rows+row)*cols+inner);
      const erosion=(points[j+2]-.5*(points[j-18]+points[j+22]))/points[j+1];
      const warp=.013*Math.sin(13*t+22*x+layer)+.006*Math.sin(29*t-79*x);
      let height=0;
      for(const [peak,h,width,crest] of passes[layer]){
        const dx=(x-peak+warp+rough*.52+.06*(t-crest))/width;
        const dz=(t-crest)/.39;
        height=Math.max(height,h*Math.exp(-1.12*Math.pow(dx*dx+dz*dz,.59)));
      }
      const blend=Math.min(1,(Math.abs(x)-.475)/.14);
      const edge=Math.max(0,Math.abs(t-.5)-.35);
      const rock=Math.max(-.009,height+Math.min(1,height*9)*(rough+1.3*erosion)-.02-16*edge*edge);
      points[i]=x*depth;
      points[i+2]+=(rock*depth-points[i+2])*blend*blend*(3-2*blend);
    }
    // Encode the normals of the new slopes just like the original Blender mesh.
    for(let row=1;row<rows-1;row++)for(let col=1;col<cols-1;col++){
      const i=start+5*(row*cols+col);
      if(Math.abs(points[i])<=.475*points[i+1])continue;
      const near=i-5*cols, far=i+5*cols;
      const dx=(points[i+7]-points[i-3])/(points[i+5]-points[i-5]);
      const dy=(points[far+2]-points[near+2]-dx*(points[far]-points[near]))/(points[far+1]-points[near+1]);
      const norm=1+Math.abs(dx/1.77778)+Math.abs(dy);
      points[i+3]=-dx/1.77778/norm;
      points[i+4]=-dy/norm;
    }
  }
}

function connectTerrain({cols,rows,depths},points) {
  const indices=new Uint16Array((cols-1)*(rows-1)*6*depths.length);
  let count=0;
  const dry=i=>points[5*i+2]>0;
  // The nearest slopes occlude much of the far shore in both passes.
  for(let layer=depths.length-1;layer>=0;layer--){
    for(let j=0;j<rows-1;j++){
      for(let i=0;i<cols-1;i++){
        const a=(layer*rows+j)*cols+i,b=a+cols;
        if(!dry(a)&&!dry(a+1)&&!dry(b)&&!dry(b+1))continue;
        indices[count++]=a; indices[count++]=a+1; indices[count++]=b;
        indices[count++]=b; indices[count++]=a+1; indices[count++]=b+1;
      }
    }
  }
  return indices.subarray(0,count);
}
// Short, wide views of the same world for the four destinations. The camera,
// horizon, apparent planet size and ring orientation differ for each view.
const vistas = {
  projects:   { start: 14, horizon: .20, planet: [.742,.595,.308], compact: [.813,.545,.204], bank:  .02, relief: 1.48, side: -.28 },
  experience: { start: 22, horizon: .34, planet: [.695,.616,.196], compact: [.784,.565,.166], bank: -.70, relief: 1.04, side: -.74 },
  gallery:    { start:  7, horizon: .39, planet: [.754,.585,.295], compact: [.799,.536,.213], bank: -.21, relief:  .79, side: -.96 },
  resume:     { start: 16, horizon: .06, planet: [.792,.030,.734], compact: [.841,.494,.271], bank:  .13, relief:  .78, side: -.25 }
};
function createScene(canvas, destination) {
  const rig=window.orbitRig;
  const vista=vistas[destination];
  if(!rig)return null;
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'high-performance'});
  if (!gl) return null;
  function program(vertex,fragment) {
    const p=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,common+source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(p,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const uniforms={};
    for(const name of ['view','center','size','elapsed','radius','terrainScale','tide','camera','lens','mirror','arrival','ringAngle']) {
      uniforms[name]=gl.getUniformLocation(p,name);
    }
    gl.useProgram(p);
    gl.uniform1i(gl.getUniformLocation(p,'grainMap'),0);
    gl.uniform1i(gl.getUniformLocation(p,'reflectionMap'),1);
    return {p,uniforms};
  }
  const sky=program(screen,night);
  const land=program(mountains,stone);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vertices=unpackTerrain(rig);
  if(!vista)extendTerrain(rig,vertices);
  const indices=connectTerrain(rig,vertices);
  const count=indices.length;
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  gl.activeTexture(gl.TEXTURE0);
  let seed=19647;
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,
    Uint8Array.from({length:65536},()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)>>>24));
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);

  gl.activeTexture(gl.TEXTURE1);
  const reflection=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,reflection);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const fbo=gl.createFramebuffer();
  const depthBuffer=gl.createRenderbuffer();
  let rw=0,rh=0;
  function prepareMirror(width,height){
    if(width===rw&&height===rh)return;
    rw=width;rh=height;
    gl.bindTexture(gl.TEXTURE_2D,reflection);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,rw,rh,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,reflection,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depthBuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,rw,rh);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depthBuffer);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Reflection target unavailable');
  }

  function terrainPoint(layer,row,column) {
    const start=((layer*rig.rows+row)*rig.cols+column)*5;
    return vertices.slice(start,start+3);
  }
  const summit=terrainPoint(2,22,111);
  const ridge=terrainPoint(2,23,249);
  // Two fixed sites at the surface of the channel, inside the nearer cliffs.
  const waterDepth=1.99;
  const channel=(span)=>[[-span*waterDepth,waterDepth,0],[span*waterDepth,waterDepth,0]];
  const wideChannel=channel(.155), portraitChannel=channel(.21);

  return function render(time,pan,tilt,viewportWidth=canvas.width,viewportHeight=canvas.height) {
    const w=canvas.width,h=canvas.height,aspect=w/h;
    const smooth=t=>t*t*(3-2*t);
    if(vista)time+=vista.start;
    const intro=1-smooth(Math.min(1,time/rig.intro));
    const narrow=viewportWidth/viewportHeight<.95?1:0;
    const [cx,cy,cz]=sampleFlight(rig,time);
    const compress=vista ? vista.relief : (narrow ? .72 : 1);
    // Near the center, keep the quick lateral movement. Toward an edge,
    // open the field of view and shift the frustum toward the pointer.
    const wide=viewportWidth>=960&&viewportHeight>=640&&viewportWidth>=viewportHeight;
    const range=wide ? 1.8 : 1;
    // A resize can leave the last desktop pointer target active on a phone.
    pan=Math.max(-range,Math.min(range,pan));
    tilt=Math.max(-range,Math.min(range,tilt));
    const look=v=>vista ? 0 : v/range;
    const horizontal=look(pan), vertical=look(tilt);
    const side=horizontal*horizontal, up=Math.max(0,vertical)**2, down=Math.min(0,vertical)**2;
    const extent=1-(1-side)*(1-up-down);
    const focal=1-(wide ? .25 : .18)*extent;
    const axis=.5-(wide ? .155 : narrow ? .065 : .10)*horizontal*(.2+.8*side);
    const travel=Math.min(1,Math.max(.25,(viewportWidth-210)/360));
    const x=(cx*Math.min(1,aspect/1.36)+pan*.127*Math.min(1,aspect)/(1+1.45*side))*travel
      + (vista ? vista.side*Math.min(1,aspect/3) : 0);
    const reach=wide?1:Math.min(.76,Math.max(.38,(viewportHeight-250)/380));
    const z=cz+.039*tilt*(1-Math.abs(vertical))+reach*(.32*down-.125*up);
    // Raise the horizon a little in short windows to clear the bottom controls.
    const lift=.045*smooth(Math.min(1,Math.max(0,(410-viewportHeight)/90)));
    const restTide=(vista ? vista.horizon : .343+.044*intro+lift)+.009*Math.sin(.54*(time-rig.intro));
    const tide=restTide-.015*tilt*(1-Math.abs(vertical))+reach*(.148*down-.146*up);
    // Interpolate the destination composition so the menu and heading stay clear of the rings.
    const blend=vista ? smooth(Math.max(0,Math.min(1,(800-viewportWidth)/340))) : 0;
    const planet=i=>vista.planet[i]*(1-blend)+vista.compact[i]*blend;
    const yScreen=(vista ? planet(1) : .693-.09*narrow-.042*intro)+.009*Math.sin(.31*time);
    const xScreen=(vista ? planet(0) : .716-.176*narrow+.036*intro)-.009*Math.sin(.41*time);
    // The distant planet drifts less than the peaks as it approaches the heading.
    const planetX=axis+focal*(xScreen-.5)+(wide ? .095 : .073)*Math.max(0,horizontal)**3;
    const r=focal*(vista ? Math.min(w*.2,h*planet(2)) : Math.min(w*(.174+.121*narrow),h*(.222-.063*narrow)))*(1-.19*intro+.027*Math.sin(.48*time));
    function use({p,uniforms:u},mirror){
      gl.useProgram(p);
      gl.uniform2f(u.size,w,h);
      gl.uniform2f(u.view,pan,tilt);
      gl.uniform3f(u.camera,x,cy,z);
      gl.uniform4f(u.lens,axis,focal,vista?0:1,wide ? .225 : .095);
      gl.uniform1f(u.tide,tide);
      gl.uniform1f(u.elapsed,time);
      gl.uniform1f(u.radius,r);
      gl.uniform2f(u.terrainScale,aspect,compress);
      gl.uniform1f(u.arrival,intro);
      gl.uniform1f(u.ringAngle,vista ? vista.bank : 0);
      gl.uniform2f(u.center,w*planetX-.119*r*pan,
        h*(vista ? yScreen : tide+focal*(yScreen-restTide))-.094*r*tilt);
      gl.uniform1f(u.mirror,mirror);
    }

    function pass(mirror){
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(vao);
      use(land,mirror);
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
      gl.bindVertexArray(null);
      // Shade the sky and water only in pixels left open by the terrain.
      use(sky,mirror);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    // Ripples soften small details, so only render the area of the reflection
    // visible below the horizon and use a smaller texture for that pass.
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    prepareMirror(Math.ceil(w*.40),Math.ceil(h*.40));
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0,0,rw,Math.ceil(rh*tide)+1);
    gl.viewport(0,0,rw,rh);
    pass(-1);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,reflection);
    gl.viewport(0,0,w,h);
    pass(1);
    if(vista)return;

    // Same perspective divide as the main (non-mirrored) mountain pass.
    // HTML measures Y from the top. Return fractions independent of GPU scale.
    function project([px,depth,pz]){
      const distance=depth-cy;
      return [axis+focal*(px-x/aspect)/distance,1-tide-focal*(pz*compress-z)/distance];
    }
    const [fjord,inlet]=narrow?portraitChannel:wideChannel;
    return {summit:project(summit),ridge:project(ridge),fjord:project(fjord),inlet:project(inlet)};
  };
}
window.createOrbitScene=createScene;
})();

