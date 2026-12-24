import {drawerBox,isSlatted,slats} from './shelf-openings.js'
import {woodGrain} from './wood-grain.js'

export const motionKey=(index,i)=>index+'/'+i
const progress=(view,index,i)=>view.mode==='3d'?view.motion.get(motionKey(index,i))?.value??0:0

export function interiorParts(view) {
    const parts=[]
    for(const unit of view.layout.fitted) {
        const {index,rear,shelves,leaves,m}=unit
        const add=p=>parts.push({...p,owner:index})
        if(rear) add(rear)
        shelves.forEach(add)
        if(m.kind!=='drawers') continue
        for(const leaf of leaves) {
            const box=drawerBox(unit,leaf),t=m.thickness
            const travel=progress(view,index,leaf.index)*box.depth*.8
            const {x,y,width,height,depth}=box,z=box.z+travel
            add({...box,z,height:3,color:'#eeeae1'})
            for(const side of [x,x+width-t]) add({...box,x:side,y:y+3,z,width:t})
            for(const wall of [z,z+depth-t]) add({...box,x:x+t,y:y+3,z:wall,width:width-2*t,depth:t})
        }
    }
    return parts
}

export function previewDepth(view,box) {
    let end=box.z+box.depth
    for(const {m,index,leaves,length} of view.layout.fitted) {
        for(const f of leaves) {
            const p=progress(view,index,f.index)
            if(!p) continue
            const travel=m.kind==='drawers'?p*length*.8:(m.kind==='up'?f.height:f.width)*Math.sin(p*Math.PI/2)
            end=Math.max(end,f.z+travel+40)
        }
    }
    return end-box.z
}

function pathOf(points) {
    const path=new Path2D()
    for(const p of points) path.lineTo(...p)
    path.closePath()
    return path
}

export function drawOpenings(ctx,projection,view,catalog,ratio) {
    const {point,sin,cos,up,down,scale}=projection
    const hits=[],patterns=new Map()
    const cells=view.layout.cells
    const active=view.activeCell
    const selected=cells.indexOf(active)
    const plane=c=>pathOf([[c.x,c.y],[c.x+c.width,c.y],[c.x+c.width,c.y+c.height],[c.x,c.y+c.height]].map(([x,y])=>point(x,y,c.front)))
    if(view.mode==='3d'||view.mode==='front') {
        cells.forEach((c,i)=>hits.push({path:plane(c),i}))
    }
    view.openingHit=(x,y)=>hits.findLast(hit=>ctx.isPointInPath(hit.path,x*ratio,y*ratio))
    const draws=[]
    if(!view.hideFronts && !view.picking) for(const unit of view.layout.fitted) {
        if(view.mode==='front' && view.insideGroup===unit.index) continue
        for(const f of unit.leaves) {
            const p=progress(view,unit.index,f.index)
            const order=(f.x+f.width/2)*sin*down+(f.y+f.height/2)*up+f.z*cos*down
            // A pulled-out drawer passes in front of the far open door,
            // while the near door still occludes the drawer.
            const far=unit.m.extraRefs && p===1 && ((f.swing==='left' && sin>0) || (f.swing==='right' && sin<0))
            const layer=unit.inset?(p?2:0):far?1:3
            draws.push({unit,f,p,order,layer})
        }
    }
    draws.sort((a,b)=>a.layer-b.layer||a.p-b.p||a.order-b.order)
    for(const {unit,f,p} of draws) {
        const {width:w,height:h,depth:t,swing}=f
        const raised=swing==='up', drawer=swing==='drawers'
        const angle=p*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle)
        const travel=drawer?p*unit.length*.8:0
        const dir=swing==='left'?1:-1
        function world(x,y,z) {
            if(raised) return [f.x+x,f.y+h+(y-h)*c+z*s,f.z+(h-y)*s+z*c]
            if(drawer || !p) return [f.x+x,f.y+y,f.z+z+travel]
            const hinge=dir===1?0:w
            return [f.x+hinge+(x-hinge)*c-dir*z*s,f.y+y,f.z+dir*(x-hinge)*s+z*c]
        }
        const at=(x,y,z)=>point(...world(x,y,z))
        const origin=world(0,0,0)
        const facing=(...v)=>{
            const q=world(...v)
            return (q[0]-origin[0])*sin*down+(q[1]-origin[1])*up+(q[2]-origin[2])*cos*down
        }
        const fx=facing(1,0,0),fy=facing(0,1,0),fz=facing(0,0,1)
        const material=catalog.boards[f.board]
        const i=cells.indexOf(unit.members[0])
        const surface=(points,paint,tint,stroke='#28332163')=>{
            const path=pathOf(points)
            if(paint.wood) {
                if(!patterns.has(paint.color)) {
                    const pattern=ctx.createPattern(woodGrain(paint.color),'repeat')
                    pattern.setTransform(new DOMMatrix().scale(.6))
                    patterns.set(paint.color,pattern)
                }
                ctx.fillStyle=patterns.get(paint.color)
            } else ctx.fillStyle=paint.color??paint
            ctx.fill(path)
            if(tint) {ctx.fillStyle=tint;ctx.fill(path)}
            ctx.lineWidth=.75
            ctx.strokeStyle=stroke
            ctx.stroke(path)
            hits.push({path,i,leaf:f.index,interior:!!unit.inset})
            return path
        }
        function box(x,y,z,a,b,d,paint=material) {
            const u=fx>0?x+a:x,v=fy>0?y+b:y,r=fz>0?z+d:z
            if(Math.abs(fx)>.001) surface([at(u,y,z),at(u,y+b,z),at(u,y+b,z+d),at(u,y,z+d)],paint,'#2c221438')
            if(Math.abs(fy)>.001) surface([at(x,v,z),at(x+a,v,z),at(x+a,v,z+d),at(x,v,z+d)],paint,'#ffffff27')
            if(Math.abs(fz)>.001) surface([at(x,y,r),at(x+a,y,r),at(x+a,y+b,r),at(x,y+b,r)],paint,fz<0?'#42332a28':null)
        }
        const glass=f.finish==='glass',mirror=f.finish==='mirror'
        if(glass || mirror) {
            const border=glass?40:0,z=glass?t/2:t+4
            if(mirror) box(0,0,0,w,h,t)
            const corners=[at(border,border,z),at(w-border,border,z),at(w-border,h-border,z),at(border,h-border,z)]
            const gradient=ctx.createLinearGradient(...corners[3],...corners[1])
            for(const [stop,color] of [[0,'#83a0b1'],[.36,'#e1eff4'],[.7,'#a4c0cb'],[1,'#e3eff4']]) gradient.addColorStop(stop,color+(glass?'75':'ff'))
            if(glass || fz>0) {
                const path=surface(corners,gradient)
                ctx.save()
                ctx.clip(path)
                for(const shift of [.11,.24,.68]) {
                    ctx.fillStyle='#ffffff4d'
                    ctx.fill(pathOf([at(shift*w,0,z),at((shift+.065)*w,0,z),at((shift+.34)*w,h,z),at((shift+.275)*w,h,z)]))
                }
                ctx.restore()
            }
            if(glass) {
                for(const x of [0,w-40]) box(x,0,0,40,h,t)
                for(const y of [0,h-40]) box(40,y,0,w-80,40,t)
            }
        } else box(0,0,0,w,h,t)
        if(fz<=0) continue
        if(isSlatted(f.finish)) {
            const sl=slats(f,unit.m.spacing)
            for(let j=0;j<sl.count;j++) {
                const offset=sl.start+j*sl.pitch
                if(sl.vertical) box(offset,0,t,sl.size,h,8)
                else box(0,offset,t,w,sl.size,8)
            }
        }
        if(f.finish==='milled') {
            for(const offset of [26,34]) {
                ctx.strokeStyle=offset===26?'#2c281e88':'#ffffffae'
                ctx.lineWidth=Math.max(1,scale*4)
                ctx.stroke(pathOf([at(offset,offset,t),at(w-offset,offset,t),at(w-offset,h-offset,t),at(offset,h-offset,t)]))
            }
        }
        const handle=catalog.handles[f.handle]
        if(handle) {
            const depth=t+(mirror?4:isSlatted(f.finish)?8:0)
            const size=Math.min(160,(drawer||raised?w:h)*.62)
            if(drawer||raised) {
                const y=raised?Math.min(h*.25,24):h/2
                for(const x of [w/2-size/2,w/2+size/2-8]) box(x,y-4,depth,8,8,25,handle)
                box((w-size)/2,y-5,depth+23,size,10,9,handle)
            } else {
                const x=swing==='left'?w-21:21
                for(const y of [h/2-size/2,h/2+size/2-8]) box(x-4,y,depth,8,8,25,handle)
                box(x-5,(h-size)/2,depth+23,10,size,9,handle)
            }
        }
    }
    if(view.mode!=='front' && view.mode!=='3d') return
    const focus=view.hoverCell??(view.picking?-1:selected)
    if(focus>=0 && cells[focus]) {
        const group=!view.picking && view.layout.fitted.find(u=>u.m.extraRefs && u.index===cells[focus].index && u.index!==view.insideGroup)
        const path=plane(group?group.cell:cells[focus])
        ctx.fillStyle='#1da47f13'
        ctx.fill(path)
        ctx.strokeStyle='#08785e'
        ctx.lineWidth=1.8
        ctx.stroke(path)
    }
    if(view.showCells) cells.forEach((cell,i)=>{
        if(view.picking) {
            const chosen=view.picking.has(cell)
            if(chosen) {
                const path=plane(cell)
                ctx.fillStyle='#12977336'
                ctx.fill(path)
                ctx.strokeStyle='#08785e'
                ctx.lineWidth=2
                ctx.stroke(path)
            }
            if(Math.min(cell.width,cell.height)*scale<24) return
            const [x,y]=point(cell.x+cell.width/2,cell.y+cell.height/2,cell.front)
            ctx.beginPath()
            ctx.arc(x,y,13,0,2*Math.PI)
            ctx.fillStyle=chosen?'#15634f':'#ffffffed'
            ctx.fill()
            ctx.fillStyle=chosen?'white':'#15634f'
            ctx.font='bold 12px sans-serif'
            ctx.textAlign='center'
            ctx.fillText(String(i+1),x,y+4)
            return
        }
        if(cell.index!=null || Math.min(cell.width,cell.height)*scale<36) return
        const [x,y]=point(cell.x+cell.width/2,cell.y+cell.height/2,cell.front)
        ctx.beginPath()
        ctx.arc(x,y,11,0,2*Math.PI)
        ctx.fillStyle=i===focus?'#186553':'#ffffffed'
        ctx.fill()
        ctx.strokeStyle=i===focus?'white':'#2d705e'
        ctx.lineWidth=1.5
        ctx.moveTo(x-5,y);ctx.lineTo(x+5,y)
        ctx.moveTo(x,y-5);ctx.lineTo(x,y+5)
        ctx.stroke()
    })
}
