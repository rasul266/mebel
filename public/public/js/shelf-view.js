import {woodGrain} from './wood-grain.js'
import {profile} from './shelf-contour.js'
import {axes,bounds,gaps} from './shelf-model.js'
import {drawOpenings,interiorParts,previewDepth} from './shelf-module-view.js'
import {frontPolygon,shaped} from './shelf-special.js'
import {tones} from './shelf-equipment.js'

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
    const dimensions=Object.entries(axes)
    for(let i=1;i<parts.length;i++) for(let j=0;j<i;j++) {
        const a=parts[i],b=parts[j]
        let order=0
        for(const [k,s] of dimensions) {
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
    view.cornerHit=null
    if(view.room && ['3d','top'].includes(view.mode)) {
        paintRoom(ctx,width,height,catalog,view,ratio,dimension)
        return
    }
    const frame=view.fixed??bounds(parts)
    const rise=view.fittings?.rise??0
    const box={...frame,height:frame.height+rise,y:frame.y-rise}
    const camera=projection(view.layout?{...box,depth:previewDepth(view,box)}:box,width,height,view)
    const {point,scale,sin}=camera
    paintWing(ctx,parts,catalog,view,camera,ratio)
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

function paintWing(ctx,parts,catalog,view,camera,ratio) {
    const equipment=view.fittings
    const scene=[...(equipment?.panels??parts),...(equipment?.scene??[])]
    if(view.layout) scene.push(...interiorParts(view))
    for(let i=0;i<parts.length;i++) {
        const p=scene[i]
        if(!p.notch) continue
        scene[i]={...p,y:p.y+p.notch.height,height:p.height-p.notch.height}
        scene.push({...p,ownerPart:i,z:p.z+p.notch.depth,depth:p.depth-p.notch.depth,height:p.notch.height})
    }
    const {point,plane,scale,sin,cos,up,down}=camera
    const hits=[]
    view.plane=plane
    view.scale=scale
    view.hit=(x,y)=>{
        const index=hits.find(hit=>ctx.isPointInPath(hit.path,x*ratio,y*ratio))?.index
        if(index<parts.length) return index
    }
    const direction={x:Math.abs(sin)<.001?0:Math.sign(sin),y:up>.001?1:0,z:Math.abs(cos*down)>.001?Math.sign(cos):0}
    const patterns=new Map()
    for(const index of drawOrder(scene,direction)) {
        const p=scene[index], material=p.color?p:catalog.boards[p.board]
        const source=p.ownerPart??index
        const selected=(view.lighting?view.lightIndex:view.selected)===source && view.editing
        const bad=view.collision?.includes(source)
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
            hits.push({path,index:source})
        }
        if(shaped(p) || p.wheel) {
            const prism=ring=>{
                for(let i=0;i<ring.length;i++) {
                    const a=ring[i],b=ring[(i+1)%ring.length]
                    const dx=(b[0]-a[0])*p.width,dy=(b[1]-a[1])*p.height
                    if(dy*sin*down-dx*up>1e-6) face([[...a,0],[...b,0],[...b,1],[...a,1]],dx<0?'#fff9ed28':'#321c0c36')
                }
                if(direction.z) face(ring.map(q=>[...q,direction.z>0?1:0]),'#39281308')
            }
            if(p.wheel) {
                prism(Array.from({length:24},(_,i)=>[.5+.5*Math.cos(i*Math.PI/12),.5+.5*Math.sin(i*Math.PI/12)]))
            } else {
                const outer=frontPolygon(p).map(([x,y])=>[x/p.width,y/p.height])
                if(p.type==='slope') prism(outer)
                else {
                    const ratio=1-2*p.gauge/p.height
                    const inner=outer.map(([x,y])=>[.5+(x-.5)*ratio,.5+(y-.5)*ratio])
                    for(const i of [0,1,2,5,4,3]) {
                        const j=(i+1)%6
                        prism([outer[i],outer[j],inner[j],inner[i]])
                    }
                }
            }
            continue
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
        if(direction.z) {
            const z=direction.z>0?1:0
            face([[0,0,z],[1,0,z],[1,1,z],[0,1,z]],'#39281308')
        }
    }
    hits.reverse()
    if(equipment?.lights.length && cos>=0 && view.mode!=='top') drawLights(ctx,camera,equipment.lights,view.lightsOn)
    if(view.layout && cos>=0) drawOpenings(ctx,camera,view,catalog,ratio)
    else view.openingHit=()=>undefined
}

function drawLights(ctx,{point,scale},lights,on) {
    ctx.save()
    for(const light of lights) {
        const {x,y,z,vertical,length,profile,tone,cable}=light
        const a=point(x,y,z),b=point(x+(vertical?0:length),y+(vertical?length:0),z)
        const angle=Math.atan2(b[1]-a[1],b[0]-a[0]),span=Math.hypot(b[1]-a[1],b[0]-a[0])
        const w=Math.max(2,scale*(profile==='ledInset'?10:15))
        ctx.save()
        ctx.translate(...a)
        ctx.rotate(angle)
        ctx.fillStyle='#565e5e'
        ctx.fillRect(0,-w/2,span,w)
        if(on) {
            const falloff=Math.max(12,scale*170)
            const glow=ctx.createLinearGradient(0,vertical?-falloff:0,0,falloff)
            if(vertical) glow.addColorStop(0,tones[tone]+'00')
            glow.addColorStop(vertical ? .5 : 0,tones[tone]+'91')
            glow.addColorStop(1,tones[tone]+'00')
            ctx.fillStyle=glow
            ctx.fillRect(0,vertical?-falloff:0,span,vertical?2*falloff:falloff)
            ctx.shadowColor=tones[tone]
            ctx.shadowBlur=14
        }
        ctx.fillStyle=on?tones[tone]:'#bec5c2'
        ctx.fillRect(0,-w*.36,span,w*.72)
        if(cable!=='none') {
            ctx.beginPath()
            ctx.arc(cable==='start'?0:span,0,Math.max(1.5,scale*4),0,Math.PI*2)
            ctx.fillStyle='#333'
            ctx.fill()
        }
        ctx.restore()
    }
    ctx.restore()
}

function paintRoom(ctx,width,height,catalog,view,ratio,dimension) {
    const {plan,sides,active,options}=view.room
    const {box}=plan
    const top=view.mode==='top'
    const camera=projection(box,width,height,view)
    const {point}=camera
    const h=box.height,w=plan.right.length,d=plan.left.length
    if(options.walls && !top) {
        const walls=[[0,d,'#e1e9e6',0],[w,0,'#eef1eb',0]]
        if(plan.end) walls.push([w,plan.end.length,'#e1e9e6',w])
        for(const [x,z,tint,start] of walls) {
            ctx.beginPath()
            for(const v of [[start,0,0],[x,0,z],[x,h,z],[start,h,0]]) ctx.lineTo(...point(...v))
            ctx.closePath()
            ctx.fillStyle=tint
            ctx.fill()
            ctx.strokeStyle='#c2cec7'
            ctx.lineWidth=1
            ctx.stroke()
        }
    }
    const order=options.joint==='left'?['left','right']:['right','left']
    if(plan.end) order.splice(camera.sin<0?1:2,0,'end')
    const runs=[]
    for(const side of order) {
        const run=sides[side],left=side==='left'
        const local=side===active?view:{mode:view.mode,layout:run.layout,collision:run.collision,fittings:run.fittings,lightsOn:view.lightsOn,
            motion:new Map(),hideFronts:view.hideFronts,showCells:false,hoverCell:null}
        const localCamera={...camera,point:(...p)=>point(...plan[side].world(...p)),
            sin:left?-camera.cos:side==='end'?camera.cos:camera.sin,cos:left?camera.sin:side==='end'?-camera.sin:camera.cos}
        ctx.save()
        paintWing(ctx,run.parts,catalog,local,localCamera,ratio)
        ctx.restore()
        runs.unshift({side,local})
    }
    view.cornerHit=(x,y)=>{
        for(const {side,local} of runs) {
            const cell=local.openingHit(x,y)
            const index=cell?undefined:local.hit(x,y)
            if(cell || index!=null) return {cell,index,side}
        }
    }
    if(!view.sizes) return
    if(plan.end) dimension(point(w,h,0),point(w,h,plan.end.length),20,0,plan.end.length)
    if(top) {
        dimension(point(0,0,0),point(w,0,0),0,-20,w)
        dimension(point(0,0,0),point(0,0,d),-22,0,d)
    } else {
        dimension(point(0,h,d),point(0,h,0),-6,-20,d)
        dimension(point(0,h,0),point(w,h,0),6,-20,w)
        dimension(point(0,0,d),point(0,h,d),-22,0,h)
    }
}
