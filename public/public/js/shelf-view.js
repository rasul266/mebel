import {woodGrain} from './wood-grain.js'
import {profile} from './shelf-contour.js'
import {axes,bounds,gaps} from './shelf-model.js'
import {drawOpenings,interiorParts,previewDepth} from './shelf-module-view.js'

// Coordinates increase to the right, upwards and from the wall towards the viewer.
export function projection(box,width,height,view) {
    const {x,y,z,width:w,height:h,depth:d}=box
    const yaw=view.mode==='3d'?view.yaw:view.mode==='side'?Math.PI/2:0
    const pitch=view.mode==='3d'?view.pitch:view.mode==='top'?Math.PI/2:0
    const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(pitch),down=Math.cos(pitch)
    const pad=view.sizes?46:17
    const scale=view.zoom*Math.min(Math.max(1,width-2*pad)/(w*cos+d*Math.abs(sin)),
        Math.max(1,height-2*pad)/(h*down+(w*Math.abs(sin)+d*cos)*up))
    function point(a,b,c) {
        a-=x+w/2
        b-=y+h/2
        c-=z+d/2
        return [width/2+scale*(a*cos-c*sin),height/2+scale*((a*sin+c*cos)*up-b*down)]
    }
    function plane(px,py) {
        const u=(px-width/2)/scale, v=(py-height/2)/scale
        return {x:Math.round(x+w/2+u),y:Math.round(y+h/2-v),z:Math.round(z+d/2+(view.mode==='side'?-u:v))}
    }
    return {point,plane,scale,sin,cos,up,down}
}

// A panel can occlude another only when every separating axis agrees on the order.
function drawOrder(parts,direction) {
    const behind=parts.map(()=>[])
    for(let i=1;i<parts.length;i++) for(let j=0;j<i;j++) {
        const a=parts[i],b=parts[j]
        let order=0
        for(const [k,s] of Object.entries(axes)) {
            const sign=a[k]+a[s]<=b[k]?-1:b[k]+b[s]<=a[k]?1:0
            if(!sign) continue
            const next=sign*direction[k]
            if(!next || (order && order!==next)) {order=0;break}
            order=next
        }
        if(order>0) behind[i].push(j)
        if(order<0) behind[j].push(i)
    }
    const result=[], seen=new Set()
    function visit(i) {
        if(seen.has(i)) return
        seen.add(i)
        behind[i].forEach(visit)
        result.push(i)
    }
    parts.forEach((_,i)=>visit(i))
    return result
}

export function paint(canvas,parts,catalog,view) {
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width || !height) return
    const ratio=Math.max(2,window.devicePixelRatio)
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    const ctx=canvas.getContext('2d')
    ctx.scale(ratio,ratio)
    const box=view.fixed??bounds(parts)
    const scene=view.layout?[...parts,...interiorParts(view)]:parts
    const camera=projection(view.layout?{...box,depth:previewDepth(view,box)}:box,width,height,view)
    const {point,plane,scale,sin,cos,up,down}=camera
    const hits=[]
    view.plane=plane
    view.scale=scale
    view.hit=(x,y)=>{
        const index=hits.find(hit=>ctx.isPointInPath(hit.path,x*ratio,y*ratio))?.index
        if(index<parts.length) return index
    }
    const direction={x:Math.abs(sin)<.001?0:Math.sign(sin),y:up>.001?1:0,z:cos*down>.001?1:0}
    const patterns=new Map()
    for(const index of drawOrder(scene,direction)) {
        const p=scene[index], material=p.color?p:catalog.boards[p.board]
        const selected=view.selected===index && view.editing
        const bad=view.collision?.includes(index)
        const corner=(a,b,c)=>point(p.x+a*p.width,p.y+b*p.height,p.z+c*p.depth)
        function face(vertices,shade,outline=true) {
            const path=new Path2D()
            vertices.forEach(v=>path.lineTo(...corner(...v)))
            path.closePath()
            if(material.wood) {
                if(!patterns.has(p.board)) {
                    const pattern=ctx.createPattern(woodGrain(material.color),'repeat')
                    pattern.setTransform(new DOMMatrix().scale(.6))
                    patterns.set(p.board,pattern)
                }
                ctx.fillStyle=patterns.get(p.board)
            } else ctx.fillStyle=material.color
            ctx.fill(path)
            ctx.fillStyle=shade
            ctx.fill(path)
            if(selected || bad) {
                ctx.fillStyle=bad?'#f3433355':'#19ae882e'
                ctx.fill(path)
            }
            ctx.strokeStyle=bad?'#be352a':selected?'#087058':'#38241475'
            ctx.lineWidth=selected || bad?1.8:.7
            if(outline) ctx.stroke(path)
            hits.push({path,index})
        }
        const shape=profile(p)
        if(shape?.mesh) {
            const ring=shape.mesh.map(q=>[q.x/p.width,1,q.z/p.depth])
            if(direction.x || direction.z) {
                const sides=[]
                for(const [i,a] of ring.entries()) {
                    const b=ring[(i+1)%ring.length]
                    const dx=(b[0]-a[0])*p.width,dz=(b[2]-a[2])*p.depth
                    if((dz*sin-dx*cos)*shape.winding<=1e-8) continue
                    const depth=(a[0]+b[0])*p.width*sin+(a[2]+b[2])*p.depth*cos
                    sides.push({a,b,depth,shade:.06+.21*Math.abs(dz)/Math.hypot(dx,dz)})
                }
                for(const {a,b,shade} of sides.sort((a,b)=>a.depth-b.depth)) {
                    const baseA=[a[0],0,a[2]],baseB=[b[0],0,b[2]]
                    face([a,b,baseB,baseA],'rgba(50,28,12,'+shade+')',false)
                    ctx.beginPath()
                    ctx.moveTo(...corner(...baseA))
                    ctx.lineTo(...corner(...baseB))
                    ctx.stroke()
                }
            }
            if(direction.y) face(ring,'#fff9ed28')
            continue
        }
        const side=sin>0?1:0
        if(direction.x) face([[side,0,0],[side,1,0],[side,1,1],[side,0,1]],'#321c0c36')
        if(direction.y) face([[0,1,0],[1,1,0],[1,1,1],[0,1,1]],'#fff9ed28')
        if(direction.z) face([[0,0,1],[1,0,1],[1,1,1],[0,1,1]],'#39281308')
    }
    hits.reverse()
    if(view.layout) drawOpenings(ctx,camera,view,catalog,ratio)
    if(!view.sizes) return
    function dimension(a,b,dx,dy,value) {
        const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
        const length=Math.hypot(b[1]-a[1],b[0]-a[0])
        if(length<15) return
        ctx.save()
        ctx.translate(a[0]+dx,a[1]+dy)
        ctx.rotate(angle)
        ctx.strokeStyle='#54766c'
        ctx.lineWidth=1
        ctx.beginPath()
        ctx.moveTo(0,-4);ctx.lineTo(0,4)
        ctx.moveTo(0,0);ctx.lineTo(length,0)
        ctx.moveTo(length,-4);ctx.lineTo(length,4)
        ctx.stroke()
        ctx.translate(length/2,0)
        if(Math.abs(angle)>Math.PI/2) ctx.rotate(Math.PI)
        ctx.font='600 12px Arial'
        ctx.textAlign='center'
        ctx.textBaseline='middle'
        const w=ctx.measureText(value).width+10
        ctx.fillStyle='#f6f8f6'
        ctx.fillRect(-w/2,-9,w,18)
        ctx.fillStyle='#285b4c'
        ctx.fillText(value,0,0)
        ctx.restore()
    }
    const {x,y,z,width:w,height:h,depth:d}=box
    const near=sin>=0?x+w:x, far=sin>=0?x:x+w
    if(view.mode==='front' && view.editing && !view.collision) {
        const p=parts[view.selected]
        const {axis,before,after}=gaps(parts,p)
        const horizontal=axis==='x'
        const at=value=>horizontal?point(value,p.y+p.height/2,0):point(p.x+p.width/2,value,0)
        const first=p[axis],last=first+p[axes[axis]]
        if(isFinite(before) && before*scale>46) dimension(at(first-before),at(first),0,0,before)
        if(isFinite(after) && after*scale>46) dimension(at(last),at(last+after),0,0,after)
    }
    if(view.mode!=='side') dimension(point(x,y,z+d),point(x+w,y,z+d),0,24,w)
    if(view.mode!=='top') dimension(point(far,y,sin>=0?z+d:z),point(far,y+h,sin>=0?z+d:z),-24,0,h)
    if(view.mode==='top') dimension(point(x,y,z),point(x,y,z+d),-24,0,d)
    if(view.mode==='side') dimension(point(x,y,z+d),point(x,y,z),0,24,d)
    if(view.mode==='3d' && Math.abs(sin)>.08) dimension(point(near,y,z+d),point(near,y,z),Math.sign(sin)*18,21,d)
}
