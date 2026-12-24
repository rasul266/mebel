import {world,bounds,boxBounds,group,isPoint,finish,walls,length,clamp,fixture,hasStrip} from './kitchen-model.js'
import {woodGrain} from './wood-grain.js'
import {boxCorners,renderInterior} from './kitchen-interior.js'
import {paintSurface} from './kitchen-facades.js'

function drawing(canvas,view) {
    const w=view.sheet?.w??canvas.clientWidth,h=view.sheet?.h??canvas.clientHeight,r=view.sheet?2:Math.min(2,window.devicePixelRatio||1)
    if(!w||!h) return
    canvas.width=w*r
    canvas.height=h*r
    const ctx=canvas.getContext('2d')
    ctx.scale(r,r)
    ctx.lineJoin='round'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    view.hits=[]
    view.pick=null
    function polygon(points,fill,stroke,width=1,hit=-1,leaf=null) {
        const path=new Path2D()
        points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y))
        path.closePath()
        if(fill) {ctx.fillStyle=fill;ctx.fill(path)}
        if(stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke(path)}
        if(hit>=0) view.hits.push({path,hit,leaf})
        return path
    }
    function label([x,y],text,bg='#ffffffed',color='#28443d',size=12) {
        ctx.font='600 '+size+'px Segoe UI, sans-serif'
        const width=ctx.measureText(text).width+11
        ctx.fillStyle=bg
        ctx.beginPath()
        ctx.roundRect(x-width/2,y-size/2-4,width,size+8,5)
        ctx.fill()
        ctx.fillStyle=color
        ctx.fillText(text,x,y+.5)
    }
    function measure([x,y],[a,b],offset,text) {
        const l=Math.hypot(x-a,y-b)
        if(l<32) return
        const dx=(b-y)/l,dy=(x-a)/l
        const m=[x+dx*offset,y+dy*offset],n=[a+dx*offset,b+dy*offset]
        polygon([m,n],null,'#6d8b81')
        for(const [u,v] of [m,n]) polygon([[u-4*dx,v-4*dy],[u+4*dx,v+4*dy]],null,'#6d8b81')
        label([(m[0]+n[0])/2,(m[1]+n[1])/2],String(text))
    }
    return {ctx,w,h,polygon,label,measure}
}

function plan(p,catalog,v,{ctx,w,h,polygon,label,measure}) {
    const s=v.scale=Math.min((w-112)/p.width,(h-122)/p.depth)*v.zoom
    const at=(x,z)=>[w/2+v.dx+(x-p.width/2)*s,h/2+20+v.dy+(z-p.depth/2)*s]
    const rect=(wall,x,z,width,depth)=>[[x,z],[x+width,z],[x+width,z+depth],[x,z+depth]].map(q=>at(...world(p,wall,...q)))
    polygon(rect(0,0,0,p.width,p.depth),'#fff','#486059',4)
    for(let x=500;x<p.width;x+=500) polygon([at(x,0),at(x,p.depth)],null,'#e4ece8')
    for(let z=500;z<p.depth;z+=500) polygon([at(0,z),at(p.width,z)],null,'#e4ece8')
    walls.forEach((name,wall)=>{
        const mid=length(p,wall)/2
        label(at(...world(p,wall,mid,-(wall%2?30:20)/s)),name+(v.dim?'  '+2*mid:''),wall===v.wall?'#186553':'#e2ebe6',wall===v.wall?'white':'#29433c')
    })
    const visible=p.units.map((u,i)=>({u,i})).filter(({u})=>v.layer==='all'||group(u)===2||group(u)===4||(group(u)===1||group(u)===3&&u.y>=1200)===(v.layer==='upper'))
    const rank=u=>isPoint(u)?3:group(u)===1?2:group(u)===4?1:0
    visible.sort((a,b)=>rank(a.u)-rank(b.u))
    for(const {u,i} of visible) {
        const {x,z,d,w:width,wall,type}=u,upper=group(u)===1
        const chosen=v.selected===i,bad=v.conflicts.has(i)
        const ink=bad?'#b84927':chosen?'#06755a':'#466259'
        const color=group(u)===4?(isPoint(u)?'#4c9abe':'#d5e6f4'):catalog.boards[finish(p,u)].color
        const point=(a,b)=>at(...world(p,wall,x+a,z+b))
        ctx.setLineDash(upper?[5,3]:[])
        polygon(rect(wall,x,z,width,d),chosen?'#b9ecd9e0':color+(upper?'ca':'e5'),ink,chosen?3:1.2,i)
        ctx.setLineDash([])
        polygon([point(1,d),point(width-1,d)],null,ink,3)
        if(v.layer==='lower'&&['sink','hob','oven'].includes(type)) {
            const {cut,tapX,tapZ,outletX,outletZ}=fixture(u)
            ctx.setLineDash([4,3])
            polygon(rect(wall,x+cut.x,z+cut.z,cut.w,cut.d),'#ffffff55',ink,1.4)
            ctx.setLineDash([])
            if(type==='sink') {
                const [cx,cy]=point(tapX,tapZ)
                ctx.beginPath()
                ctx.moveTo(cx,cy)
                ctx.lineTo(...point(outletX,outletZ))
                ctx.strokeStyle=ink
                ctx.lineWidth=Math.max(1,s*14)
                ctx.stroke()
                ctx.beginPath()
                ctx.arc(cx,cy,Math.max(2,s*15),0,Math.PI*2)
                ctx.fillStyle=ink
                ctx.fill()
            }
        }
        if(isPoint(u)||type==='door'||type==='window') {
            label(point(width/2,d/2),({water:'Вода',socket:'220 В',door:'Дверь',window:'Окно'})[type],ink,'white',10)
        } else if(width*s>21) {
            const size=v.dim&&width*s>63?' · '+width:''
            const appliance={oven:'Плита',hob:'Плита',sink:'Мойка',dishwasher:'ПММ',fridge:'Холод.',tower:u.stack&&u.stack!=='oven'?'Дух. + СВЧ':'Духовка',hood:'Вытяжка',dome:'Купол',chair:'Стул',dining:'Стол',pendant:'Подвес',incline:'Вытяжка',microwave:'СВЧ'}[type]
            const stacked=v.layer==='all'&&!upper&&visible.some(({u:b})=>group(b)===1&&b.wall===wall&&b.x<x+width&&x<b.x+b.w&&b.z===z)
            const mid=stacked?d*.77:d/2
            const caption=appliance&&width*s>=58&&d*s*(stacked ? .45 : 1)>44
            label(point(width/2,mid),(i+1)+size,chosen||bad?ink:'#ffffffed',chosen||bad?'white':ink,11)
            if(caption) {
                const [cx,cy]=point(width/2,mid)
                label([cx,cy+18],appliance,'#ffffffed',ink,10)
            }
        }
    }
}

// Order visible faces from back to front. The axes are mirrored towards the
// viewer, so disjoint intervals establish precedence even on adjoining walls.
function ordered(faces) {
    const done=new Uint8Array(faces.length),result=[]
    function visit(i) {
        if(done[i]) return
        done[i]=1
        const a=faces[i]
        for(let j=0;j<faces.length;j++) {
            if(done[j]) continue
            const b=faces[j]
            if(b.l>=a.r||b.r<=a.l||b.t>=a.b||b.b<=a.t) continue
            let behind=false,near=false
            for(let k=0;k<3;k++) {
                if(a.lo[k]===b.hi[k]&&a.hi[k]===b.lo[k]) continue
                if(b.hi[k]<=a.lo[k]) behind=true
                if(a.hi[k]<=b.lo[k]) near=true
            }
            if(behind&&!near) visit(j)
            else if(!behind&&!near&&(a.rotated||b.rotated)) {
                if(b.points.every(q=>dot(q,a.normal)<=a.plane+.001)&&b.points.some(q=>dot(q,a.normal)<a.plane-.001)) visit(j)
            }
        }
        result.push(a)
    }
    faces.forEach((_,i)=>visit(i))
    return result
}

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

// The three local box axes stay perpendicular as the door rotates.
function visibleFaces(p,u,i,box,value,eye,at,faces) {
    const corners=boxCorners(p,u,box,value)
    for(let axis=0;axis<3;axis++) {
        const bit=1<<axis,second=1<<((axis+1)%3),third=1<<((axis+2)%3)
        const vector=corners[bit].map((n,j)=>n-corners[0][j])
        const size=Math.hypot(...vector),cosine=dot(eye,vector)/size
        if(Math.abs(cosine)<.001) continue
        const start=cosine>0?bit:0
        const normal=vector.map(n=>n*Math.sign(cosine)/size)
        const points=[start,start+second,start+second+third,start+third].map(n=>corners[n])
        if(box.taper) {
            if(axis===1) continue
            const [dx,dz]=box.taper
            for(const [idx,n] of [start,start+second,start+second+third,start+third].entries()) if(n&2)
                points[idx]=points[idx].map((v,k)=>v+(corners[1][k]-corners[0][k])*(n&1?-dx:dx)/box.w-(n&4?(corners[4][k]-corners[0][k])*dz/box.d:0))
        }
        if(box.arc) {
            if(axis===0) continue
            for(const [idx,n] of [start,start+second,start+second+third,start+third].entries())
                if(!(n&2)) points[idx]=points[idx].map((v,k)=>k===1?v+box.arc[n&1]:v)
        }
        const pts=points.map(at)
        const x=pts.map(q=>q[0]),y=pts.map(q=>q[1])
        const lo=[],hi=[]
        for(let j=0;j<3;j++) {
            const values=points.map(q=>eye[j]<0?-q[j]:q[j])
            lo.push(Math.min(...values))
            hi.push(Math.max(...values))
        }
        const k=axis!==1&&u.wall%2?2-axis:axis
        faces.push({i,k,box,pts,points,normal,surface:axis===2&&(cosine>0||box.style?.kind!=='solid'),plane:dot(points[0],normal),rotated:value>0||!!box.tilt,lo,hi,
            l:Math.min(...x),r:Math.max(...x),t:Math.min(...y),b:Math.max(...y)})
    }
}

// Project the actual intersection, not the midpoint of the two cabinets.
function markContact(draw,at,inspection,centers) {
    const {ctx,w,h,label,polygon}=draw
    const {region}=inspection
    const center=region&&at(region.center)
    for(const [i,points] of centers.entries()) {
        if(!points.length) continue
        const x=points.reduce((s,q)=>s+q[0],0)/points.length
        const y=points.reduce((s,q)=>s+q[1],0)/points.length
        const color=i?'#ac5008':'#1453b6'
        const sx=clamp(x+(i?1:-1)*36,28,w-28),sy=clamp(y+(i?1:-1)*36,62,h-38)
        ctx.beginPath()
        ctx.moveTo(x,y)
        ctx.lineTo(sx,sy)
        ctx.strokeStyle=color
        ctx.lineWidth=1.6
        ctx.stroke()
        label([sx,sy],i?'Б':'А',color,'white',15)
    }
    if(!center) return
    const points=region.vertices.map(at).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
    function chain(list) {
        const half=[]
        for(const q of list) {
            while(half.length>=2) {
                const a=half.at(-2),b=half.at(-1)
                if((b[0]-a[0])*(q[1]-a[1])>(b[1]-a[1])*(q[0]-a[0])) break
                half.pop()
            }
            half.push(q)
        }
        return half.slice(0,-1)
    }
    const outline=chain(points).concat(chain(points.slice().reverse()))
    polygon(outline,'#ff314999','#ffffff',5)
    polygon(outline,null,'#df173c',2.8)
    const [x,y]=center
    for(const [radius,fill,line,width] of [[15,'#ed163c33','#fff',6],[15,'#ed163c33','#d81537',3],[5,'#df173c','#fff',2]]) {
        ctx.beginPath()
        ctx.arc(x,y,radius,0,2*Math.PI)
        ctx.fillStyle=fill
        ctx.fill()
        ctx.lineWidth=width
        ctx.strokeStyle=line
        ctx.stroke()
    }
    const tx=clamp(x+(x>w*.55?-1:1)*86,52,w-52),ty=clamp(y+(y>h*.55?-1:1)*70,45,h-30)
    ctx.beginPath()
    ctx.moveTo(x+(tx-x)*.18,y+(ty-y)*.18)
    ctx.lineTo(tx,ty)
    ctx.strokeStyle='#d81537'
    ctx.lineWidth=1.6
    ctx.stroke()
    label([tx,ty],'Контакт','#c91235','#fff',13)
}

export function paint(canvas,p,model,catalog,v) {
    const draw=drawing(canvas,v)
    if(!draw) return
    if(v.mode==='room') {
        if(renderInterior(draw,p,model,catalog,v)) return
        draw.label([draw.w/2,36],'Для интерьера нужен WebGL 2 · показан вид 3D')
    }
    if(v.mode==='plan') return plan(p,catalog,v,draw)
    const {w,h,ctx,label,polygon,measure}=draw
    const flat=v.mode==='front', angle=flat?-Math.PI/2*v.wall:v.yaw, pitch=flat?0:v.pitch
    const sin=Math.sin(angle),cos=Math.cos(angle),up=Math.sin(pitch),tilt=Math.cos(pitch)
    const eye=[sin*tilt,up,cos*tilt]
    const project=([x,y,z])=>[x*cos-z*sin,(z*cos+x*sin)*up-y*tilt]
    const range=(x,y,z,X,Y,Z)=>[[x,y,z],[X,y,z],[X,y,Z],[x,y,Z],[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]]
    const room=range(0,0,0,p.width,p.height,p.depth)
    const inspection=v.mode==='3d'&&!v.sheet?v.inspection:null
    const pair=inspection?.hit.pair
    const side=box=>pair?.findIndex(q=>q.key===box.leaf?.key)??-1
    const centers=[[],[]]
    const focused=!v.sheet&&!flat&&v.focus&&p.units[v.selected]
    const ids=focused?[v.selected]:p.units.map((u,i)=>i).filter(i=>!flat||p.units[i].wall===v.wall)
    const corners=i=>{
        const b=bounds(p,p.units[i])
        return range(b.left,b.bottom,b.back,b.right,b.top,b.front)
    }
    const extent=flat||!ids.length?room:ids.flatMap(i=>{
        const points=corners(i),u=p.units[i]
        if(u.top&&group(u)===0&&!u.z) points.push([points[4][0],u.y+u.h+p.slab+p.splash,points[4][2]])
        return points
    })
    if(!flat&&!focused) for(const piece of model.cornice.pieces) {
        const b=boxBounds(p,piece)
        extent.push(...range(b.left,b.bottom,b.back,b.right,b.top,b.front))
    }
    if(inspection) {
        if(!inspection.wide) extent.length=0
        for(const q of pair) for(const box of model.objects[q.i]) if(box.leaf?.key===q.key) {
            for(const t of [0,.5,1]) extent.push(...boxCorners(p,p.units[q.i],box,q.from+(q.value-q.from)*t))
        }
    }
    const coords=extent.map(project)
    const xs=coords.map(q=>q[0]),ys=coords.map(q=>q[1])
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
    const minimum=inspection?450:focused?800:1100
    const s=v.scale=Math.min((w-68)/Math.max(x1-x0,minimum),(h-(inspection?124:82))/Math.max(y1-y0,inspection?450:focused?850:1050))*v.zoom
    const at=q=>{
        const [x,y]=project(q)
        return [w/2+v.dx+s*(x-(x0+x1)/2),h/2+v.dy+s*(y-(y0+y1)/2)]
    }
    if(flat) {
        polygon(room.slice(0,4).map(at),null,'#9baba2',2)
        const [a,b]=world(p,v.wall,0,0),[c,d]=world(p,v.wall,length(p,v.wall),0)
        polygon([[a,0,b],[c,0,d],[c,p.height,d],[a,p.height,b]].map(at),'#ece9e2','#93a29b')
        if(v.dim) {
            measure(at([a,p.height,b]),at([c,p.height,d]),20,length(p,v.wall))
            measure(at([a,0,b]),at([a,p.height,b]),24,p.height)
        }
    } else {
        for(const i of ids) {
            if(inspection||group(p.units[i])===1) continue
            ctx.shadowColor='#17292159'
            ctx.shadowBlur=22
            ctx.shadowOffsetY=9
            polygon(corners(i).slice(0,4).map(at),'#1c372f23')
            ctx.shadowColor='transparent'
        }
    }
    const faces=[]
    for(const i of ids) {
        const u=p.units[i]
        for(let box of model.objects[i]) {
            if(focused&&box.cornice) continue
            if(inspection&&!inspection.wide&&!pair.some(q=>q.i===i)) continue
            if(box.hide&&v.inside) continue
            const value=box.leaf&&!v.sheet&&!v.inside?v.motion.get(box.leaf.key)?.value:0
            visibleFaces(p,u,i,box,value??0,eye,at,faces)
        }
    }
    const order=ordered(faces)
    if(inspection) order.sort((a,b)=>Number(side(a.box)>=0)-Number(side(b.box)>=0))
    for(const {i,k,box,pts,l,r,t,b,surface} of order) {
        if(inspection) {
            const n=side(box)
            if(n<0) {
                polygon(pts,'#e6ebe9','#c9d2ce',.65)
            } else {
                const colors=n===0?['#488ae0','#90c2ff','#2771cb']:['#e78a32','#ffd286','#d7711d']
                polygon(pts,colors[k],n===0?'#194d96':'#984508',.95)
                centers[n].push(...pts)
            }
            continue
        }
        const material=catalog.boards[box.color]
        const color=material?.color??(box.color==='back'?'#ddd9ce':box.color)
        const path=polygon(pts,color,null,0,i,box.leaf)
        if(material?.wood) {
            const pattern=ctx.createPattern(woodGrain(color),'repeat')
            const [origin,along,,vertical]=pts
            const axes=k===1||box.isTop||box.plinth||box.cornice?[vertical,along]:[along,vertical]
            const [a,c]=axes.map(point=>{
                const x=point[0]-origin[0],y=point[1]-origin[1]
                const scale=Math.max(.15,s*1.6)/Math.max(.001,Math.hypot(x,y))
                return [x*scale,y*scale]
            })
            pattern.setTransform(new DOMMatrix([...a,...c,...origin]))
            ctx.fillStyle=pattern
            ctx.fill(path)
        }
        const shade=ctx.createLinearGradient(l,t,r,b)
        const intensity=k===1?0:k===0?.19:.035
        shade.addColorStop(0,k===1?'#ffffff36':`rgba(23,26,25,${intensity})`)
        shade.addColorStop(1,`rgba(20,25,25,${intensity+.09})`)
        ctx.fillStyle=shade
        ctx.fill(path)
        if(surface&&box.style) paintSurface(ctx,box,pts,path,s)
        if(p.ledPower!==0&&box.splash&&p.units.some(u=>hasStrip(p,u)&&u.wall===p.units[i].wall&&u.z===0&&u.x<p.units[i].x+p.units[i].w&&p.units[i].x<u.x+u.w)) {
            const glow=ctx.createLinearGradient(0,t,0,b)
            glow.addColorStop(0,'#ffecb6bb')
            glow.addColorStop(1,'#ffefcc20')
            ctx.fillStyle=glow
            ctx.fill(path)
        }
        if(box.taper||box.arc||box.tube) continue
        ctx.strokeStyle='#1b2b273d'
        ctx.lineWidth=.6
        ctx.stroke(path)
    }
    if(inspection) {
        markContact(draw,at,inspection,centers)
        return
    }
    for(const i of ids) {
        const u=p.units[i],selected=v.selected===i
        const pt=(x,y)=>{const [a,b]=world(p,u.wall,u.x+x,u.z+u.d);return at([a,y,b])}
        if(selected||v.conflicts.has(i)) {
            const color=v.conflicts.has(i)?'#d97638':'#1aa986'
            polygon([pt(0,u.y),pt(u.w,u.y),pt(u.w,u.y+u.h),pt(0,u.y+u.h)],null,color,2)
        }
        if(flat&&v.dim&&u.w*s>=28) {
            label(pt(u.w/2,u.y+u.h/2),u.w*s>66?`${i+1} · ${u.w}`:u.w)
        } else if(selected&&!focused&&v.dim&&!model.fronts[i].some(leaf=>v.motion.has(leaf.key))) {
            label(pt(u.w/2,u.y+u.h/2),`№ ${i+1}   ${u.w} × ${u.h} × ${u.d}`)
        }
    }
    if(flat&&v.dim) for(const run of model.cornice.runs) {
        if(run.wall!==v.wall||run.h<=0) continue
        const width=run.w+run.c.left+run.c.right
        const [x,z]=world(p,run.wall,run.x-run.c.left+width/2,run.z)
        if(width*s>85) label(at([x,run.y+run.h/2,z]),`${width} × ${run.h}`,'#fffdf1ed','#594830',11)
    }
    if(focused&&v.dim) label([w/2,h-15],`№ ${v.selected+1} · ${focused.w} × ${focused.h} × ${focused.d} мм`)
    if(!focused&&!flat&&v.dim&&ids.length) {
        for(let wall=0;wall<4;wall++) {
            const row=p.units.filter(u=>u.wall===wall&&group(u)<3&&!u.z)
            if(!row.length) continue
            const start=Math.min(...row.map(u=>u.x)),end=Math.max(...row.map(u=>u.x+u.w))
            const point=x=>{const [a,b]=world(p,wall,x,Math.max(...row.map(u=>u.d)));return at([a,0,b])}
            measure(point(start),point(end),-24,end-start)
        }
    }
}
