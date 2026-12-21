import {woodGrain} from './wood-grain.js'

export function paint(canvas, model, settings, catalog, view) {
    const {w,h,d,t,plinth,bottom,bays} = model
    const width=canvas.clientWidth, height=canvas.clientHeight
    if (!width || !height) return
    const ratio=Math.max(2,window.devicePixelRatio)
    canvas.width=Math.round(width*ratio)
    canvas.height=Math.round(height*ratio)
    const ctx=canvas.getContext('2d')
    ctx.scale(ratio,ratio)
    const side=view.mode==='3d'
    const yaw=side?view.yaw:0, pitch=side?view.pitch:0
    const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(pitch),down=Math.cos(pitch)
    view.hits=[]
    view.shelfHits=[]
    view.blockHits=[]
    view.gapHits=[]
    const progress=key=>side ? view.motion.get(key)?.value || 0 : 0
    const extension=Math.max(0,...model.units.flatMap((bay,i)=>[
        ...bay.doors.map(leaf=>(leaf.doorWidth??bay.doorWidth)*Math.sin(progress(leaf.key)*Math.PI/2)),
        ...bay.drawers.map((r,j)=>r.length*.82*progress('box'+i+'-'+j))
    ]))
    const fullW=w*cos+(d+extension)*Math.abs(sin)
    const fullH=h*down+((d+extension)*cos+w*Math.abs(sin))*up
    const pad=view.sizes?43:16
    const k=view.zoom*Math.min((width-2*pad-12)/fullW,(height-2*pad)/fullH)
    const face=catalog.boards[settings.front], board=catalog.boards[settings.body]
    const handle=catalog.handles[settings.handle]
    // x grows to the right, y downwards, z from the front towards the back.
    function point(x,y,z=0) {
        x-=w/2
        y-=h/2
        z-=(d-extension)/2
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
    const floor=[point(0,h),point(w,h),point(w,h,d),point(0,h,d)]
    if (side) {
        ctx.save()
        ctx.filter='blur('+Math.round(10*ratio)+'px)'
        ctx.translate(4,4)
        panel(floor,'#303a3444',0,false)
        ctx.restore()
    }
    box(t,bottom+t,35,w-2*t,plinth,t,board,.22)
    const ordered=sin>=0?bays:[...bays].reverse()
    const partial=view.facades==='part'
    const visibleDoor=i=>view.facades==='all'||(partial && i===bays.length-1)
    for (const bay of ordered) {
        const {x,width:a,positions,rodY,ceiling,floor:bottom}=bay
        const rect=(l,r,z)=>[point(l,ceiling,z),point(r,ceiling,z),point(r,bottom,z),point(l,bottom,z)]
        ctx.save()
        path(rect(x,x+a,0))
        ctx.clip()
        panel(rect(x,x+a,0),board,.22)
        panel(rect(x,x+a,d),'#f4f0e9',.1)
        const inner=sin>=0?x:x+a
        panel([point(inner,ceiling),point(inner,ceiling,d),point(inner,bottom,d),point(inner,bottom)],board,.18)
        const shadow=(y,dy)=>{
            const [sx,sy]=point(x,y)
            const gradient=ctx.createLinearGradient(sx,sy,sx,sy+dy*k)
            gradient.addColorStop(0,'#2d1f1644')
            gradient.addColorStop(1,'#2d1f1600')
            panel([point(x,y),point(x+a,y),point(x+a,y+dy),point(x,y+dy)],gradient,0,false)
        }
        shadow(ceiling,Math.min(170,h/8))
        for (const y of positions) {
            shadow(y+t,105)
            box(x,y,20,a,t,d-20,board,.02)
        }
        for(const divider of bay.dividers) {
            shadow(divider.bottom,105)
            box(x,divider.top,0,a,t,d,board)
        }
        for(const group of bay.blocks) {
            box(x,group.top,0,a,t,d,board)
            box(x,group.top+t,0,a,group.span,1,board,.52)
            if(group.raised) box(x,group.bottom-t,0,a,t,d,board)
            if(group.inner) {
                for(const left of [x,x+a-t]) box(left,group.top+t,40+t,t,group.span,bay.drawers[group.first].length,board)
            }
        }
        if (rodY) {
            const left=point(x,rodY,d/2),right=point(x+a,rodY,d/2)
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
    box(t,0,0,w-2*t,t,d,board)
    box(t,bottom,0,w-2*t,t,1,board)
    for (const [i,bay] of bays.entries()) {
        if(!i) continue
        const base=bay.lower && bays[i-1].lower===bay.lower?bay.floor:bottom
        const head=bay.upper && bays[i-1].upper===bay.upper?bay.ceiling:t
        box(bay.x-t,head,0,t,base-head,1,board)
    }
    for(const g of model.shared) {
        const {x,width:a}=g
        const top=g.upper?t:g.top
        const bottom=g.upper?g.top:model.bottom
        panel([point(x,top,d),point(x+a,top,d),point(x+a,bottom,d),point(x,bottom,d)],'#f4f0e9',.1)
        const inner=sin>=0?x:x+a
        panel([point(inner,top),point(inner,top,d),point(inner,bottom,d),point(inner,bottom)],board,.18)
        box(x,bottom,0,a,t,d,board)
        for(const y of [...g.positions].reverse()) box(x,y,20,a,t,d-20,board,.02)
        if(!g.upper) box(x,top,0,a,t,d,board)
    }
    for (const x of [0,w-t]) box(x,0,0,t,h,((sin>=0)===(x>0))?d:1,board)
    if (up) panel([point(0,0),point(w,0),point(w,0,d),point(0,0,d)],board,-.1)
    // Local u follows the moving leaf from hinge to handle. z is its thickness.
    function door(bay,leaf) {
        const {doorX,doorWidth:a,hingeLeft}=leaf.doorWidth?leaf:bay
        const {key,height:b,y:offset}=leaf
        const angle=progress(key)*Math.PI/2
        const c=Math.cos(angle),s=Math.sin(angle)
        const dir=hingeLeft?1:-1
        const hinge=hingeLeft?doorX:doorX+a
        const p=(u,v,z)=>point(hinge+dir*(u*c+z*s),v+offset,-t-2-u*s+z*c)
        const front=cos*c-dir*sin*s>=0
        const near=dir*sin*c+cos*s>=0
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
        const middle=Math.min(b*.7,Math.max(b*.3,h-offset-1030))
        const size=Math.min(160,b*.6)
        const handleX=a-Math.min(49,a*.32)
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
            const span=right[0]-left[0],dy=k*height*down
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
        function pull() {
            const depth=mirror?4:0
            for(const y of [middle-size/2,middle+size/2-8]) block(handleX-5,y,-27-depth,10,8,27+depth,handle)
            block(handleX-5,middle-size/2,-32-depth,10,size,12,handle)
        }
        if(!front) pull()
        block(0,0,0,a,b,t,face,true)
        if(front) {
            if(mirror) glass()
            pull()
        }
        else {
            for(const y of [b*.1,Math.min(b-20,b*.9)]) block(14,y,t,45,20,5,'#bbbcb6')
        }
    }

    function drawer(bay,i,r,j) {
        const key='box'+i+'-'+j
        const travel=progress(key)*r.length*.82
        const {frontX:x,frontWidth:a}=r
        const outer=r.frontZ-travel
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
        box(x,r.y,outer,a,r.height,t,r.inner?board:face)
        const polygon=[point(x,r.y,outer),point(x+a,r.y,outer),point(x+a,r.y+r.height,outer),point(x,r.y+r.height,outer)]
        view.hits.push({polygon,key})
        const size=Math.min(160,a*.7), hx=x+(a-size)/2, hy=r.y+r.height/2-5
        for(const pos of [hx,hx+size-9]) box(pos,hy,outer-30,9,10,30,handle)
        box(hx,hy,outer-32,size,10,10,handle)
    }

    for(const bay of ordered) {
        const i=bays.indexOf(bay)
        for(let j=bay.drawers.length-1;j>=0;j--) {
            const r=bay.drawers[j]
            if(!r.inner || !visibleDoor(i) || progress(r.doorKey)>0) drawer(bay,i,r,j)
        }
        if(visibleDoor(i)) for(const leaf of bay.doors) door(bay,leaf)
    }
    for(const [j,g] of model.shared.entries()) {
        const index=bays.length+j
        for(let k=g.drawers.length-1;k>=0;k--) drawer(g,index,g.drawers[k],k)
        if(visibleDoor(g.last)) for(const leaf of g.doors) door(g,leaf)
        if(!side && view.sizes && !visibleDoor(g.last)) {
            dimension(point(g.x,g.top),point(g.x+g.width,g.top),0,g.upper?-17:17,g.width)
            if(g.upper && g.clear*k>36) dimension(point(g.x,t),point(g.x,g.top),16,0,g.clear)
        }
    }
    if(!side) {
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
    if(!side) {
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
    const near=sin>=0?0:w, far=w-near
    dimension(point(near,0),point(near,h),(sin>=0?-1:1)*(27+extension*k*Math.abs(sin)),0,h)
    dimension(point(0,h),point(w,h),0,26+extension*cos*k*up,w)
    if (side && Math.abs(sin)>.12) dimension(point(far,0),point(far,0,d),0,-23,d)
}
