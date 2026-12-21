// Local plan coordinates, in millimetres. Z grows away from the wall.
const eps=1e-7
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
const sign=n=>Math.abs(n)<eps?0:Math.sign(n)
const at=(p,q,d)=>({x:p.x+(q.x-p.x)*d,z:p.z+(q.z-p.z)*d})
const pairs=points=>points.map((a,i)=>[a,points[(i+1)%points.length]])
const signedArea=points=>pairs(points).reduce((sum,[a,b])=>sum+a.x*b.z-b.x*a.z,0)/2

export function preset(name,w,d) {
    const m=Math.min(w,d), half=m/2, a=Math.round(w*.4), b=Math.round(d*.4)
    const rectangle=[[0,0],[w,0],[w,d],[0,d]]
    const shapes={
        rectangle,
        rounded:[[0,0],[w,0],[w,d,Math.min(w/2,d)],[0,d,Math.min(w/2,d)]],
        capsule:rectangle.map(([x,z])=>[x,z,half]),
        radius:[[0,0],[w,0],[w,d,m],[0,d]],
        triangle:[[0,0],[w,0],[0,d]],
        trapezoid:[[0,0],[w,0],[w-Math.round(w/5),d],[Math.round(w/5),d]],
        corner:[[0,0],[w,0],[w,b],[a,b],[a,d],[0,d]],
        notch:[[0,0],[a,0],[a,b],[w-a,b],[w-a,0],[w,0],[w,d],[0,d]],
    }
    return shapes[name].map(([x,z,r=0])=>({x,z,r}))
}

export function resizeContour(points,w,d,newW,newD) {
    return points.map(({x,z,r})=>({x:Math.round(x*newW/w),z:Math.round(z*newD/d),r}))
}

function separated(a,b,c,d) {
    return Math.max(a,b)<Math.min(c,d)-eps || Math.max(c,d)<Math.min(a,b)-eps
}

function selfCrosses(points) {
    const lines=pairs(points).map(([a,b],i)=>({a,b,i,left:Math.min(a.x,b.x),right:Math.max(a.x,b.x)}))
    lines.sort((a,b)=>a.left-b.left)
    for(let i=0;i<lines.length;i++) {
        const {a,b,right}=lines[i]
        for(let j=i+1;j<lines.length && lines[j].left<=right+eps;j++) {
            const diff=Math.abs(lines[i].i-lines[j].i)
            if(diff===1 || diff===lines.length-1) continue
            const {a:c,b:d}=lines[j]
            if(separated(a.z,b.z,c.z,d.z)) continue
            if(sign(cross(a,b,c))*sign(cross(a,b,d))<=0 && sign(cross(c,d,a))*sign(cross(c,d,b))<=0) return true
        }
    }
    return false
}

function corner(p,previous,next) {
    const incoming=Math.atan2(p.z-previous.z,p.x-previous.x)
    const outgoing=Math.atan2(next.z-p.z,next.x-p.x)
    const angle=Math.atan2(Math.sin(outgoing-incoming),Math.cos(outgoing-incoming))
    const factor=Math.abs(Math.tan(angle/2))
    const trim=p.r*factor
    const length=distance(p,next)
    return {p,angle,trim,factor,length,incoming,
        start:at(p,previous,trim/distance(p,previous)),end:at(p,next,trim/length)}
}

// Each fillet is tangent to both adjoining segments. Only the preview and
// intersection checks use chords. Lengths and areas use the circular sectors.
export function outline(points,w,d) {
    if(points.length<3 || points.length>32) return {error:'Нужно от 3 до 32 вершин.'}
    if(points.some(p=>!Number.isInteger(p.x)||!Number.isInteger(p.z)||p.x<0||p.z<0||p.x>w||p.z>d||
        !Number.isFinite(p.r)||p.r<0||p.r>10000)) return {error:'Проверьте координаты и радиусы в пределах заготовки.'}
    const n=points.length
    const corners=points.map((p,i)=>corner(p,points.at(i-1),points[(i+1)%n]))
    if(corners.some(c=>!c.length || Math.PI-Math.abs(c.angle)<eps)) return {error:'Уберите совпадающие вершины или обратный ход линии.'}
    const area=signedArea(points), winding=Math.sign(area)
    if(!area || selfCrosses(points)) return {error:'Контур пересекает сам себя или не имеет площади.'}
    const limits=corners.map(({factor,length},i)=>{
        const prev=corners.at(i-1),next=corners[(i+1)%n]
        if(factor<eps) return 0
        return Math.max(0,Math.floor((Math.min(length-next.trim,prev.length-prev.trim)/factor+eps)*10)/10)
    })
    for(let i=0;i<n;i++) {
        const c=corners[i],j=(i+1)%n
        if(c.p.r && c.factor<eps) return {error:'Вершина '+(i+1)+' лежит на прямой. Укажите R = 0.',limits}
        if(c.trim+corners[j].trim>c.length+eps) return {error:'Скругления не помещаются между вершинами '+(i+1)+' и '+(j+1)+'. Уменьшите радиус.',limits}
    }
    const mesh=[]
    function push(p) {
        if(!mesh.length || distance(mesh.at(-1),p)>eps) mesh.push(p)
    }
    let net=area, path=''
    const edge={all:0,front:0,three:0,none:0}
    const front=corners.map(({p},i)=>winding*(p.x-points[(i+1)%n].x)>0)
    for(const [i,c] of corners.entries()) {
        const {p,angle,trim,start,end,incoming}=c,r=p.r
        const next=corners[(i+1)%n]
        const straight=Math.max(0,c.length-trim-next.trim),arc=Math.abs(angle)*r
        edge.all+=straight+arc
        edge.three+=arc+(p.z===0 && next.p.z===0?0:straight)
        edge.front+=(front[i]?straight:0)+(front[i]||front.at(i-1)?arc:0)
        net-=Math.sign(angle)*r*trim-angle*r*r/2
        push(start)
        path+=(i?'L':'M')+start.x+' '+start.z
        if(!r) continue
        path+='A'+r+' '+r+' 0 0 '+Number(angle>0)+' '+end.x+' '+end.z
        const initial=incoming-Math.sign(angle)*Math.PI/2
        const cx=start.x-r*Math.cos(initial),cz=start.z-r*Math.sin(initial)
        const steps=Math.ceil(Math.abs(angle)/Math.min(Math.PI/36,2*Math.acos(1-.05/Math.max(1,r))))
        for(let j=1;j<steps;j++) {
            const theta=initial+angle*j/steps
            push({x:cx+r*Math.cos(theta),z:cz+r*Math.sin(theta)})
        }
        push(end)
    }
    if(distance(mesh[0],mesh.at(-1))<eps) mesh.pop()
    if(net*winding<=eps || selfCrosses(mesh)) return {error:'Скругление пересекает другую часть контура.',limits}
    return {mesh,path:path+'Z',area:Math.abs(net),edge,limits,winding}
}

// Outlines are replaced on edit. Reuse the projection mesh during rotation.
const cache=new WeakMap()
export function profile(p) {
    if(!p.contour) return null
    if(!cache.has(p.contour)) cache.set(p.contour,outline(p.contour,p.width,p.depth))
    return cache.get(p.contour)
}

// Compare horizontal sections between successive vertices and edge crossings.
// Touching boundaries are allowed, a common interval of positive width is not.
export function footprintsOverlap(a,b) {
    const lines=p=>pairs((profile(p)?.mesh??preset('rectangle',p.width,p.depth))
        .map(q=>({x:q.x+p.x,z:q.z+p.z}))).filter(([u,v])=>Math.abs(u.z-v.z)>eps)
    const left=lines(a),right=lines(b)
    const levels=new Set()
    for(const [u,v] of [...left,...right]) {levels.add(u.z);levels.add(v.z)}
    for(const [u,v] of left) for(const [s,t] of right) {
        if(separated(u.z,v.z,s.z,t.z) || separated(u.x,v.x,s.x,t.x)) continue
        const c=cross(s,t,u),d=cross(s,t,v)
        if(c*d<0 && cross(u,v,s)*cross(u,v,t)<0) levels.add(u.z+(v.z-u.z)*c/(c-d))
    }
    const slices=Array.from(levels).sort((a,b)=>a-b)
    function spans(lines,z) {
        return lines.filter(([u,v])=>(u.z>z)!==(v.z>z))
            .map(([u,v])=>u.x+(v.x-u.x)*(z-u.z)/(v.z-u.z)).sort((a,b)=>a-b)
    }
    for(let i=1;i<slices.length;i++) {
        if(slices[i]-slices[i-1]<eps) continue
        const z=(slices[i]+slices[i-1])/2,x=spans(left,z),y=spans(right,z)
        for(let j=0;j<x.length;j+=2) for(let k=0;k<y.length;k+=2) {
            if(Math.min(x[j+1],y[k+1])-Math.max(x[j],y[k])>eps) return true
        }
    }
    return false
}
