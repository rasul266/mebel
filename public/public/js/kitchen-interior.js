import {detailRenderer,roomFurniture} from './kitchen-details.js'
import {world,boxBounds,group,rackHeight,zones,hasTop} from './kitchen-model.js'
import {boxCorners} from './kitchen-collisions.js'
export {boxCorners,checkTravel} from './kitchen-collisions.js'

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const sub=(a,b)=>a.map((n,j)=>n-b[j])
// Intersect a ray in each panel's local axes, including open doors and drawers.
export function pickBox(objects,origin,ray) {
    let best=Infinity,hit
    for(const obj of objects) {
        const {corners}=obj,delta=sub(origin,corners[0])
        let near=0,far=best
        for(const bit of [1,2,4]) {
            const axis=sub(corners[bit],corners[0]),pos=dot(axis,delta),speed=dot(axis,ray),length=dot(axis,axis)
            if(Math.abs(speed)<1e-8) {
                if(pos<0||pos>length) {far=-1;break}
                continue
            }
            const a=-pos/speed,b=(length-pos)/speed
            near=Math.max(near,Math.min(a,b))
            far=Math.min(far,Math.max(a,b))
            if(near>far) break
        }
        if(far>=near&&near<best) {best=near;hit=obj}
    }
    return hit
}


const vertex=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 coords;
layout(location=3) in vec4 color;
layout(location=4) in float kind;
uniform vec3 camera,eye,across,up;
uniform vec4 projection;
out vec3 P,N;
out vec4 tex,tint;
flat out int mat;
void main(){
    vec3 q=point-camera;
    float depth=-dot(q,eye);
    gl_Position=vec4(vec2(dot(q,across),dot(q,up))*projection.xy+projection.zw*depth,depth*1.0003-25.,depth);
    P=point; N=normal; tex=coords; tint=color; mat=int(kind);
}`

const fragment=`#version 300 es
precision highp float;
in vec3 P,N;
in vec4 tex,tint;
flat in int mat;
uniform vec3 camera,room,lighting;
uniform float led,daylight;
uniform vec3 ledTint;
uniform int count;
uniform vec3 low[32];
uniform vec4 high[32];
out vec4 pixel;
float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float oak(vec2 q){
    float band=floor(q.x/155.);
    q.x+=7.*noise(q/vec2(80,270))+3.*noise(q/vec2(40,100));
    float spread=noise(q/vec2(32,400));
    float vein=q.x+12.*spread;
    float grain=noise(vec2(vein*.42,q.y*.017));
    float knot=length(vec2(mod(q.x+70.,155.)-77.,(mod(q.y+830.*hash(vec2(band,0)),1150.)-520.)*.46));
    float rings=sin(vein*.78+noise(q/vec2(42,170))*10.+.42*knot*exp(-knot*.02));
    return .775+.195*spread+.104*grain+.024*rings+.079*noise(q/vec2(7,93))
       +.096*(hash(vec2(band,7))-.5)-.37*exp(-knot*.072)-.062*smoothstep(.79,.99,grain);
}
float tile(vec2 q,vec2 size){
    vec2 dist=abs(mod(q+size*.5,size)-.5*size);
    float gap=min(dist.x,dist.y);
    q.y+=q.x*.47;
    float vein=abs(noise(q/vec2(460.,130.)+.23*noise(q/65.)+.08*noise(q/21.))-.48);
    return 1.-.047*exp(-vein*51.)-.022*exp(-vein*7.)-.095*(1.-smoothstep(.6,3.,gap));
}
uniform vec4 tiles,patternInk,solar,opening;
uniform vec3 sunlight;
uniform vec2 curtains;
uniform int sunWall,lampCount;
uniform vec4 lamps[8];

float lineInk(float dist,float width){
    float aa=max(.008,.66*fwidth(dist));
    return 1.-smoothstep(width-aa,width+aa,abs(dist));
}
vec3 ceramic(vec2 point,vec3 base){
    vec2 grid=point/tiles.x,cell=floor(grid),q=abs(fract(grid)-.5);
    float gap=.5-max(q.x,q.y);
    float border=lineInk(gap-.05,.009);
    float circle=length(q);
    float rose=abs(circle-.25-.102*cos(8.*atan(q.y,q.x+.0001)));
    float petal=length(q-.25);
    float motif=tiles.y==1.?floor(hash(cell+3.)*4.):tiles.y-2.;
    float ink=0.;
    if(motif<.5) ink=max(lineInk(rose,.024),lineInk(circle-.103,.027));
    else if(motif<1.5) ink=max(lineInk(q.x+q.y-.4,.036),max(lineInk(q.x+q.y-.24,.019),lineInk(circle-.063,.062)));
    else if(motif<2.5) ink=max(lineInk(petal-.18,.032),lineInk(circle-.21,.018));
    else ink=max(lineInk(length(q-.5)-.338,.032),max(lineInk(circle-.292,.028),lineInk(rose,.014)));
    float useInk=(tiles.z==0.?0.:step(hash(cell+7.),tiles.z))*max(border,ink);
    vec3 surface=mix(base,patternInk.rgb,useInk*tiles.w);
    return surface*(1.-.21*step(.5,patternInk.a)*lineInk(gap,patternInk.a/tiles.x*.5));
}
float sunbeam(vec3 p){
    vec2 xz=p.xz;
    float dist=sunWall==0?xz.y:sunWall==1?room.x-xz.x:sunWall==2?room.z-xz.y:xz.x;
    vec2 q=vec2(sunWall==0?xz.x:sunWall==1?xz.y:sunWall==2?room.x-xz.x:room.z-xz.y,p.y);
    q+=dist*solar.xy-opening.xy;
    float blur=1.+solar.w*dist;
    vec2 edge=min(q,opening.zw-q);
    float beam=smoothstep(-blur,blur,min(edge.x,edge.y)-35.);
    beam*=smoothstep(-blur,blur,abs(q.x-opening.z*.5)-22.);
    if(curtains.x>0.) beam*=smoothstep(-blur,blur,abs(q.y-opening.w*(1.-curtains.x)-17.)-17.);
    if(curtains.y>0.&&q.y>opening.w*(1.-curtains.y)) {
        float slat=abs(mod(opening.w-q.y,36.)-25.);
        beam*=mix(smoothstep(9.,12.,slat),.39,min(1.,blur/24.));
    }
    if(beam<.001) return 0.;
    vec3 inv=1./(sunlight+vec3(.00001));
    for(int i=0;i<32;i++){
        if(i>=count) break;
        vec3 a=(low[i]-p)*inv,b=(high[i].xyz-p)*inv;
        vec3 lo=min(a,b),hi=max(a,b);
        float start=max(lo.x,max(lo.y,lo.z)),end=min(hi.x,min(hi.y,hi.z));
        if(start>1.&&end>start) beam*=1.-smoothstep(0.,max(2.,start*solar.w),end-start);
    }
    return beam;
}
void main(){
    vec3 V=normalize(camera-P),R=reflect(-V,N);
    vec3 c=tint.rgb;
    vec2 uv=tex.xy;
    vec2 edges=min(uv,tex.zw-uv);
    float edge=min(edges.x,edges.y);
    vec2 wall=vec2(abs(N.x)>.5?P.z:P.x,P.y);
    float wood=1.;
    if(mat==1) wood=oak(uv*vec2(.73,.65)+vec2(300.+floor((P.x+P.z-uv.x+2.)/50.)*39.,0.));
    if(mat==2) wood=oak(uv.yx*vec2(.63,.81));
    if(mat==3){
        vec2 q=P.zx;
        float plank=floor(q.x/178.);
        q.y+=1320.*hash(vec2(plank,42));
        vec2 gap=abs(mod(q+vec2(89,660),vec2(178,1320))-vec2(89,660));
        wood=mix(1.,oak(q),.58)+.078*(hash(vec2(plank,floor(q.y/1320.)))-.5)-.11*exp(-min(gap.x,gap.y));
    }
    if(mat==36) c=ceramic(wall,c);
    if(mat==4) c*=tile(wall-vec2(0,895),vec2(600,300));
    if(mat==5) c*=tile(P.xz,vec2(600,600));
    if(mat==17||mat==18){
        vec2 q=abs(N.y)>.5?P.xz:wall;
        vec2 field=vec2(q.x*.68+q.y*.63,q.y*.9);
        float fissure=abs(noise(field/395.+noise(q/146.)*.31+noise(q/33.)*.08+noise(q/7.)*.023)-.51);
        c*=1.-vec3(.18,.2,.208)*exp(-fissure*65.)-.06*exp(-fissure*12.);
        if(mat==18) {
            vec2 seam=abs(mod(q+450.,900.)-450.);
            c*=1.-.1*exp(-min(seam.x,seam.y)*.45);
        }
    }
    if(mat==6) c*=.93+.09*noise(wall/110.)+.04*noise(wall/6.);
    if(mat==10||mat==21){
        float r=length(uv/tex.zw-.5);
        if(r>.49) discard;
        c*=.88+.25*smoothstep(.465,.48,r);
    }
    if(mat==11) c=c*(.54+.38*exp(-edge*.09))+vec3(.078)*smoothstep(0.,80.,edge);
    if(mat==16) c*=.60;
    if(mat==12&&abs(uv.y-tex.w*.5)<6.&&abs(uv.x-tex.z*.5)<17.) c+=.7*step(.45,fract(uv.x*.19));
    c*=wood;
    // Contact shadows from nearby cabinets and light spilling from their lower edges.
    float occlusion=0.,strip=0.,shade=0.,glow=0.;
    for(int i=0;i<32;i++){
        if(i>=count) break;
        vec3 a=low[i],b=high[i].xyz,D=clamp(P,a,b)-P;
        float r=length(D);
        if(r>0.1&&r<850.){
            float facing=max(dot(N,D)/r,0.);
            float span=length(b-a);
            occlusion=max(occlusion,clamp(span*.0016,0.,1.)*(.12+.88*facing)*(.55*exp(-r*.021)+.45*exp(-r*.0036)));
        }
        if(a.y>1100.&&D.y>0.&&D.y<780.){
            float across=length(D.xz);
            if(led>0.&&high[i].w>0.){
                strip=max(strip,max(0.,1.-r/780.)*exp(-across*.009));
                if(abs(N.y)<.2) glow=max(glow,exp(-r*.021-across*.008));
            }
            if(mat==4||mat==6||mat==15||mat==17)
                shade=max(shade,.27*(1.-smoothstep(0.,255.,D.y))*exp(-across*.012));
        }
    }
    float boundary=min(min(P.x,room.x-P.x),min(P.z,room.z-P.z));
    float windowLight=max(0.,dot(N,normalize(vec3(-.34,.72,.69))));
    float height=clamp(P.y/room.y,0.,1.);
    float light=.75+.21*windowLight+.11*height;
    if(mat==7) light=.73;
    if(mat>=1000){
        float offset=edge-min(float(mat-1000),min(tex.z,tex.w)*.25);
        float spread=max(1.7,fwidth(edge)*.67);
        light*=1.-.37*exp(-abs(offset)/spread)+.19*exp(-abs(offset+4.)/spread);
        light*=.77+.23*smoothstep(0.,3.5,edge);
    }
    float spots=0.;
    for(int i=0;i<3;i++){
        vec3 L=vec3(room.x*(.24+.31*float(i)),room.y-35.,1060.)-P;
        spots+=max(dot(N,normalize(L)),0.)*min(.24,135000./(dot(L,L)+50000.));
        if(mat==7||mat==35){
            float r=length(L.xz);
            if(mat==35){
                c=mix(c,vec3(.11,.095,.081),1.-smoothstep(49.,54.,r));
                c+=vec3(.58,.46,.31)*(1.-smoothstep(29.,34.,r));
            } else light+=.61*exp(-r*.006)+1.2*(1.-smoothstep(54.,60.,r))-.19*exp(-abs(r-68.)*.17);
        }
    }
    light+=spots*.72;
    light*=(1.-.64*occlusion)*(1.-shade);
    if(mat==1&&abs(N.y)<.2) light*=1.-.44*exp(-max(0.,tex.w-tex.y)*.006);
    if(mat==4||mat==6) light*=.94;
    if(mat==0&&abs(N.y)<.2&&tint.b>tint.r&&tint.r>.31)
        light+=.24*exp(-abs(P.y-room.y+190.)*.006)*pow(.5+.5*cos(P.x*.007+2.),3.);
    if(mat==2&&N.y>.5) light+=.125;
    if(mat==2&&N.y<-.5) light*=.62;
    if(mat==3||mat==5) light*=1.-.22*exp(-max(0.,boundary)*.012);
    if(mat==13) light*=.69;
    if(mat==8) c*=.61;
    float fresnel=pow(1.-abs(dot(N,V)),3.);
    float highlight=pow(max(0.,dot(R,normalize(vec3(-.45,.40,.8)))),12.);
    float spec=lighting.z*(.018+.12*fresnel+.13*highlight);
    if(mat==8||mat==9||mat==14){
        vec2 reflected=R.xy+R.zz*.32;
        float panel=smoothstep(.38,.39,reflected.x)*(1.-smoothstep(.73,.74,reflected.x));
        spec+=.025+.15*fresnel+.09*panel+.11*highlight+.028*step(.2,reflected.y);
        if(mat==9) spec+=.1*pow(abs(N.y),3.);
        if(mat==8) spec+=.048*smoothstep(-.4,.4,R.y)+.045*step(.2,R.x+.15*R.y);
    }
    if(mat==7||mat==4||mat==6) spec=0.;
    if(mat==16) spec=.13*max(N.y,0.);
    if(mat==0||mat==1||mat==2||mat==8||mat==9||mat==13){
        light*=.76+.24*smoothstep(0.,2.8,edge);
        spec+=.043*exp(-abs(edge-2.5)*1.5);
    }
    if(mat==19){
        float band=.5+.5*sin(P.x*.004+.4*R.z+P.y*.014);
        spec+=.25*band*band+.05;
        light+=.06;
    }
    if(daylight>0.&&solar.z<0.){
        float u=P.x+.52*P.z,v=P.y+.39*P.x-.25*P.z;
        float window=smoothstep(990.,1250.,v)*(1.-smoothstep(1930.,2160.,v));
        float bars=.18*exp(-abs(mod(u+260.,670.)-335.)*.009);
        light+=.16*exp(-max(0.,P.x)*.0015)+window*(.19-bars)-.09;
        if(mat==18) light+=.23;
        if(mat==7) light+=.125;
        if(mat==17) {
            light*=.92;
            strip*=.26*strip;
        } else if(mat==19) strip=0.;
        if(mat==7) light=mix(light,.84,.83);
        if(mat==18) light*=.88;
        if(mat==19) spec*=.64;
        if(mat==8) spec*=.5;
    }
    if(mat==20) light=.55+.8*led;
    if(mat==24) {light*=.38;strip=max(strip,.12+.38*exp(-abs(tex.w-tex.y)*.019));}
    if(mat>=101&&mat<=116) {
        float shelfSpacing=tex.w/float(mat-100);
        float below=mod(tex.w-tex.y,shelfSpacing);
        light*=.26;
        strip=max(strip,.095+1.24*exp(-below*.016));
    }
    if(mat==22) {light*=.76;strip=0.;}
    if(mat==23) light*=.71;
    if(mat==25||mat==26){
        float rim=pow(1.-abs(dot(N,V)),1.6);
        float glint=pow(abs(dot(R,normalize(vec3(.48,.07,.87)))),12.);
        light*=.50+.32*abs(N.y);
        spec+=.14*rim+.42*glint;
        if(mat==25) {
            c*=vec3(.84,.80,.72);
            spec+=.75*pow(abs(N.x),9.)+.62*pow(abs(N.y),12.)+.33*rim+.43*pow(abs(dot(N,normalize(vec3(.64,.1,.76)))),22.);
        }
    }
    if(mat==27) {
        light*=.97+.19*N.y-.09*N.x;
        spec+=.15*pow(max(0.,dot(R,normalize(vec3(-.2,.7,.7)))),5.);
    }
    if(mat==14) {
        c*=.67;
        float pane=dot(R,vec3(.9,.19,-.1));
        spec+=.075*pow(abs(cos(pane*12.)),24.);
        spec+=.14*exp(-abs(pane+.2)*16.)+.13*exp(-abs(pane+.16)*90.);
        spec+=.08*smoothstep(.86,1.,uv.y/tex.w)+.13*exp(-min(edge,50.)*.15);
    }
    if(mat==28) light*=.82+.24*abs(N.y)+.08*N.x;
    if(mat==29||mat==30) {
        float rib=abs(fract(uv.x/tex.z*2.)-.5);
        float hoop=abs(fract(uv.y/tex.w*2.)-.5);
        if(mat==29&&rib>.11&&hoop>.12) discard;
        if(mat==29) c*=.81;
        light*=.74;
        vec3 bulb=vec3(1.,.72,.38);
        for(int i=0;i<8;i++){
            if(i>=lampCount) break;
            float r=distance(P,lamps[i].xyz);
            c+=bulb*lamps[i].w*exp(-r*.006);
        }
    }
    if(mat==31) light=2.;
    if(mat==32||mat==33) {
        light*=.58+.45*abs(dot(N,V))+.22*N.y;
        light+=mat==32?.12:.01;
        c*=.948+.095*hash(floor(P.xy+P.zz));
    }
    if(mat==34) {light=1.19;c=vec3(.92,.94,.96)-vec3(.19,.17,.27)*noise(wall/190.);strip=0.;spec=0.;}
    if(mat==37){c*=oak(wall.yx)*(.91+.08*sin(wall.y*.027)-.29*exp(-abs(mod(wall.y+115.,230.)-115.)*.26));}
    if(mat==35){
        wood=oak(P.zx);
        c*=wood*(.92-.32*exp(-abs(mod(P.z+85.,170.)-85.)*.6));
    }
    if(solar.z>0.&&mat!=34&&mat!=32) {
        float sun=sunbeam(P+N*2.);
        light*=.9+.08*max(dot(N,sunlight),0.);
        light+=sun*solar.z*(.13+.73*max(dot(N,sunlight),0.))*(1.-.56*c.g);
        c+=sun*solar.z*vec3(.045,.018,0.);
    }
    for(int i=0;i<8;i++) {
        if(i>=lampCount) break;
        vec3 L=lamps[i].xyz-P;
        float falloff=max(0.,dot(N,normalize(L)))*max(.12,normalize(L).y);
        c+=lamps[i].w*vec3(.37,.23,.09)*falloff*min(1.2,430000./(dot(L,L)+72000.));
    }
    vec3 warm=vec3(1.+.062*lighting.y,1.,1.-.12*lighting.y);
    c=(c*(light*warm+strip*ledTint*led)+spec)*lighting.x;
    c+=glow*led*ledTint*.76;
    c+=.012*(hash(gl_FragCoord.xy)-.5);
    pixel=vec4(c,mat==14?min(1.,tint.a+.16*fresnel):tint.a);
}`

function init() {
    const canvas=document.createElement('canvas')
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:true})
    if(!gl) return null
    const program=gl.createProgram()
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader=gl.createShader(type)
        gl.shaderSource(shader,src)
        gl.compileShader(shader)
        if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
        gl.attachShader(program,shader)
        gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
    let offset=0
    for(const [i,n] of [3,3,4,4,1].entries()) {
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,n,gl.FLOAT,false,60,offset)
        offset+=n*4
    }
    gl.enable(gl.DEPTH_TEST)
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
    const uniforms={}
    for(const k of ['camera','eye','across','up','projection','lighting','room','led','ledTint','daylight','sunWall','sunlight','solar','opening','curtains','tiles','patternInk','lamps','lampCount','low','high','count'])
        uniforms[k]=gl.getUniformLocation(program,k)
    return {gl,canvas,uniforms}
}
let renderer
function rgba(color) {
    return [1,3,5,7].map(i=>i<color.length?parseInt(color.slice(i,i+2),16)/255:1)
}
export function renderInterior({w,h,ctx},p,model,catalog,v) {
    if(renderer===undefined) {
        try {renderer=init()} catch(e) {console.warn(e);renderer=null}
    }
    if(!renderer||renderer.gl.isContextLost()) return false
    const {gl,canvas,uniforms:un}=renderer
    const moving=v.dragging||[...v.motion.values()].some(item=>item.value!==item.target)
    const ratio=moving ? .65 : Math.min(2,window.devicePixelRatio||1)
    const W=Math.round(w*ratio),H=Math.round(h*ratio)
    if(canvas.width!==W||canvas.height!==H) {canvas.width=W;canvas.height=H}
    gl.viewport(0,0,W,H)
    gl.clearColor(.82,.8,.76,1)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    const a=Math.sin(v.yaw),b=Math.cos(v.yaw),s=Math.sin(v.pitch),c=Math.cos(v.pitch)
    const eye=[a*c,s,b*c],across=[b,0,-a],up=[-a*s,c,-b*s]
    const distance=Math.max(p.width*.93,p.depth*1.06,p.height*1.19)
    const center=v.straight?[p.width*.39,p.height*.506,p.depth*.305]:[p.width*.475,p.height*.483,p.depth*.335]
    const camera=center.map((x,i)=>x+distance*eye[i])
    const f=(v.straight?Math.min(w*.97,h*1.21):Math.min(w*1.03,h*.96))*v.zoom
    for(const [key,value] of Object.entries({camera,eye,across,up,room:[p.width,p.height,p.depth],lighting:[(p.brightness??100)/100,(p.warmth??50)/100,(p.gloss??35)/100]}))
        gl.uniform3fv(un[key],value)
    gl.uniform4f(un.projection,2*f/w,2*f/h,2*v.dx/w,-2*v.dy/h)
    gl.uniform1f(un.led,(p.ledPower??100)/100)
    gl.uniform3fv(un.ledTint,({neutral:[.68,.67,.64],cool:[.5,.63,.79]})[p.ledTone]??[.76,.64,.41])
    gl.uniform1f(un.daylight,p.daylight?1:0)
    const ink=rgba(catalog.boards[p.tileInk??'taupe']?.color??'#98877d')
    const tileStyle=['none','mix','rose','diamond','circles','cross'].indexOf(p.tileStyle??'none')
    gl.uniform4f(un.tiles,p.tileSize??145,tileStyle,(p.tileFill??64)/100,(p.tileContrast??68)/100)
    gl.uniform4f(un.patternInk,...ink.slice(0,3),p.grout??3)
    const source=p.units.find(u=>u.type==='window'&&(p.sunWall==null||p.sunWall===u.wall))
    const side=source?.wall??p.sunWall??1
    const aSun=(p.sunAngle??35)*Math.PI/180,elev=(p.sunElevation??24)*Math.PI/180
    const run=Math.tan(aSun),rise=Math.tan(elev)/Math.cos(aSun)
    const [sx,sz]=[[run,-1],[1,run],[-run,1],[-1,-run]][side]
    gl.uniform1i(un.sunWall,side)
    gl.uniform3fv(un.sunlight,[sx,rise,sz].map(n=>n/Math.hypot(sx,rise,sz)))
    gl.uniform4f(un.solar,run,rise,p.daylight&&p.sun?(p.sunPower??90)/100:-1,(p.sunSoftness??24)/1800)
    gl.uniform2f(un.curtains,(source?.transom??0)/100,(source?.blinds??0)/100)
    gl.uniform4fv(un.opening,source?[source.x,source.y,source.w,source.h]:[(side%2?p.depth:p.width)*.35,p.height*.26,1850,p.height*.65])
    const lamps=[]
    for(const u of p.units) if(!v.hideFurniture&&u.type==='pendant'&&u.lampPower!==0&&lamps.length<32) {
        const [x,z]=world(p,u.wall,u.x+u.w/2,u.z+u.d/2)
        lamps.push(x,u.y+Math.min(u.h,u.shadeHeight??440)*.38,z,(u.lampPower??72)/100)
    }
    gl.uniform1i(un.lampCount,lamps.length/4)
    if(lamps.length) gl.uniform4fv(un.lamps,lamps)
    const objects=[],opaque=[],glass=[],low=[],high=[]
    function quad(points,normal,width,height,color,kind) {
        const data=color[3]<1?glass:opaque
        for(const i of [0,1,2,0,2,3])
            data.push(...points[i],...normal,i===1||i===2?width:0,i>=2?height:0,width,height,...color,kind)
    }
    const floor=p.floorFinish,wall=p.wallFinish,daytime=p.daylight
    const wallColor=rgba(wall==='grey'?'#bab8b4':wall==='paint'?'#e7e4dc':'#ece9e1')
    const wallKind=wall==='grey'?6:wall==='paint'?15:4
    const X=p.width,Y=p.height,Z=p.depth,L=35000
    function plane(origin,A,B,n,color,kind) {
        const at=(a,b)=>origin.map((val,i)=>val+a*A[i]+b*B[i])
        quad([origin,at(1,0),at(1,1),at(0,1)],n,Math.hypot(...A),Math.hypot(...B),color,kind)
    }
    plane([-L,0,-L],[2*L,0,0],[0,0,2*L],[0,1,0],rgba(floor==='marble'?'#ece8e4':floor==='tile'?'#cbc6bc':floor==='walnut'?'#94704e':'#d7bd99'),floor==='marble'?18:floor==='tile'?5:3)
    const ceiling=catalog.boards[p.ceilingFinish]
    if(camera[1]<Y) plane([-L,Y,-L],[2*L,0,0],[0,0,2*L],[0,-1,0],rgba(ceiling?.color??'#e6e2d9'),ceiling?.wood?35:7)
    const wallSurface=i=>{
        const board=catalog.boards[p['wallBoard'+i]]
        return board?[rgba(board.color),board.wood?37:15]:[wallColor,wallKind]
    }
    for(const side of [0,1]) {
        const dir=side?-1:1
        if((camera[2]-Z*side)*dir>0)
            plane([camera[0]<0?-L:0,0,Z*side],[L+X,0,0],[0,Y,0],[0,0,dir],...wallSurface(side*2))
        if((camera[0]-X*side)*dir>0)
            plane([X*side,0,camera[2]<0?-L:0],[0,0,L+Z],[0,Y,0],[dir,0,0],...wallSurface(3-side*2))
    }
    // Porcelain is display-only, outside the parts and hardware lists.
    function dishes(u) {
        const spacing=rackHeight(p,u)
        const radius=Math.min(116,(spacing-66)/2,(u.d-95)/2,u.w*.17)
        if(radius<38) return
        const local=(x,y,z)=>{
            const [X,Z]=world(p,u.wall,u.x+x,u.z+z)
            return [X,u.y+y,Z]
        }
        const porcelain=rgba('#f8f2e7')
        function revolve(point,rings) {
            const segments=24
            for(let j=1;j<rings.length;j++) for(let k=0;k<segments;k++) {
                const at=(m,n)=>point(...rings[m],2*Math.PI*n/segments)
                const points=[at(j-1,k),at(j,k),at(j,k+1),at(j-1,k+1)]
                const a=sub(points[1],points[0]),b=sub(points[2],points[0])
                const normal=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
                const scale=Math.hypot(...normal)||1
                const sign=dot(sub(camera,points[0]),normal)>0?1:-1
                quad(points,normal.map(x=>x*sign/scale),1,1,porcelain,15)
            }
        }
        const z=u.d*.48
        for(let i=0;i<4;i++) {
            const x=u.w*.46+i*radius*.54
            revolve((r,t,a)=>local(x+t+.29*radius*Math.sin(a)*r,p.thickness+26+radius*(1+r*Math.sin(a)),z+radius*r*Math.cos(a)),
                [[0,0],[.62,0],[1,21],[1,25],[.62,6],[0,6]])
        }
        if(2*(u.h-p.thickness)/(u.shelves+1)-spacing<radius*.44+8) return
        for(const x of [.21,.48,.75]) {
            revolve((r,t,a)=>local(u.w*x+r*radius*Math.cos(a),spacing+6+t*radius,z+r*radius*Math.sin(a)),
                [[0,0],[.58,0],[.48,.29],[.3,.44],[0,.44]])
        }
    }
    const details=detailRenderer(quad,camera,rgba,moving)
    p.units.forEach((u,i)=>{
        if(v.hideFurniture&&roomFurniture(u)) return
        if(u.counter&&u.counter!=='none'&&(hasTop(u)||u.type==='dining')&&!['sink','hob','oven'].includes(u.type)) {
            details.counter((x,y,z)=>{
                const [X,Z]=world(p,u.wall,u.x+x,u.z+z)
                return [X,u.y+u.h+(u.type==='dining'?0:p.slab)+y,Z]
            },u)
        }
        if(u.display&&u.display!=='none'&&!u.rack&&['upper','glass','loft','tall','shelves'].includes(u.type)) {
            const t=p.thickness,levels=[]
            const cells=u.zones?zones(u):[{bottom:0,height:u.h,shelves:u.shelves}]
            for(const cell of cells) {
                if(cell.type==='drawer') continue
                const spacing=(cell.height-(u.zones?0:t))/(cell.shelves+1)
                for(let j=0;j<=cell.shelves;j++) {
                    const base=cell.bottom+j*spacing+(u.zones&&(j||cell.bottom)?t/2:t)
                    levels.push([base,spacing-2*t-8])
                }
            }
            details.display((x,y,z)=>{
                const [X,Z]=world(p,u.wall,u.x+x,u.z+z)
                return [X,u.y+y,Z]
            },u,levels,t)
        }
        if(u.type==='upper'&&u.rack&&u.shelves&&!u.zones&&u.showDishes!==false) dishes(u)
        const internal=model.objects[i].some(b=>b.material==='strip'&&!b.external)
        if((group(u)<3||u.type==='dining'||u.type==='chair')&&low.length<96) {
            const b=boxBounds(p,u)
            const shadow=u.type==='incline'?boxBounds(p,{...u,w:u.w*.76,x:u.x+.12*u.w}):b
            if(u.type==='dining') shadow.bottom=shadow.top-(u.tableThickness??40)
            if(u.type==='chair') shadow.top=shadow.bottom+(u.seatHeight??465)
            low.push(shadow.left,shadow.bottom,shadow.back)
            high.push(shadow.right,shadow.top,shadow.front,model.objects[i].some(b=>b.external)?1:0)
        }
        for(const box of model.objects[i]) {
            if(v.inside&&box.hide) continue
            const value=box.leaf&&!v.inside?v.motion.get(box.leaf.key)?.value:0
            const corners=boxCorners(p,u,box,value)
            objects.push({corners,hit:i,leaf:box.leaf})
            const board=catalog.boards[box.color]
            const color=rgba(board?.color??(box.color==='back'?'#dedad3':box.color))
            let kind=({appliance:8,metal:9,ring:10,sink:11,display:12,handle:16,brass:19,strip:20,dial:21})[box.material]??0
            if(box.splash&&box.color==='white') {kind=wallKind;color.splice(0,3,...wallColor.slice(0,3))}
            if(box.style&&box.style.kind!=='solid') kind=14
            if(board?.wood) kind=box.plinth||box.isTop||u.type==='filler'||box.cornice?2:1
            if(box.plinth&&!board?.wood) kind=13
            if(box.color==='calacatta') kind=17
            if(box.color==='satin') kind=19
            if(box.cornice&&daytime) kind=22
            if(!box.leaf&&kind===0&&box.color==='back'&&internal) kind=24
            else if(u.rack&&u.type==='upper'&&!box.leaf&&kind===0) kind=23
            if(kind===24&&u.display&&u.display!=='none'&&!u.zones) kind=101+u.shelves
            if(box.windowPane&&p.daylight) kind=34
            if(box.shape==='top'&&board?.wood) kind=2
            if(box.splash&&tileStyle>0) {
                kind=36
                color.splice(0,3,...rgba(board.color).slice(0,3))
            }
            if(box.plinth&&board?.wood) for(let j=0;j<3;j++) color[j]*=.74
            if((box.tube||box.pull||box.arc||box.taper||box.band||box.shape)&&details.part(box,corners,color,kind,u)) continue
            for(const [bit,t,r] of [[1,4,2],[2,1,4],[4,1,2]]) {
                const axis=sub(corners[bit],corners[0]),size=Math.hypot(...axis)
                const start=dot(sub(camera,corners[0]),axis)>0?bit:0
                const normal=axis.map(d=>d*(start?1:-1)/size)
                const points=[start,start+t,start+t+r,start+r].map(j=>corners[j])
                const width=Math.hypot(...sub(points[1],points[0])),height=Math.hypot(...sub(points[3],points[0]))
                if(bit===4&&start&&box.style&&details.relief(points,normal,color,width,height,box.style)) continue
                const frame=bit===4&&start&&kind===0&&box.style?.kind==='solid'&&box.style.pattern==='frame'
                quad(points,normal,width,height,color,frame?1000+box.style.frame:kind)
                if(!frame&&bit===4&&start&&box.decor?.length) {
                    const pos=(x,y)=>corners[4].map((d,j)=>d+x*(corners[5][j]-d)/width+y*(corners[6][j]-d)/height+normal[j]*.7)
                    for(const path of box.decor.paths) for(let k=1;k<path.length;k++) {
                        const [x,y]=path[k-1],[a,b]=path[k],length=Math.hypot(a-x,b-y)
                        if(!length) continue
                        const dx=(b-y)*1.8/length,dy=(x-a)*1.8/length
                        quad([pos(x-dx,y-dy),pos(x+dx,y+dy),pos(a+dx,b+dy),pos(a-dx,b-dy)],normal,3.6,length,[.24,.21,.17,1],15)
                    }
                }
            }
        }
    })
    gl.uniform1i(un.count,low.length/3)
    if(low.length) {gl.uniform3fv(un.low,low);gl.uniform4fv(un.high,high)}
    const draw=data=>{
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.DYNAMIC_DRAW)
        gl.drawArrays(gl.TRIANGLES,0,data.length/15)
    }
    draw(opaque)
    if(glass.length) {
        gl.enable(gl.BLEND)
        gl.depthMask(false)
        draw(glass)
        gl.depthMask(true)
        gl.disable(gl.BLEND)
    }
    ctx.drawImage(canvas,0,0,w,h)
    v.pick=(x,y)=>pickBox(objects,camera,eye.map((n,j)=>-n+((x-w/2-v.dx)*across[j]+(h/2-y+v.dy)*up[j])/f))
    return true
}
