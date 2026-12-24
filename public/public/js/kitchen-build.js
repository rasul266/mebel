import {domeParts,roomFurniture,furnishings} from './kitchen-details.js'
import {group,hasTop,isDrawer,finish,types,zones,resolveHandle,plinthBoard,ductHeight,ductWidth,ductDepth,hoodTilt,ovenLayout,fixture,fridgeSplit,rackHeight,hasStrip} from './kitchen-model.js'
import {portalShape,portals,pullPosition,taps,tapPath,burnerSets,enamel,finishes} from './kitchen-details.js'
import {cornices} from './kitchen-cornice.js'
import {facadeStyle,faces,glassColors,ornament,patterns} from './kitchen-facades.js'

// Join adjacent tops only if their wall, setback, depth and working height agree.
export function runs(p) {
    const tops=p.units.flatMap((u,i)=>hasTop(u)?[{...u,i,y:u.y+u.h,ids:[i]}]:[])
        .sort((a,b)=>a.wall-b.wall||a.y-b.y||a.z-b.z||a.d-b.d||a.x-b.x)
    const result=[]
    for(const u of tops) {
        const last=result.at(-1)
        if(last&&['wall','y','z','d'].every(k=>last[k]===u[k])&&last.x+last.w===u.x) {
            last.w+=u.w
            last.ids.push(u.i)
        } else result.push(u)
    }
    return result
}

export function build(p,catalog) {
    const parts=[],goods=new Map(),objects=[],tops=runs(p),fronts=[],facadeIssues=[],equipment=[],cutouts=[]
    const {boards,items,handles,hinges}=catalog
    const codes=new Map()
    for(const [group,entries] of Object.entries({boards,items,handles,hinges})) {
        for(const [key,item] of Object.entries(entries)) codes.set(item,group+'_'+key)
    }
    const prices=new Map((p.prices??[]).map(r=>[r.code,r.price]))
    function cost(item,qty,unit='шт.') {
        if(qty<=0) return
        const code=codes.get(item)
        const row=goods.get(item.name)??{...item,code,price:prices.get(code)??item.price,qty:0,unit:item.unit??unit}
        row.qty+=qty
        goods.set(item.name,row)
    }
    function panel(id,name,key,a,b,t,n=1,edge=0) {
        if(Math.min(a,b,t,n)<=0) return
        const material=key==='slab'?{name:'Столешница · '+boards[p.worktop].name,price:p.rate}:boards[key]??items[key]
        parts.push({id,name,material:material.name,a,b,t,n,edge:n*edge/1000})
        cost(material,a*b*n/1e6,'м²')
        cost(items.edge,n*edge/1000)
    }
    p.units.forEach((u,i)=>{
        const {w,h,d,y,type,flip,count}=u, g=group(u),f=finish(p,u),t=p.thickness
        const shelves=u.zones?0:u.shelves
        const boxes=[],leaves=[]
        fronts.push(leaves)
        objects.push(boxes)
        const box=(x,y,z,w,h,d,color,hide=false,props={})=>{
            if(Math.min(w,h,d)>0) boxes.push({x,y,z,w,h,d,color,hide,...props})
        }
        const id=i+1, dark='#22292c',steel='#aeb8bb',black=enamel[u.applianceFinish]??'#171c20'
        const face=d-18, back=d-38, inner=w-2*t, body=p.body
        function movable(start,kind,x,a,width,height) {
            const right=type==='corner'?flip:width+p.gap<w?x+width/2>w/2:u.hinge==='right'
            const leaf={key:`${i}:${leaves.length}`,kind,right,angle:u.angle??85,
                x:right?x+width:x,y:kind==='lift'?a+height:a,z:face,travel:Math.max(0,d-100)}
            leaves.push(leaf)
            for(let j=start;j<boxes.length;j++) if(!boxes[j].fixed) boxes[j].leaf=leaf
            return leaf
        }
        const front=(x,bottom,width,height,color,hide=true)=>box(x,bottom,face-18,width,height,18,color,hide)
        if(u.extra) cost({name:'№ '+id+' · '+types[type][0]+' · доплата',price:u.extra},1)
        if(roomFurniture(u)) {
            boxes.push(...furnishings(u))
            return
        }
        if(type==='dome') {
            for(const b of domeParts(p,u)) boxes.push({...b,color:b.band?u.accent??f:f})
            if(hasStrip(p,u)) {
                box(24,-4,d-(u.stripBack??80),w-48,4,14,'#fff2bf',false,{material:'strip',external:true})
                cost(items.ledWarm,w/1000)
                cost(items.ledSurface,w/1000)
            }
            equipment.push([id,'Купольная вытяжка',w,h,d,y,'Пояс '+(u.hoodHeight??125)+' мм'])
            if(ductHeight(p,u)) equipment.push([id,'Короб вытяжки',ductWidth(u),ductHeight(p,u),ductDepth(u),y+h,'—'])
            return
        }
        if(type==='incline') {
            const color=f
            const duct=ductHeight(p,u),dw=ductWidth(u),dd=ductDepth(u)
            const tilt=hoodTilt(u)*Math.PI/180
            const rise=Math.min(h-15,(d-50)/Math.tan(tilt))
            const base=d-rise*Math.tan(tilt)
            const metal={material:'metal'}
            box((w-dw)/2,h,0,dw,duct,dd,color,false,metal)
            box(w*.12,0,0,w*.76,h,Math.max(30,base-25),color,false,metal)
            box(0,0,0,w,28,base,color,false,metal)
            const slope={tilt,pivot:[0,12,base],material:'appliance'}
            box(0,12,base-22,w,rise/Math.cos(tilt),22,color,false,slope)
            box(6,16,base,w-12,rise*.23/Math.cos(tilt),3,color,false,slope)
            for(let k=-2;k<=2;k++) box(w/2+24*k,38,base+3,7,5,2,steel,false,slope)
            equipment.push([id,'Наклонная вытяжка',w,h,d,y,hoodTilt(u)+'°'])
            if(duct) equipment.push([id,'Короб вытяжки',dw,duct,dd,y+h,'—'])
            return
        }
        if(g===4) {
            const color=({window:'#c1dfe9',door:'#a78a6c',pillar:'#cac8c3',water:'#348ebd',socket:'#fdfbf4'})[type]
            box(0,0,0,w,h,d,type==='door'&&u.finish!=='auto'?u.finish:color,false,{windowPane:type==='window'})
            if(type==='socket') {
                const n=Math.max(1,Math.floor(w/72))
                for(let j=0;j<n;j++) {
                    const x=(j+.5)*w/n
                    box(x-22,h/2-22,d,44,44,2,'#d7cdb9')
                    for(const k of [-12,7]) box(x+k,h/2-3,d+2,5,6,2,dark)
                }
            }
            if(type==='window'||type==='door') {
                const trim=u.accent??'white'
                for(const x of [0,w-40,...(type==='window'?[w/2-20]:[])]) box(x,0,d,40,h,12,trim)
                for(const y of [0,h-40]) box(0,y,d,w,40,12,trim)
                if(type==='window'&&u.transom) box(0,h*(1-u.transom/100),d,w,34,12,trim)
                if(type==='window'&&u.blinds) {
                    const drop=h*u.blinds/100
                    for(let n=0;n<Math.floor(drop/36);n++) box(0,h-(n+1)*36,d+12,w,21,14,trim)
                }
                if(type==='door') box(flip?65:w-155,h*.48,d,90,20,45,dark)
            }
            return
        }
        if(type==='top'||type==='filler') {
            const top=type==='top'
            box(0,0,0,w,h,d,top?p.worktop:f)
            panel(id,types[type][0],top?'slab':f,w,top?d:h,top?h:d)
            return
        }
        if(g!==1&&y>0) {
            const plinth=plinthBoard(p,u)
            const setback=u.recess??p.recess??75
            box(0,-y,25,w,y,d-25-setback,plinth??'#353837',false,{plinth:true})
            panel(id,'Цоколь',plinth??body,w,y,t,1,2*w)
            if(type!=='dishwasher') cost(items.footAdjust,4)
        }
        const appliance=['sink','hob','oven'].includes(type)?fixture(u):null
        if(hasTop(u)) {
            const run=tops.find(row=>row.ids.includes(i))
            const slab=(x,z,width,depth)=>box(x,h,z,width,p.slab,depth,p.worktop,false,{isTop:true})
            const cut=appliance?.cut
            if(cut&&cut.w>0&&cut.d>0&&cut.x>=0&&cut.z>=0&&cut.x+cut.w<=w&&cut.z+cut.d<=d) {
                slab(0,0,w,cut.z)
                slab(0,cut.z+cut.d,w,d-cut.z-cut.d)
                slab(0,cut.z,cut.x,cut.d)
                slab(cut.x+cut.w,cut.z,w-cut.x-cut.w,cut.d)
                cutouts.push([id,type==='sink'?'Мойка':'Панель',u.x-run.x+cut.x,cut.z,cut.w,cut.d])
                if(type==='sink') cutouts.push([id,'Центр смесителя',u.x-run.x+appliance.tapX,appliance.tapZ,'—','—'])
            } else slab(0,0,w,d)
            if(p.splash&&u.z===0) {
                box(0,h+p.slab,0,w,p.splash,8,p.splashBoard??p.body,false,{splash:true})
                if(type==='corner') {
                    box(flip?0:w-8,h+p.slab,8,8,p.splash,d-8,p.splashBoard??p.body,false,{splash:true})
                    panel(id,'Фартук · возврат',p.splashBoard??p.body,d-8,p.splash,8)
                }
            }
        }
        const ledColor=({neutral:'#fffefa',cool:'#d5edff'})[p.ledTone]??'#fff2bf'
        if(hasStrip(p,u)) {
            box(12,-5,d-(u.stripBack??80),w-24,5,14,ledColor,false,{material:'strip',external:true})
            cost(items.ledWarm,w/1000)
            cost(items.ledSurface,w/1000)
        }
        const carcass=type!=='dishwasher'
        if(carcass) {
            for(const x of [0,w-t]) box(x,0,0,t,h,back,body)
            panel(id,'Боковина',body,h,back,t,2,h)
            const rails=g===0&&hasTop(u)
            box(t,0,0,inner,t,back,body)
            panel(id,rails?'Дно':'Дно / крышка',body,inner,back,t,rails?1:2,inner)
            if(rails) {
                const frontDepth=appliance?Math.min(80,back-appliance.cut.z-appliance.cut.d):80
                const rearDepth=appliance?Math.min(80,appliance.cut.z):80
                for(const [z,depth] of [[0,rearDepth],[back-frontDepth,frontDepth]]) {
                    box(t,h-t,z,inner,t,depth,body)
                    panel(id,'Планка',body,inner,depth,t,1,inner)
                }
            } else box(t,h-t,0,inner,t,back,body)
            if(!['sink','oven','tower','fridge','microwave'].includes(type)) {
                box(t,t,0,inner,h-2*t,3,'back')
                panel(id,'Задняя стенка','back',inner,h-2*t,3)
            }
            const rack=type==='upper'&&u.rack&&shelves>0
            if(rack) {
                for(const level of [t+16,rackHeight(p,u)]) {
                    for(const z of [30,back-32]) box(t,level,z,inner,12,8,dark)
                    for(let x=t+12;x<w-t;x+=27) box(x,level,30,4,5,back-56,steel)
                    for(const y of [level+18,level+37]) box(t,y,back-32,inner,4,4,steel)
                }
                cost(items.dishRack,1)
            }
            if(['upper','glass','loft','tall'].includes(type)&&(u.insideLight??(rack&&p.light))) {
                const levels=[h-t]
                for(let j=rack?2:1;j<=shelves;j++) levels.push((h-t)*j/(shelves+1))
                if(u.zones) for(const zone of zones(u)) {
                    if(zone.bottom) levels.push(zone.bottom-t/2)
                    for(let j=1;j<=zone.shelves;j++) levels.push(zone.bottom+zone.height*j/(zone.shelves+1)-t/2)
                }
                for(const y of levels) box(t,y-6,back-26,inner,6,12,ledColor,false,{material:'strip'})
                cost(items.ledWarm,levels.length*inner/1000)
                cost(items.ledSurface,levels.length*inner/1000)
            }
            const boards=shelves-(rack?1:0)
            for(let j=rack?2:1;j<=shelves;j++) box(t,(h-t)*j/(shelves+1),8,inner,t,back-25,body)
            panel(id,'Полка',body,inner,back-25,t,boards,inner)
            cost(items.pin,boards*4)
            cost(items.screw,8)
        }
        if(type==='sink') {
            const {x,z,w:sw,d:sd,cut,rim,tapX,tapZ,yaw}=appliance
            const level=h+(hasTop(u)?p.slab:0),depth=u.bowlDepth??190
            const edge=u.mount==='under'?h:u.mount==='flush'?level:level+9
            equipment.push([id,'Мойка',sw,depth,sd,y+level,'—'])
            const color=p.sinkColor==='brass'?'#bc914d':p.sinkColor??steel
            for(const a of [x,x+sw-rim]) box(a,edge-9,z,rim,9,sd,color,false,p.sinkColor==='brass'?{material:'brass'}:{})
            for(const b of [z,z+sd-rim]) box(cut.x,edge-9,b,cut.w,9,rim,color,false,p.sinkColor==='brass'?{material:'brass'}:{})
            const bottom=edge-depth
            for(const a of [cut.x,cut.x+cut.w-5]) box(a,bottom,cut.z,5,depth,cut.d,color)
            for(const b of [cut.z,cut.z+cut.d-5]) box(cut.x,bottom,b,cut.w,depth,5,color)
            box(cut.x,bottom,cut.z,cut.w,5,cut.d,p.sinkColor?color:'#596a70',false,{material:'sink'})
            box(x+sw/2-24,bottom+5,z+sd/2-24,48,3,48,steel)
            const tap=({brass:'#c68f45',steel})[p.tapColor]??dark
            const metal={material:p.tapColor==='brass'?'brass':'metal'}
            const rise=u.tapHeight??300,reach=u.tapReach??185
            if(u.tapStyle&&u.tapStyle!=='square') {
                const path=tapPath(u),r=u.tapRadius??11
                for(let j=1;j<path.length;j++) {
                    const [y,z]=path[j-1],[Y,Z]=path[j]
                    const dx=Math.sin(yaw),dz=Math.cos(yaw)
                    box(tapX+Math.min(z*dx,Z*dx)-r,level+Math.min(y,Y)-r,tapZ+Math.min(z*dz,Z*dz)-r,
                        Math.abs((z-Z)*dx)+2*r,Math.abs(y-Y)+2*r,Math.abs((z-Z)*dz)+2*r,tap,false,
                        {...metal,tube:j===1?path:true,yaw,flex:u.tapStyle==='flex'})
                }
                box(tapX-20,level,tapZ-20,40,9,40,tap,false,{material:'ring'})
                box(tapX+r,level+45,tapZ-5,46,9,10,tap,false,metal)
            } else {
                box(tapX-15,level,tapZ-15,30,rise,30,tap,false,metal)
                box(tapX+15,level+42,tapZ-6,55,12,12,tap,false,metal)
                box(tapX-15,level+rise-24,tapZ,30,24,reach+12,tap,false,metal)
                box(tapX-15,level+rise-74,tapZ+reach-12,30,50,24,tap,false,metal)
            }
            equipment.push([id,'Смеситель · '+taps[u.tapStyle??'square'],u.tapStyle&&u.tapStyle!=='square'?(u.tapRadius??11)*2:30,rise,reach,y+level,Math.round(yaw*180/Math.PI)+'°'])
        }
        if(['hob','oven'].includes(type)) {
            const level=h+(hasTop(u)?p.slab:0)
            const {x:left,z:rear,w:hw,d:hd}=appliance
            const controls=u.knobs?Math.min(54,hd*.25):0,usable=hd-controls
            const radius=Math.min(77,hw*(u.burners===5?.12:.18),usable*.19)
            box(left,level,rear,hw,9,hd,black,false,{material:'appliance'})
            for(const [x,z] of burnerSets[u.burners??4]) {
                const cx=left+hw*(.5+x),cz=rear+usable*(.5+z)
                box(cx-radius,level+9,cz-radius,2*radius,u.gas?16:2,2*radius,'#292d31',false,{material:'ring'})
                if(u.gas) for(const side of [-1,1]) {
                    box(cx+side*radius*.91-5,level+9,cz-radius,10,26,2*radius,'#292725')
                    box(cx-radius,level+9,cz+side*radius*.91-5,2*radius,26,10,'#292725')
                }
            }
            if(u.knobs) {
                const count=u.burners??4,pitch=Math.min(46,hw/count),size=Math.min(32,pitch*.78,controls*.8)
                for(let j=0;j<count;j++)
                    box(left+hw/2+((count-1-2*j)*pitch-size)/2,level+9,rear+hd-(controls+size)/2,size,28,size,'#252526',false,{material:'dial'})
            }
            const design=[u.gas?'Газовая панель':'Варочная панель',u.burners,finishes[u.applianceFinish]].filter(Boolean).join(' · ')
            equipment.push([id,design,hw,'—',hd,y+level,'—'])
        }
        if(type==='hood') {
            const arch=portalShape(u)
            if(arch?.strips) {
                for(const s of arch.strips) box(s.x,s.y,s.z,s.w,s.h,s.d,f,false,{arc:s.arc})
                panel(id,'Портал · '+portals[u.portal],f,w,arch.h,arch.thickness,1,arch.length)
                cost(items.facadePattern,arch.length/1000)
            }
            if(u.concealed) {
                const height=u.hoodHeight??155,depth=u.hoodDepth??back
                box(t,0,0,inner,height,depth,steel)
                equipment.push([id,'Встроенная вытяжка',inner,height,depth,y,'—'])
            }
            else box(0,-55,0,w,55,d,steel)
        }
        function handle(x,a,width,height,key,frame,style) {
            if(key==='none') return
            if(key==='push') return cost(items.push,1)
            if(key==='edgeBrass'||key.startsWith('rail')) {
                const heightMm=u.railHeight??p.railHeight??18
                const level=g===1?a:a+height-heightMm
                box(x,level,face,width,heightMm,5,handles[key].color,true,{part:'Ручка-профиль',material:key.endsWith('Brass')?'brass':'metal',fixed:key!=='edgeBrass'})
                return cost(handles[key],width/1000,'м')
            }
            const pull=pullPosition(style,width,height,!(g===1||type==='tower'&&a>u.h*.45),frame)
            if(pull.invalid) facadeIssues.push({i,message:`№ ${id} · Фасад ${leaves.length+1} · Ручка выходит за габариты`})
            box(x+pull.x-pull.length/2,a+pull.y-7,face,pull.length,14,pull.depth,handles[key].color,true,
                {part:'Ручка',material:'handle',turn:pull.turn,pull,brass:key==='brass'})
            cost(handles[key],1)
            return pull
        }
        let zoneIndex=-1,slot=0
        function door(x,a,width,height,kind='swing',color=f) {
            const gap=p.gap
            x+=gap/2
            a+=gap/2
            width-=gap
            height-=gap
            const style=facadeStyle(u,zoneIndex,slot++)
            const handleKey=resolveHandle(p,u,style)
            if(handleKey.startsWith('rail')) {
                const rail=u.railHeight??p.railHeight??18
                handle(x,a,width,height,handleKey,0)
                height-=rail
                if(g===1) a+=rail
                if(height<60) facadeIssues.push({i,message:'№ '+id+' · Уменьшите высоту профиля'})
            }
            const start=boxes.length
            if(style.finish!=='auto') color=style.finish
            const glass=style.kind!=='solid'
            const frame=glass?style.frame:0
            const pw=width-2*frame,ph=height-2*frame
            const lattice=glass&&style.pattern==='grid'&&style.bars
            const decor=lattice?{length:0,paths:[]}:ornament(style,pw,ph)
            if(!glass&&['frame','double'].includes(style.pattern)&&style.profile&&style.profile!=='flat'&&
                style.frame+(style.millWidth??24)>=Math.min(width,height)/2)
                facadeIssues.push({i,message:`№ ${id} · Фасад ${leaves.length+1} · Уменьшите отступ или ширину фрезеровки`})
            const label=faces[style.kind]+(decor.length?' · '+patterns[style.pattern]:'')
            const number=leaves.length+1
            if(glass&&(pw<20||ph<20)) {
                facadeIssues.push({i,message:`№ ${id} · Фасад ${number} · Уменьшите ширину рамки`})
                front(x,a,width,height,'#b2785a')
            } else if(glass) {
                box(x+frame,a+frame,face-10,pw,ph,4,glassColors[style.kind],true,{part:style.kind==='mirror'?'Зеркало':'Стекло'})
                for(const pos of [x,x+width-frame]) front(pos,a,frame,height,color)
                for(const pos of [a,a+height-frame]) front(x+frame,pos,pw,frame,color)
                panel(id,'Рамка · стойка',color,height,frame,18,2,2*height)
                panel(id,'Рамка · планка',color,pw,frame,18,2,2*pw)
                panel(id,'№ '+number+' · '+label,style.kind==='mirror'?'inlayMirror':'glass',pw,ph,4)
            } else {
                front(x,a,width,height,color)
                panel(id,decor.length?'Фасад '+number+' · '+patterns[style.pattern]:'Фасад',color,width,height,18,1,2*(width+height))
            }
            if(boxes[start]) {
                Object.assign(boxes[start],{style,decor})
                if(glass&&pw>=20&&ph>=20&&style.opacity!=null&&style.kind!=='mirror')
                    boxes[start].color=boxes[start].color.slice(0,7)+Math.round(style.opacity*2.55).toString(16).padStart(2,'0')
            }
            if(glass) for(let j=start+1;j<boxes.length;j++) boxes[j].part='Рамка'
            if(lattice&&pw>=20&&ph>=20) {
                const wide=style.barWidth??16,cols=style.columns??2,rows=style.rows??3
                const cw=(pw+wide)/cols,ch=(ph+wide)/rows
                if(cw-wide<12||ch-wide<12) facadeIssues.push({i,message:`№ ${id} · Уменьшите число делений или ширину раскладки`})
                else {
                    const bar=(X,Y,W,H)=>box(x+frame+X,a+frame+Y,face-6,W,H,6,color,true,{part:'Раскладка'})
                    for(let j=1;j<cols;j++) bar(cw*j-wide,0,wide,ph)
                    for(let j=1;j<rows;j++) for(let k=0;k<cols;k++) bar(k*cw,ch*j-wide,cw-wide,wide)
                    panel(id,'Раскладка · стойка',color,ph,wide,6,cols-1)
                    panel(id,'Раскладка · планка',color,cw-wide,wide,6,cols*(rows-1))
                }
            }
            if(decor.length) cost(glass?items.glassPattern:items.facadePattern,decor.length/1000)
            const pull=handleKey.startsWith('rail')?null:handle(x,a,width,height,handleKey,frame,style)
            if(kind==='swing') cost(hinges.soft,Math.max(2,Math.ceil(height/650)))
            if(kind==='lift') cost(items.lift,2)
            const leaf=movable(start,kind==='appliance'?(type==='dishwasher'?'drop':'swing'):kind,x,a,width,height)
            if(style.angle) leaf.angle=style.angle
            if(leaf.kind==='swing'&&style.hinge&&style.hinge!=='auto') {
                leaf.right=style.hinge==='right'
                leaf.x=leaf.right?x+width:x
            }
            return Object.assign(leaf,{style,zone:zoneIndex,color,width,height,number,handle:handleKey,pull,decorLength:decor.length})
        }
        function drawers(bottom,height,n,color) {
            const dw=inner-26,dh=Math.floor((height-2*t)/n*.65),dd=back-55
            for(let j=0;j<n;j++) {
                const leaf=door(0,bottom+j*height/n,w,height/n,'slide',color)
                const level=bottom+j*height/n+Math.min(t,Math.max(4,(height/n-dh-3)/2))
                const start=boxes.length,left=t+13
                box(left,level,32,dw,3,dd,'back',false,{part:'Дно ящика'})
                for(const x of [left,left+dw-t]) box(x,level+3,32,t,dh,dd,body,false,{part:'Боковина'})
                for(const z of [32,32+dd-t]) box(left+t,level+3,z,dw-2*t,dh,t,body,false,{part:'Стенка ящика'})
                for(let k=start;k<boxes.length;k++) boxes[k].leaf=leaf
            }
            panel(id,'Ящик · боковина',body,dd,dh,t,2*n,dd)
            panel(id,'Ящик · стенка',body,dw-2*t,dh,t,2*n,dw-2*t)
            panel(id,'Ящик · дно','back',dw,dd,3,n)
            cost(items.slides,n)
        }
        if(u.zones) {
            for(const zone of zones(u)) {
                zoneIndex++
                slot=0
                const {bottom,height,shelves,type}=zone
                const color=zone.finish==='auto'?f:zone.finish
                if(height<=0) continue
                if(bottom>0) {
                    box(t,bottom-t/2,0,inner,t,back,body)
                    panel(id,'Перегородка',body,inner,back,t,1,inner)
                    cost(items.screw,4)
                }
                if(type==='drawer') {
                    drawers(bottom,height,1,color)
                    continue
                }
                for(let j=1;j<=shelves;j++) box(t,bottom+height*j/(shelves+1)-t/2,8,inner,t,back-25,body)
                panel(id,'Полка',body,inner,back-25,t,shelves,inner)
                cost(items.pin,shelves*4)
                if(type==='open') continue
                const n=type==='pair'?2:1
                for(let j=0;j<n;j++) door(j*w/n,bottom,w/n,height,type==='lift'?'lift':'swing',color)
            }
        } else if(isDrawer(u)) {
            drawers(0,h,type==='cargo'?1:count,f)
        } else if(type==='corner') {
            front(flip?0:w-u.blind,0,u.blind,h,f,false)
            panel(id,'Глухая часть',f,u.blind,h,18)
            door(flip?u.blind:0,0,w-u.blind,h)
        } else if(['oven','tower','microwave'].includes(type)) {
            const {base,end,oven,micro,ovenY,microY}=ovenLayout(u)
            if(base) door(0,0,w,base)
            if(h>end) door(0,end,w,h-end)
            if(oven) {
                const a=ovenY,oh=oven
                box(t,a+t,0,inner,oh-2*t,10,black)
                for(const x of [t,w-t-8]) box(x,a+t,10,8,oh-2*t,back-15,dark)
                for(const level of [.25,.52]) box(t+10,a+oh*level,20,inner-20,12,back-40,steel)
                const ovenStart=boxes.length
                front(2,a,w-4,oh,black,false)
                box(50,a+60,face,w-100,oh-210,6,'#22282c',false,{material:'appliance'})
                box(45,a+oh-110,face,w-90,22,42,dark,false,{part:'Ручка'})
                box(w*.32,a+oh-76,face,w*.36,53,4,'#080b0c',false,{material:'display'})
                movable(ovenStart,'drop',2,a,w-4,oh).title='Духовка'
                for(const x of [60,w-100]) box(x,a+oh-69,face,40,40,12,'#414446',false,{material:'dial'})
                equipment.push([id,'Духовка',w,oh,d,y+a,'—'])
            }
            if(micro) {
                const a=microY,panelWidth=Math.min(112,w*.22)
                box(t,a+t,0,inner,micro-2*t,10,steel)
                box(t,a+22,25,inner,10,back-42,steel)
                const start=boxes.length
                front(2,a,w-panelWidth-4,micro,black,false)
                box(32,a+42,face,w-panelWidth-65,micro-84,5,'#202326',false,{material:'appliance'})
                movable(start,'swing',2,a,w-panelWidth-4,micro).title='СВЧ'
                front(w-panelWidth,a,panelWidth-2,micro,black,false)
                box(w-panelWidth+12,a+micro*.67,face,panelWidth-24,38,4,'#0a1114',false,{material:'display'})
                for(let k=0;k<4;k++) box(w-panelWidth+20,a+micro*(.18+k*.1),face,panelWidth-40,3,5,steel)
                equipment.push([id,'СВЧ',w,micro,d,y+a,'—'])
            }
            if(type==='tower') {
                const levels=[base-t,end]
                if(micro) levels.push(Math.max(ovenY,microY)-t)
                for(const pos of levels) box(t,pos,0,inner,t,back,body)
                panel(id,'Опора под технику',body,inner,back,t,levels.length,inner)
            }
        } else if(type==='fridge') {
            const split=fridgeSplit(u)
            equipment.push([id,'Холодильник',w,h,d,y,'—'])
            box(t,t,0,inner,h-2*t,12,'white')
            for(const level of [.15,.34,.5,.66,.82]) box(t,h*level,15,inner,18,back-35,'#c7d7da')
            door(0,0,w,split,'appliance')
            door(0,split,w,h-split,'appliance')
        } else if(type==='dishwasher') {
            equipment.push([id,'Посудомойка',w,h,d,y,'—'])
            door(0,0,w,h,'appliance')
            box(0,0,0,w,h,14,'#313434')
            box(0,h-24,0,w,24,back,dark)
            box(0,h-12,back,w,12,8,steel)
            for(const x of [18,w-34]) box(x,0,back-7,16,h-18,12,dark)
            for(const x of [0,w-18]) box(x,0,14,18,h,back-14,steel)
            for(const level of [.12,.68]) {
                box(18,h*level,28,w-36,16,back-40,dark)
                for(let x=28;x<w-24;x+=56) box(x,h*level+16,back-22,6,90,6,steel)
                box(18,h*level+105,back-22,w-36,6,6,steel)
                for(const y of [16,54,90]) box(18,h*level+y,back-24,w-36,4,5,'#737574')
                for(let x=45;x<w-30;x+=80) box(x,h*level+16,70,6,80,back-110,'#52595b')
            }
        } else if(type==='lift') {
            for(let j=0;j<count;j++) door(0,j*h/count,w,h/count,'lift')
        } else if(type!=='shelves') {
            if(count===2&&u.firstWidth!=null) {
                const split=Math.min(w-p.gap-1,u.firstWidth)
                door(0,0,split,h)
                door(split,0,w-split,h)
            } else for(let j=0;j<count;j++) door(j*w/count,0,w/count,h)
        }
    })
    for(const u of tops) {
        const id=u.ids.map(i=>i+1).join(', ')
        panel(id,'Столешница','slab',u.w,u.d,p.slab)
        if(!u.z&&p.splash) panel(id,'Фартук',p.splashBoard??p.body,u.w,p.splash,8)
    }
    const cornice=cornices(p)
    for(const {i,ids,x,y,z,w,h,d,color,span,thickness,name} of cornice.pieces) {
        const u=p.units[i]
        objects[i].push({x:x-u.x,y:y-u.y,z:z-u.z,w,h,d,color,cornice:true})
        panel(ids.map(n=>n+1).join(', '),name,color,span,h,thickness,1,2*(span+h))
    }
    if(p.labor) cost({name:'Работы',price:p.labor},1)
    const rows=[...goods.values()].map(row=>({...row,sum:Math.round(row.qty*row.price)}))
    const net=rows.reduce((s,row)=>s+row.sum,0)
    return {objects,fronts,cornice,facadeIssues,equipment,cutouts,parts,rows,net,total:Math.round(net*(100+p.markup)/100),tops}
}
