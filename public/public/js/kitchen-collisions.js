import {world} from './kitchen-model.js'
import {movePoint} from './kitchen-motion.js'

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const sub=(a,b)=>a.map((n,j)=>n-b[j])
export function boxCorners(p,u,box,value) {
    const corners=[]
    for(let n=0;n<8;n++) {
        let x=box.x+(n&1?box.w:0),y=box.y+(n&2?box.h:0),z=box.z+(n&4?box.d:0)
        if(box.turn) {
            const cx=box.x+box.w/2,cy=box.y+box.h/2,c=Math.cos(box.turn),s=Math.sin(box.turn)
            ;[x,y]=[cx+(x-cx)*c-(y-cy)*s,cy+(x-cx)*s+(y-cy)*c]
        }
        ;[x,y,z]=movePoint(box.leaf,value,x,y,z)
        if(box.tilt) {
            const [,a,b]=box.pivot,c=Math.cos(box.tilt),s=Math.sin(box.tilt)
            ;[y,z]=[a+(y-a)*c-(z-b)*s,b+(y-a)*s+(z-b)*c]
        }
        const [X,Z]=world(p,u.wall,u.x+x,u.z+z)
        corners.push([X,u.y+y,Z])
    }
    return corners
}

// Separating axes of the two panel boxes, including inclined appliances.
function envelope(points) {
    const center=points[0].map((x,i)=>(x+points[7][i])/2)
    const edges=[1,2,4].map(bit=>sub(points[bit],points[0]).map(x=>x/2))
    const extent=center.map((_,i)=>Math.abs(edges[0][i])+Math.abs(edges[1][i])+Math.abs(edges[2][i]))
    return {center,edges,extent}
}
function collide(a,b) {
    for(let i=0;i<3;i++) if(Math.abs(a.center[i]-b.center[i])>=a.extent[i]+b.extent[i]-.5) return false
    const delta=sub(a.center,b.center)
    const radius=(box,axis)=>box.edges.reduce((n,e)=>n+Math.abs(dot(e,axis)),0)
    const apart=axis=>{
        const norm=Math.hypot(...axis)
        return norm>1e-6&&Math.abs(dot(delta,axis))>=radius(a,axis)+radius(b,axis)-.5*norm
    }
    if(a.edges.some(apart)||b.edges.some(apart)) return false
    for(const x of a.edges) for(const y of b.edges) {
        if(apart([x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]])) return false
    }
    return true
}

// Test one moving assembly at a time against the room and all other closed units.
export function checkTravel(p,model) {
    const issues=[],limits=[p.width,p.height,p.depth]
    const fixed=model.objects.map((boxes,i)=>boxes.map(b=>envelope(boxCorners(p,p.units[i],b,0))))
    model.fronts.forEach((leaves,i)=>leaves.forEach((leaf,j)=>{
        const parts=model.objects[i].filter(b=>b.leaf===leaf)
        const slide=leaf.kind==='slide',range=slide?leaf.travel:leaf.angle
        const steps=Math.ceil(range/(slide?20:3))
        for(let step=1;step<=steps;step++) for(const part of parts) {
            const fraction=step/steps
            const box=envelope(boxCorners(p,p.units[i],part,fraction))
            const outside=limits.some((max,k)=>box.center[k]-box.extent[k]<-.5||box.center[k]+box.extent[k]>max+.5)
            const other=outside?-1:fixed.findIndex((list,n)=>n!==i&&list.some(b=>collide(box,b)))
            if(!outside&&other<0) continue
            const target=outside?'граница комнаты':'модуль № '+(other+1)
            const position=Math.round(range*fraction)+(slide?' мм':'°')
            issues.push({i,j,other,fraction,message:'№ '+(i+1)+' · '+(leaf.title??(slide?'Ящик ':'Фасад ')+(j+1))+' · '+position+' — '+target})
            return
        }
    }))
    return issues
}


// Clip all twelve edges of one box against the six faces of the other.
// Both directions are needed, including when one piece is inside the other.
function clipEdges(corners,box,vertices) {
    for(const bit of [1,2,4]) for(let i=0;i<8;i++) {
        if(i&bit) continue
        const a=corners[i],dir=sub(corners[i+bit],a),offset=sub(a,box.center)
        let lo=0,hi=1
        for(const e of box.edges) {
            const x=dot(offset,e),v=dot(dir,e),r=dot(e,e)
            if(Math.abs(v)<1e-8) {
                if(Math.abs(x)>r+1e-6) {lo=2;break}
            } else {
                const s=(-r-x)/v,t=(r-x)/v
                lo=Math.max(lo,Math.min(s,t))
                hi=Math.min(hi,Math.max(s,t))
                if(lo>hi) break
            }
        }
        if(lo<=hi) for(const t of [lo,hi]) {
            const point=a.map((n,k)=>n+dir[k]*t)
            if(!vertices.some(q=>q.every((n,k)=>Math.abs(n-point[k])<.001))) vertices.push(point)
        }
    }
}

export function contactRegion(a,b) {
    const A=envelope(a),B=envelope(b)
    if(!collide(A,B)) return null
    const vertices=[]
    clipEdges(a,B,vertices)
    clipEdges(b,A,vertices)
    if(!vertices.length) return null
    const center=[0,1,2].map(k=>vertices.reduce((sum,v)=>sum+v[k],0)/vertices.length)
    return {vertices,center}
}

const empties=()=>({lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]})
function expand(bounds,point,pad=0,axis=-1) {
    for(let k=0;k<3;k++) {
        const d=k===axis?0:pad
        bounds.lo[k]=Math.min(bounds.lo[k],point[k]-d)
        bounds.hi[k]=Math.max(bounds.hi[k],point[k]+d)
    }
}
function overlapBounds(a,b) {
    for(let k=0;k<3;k++) if(a.hi[k]<=b.lo[k]+.5||b.hi[k]<=a.lo[k]+.5) return false
    return true
}

function assembly(p,model,i,j,from,to) {
    const u=p.units[i],leaf=model.fronts[i][j],slide=leaf.kind==='slide'
    const axis=leaf.kind==='swing'?1:u.wall%2?2:0
    const angle=slide?0:leaf.angle*Math.PI/180
    const parts=model.objects[i].filter(box=>box.leaf===leaf).map(box=>{
        const offset=leaf.kind==='swing'?Math.max(Math.abs(box.x-leaf.x),Math.abs(box.x+box.w-leaf.x)):
            Math.max(Math.abs(box.y-leaf.y),Math.abs(box.y+box.h-leaf.y))
        const radius=slide?0:Math.hypot(offset+(box.turn?Math.hypot(box.w,box.h)/2:0),Math.max(Math.abs(box.z-leaf.z),Math.abs(box.z+box.d-leaf.z)))
        const speed=slide?leaf.travel:radius*angle
        return {box,speed,curve:radius*angle*angle/8}
    })
    const speed=Math.max(0,...parts.map(q=>q.speed))
    const pose=value=>{
        const bounds=empties()
        const boxes=parts.map(({box})=>{
            const corners=boxCorners(p,u,box,value)
            for(const point of corners) expand(bounds,point)
            return {...envelope(corners),corners,part:box.part??(leaf.title?'Дверца':'Фасад')}
        })
        return {value,boxes,bounds}
    }
    const start=pose(from),end=from===to?start:pose(to)
    const label='№ '+(i+1)+' · '+(leaf.title??({slide:'Ящик',lift:'Подъёмник',drop:'Откидная дверца',swing:'Дверца'})[leaf.kind]+' '+(j+1))
    return {i,j,key:leaf.key,label,leaf,pose,axis,parts,start,end,speed}
}

// The maximum deviation of a rotating corner from its chord is bounded
// by radius * deltaAngle² / 8. Sliding corners move exactly along the chord.
function sweptBox(part,a,b,i) {
    const bounds=empties(),pad=part.parts[i].curve*(a.value-b.value)**2
    for(const frame of [a,b]) for(const q of frame.boxes[i].corners) expand(bounds,q,pad,part.axis)
    return bounds
}

function sweep(part,a,b) {
    if(a===b) return a.bounds
    const bounds=empties()
    for(let i=0;i<part.parts.length;i++) {
        const box=sweptBox(part,a,b,i)
        expand(bounds,box.lo)
        expand(bounds,box.hi)
    }
    return bounds
}

function intersecting(a,b) {
    if(!overlapBounds(a.bounds,b.bounds)) return null
    for(const left of a.boxes) for(const right of b.boxes)
        if(collide(left,right)) return {left,right}
    return null
}

function firstContact(A,B,a0,a1,b0,b1,t0=0,t1=1) {
    if(!overlapBounds(sweep(A,a0,a1),sweep(B,b0,b1))) return null
    if(a0.boxes.length>1||b0.boxes.length>1) {
        const boxes=b0.boxes.map((_,i)=>sweptBox(B,b0,b1,i))
        if(!a0.boxes.some((_,i)=>{
            const box=sweptBox(A,a0,a1,i)
            return boxes.some(b=>overlapBounds(box,b))
        })) return null
    }
    const travel=A.speed*Math.abs(a1.value-a0.value)+B.speed*Math.abs(b1.value-b0.value)
    if(travel<=.35) {
        const pair=intersecting(a1,b1)
        if(!pair) return null
        const region=contactRegion(pair.left.corners,pair.right.corners)
        if(region) return {time:t1,a:a1.value,b:b1.value,region,left:pair.left.part,right:pair.right.part}
        return null
    }
    const mid=(t0+t1)/2
    const a=a0===a1?a0:A.pose((a0.value+a1.value)/2)
    const b=b0===b1?b0:B.pose((b0.value+b1.value)/2)
    return firstContact(A,B,a0,a,b0,b,t0,mid)??firstContact(A,B,a,a1,b,b1,mid,t1)
}

// A second pass tries independent amounts of opening. It also covers a
// partly open drawer that a later door can hit even when equal timing is safe.
function independentContact(A,B) {
    function samples(part) {
        if(part.samples) return part.samples
        const leaf=part.leaf
        const count=leaf.kind==='slide'?Math.ceil(leaf.travel/15):Math.ceil(leaf.angle/2)
        return part.samples=Array.from({length:count},(_,i)=>part.pose((i+1)/count))
    }
    const left=samples(A),right=samples(B)
    for(const a of left) for(const b of right) {
        if(!intersecting(a,b)) continue
        const hit=firstContact(A,B,A.start,a,B.start,b)
        if(hit) return {...hit,independent:true}
    }
    return null
}

// With no plan, check the entire kitchen from closed to fully open.
// For a live command, include moving leaves and those already held open.
export function checkPairs(p,model,plan=null,{independent=false}={}) {
    const assemblies=[]
    model.fronts.forEach((leaves,i)=>leaves.forEach((leaf,j)=>{
        const range=plan?plan.get(leaf.key):[0,1]
        if(!range||!range[0]&&!range[1]) return
        const part=assembly(p,model,i,j,...range)
        part.bounds=sweep(part,part.start,part.end)
        assemblies.push(part)
    }))
    const results=[]
    for(let i=0;i<assemblies.length;i++) for(let j=0;j<i;j++) {
        const A=assemblies[j],B=assemblies[i]
        if(!overlapBounds(A.bounds,B.bounds)||A.start===A.end&&B.start===B.end) continue
        if(plan&&intersecting(A.start,B.start)) continue // allow backing out
        let hit=firstContact(A,B,A.start,A.end,B.start,B.end)
        if(!hit&&independent&&!plan) hit=independentContact(A,B)
        if(!hit) continue
        const describe=({i,j,key,label,leaf,start},value,part)=>({
            i,j,key,label,part,value,from:start.value,slide:leaf.kind==='slide',
            range:leaf.kind==='slide'?leaf.travel:leaf.angle,
        })
        results.push({time:hit.time,independent:!!hit.independent,region:hit.region,
            pair:[describe(A,hit.a,hit.left),describe(B,hit.b,hit.right)]})
    }
    return results.sort((a,b)=>Number(a.independent)-Number(b.independent)||a.time-b.time)
}

export function contactAt(p,model,pair,progress) {
    const [a,b]=pair.map(({i,j,from,value})=>{
        const pos=from+(value-from)*progress
        return assembly(p,model,i,j,pos,pos).start
    })
    const hit=intersecting(a,b)
    return hit?contactRegion(hit.left.corners,hit.right.corners):null
}

