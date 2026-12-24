import {woodGrain} from './wood-grain.js'
import {paintLights} from './wardrobe-light-view.js'

import {moduleLeaves} from './wardrobe-module.js'
import {cornerFrame} from './wardrobe-corner.js'

export function paintCorner(canvas,assembly,catalog,view) {
    const frames=cornerFrame(assembly,view,canvas.clientWidth,canvas.clientHeight)
    const order=view.wing==='left'?['right','left']:['left','right']
    view.hits=[]
    view.shelfHits=[]
    view.blockHits=[]
    view.gapHits=[]
    const m=assembly.module
    const project=([x,y],z)=>frames.left.point(assembly.left.model.w+x,assembly.left.model.h-z,-y)
    let drawFront
    for(const side of order) {
        const {model,config}=assembly[side]
        const local={...view,motion:side===view.wing?view.motion:new Map(),hits:[]}
        const first=side===order[0]
        const drawModule=panel=>{
            if(!m || !first) return
            paintModule(m,assembly.left.config,catalog,view,project,panel,false)
            drawFront=()=>paintModule(m,assembly.left.config,catalog,view,project,panel,true)
        }
        paint(canvas,model,config,catalog,local,{...frames[side],first,drawModule})
        for(const hit of local.hits) view.hits.push({...hit,side})
    }
    drawFront?.()
}

function paintModule(m,config,catalog,view,point,panel,front) {
    const {w,d,b,a,h,t,plinth,outline,levels}=m
    const body=catalog.boards[config.body],shelf=catalog.boards[config.interior]||body
    const face=catalog.boards[m.front]
    function upright(p,q,low,high,material,shade=0) {
        const polygon=[point(p,low),point(q,low),point(q,high),point(p,high)]
        panel(polygon,material,shade)
        return polygon
    }
    if(front) {
        if(view.facades!=='all') return
        const leaves=moduleLeaves(m,view.motion.get('corner')?.value??0,view.motion.get('corner-right')?.value??0)
        for(const {p,q,handle,fixed,second} of leaves) {
            const length=Math.hypot(p[0]-q[0],p[1]-q[1])
            const offset=t*(m.paired?second?-1:1:m.reverse?-1:1)/length
            const inner=([x,y])=>[x+(q[1]-p[1])*offset,y-(q[0]-p[0])*offset]
            panel([p,q,inner(q),inner(p)].map(v=>point(v,h-2)),face,-.1)
            upright(q,inner(q),plinth+2,h-2,face,.15)
            upright(p,inner(p),plinth+2,h-2,face,.15)
            const polygon=upright(p,q,plinth+2,h-2,face,(q[1]-p[1])/Math.hypot(q[1]-p[1],q[0]-p[0])*.07)
            if(!fixed) view.hits.push({polygon,key:second?'corner-right':'corner'})
            if(handle) {
                const at=distance=>q.map((v,i)=>v+(p[i]-v)*distance/length)
                const center=(h+plinth)/2,half=Math.min(80,m.doorH/3)
                upright(at(Math.min(44,length*.42)),at(Math.min(30,length*.28)),center-half,center+half,catalog.handles[config.handle])
            }
        }
        return
    }
    upright([0,-d],[w,-d],0,h,body,.15)
    upright([w,-d],[w,b],0,h,body,.22)
    upright([0,-d],[0,0],0,h,body,.12)
    upright([a,b],[w,b],0,h,body,.12)
    for(const z of [m.bottom,...levels,h]) {
        const finish=z===h||z===m.bottom?body:shelf
        panel(outline.map(p=>point(p,z)),finish,-.08)
        for(let i=1;i<m.contour.length;i++) {
            const p=m.contour[i-1],q=m.contour[i]
            if(plinth && z===m.bottom) upright(p,q,0,plinth,body,.22)
            upright(p,q,z-t,z,finish)
        }
    }
}

export function paint(canvas, model, settings, catalog, view,frame) {
    const {w,h,d,t,plinth,bottom,bays,sliding,bounds} = model
    const {start:left,ceiling:roof,fit}=bounds,right=w-bounds.end
    const siteDepth=d+fit.clearance.back
    const reserve=sliding?.trackDepth??0
    const showSliding=sliding && view.facades!=='none'
    const width=canvas.clientWidth, height=canvas.clientHeight
    if (!width || !height) return
    const ratio=Math.max(2,window.devicePixelRatio)
    if(!frame || frame.first) {
        canvas.width=Math.round(width*ratio)
        canvas.height=Math.round(height*ratio)
    }
    const ctx=canvas.getContext('2d')
    if(!frame || frame.first) ctx.scale(ratio,ratio)
    const side=view.mode==='3d'
    const yaw=side?(frame?.yaw??view.yaw):0, pitch=side?view.pitch:0
    const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(pitch),down=Math.cos(pitch)
    view.hits=[]
    view.shelfHits=[]
    view.blockHits=[]
    view.gapHits=[]
    const progress=key=>side ? view.motion.get(key)?.value || 0 : 0
    const extension=Math.max(0,...model.units.flatMap((bay,i)=>[
        ...bay.doors.map(leaf=>(leaf.layout.opening==='down'?leaf.height:leaf.doorWidth)*Math.sin(progress(leaf.key)*Math.PI/2)),
        ...bay.drawers.map((r,j)=>r.length*.82*progress('box'+i+'-'+j))
    ]))
    const minX=-(model.ends.left?.width??0),maxX=w+(model.ends.right?.width??0)
    const fullW=model.totalWidth*cos+(siteDepth+extension)*Math.abs(sin)
    const fullH=h*down+((siteDepth+extension)*cos+model.totalWidth*Math.abs(sin))*up
    const pad=view.sizes?43:16
    const k=frame?.scale??view.zoom*Math.min((width-2*pad-12)/fullW,(height-2*pad)/fullH)
    const boards=catalog.boards, shell=boards[settings.body],board=boards[settings.interior]||shell
    // x grows to the right, y downwards, z from the front towards the back.
    let setback=0
    function point(x,y,z=0) {
        z+=setback
        if(frame) return frame.point(x,y,z)
        x-=(maxX+minX)/2
        y-=h/2
        z-=(siteDepth-extension)/2
        return [width/2+k*(x*cos+z*sin),height/2+k*(y*down+(x*sin-z*cos)*up)]
    }
    function path(points) {
        ctx.beginPath()
        points.forEach(([x,y])=>ctx.lineTo(x,y))
        ctx.closePath()
    }
    function panel(points,finish,shade=0,edge=true) {
        path(points)
        if (finish.wood) {
            const pattern=ctx.createPattern(woodGrain(finish.color),'repeat')
            pattern.setTransform(new DOMMatrix().scale(.54,.65))
            ctx.fillStyle=pattern
        } else ctx.fillStyle=finish.color || finish
        ctx.fill()
        if (shade) {
            ctx.fillStyle=shade>0?'rgba(48,30,16,'+shade+')':'rgba(255,255,255,'+(-shade)+')'
            ctx.fill()
        }
        if(view.evening) {
            ctx.fillStyle='rgba(13,25,42,.53)'
            ctx.fill()
        }
        if (edge) {
            ctx.strokeStyle='rgba(57,38,21,.36)'
            ctx.lineWidth=.6
            ctx.stroke()
        }
    }
    function box(x,y,z,a,b,c,material,dark=0) {
        const p=(u,v,r)=>point(x+u,y+v,z+r)
        const end=sin>0?a:0
        if (sin) panel([p(end,0,0),p(end,b,0),p(end,b,c),p(end,0,c)],material,.17+dark)
        if (up) panel([p(0,0,0),p(a,0,0),p(a,0,c),p(0,0,c)],material,dark-.12)
        panel([p(0,0,0),p(a,0,0),p(a,b,0),p(0,b,0)],material,dark)
    }
    function line(a,b,color,weight=1) {
        ctx.beginPath()
        ctx.moveTo(...a)
        ctx.lineTo(...b)
        ctx.lineWidth=weight
        ctx.strokeStyle=color
        ctx.stroke()
    }
    function drawEnd(end,near) {
        if(!end) return
        const material=boards[end.board]
        if(end.back) box(end.x,h-end.height-end.lift,d-end.back,end.width,end.height,end.back,end.back===3?'#f2f1e9':material,.09)
        const uprights=front=>{
            for(const p of end.panels) if((p.outer===near)===front) box(p.x,p.y,p.z,p.width,p.height,p.depth,material)
        }
        uprights(false)
        for(const b of end.boards) {
            if(!side && b.index!=null) {
                view.shelfHits.push({end:end.side,index:b.index,left:point(b.x,0)[0],right:point(b.x+b.width,0)[0],
                    y:point(b.x,b.y+t/2)[1],scale:k})
            }
            const at=(v,dy)=>point(b.x+v.x,b.y+dy,d-end.back-v.z)
            const mesh=b.plan.mesh
            const top=mesh.map(v=>at(v,0))
            const bottom=mesh.map(v=>at(v,t))
            if(up) panel(top,material,-.12)
            for(const [i,p] of mesh.entries()) {
                const j=(i+1)%mesh.length,q=mesh[j]
                const dx=q.x-p.x,dz=q.z-p.z
                if((dz*sin-dx*cos)*b.plan.winding<=0) continue
                const shade=.17*Math.abs(dz)/Math.hypot(dx,dz)
                panel([top[i],top[j],bottom[j],bottom[i]],material,shade,false)
                line(top[i],top[j],'#49311e66',.7)
                line(bottom[i],bottom[j],'#49311e66',.7)
            }
        }
        if(end.lighting) {
            const target={key:end.side,unit:{x:end.x,width:end.width},top:h-end.lift-end.height,end:h-end.lift,
                plane:end.lighting.fixtures[0].z}
            paintLights(ctx,{lighting:{zones:[end.lighting],targets:[target]}},view,point,progress,k,'inside')
        }
        uprights(true)
    }
    drawEnd(model.ends[sin<0?'right':'left'],false)
    frame?.drawModule?.(panel)
    const floor=[point(0,h),point(w,h),point(w,h,d),point(0,h,d)]
    if (side) {
        ctx.save()
        ctx.filter='blur('+Math.round(10*ratio)+'px)'
        ctx.translate(4,4)
        panel(floor,'#303a3444',0,false)
        ctx.restore()
    }
    if(frame?.filler) box(frame.side==='left'?w:-frame.filler,fit.clearance.top,0,frame.filler,h-fit.clearance.top-fit.clearance.bottom,t,boards[settings.front])
    if(plinth) box(left,bottom+t,model.inset,bounds.width,plinth,t,boards[settings.plinthBoard]||shell,.18)
    const ordered=sin>=0?bays:[...bays].reverse()
    const partial=view.facades==='part'
    const visibleDoor=i=>!sliding && (view.facades==='all'||(partial && i===bays.length-1))
    const opening=[point(left,roof),point(right,roof),point(right,bottom),point(left,bottom)]
    const nicheWall='#e6eceb'
    if(side && settings.builtIn) {
        ctx.save()
        ctx.setLineDash([5,4])
        ctx.strokeStyle='#76958b'
        ctx.lineWidth=1
        const outline=points=>{
            path(points)
            ctx.fillStyle='#d5e5e054'
            ctx.fill()
            ctx.stroke()
        }
        if((!bounds.top || fit.top) && up) outline([point(0,0),point(w,0),point(w,0,siteDepth),point(0,0,siteDepth)])
        if(fit.clearance.back) outline([point(0,0,siteDepth),point(w,0,siteDepth),point(w,h,siteDepth),point(0,h,siteDepth)])
        if((sin>0 && (!bounds.right || fit.right)) || (sin<0 && (!bounds.left || fit.left))) {
            const x=sin>0?w:0
            outline([point(x,0),point(x,0,siteDepth),point(x,h,siteDepth),point(x,h)])
        }
        ctx.restore()
    }
    function innerSide(x,top,base,depth) {
        const surface=(a,b,z1,z2,finish)=>panel([point(x,a,z1),point(x,a,z2),point(x,b,z2),point(x,b,z1)],finish,.18)
        const wall=x===left && !bounds.left || x===right && !bounds.right
        surface(top,base,0,depth,wall?nicheWall:board)
        if(!wall || !model.posts.length) return
        const post=model.posts.find(p=>p.side===(x===left?'left':'right'))
        if(!post) return
        surface(top,base,0,post.depth,shell)
        surface(top,base,depth-post.depth,depth,shell)
        for(const insert of post.inserts) {
            const a=Math.max(top,insert.top),b=Math.min(base,insert.end)
            if(a<b) surface(a,b,post.depth,depth-post.depth,shell)
        }
    }
    function backing(corners) {
        if(bounds.back) panel(corners,'#f4f0e9',.1)
        else panel(corners,'#f2f5f4',0,false)
    }
    if(sliding) {
        panel(opening,bounds.back?board:nicheWall,bounds.back?.2:0)
        const inner=sin>=0?left:right
        panel([point(inner,roof),point(inner,roof,reserve),point(inner,bottom,reserve),point(inner,bottom)],inner===fit.left||inner===w-fit.right?nicheWall:shell,.1)
        panel([point(left,bottom),point(left,bottom,reserve),point(right,bottom,reserve),point(right,bottom)],bounds.bottom?shell:nicheWall,-.08)
        ctx.save()
        path(opening)
        ctx.clip()
        setback=reserve
    }
    const usable=d-reserve
    for (const bay of ordered) {
        const {x,width:a,positions,rodY,ceiling,floor:bottom}=bay
        const rect=(l,r,z)=>[point(l,ceiling,z),point(r,ceiling,z),point(r,bottom,z),point(l,bottom,z)]
        ctx.save()
        path(rect(x,x+a,0))
        ctx.clip()
        panel(rect(x,x+a,0),bay.hasBase?board:nicheWall,bay.hasBase ? .22 : 0)
        backing(rect(x,x+a,usable))
        const inner=sin>=0?x:x+a
        innerSide(inner,ceiling,bottom,usable)
        const shadow=(y,dy)=>{
            const [sx,sy]=point(x,y)
            const gradient=ctx.createLinearGradient(sx,sy,sx,sy+dy*k)
            gradient.addColorStop(0,'#2d1f1644')
            gradient.addColorStop(1,'#2d1f1600')
            panel([point(x,y),point(x+a,y),point(x+a,y+dy),point(x,y+dy)],gradient,0,false)
        }
        if(ceiling) shadow(ceiling,Math.min(170,h/8))
        for (const y of positions) {
            shadow(y+t,105)
            box(x,y,20,a,t,usable-20,board,.02)
        }
        for(const divider of bay.dividers) {
            shadow(divider.bottom,105)
            box(x,divider.top,0,a,t,d,board)
        }
        for(const group of bay.blocks) {
            box(x,group.top,0,a,t,usable,board)
            box(x,group.top+t,0,a,group.span,1,board,.52)
            if(group.raised) box(x,group.bottom-t,0,a,t,usable,board)
            if(group.inner) {
                for(const left of [x,x+a-t]) box(left,group.top+t,40+t,t,group.span,bay.drawers[group.first].length,board)
            }
        }
        if (rodY) {
            const left=point(x,rodY,usable/2),right=point(x+a,rodY,usable/2)
            line(left,right,'#585750',Math.max(3,k*25))
            line([left[0],left[1]-k*4],[right[0],right[1]-k*4],'#e1e2dd',Math.max(1,k*11))
            for (const [cx,cy] of [left,right]) {
                ctx.fillStyle='#777771'
                ctx.beginPath()
                ctx.ellipse(cx,cy,Math.max(1,k*10),k*22,0,0,Math.PI*2)
                ctx.fill()
            }
        }
        ctx.restore()
    }
    for (const [i,bay] of bays.entries()) {
        if(!i) continue
        const base=bay.lower && bays[i-1].lower===bay.lower?bay.floor:bottom
        const head=bay.upper && bays[i-1].upper===bay.upper?bay.ceiling:roof
        box(bay.x-t,head,0,t,base-head,1,board)
    }
    for(const g of model.shared) {
        const {x,width:a}=g
        const top=g.upper?roof:g.top
        const bottom=g.upper?g.top:model.bottom
        backing([point(x,top,usable),point(x+a,top,usable),point(x+a,bottom,usable),point(x,bottom,usable)])
        const inner=sin>=0?x:x+a
        innerSide(inner,top,bottom,usable)
        if(g.upper || bounds.bottom) box(x,bottom,0,a,t,usable,g.upper?board:shell)
        for(const y of [...g.positions].reverse()) box(x,y,20,a,t,usable-20,board,.02)
        if(!g.upper) box(x,top,0,a,t,usable,board)
    }
    if(sliding) {
        ctx.restore()
        setback=0
    }
    if(bounds.top) box(left,fit.top,0,bounds.width,t,d,shell)
    if(bounds.bottom) box(left,bottom,0,bounds.width,t,1,shell)
    if(bounds.left) box(fit.left,fit.top,0,t,fit.height,sin<0?d:1,boards[settings.leftBoard]||shell)
    if(bounds.right) box(right,fit.top,0,t,fit.height,sin>=0?d:1,boards[settings.rightBoard]||shell)
    for(const post of model.posts) {
        const outer=post.side==='left'?sin<0:sin>=0
        if(outer) {
            box(post.x,fit.top,d-post.depth,t,fit.height,post.depth,shell)
            for(const {top,end} of post.inserts) box(post.x,top,post.depth,t,end-top,d-2*post.depth,shell)
        }
        box(post.x,fit.top,0,t,fit.height,outer?post.depth:1,shell)
    }
    if(up && bounds.top) {
        const a=bounds.left?fit.left:left,b=bounds.right?w-fit.right:right
        panel([point(a,fit.top),point(b,fit.top),point(b,fit.top,d),point(a,fit.top,d)],shell,-.1)
    }
    if(settings.builtIn) {
        for(const strip of fit.strips) box(strip.x,strip.y,sliding?0:-t-2,strip.width,strip.height,t,boards[fit.board])
        ctx.save()
        ctx.setLineDash([5,4])
        const outline=[point(0,0),point(w,0),point(w,h),point(0,h)]
        for(const [i,key] of ['top','right','bottom','left'].entries()) {
            if(!bounds[key] || fit[key]) line(outline[i],outline[(i+1)%4],'#66867d',1.3)
        }
        ctx.restore()
    }
    drawEnd(model.ends[sin<0?'left':'right'],true)
    paintLights(ctx,model,view,point,progress,k,'inside')
    paintLights(ctx,model,view,point,progress,k,'outside')
    function drawHandle(layout,render,depth=0,reverseWidth=0) {
        if(!layout.visible || !layout.fits) return
        const {x,y,w,h,kind,vertical}=layout
        const finish=catalog.handles[layout.finish]
        const left=(reverseWidth?reverseWidth-x:x)-w/2, top=y-h/2
        if(kind==='knob') {
            render(left+w*.3,top+h*.3,-20-depth,w*.4,h*.4,20+depth,finish)
            render(left,top,-31-depth,w,h,12,finish)
            return
        }
        const pad=kind==='profile'?Math.min(layout.length*.22,22):0
        const foot=Math.min(8,w,h,layout.length/4)
        for(const offset of [pad,layout.length-foot-pad]) {
            render(left+(vertical?0:offset),top+(vertical?offset:0),-27-depth,vertical?w:foot,vertical?foot:h,27+depth,finish)
        }
        render(left,top,-32-depth,w,h,12,finish)
    }
    // Local u follows the moving leaf from hinge to handle. z is its thickness.
    function door(bay,leaf) {
        const {doorX,doorWidth:a,hingeLeft}=leaf
        const drop=leaf.layout.opening==='down'
        const {key,height:b,y:offset}=leaf
        const angle=progress(key)*Math.PI/2
        const c=Math.cos(angle),s=Math.sin(angle)
        const dir=hingeLeft?1:-1
        const hinge=hingeLeft?doorX:doorX+a
        const p=(u,v,z)=>drop
            ?point(doorX+u,offset+b+(v-b)*c-z*s,-t-2+(v-b)*s+z*c)
            :point(hinge+dir*(u*c+z*s),v+offset,-t-2-u*s+z*c)
        const front=drop?cos*c*down-up*s>=0:cos*c-dir*sin*s>=0
        const near=drop?sin>=0:dir*sin*c+cos*s>=0
        function block(u,v,z,l,m,n,finish,isLeaf=false) {
            const edge=near?u+l:u, surface=front?z:z+n
            const polygons=[
                [p(u,v,z),p(u+l,v,z),p(u+l,v,z+n),p(u,v,z+n)],
                [p(edge,v,z),p(edge,v+m,z),p(edge,v+m,z+n),p(edge,v,z+n)],
                [p(u,v,surface),p(u+l,v,surface),p(u+l,v+m,surface),p(u,v+m,surface)]
            ]
            polygons.forEach((polygon,i)=>{
                panel(polygon,finish,[-.12,.21,front?.12*s:.08][i])
                if(isLeaf) view.hits.push({polygon,key})
            })
        }
        const mirror=leaf.mirror?.fits?leaf.mirror:null
        const mirrorX=mirror && (hingeLeft?mirror.left:a-mirror.left-mirror.width)
        function glass() {
            const {width,height,top}=mirror
            const x=mirrorX
            const corners=[p(x,top,-4),p(x+width,top,-4),p(x+width,top+height,-4),p(x,top+height,-4)]
            // Use the leaf's local coordinates for the bevel and clip a stylised
            // window reflection to the moving surface.
            const edge=near?x+width:x
            panel([corners[0],corners[1],p(x+width,top,0),p(x,top,0)],'#ecfafc')
            panel([p(edge,top,-4),p(edge,top+height,-4),p(edge,top+height,0),p(edge,top,0)],'#688e8f')
            const left=corners[hingeLeft?0:1],right=corners[hingeLeft?1:0]
            const span=right[0]-left[0],dy=drop?corners[3][1]-corners[0][1]:k*height*down
            if(span<.1) return
            ctx.save()
            path(corners)
            ctx.clip()
            const sky=ctx.createLinearGradient(left[0],left[1],left[0]+span*.45,left[1]+dy)
            for(const [offset,color] of [[0,'#859fad'],[.18,'#c7dee5'],[.43,'#e5f1f3'],[.62,'#adc6ce'],[.84,'#c0d0d1'],[1,'#93abb2']]) sky.addColorStop(offset,color)
            panel(corners,sky,0,false)
            const shift=(sin*c+dir*cos*s)*span*.55
            const band=(offset,size,opacity)=>{
                const start=left[0]+span*offset+shift
                const top=Math.min(left[1],right[1])-1
                const bottom=Math.max(left[1],right[1])+dy+1
                const slant=(bottom-top)*.48
                const w=span*size
                panel([[start,top],[start+w,top],[start+w-slant,bottom],[start-slant,bottom]],'rgba(255,255,255,'+opacity+')',0,false)
            }
            band(.42,.12,.42)
            band(.61,.55,.31)
            band(1.23,.08,.42)
            band(1.95,.28,.2)
            ctx.restore()
            for(let i=0;i<4;i++) line(corners[i],corners[(i+1)%4],i<2?'#f4fcff':'#66848b',.85)
            if(!side && view.sizes) {
                const text=width+' × '+height
                ctx.font='600 11px "Segoe UI",sans-serif'
                const labelWidth=ctx.measureText(text).width+10
                if(span>labelWidth+6 && dy>32) {
                    const cx=(corners[0][0]+corners[2][0])/2, cy=(corners[0][1]+corners[2][1])/2
                    ctx.fillStyle='#f8fcfdeb'
                    ctx.fillRect(cx-labelWidth/2,cy-9,labelWidth,18)
                    ctx.fillStyle='#335965'
                    ctx.textBaseline='middle'
                    ctx.textAlign='center'
                    ctx.fillText(text,cx,cy)
                }
            }
        }
        const pull=()=>drawHandle(leaf.layout,block,mirror?4:0,hingeLeft?0:a)
        if(!front) pull()
        block(0,0,0,a,b,t,boards[leaf.decor],true)
        if(front) {
            if(mirror) glass()
            pull()
        }
        else {
            if(drop) for(const x of [a*.1,a*.9]) block(x-10,b-25,t,20,20,5,'#bbbcb6')
            else for(const y of leaf.hingeOffsets??[b*.1,b*.9]) block(14,y-10,t,45,20,5,'#bbbcb6')
        }
    }

    function drawer(bay,i,r,j) {
        const key='box'+i+'-'+j
        const travel=progress(key)*r.length*.82
        const {frontX:x,frontWidth:a}=r
        const outer=reserve+r.frontZ-travel
        const y=r.boxY, z=r.inner?outer+t:-travel, left=bay.x+13+(r.inner?t:0), right=left+r.boxWidth
        const base=y+r.boxHeight
        if(z<0) {
            // Clip the moving box to the open space in front of the carcass.
            box(left,base,z,r.boxWidth,3,-z,'#eee8df')
            box(left,y,z,t,r.boxHeight,-z,board)
            box(right-t,y,z,t,r.boxHeight,-z,board)
            const wall=sin>=0?right:left
            line(point(wall,base-22,z),point(wall,base-22,0),'#898f8c',Math.max(1.5,k*19))
            box(left+t,y,z,r.boxWidth-2*t,r.boxHeight,Math.min(t,-z),board)
        }
        if(travel>1) paintLights(ctx,model,view,point,progress,k,'drawer',key,travel)
        box(x,r.y,outer,a,r.height,t,boards[r.decor])
        const polygon=[point(x,r.y,outer),point(x+a,r.y,outer),point(x+a,r.y+r.height,outer),point(x,r.y+r.height,outer)]
        view.hits.push({polygon,key})
        drawHandle(r.layout,(u,v,z,...args)=>box(x+u,r.y+v,outer+z,...args))
    }

    for(const bay of ordered) {
        const i=bays.indexOf(bay)
        for(let j=bay.drawers.length-1;j>=0;j--) {
            const r=bay.drawers[j]
            if(sliding && progress(r.motionKey)) continue
            if(!r.inner || !visibleDoor(i) || r.doorKeys.some(key=>progress(key)>0)) drawer(bay,i,r,j)
        }
        if(visibleDoor(i)) for(const leaf of bay.doors) door(bay,leaf)
    }
    for(const [j,g] of model.shared.entries()) {
        const index=bays.length+j
        for(let k=g.drawers.length-1;k>=0;k--) drawer(g,index,g.drawers[k],k)
        if(visibleDoor(g.last)) for(const leaf of g.doors) door(g,leaf)
        if(!side && view.sizes && !visibleDoor(g.last) && !showSliding) {
            dimension(point(g.x,g.top),point(g.x+g.width,g.top),0,g.upper?-17:17,g.width)
            if(g.upper && g.clear*k>36) dimension(point(g.x,roof),point(g.x,g.top),16,0,g.clear)
        }
    }
    if(showSliding) {
        const finish=catalog.profiles[settings.sliding.profile]
        const {lanes,doors,overlap,deduction}=sliding
        const pitch=reserve/lanes.length
        const top=roof+Math.floor(deduction/2)
        const railHeight=Math.min(16,Math.floor(deduction/2))
        ctx.save()
        path(opening)
        ctx.clip()
        for(const lane of [...lanes].reverse()) {
            for(const i of lane) {
                const door=doors[i]
                const {key,width:a,height:b,inner,panels}=door
                const x=left+door.x+(view.motion.get(key)?.value??0)
                const z=pitch*door.lane+(pitch-22)/2
                const polygon=[point(x,top,z),point(x+a,top,z),point(x+a,top+b,z),point(x,top+b,z)]
                view.hits.push({polygon,key,index:i,scale:k})
                box(x,top,z,a,b,22,finish,.08)
                for(const p of panels) {
                    const y=top+p.y,l=x+overlap,r=l+inner
                    const corners=[point(l,y,z),point(r,y,z),point(r,y+p.height,z),point(l,y+p.height,z)]
                    if(p.material==='mirror'||p.material==='glass') {
                        const gradient=ctx.createLinearGradient(...corners[0],...corners[2])
                        const colors=p.material==='mirror'?['#819ba7','#c1d9e2','#f6fbfd','#d2e5e9','#94acb6','#c6d7da']:['#cadbd8','#eff4ee','#c4d6d3']
                        colors.forEach((color,j)=>gradient.addColorStop(j/(colors.length-1),color))
                        panel(corners,gradient)
                        if(p.material==='mirror') {
                            ctx.save()
                            path(corners)
                            ctx.clip()
                            for(const offset of [.72,.88,1.56]) {
                                const start=l+offset*inner,end=start-p.height*.45
                                const band=offset===.88?inner*.38:inner*.08
                                panel([point(start,y,z),point(start+band,y,z),point(end+band,y+p.height,z),point(end,y+p.height,z)],'#ffffff63',0,false)
                            }
                            ctx.restore()
                        }
                    } else panel(corners,boards[p.material],door.lane*.025)
                    if(p!==panels[0]) box(l,y-14,z-1,inner,14,1,finish)
                }
                for(const u of [x,x+a-overlap]) {
                    box(u,top,z-3,overlap,b,3,finish)
                    line(point(u+3,top,z-3),point(u+3,top+b,z-3),'#ffffff65',.85)
                }
                if(!side && view.sizes && a*k>78) {
                    const [cx,cy]=point(x+a/2,top+80,z)
                    ctx.fillStyle='#ffffffed'
                    ctx.fillRect(cx-34,cy-9,68,18)
                    ctx.fillStyle='#224e40'
                    ctx.font='600 11px "Segoe UI",sans-serif'
                    ctx.textAlign='center'
                    ctx.fillText('№ '+(i+1)+' · '+a,cx,cy+4)
                }
            }
        }
        for(const y of [roof,bottom-railHeight]) box(left,y,0,bounds.width,railHeight,reserve,finish)
        ctx.restore()
    }
    if(sliding) for(const [i,bay] of bays.entries()) {
        bay.drawers.forEach((r,j)=>{if(progress(r.motionKey)) drawer(bay,i,r,j)})
    }
    if(!side && !showSliding) {
        for(const [i,bay] of bays.entries()) {
            if(visibleDoor(i)) continue
            const left=point(bay.x,0)[0], right=point(bay.x+bay.width,0)[0]
            for(const group of bay.blocks) {
                const top=point(0,group.top)[1],bottom=point(0,group.bottom)[1]
                view.blockHits.push({bay:i,id:group.id,left,right,top,bottom,scale:k})
                if(view.selected===i && view.selectedBlock===group.id) {
                    ctx.strokeStyle='#176850'
                    ctx.lineWidth=1.6
                    ctx.strokeRect(left,top,right-left,bottom-top)
                }
            }
            bay.positions.forEach((y,index)=>{
                view.shelfHits.push({bay:i,index,left,right,y:point(0,y+t/2)[1],scale:k})
            })
        }
    }
    if (!view.sizes) return
    function dimension(from,to,ox,oy,text) {
        const a=[from[0]+ox,from[1]+oy],b=[to[0]+ox,to[1]+oy]
        const color='#647e76'
        line(from,a,'#9bafa6',.8)
        line(to,b,'#9bafa6',.8)
        line(a,b,color,.85)
        for (const [x,y] of [a,b])line([x-3,y+3],[x+3,y-3],color,1.1)
        ctx.save()
        ctx.translate((a[0]+b[0])/2,(a[1]+b[1])/2)
        const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
        ctx.rotate(Math.abs(angle)>Math.PI/2 ? angle-Math.PI:angle)
        ctx.font='600 12px "Segoe UI",sans-serif'
        const size=ctx.measureText(text).width+14
        ctx.fillStyle='#f6f8f6'
        ctx.fillRect(-size/2,-10,size,20)
        ctx.textBaseline='middle'
        ctx.textAlign='center'
        ctx.fillStyle='#39594f'
        ctx.fillText(text,0,0)
        ctx.restore()
    }
    if(!side && !showSliding) {
        for(const [i,bay] of bays.entries()) {
            if(bay.width*k>52) dimension(point(bay.x,0),point(bay.x+bay.width,0),0,-20,bay.width)
            if(visibleDoor(i)) continue
            const focused=i===view.selected && (bay.positions.length>0 || bay.barriers.length)
            if(bay.rodY && bay.width*k>50 && (!focused || bay.width*k>78)) {
                const x=bay.x+bay.width*(focused?.83:.5)
                dimension(point(x,bay.rodY),point(x,h),0,0,h-bay.rodY)
            }
            if(!focused) continue
            const left=point(bay.x,0)[0], right=point(bay.x+bay.width,0)[0]
            const center=left+(right-left)*(bay.rodY && right-left>78 ? .41 : .5)
            ctx.save()
            ctx.textBaseline='middle'
            ctx.textAlign='center'
            ctx.font='600 11px "Segoe UI",sans-serif'
            const labels=[]
            const tagged=(x,y,text,bg,fg)=>{
                const size=ctx.measureText(text).width+11
                ctx.fillStyle=bg
                ctx.beginPath()
                ctx.roundRect(x-size/2,y-9,size,18,5)
                ctx.fill()
                ctx.fillStyle=fg
                ctx.fillText(text,x,y)
                return size
            }
            for(const divider of bay.dividers) {
                const y=point(0,divider.top+t/2)[1]
                line([left,y],[right,y],'#945822',3)
                if(right-left<50 || labels.some(pos=>Math.abs(pos-y)<20)) continue
                tagged(center,y,'Стык '+divider.level,'#80461b','#fff')
                labels.push(y)
            }
            const order=bay.positions.map((_,j)=>j)
            if(order.includes(view.activeShelf)) order.unshift(...order.splice(view.activeShelf,1))
            for(const j of order) {
                const y=point(0,bay.positions[j]+t/2)[1]
                const active=j===view.activeShelf
                const color=active?'#0c5343':'#287660'
                line([left,y],[right,y],color,active?4:2)
                if(!active && (right-left<44 || labels.some(pos=>Math.abs(pos-y)<20))) continue
                tagged(center,y,'↑ '+bay.heights[j],color,'#fff')
                labels.push(y)
            }
            if(bay.blocks.length) {
                const groups=[...bay.blocks].sort((a,b)=>Number(b.id===view.selectedBlock)-Number(a.id===view.selectedBlock))
                for(const group of groups) for(const side of ['above','below']) {
                    const gap=group[side]
                    const mid=side==='above'?group.top-gap/2:group.bottom+gap/2
                    const y=point(0,mid)[1]
                    if(right-left<45 || gap*k<32 || labels.some(pos=>Math.abs(pos-y)<19)) continue
                    if(bay.rodY && Math.abs(bay.rodY-mid)*k<14) continue
                    const width=tagged(center,y,'↕ '+gap,group.id===view.selectedBlock?'#fae2ad':'#ffffffdd','#604819')
                    labels.push(y)
                    view.gapHits.push({id:group.id,side,x:center,y,width})
                }
            }
            if(bay.positions.length) bay.gaps.forEach((gap,j)=>{
                const start=bay.gapStarts[j]
                const y=point(0,start+gap/2)[1]
                if(right-left<45 || gap*k<43 || labels.some(pos=>Math.abs(pos-y)<21)) return
                if(bay.rodY && Math.abs(bay.rodY-start-gap/2)*k<14) return
                const active=j===view.activeGap
                const width=tagged(center,y,'↕ '+gap,active?'#fae2ad':'#ffffffdd',active?'#603f11':'#495b52')
                view.gapHits.push({index:j,x:center,y,width})
            })
            ctx.restore()
        }
    }
    if(frame) {
        const left=frame.side==='left',outer=left?minX:maxX
        const z=model.ends[frame.side]?d:0
        dimension(point(outer,0,z),point(outer,h,z),left?-24:24,0,h)
        dimension(point(minX,h),point(maxX,h),0,24,model.totalWidth)
        return
    }
    const near=sin>=0?minX:maxX, far=sin>=0?maxX:minX
    dimension(point(near,0),point(near,h),(sin>=0?-1:1)*(27+extension*k*Math.abs(sin)),0,h)
    dimension(point(minX,h),point(maxX,h),0,26+extension*cos*k*up,model.totalWidth)
    for(const end of Object.values(model.ends)) if(end.width*k*cos>45) {
        dimension(point(end.x,0),point(end.x+end.width,0),0,-20,end.width)
        if(!side) {
            let last=h+100
            for(const b of end.boards) {
                if(b.index==null||k*(last-b.y)<24) continue
                const [x,y]=point(b.x+b.width/2,b.y)
                ctx.fillStyle='#275747'
                ctx.font='600 11px "Segoe UI",sans-serif'
                ctx.textAlign='center'
                ctx.textBaseline='bottom'
                ctx.fillText('↕ '+b.level,x,y-2)
                last=b.y
            }
        }
    }
    if (side && Math.abs(sin)>.12) dimension(point(far,0),point(far,0,d),0,-23,d)
}
