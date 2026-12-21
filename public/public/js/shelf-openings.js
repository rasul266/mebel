export const kinds={open:'Открытый',left:'Петли слева',right:'Петли справа',pair:'Две дверцы',up:'Подъёмная дверца',drawers:'Ящики',decor:'Декоративная панель'}
export const finishes={plain:'Гладкий',glass:'Стекло в рамке',mirror:'Зеркало',slats:'Вертикальные рейки',horizontal:'Горизонтальные рейки',milled:'Фрезеровка'}
export const keyOf=refs=>refs.join('/')
export const isDoor=kind=>['left','right','pair','up'].includes(kind)
export const isSlatted=finish=>['slats','horizontal'].includes(finish)
export const defaultFront=()=>({board:'sage',finish:'plain',handle:'black',pitch:0})
export const emptyModule=refs=>({refs,kind:'open',fronts:[],back:'none',inside:0,body:'oak',hinge:'soft',gap:2,thickness:18,spacing:32})

const intersects=(a,b)=>a.x<b.x+b.width && b.x<a.x+a.width && a.y<b.y+b.height && b.y<a.y+a.height

// References are panel indices, in left, right, bottom, top order.
// An absent side (-1) ends flush with the two perpendicular panels.
export function resolveOpening(parts,refs) {
    const [left,right,bottom,top]=refs.map(i=>parts[i])
    if(!(bottom && top || left && right)) return null
    if([left,right].some(p=>p && p.type!=='side') || [top,bottom].some(p=>p && p.type!=='shelf')) return null
    const x=left?left.x+left.width:Math.max(bottom.x,top.x)
    const y=bottom?bottom.y+bottom.height:Math.max(left.y,right.y)
    const end=right?right.x:Math.min(bottom.x+bottom.width,top.x+top.width)
    const high=top?top.y:Math.min(left.y+left.height,right.y+right.height)
    if(end<=x || high<=y) return null
    if([left,right].some(p=>p && (p.y>y || p.y+p.height<high)) ||
        [top,bottom].some(p=>p && (p.x>x || p.x+p.width<end))) return null
    const walls=[left,right,bottom,top].filter(Boolean)
    const front=Math.max(...walls.map(p=>p.z+p.depth))
    const opening={refs,x,y,width:end-x,height:high-y,z:Math.max(...walls.map(p=>p.z)),front}
    for(const p of parts) {
        if(!intersects(opening,p)) continue
        if(p.type!=='back') return null
        opening.z=Math.max(opening.z,p.z+p.depth)
    }
    opening.depth=front-opening.z
    return opening.depth>0?opening:null
}

// Sweep gaps between shelves and between uprights. Splitting each sweep at
// board ends handles staggered dividers, steps and full-width compartments.
export function openings(parts) {
    const cells=new Map()
    const frame=parts.map((p,i)=>({...p,i})).filter(p=>p.type!=='back')
    function sweep(a,b,sa,sb,vertical) {
        const edges=[...new Set(frame.flatMap(p=>[p[a],p[a]+p[sa]]))].sort((a,b)=>a-b)
        for(let i=1;i<edges.length;i++) {
            const mid=(edges[i-1]+edges[i])/2
            const crossing=frame.filter(p=>p[a]<mid && p[a]+p[sa]>mid).sort((p,q)=>p[b]-q[b])
            for(let j=1;j<crossing.length;j++) {
                const lower=crossing[j-1],upper=crossing[j]
                if(lower.type!==vertical || upper.type!==vertical || lower[b]+lower[sb]>=upper[b]) continue
                const center=(lower[b]+lower[sb]+upper[b])/2
                let before,after
                for(const p of frame) {
                    if(p.type===vertical || p[b]>center || p[b]+p[sb]<center) continue
                    if(p[a]+p[sa]<=mid && (!before || p[a]>before[a])) before=p
                    if(p[a]>=mid && (!after || p[a]<after[a])) after=p
                }
                const across=[before?.i??-1,after?.i??-1],along=[lower.i,upper.i]
                const refs=vertical==='shelf'?[...across,...along]:[...along,...across]
                const key=keyOf(refs)
                if(cells.has(key)) continue
                const cell=resolveOpening(parts,refs)
                if(cell) cells.set(key,cell)
            }
        }
    }
    sweep('x','y','width','height','shelf')
    sweep('y','x','height','width','side')
    return [...cells.values()].sort((a,b)=>b.y-a.y||a.x-b.x)
}

export function reflectModule(m) {
    const [l,r,b,t]=m.refs
    const kind=({left:'right',right:'left'})[m.kind]??m.kind
    return {...m,kind,refs:[r,l,b,t],fronts:m.kind==='pair'?[...m.fronts].reverse():m.fronts}
}

export function setKind(m,kind,count) {
    const n=kind==='open'?0:kind==='pair'?2:kind==='drawers'?count??2:1
    m.fronts=Array.from({length:n},(_,i)=>{
        const front={...(m.fronts[i]??m.fronts[0]??defaultFront())}
        if(kind!==m.kind || count) front.pitch=0
        if(kind==='drawers' && front.finish==='glass') front.finish='plain'
        if(kind==='decor') front.handle='none'
        else if(m.kind==='decor') front.handle='black'
        return front
    })
    m.kind=kind
    if(kind==='drawers') m.inside=0
}

export function fitModule(cell,m) {
    if(!cell) throw new RangeError('Проём изменён или разделён. Верните границы или уберите наполнение.')
    const {x,y,width:w,height:h,z,front}=cell
    const {kind,fronts,gap,thickness:t,inside}=m
    const drawers=kind==='drawers',pair=kind==='pair'
    const depth=cell.depth-(m.back==='none'?0:t)
    const length=Math.min(600,Math.floor((depth-5)/50)*50)
    if(depth<1 || w>10000 || h>10000) throw new RangeError('Проверьте габариты проёма и глубину задней стенки.')
    if(inside && (depth<=20 || h<(t+1)*inside+1 || w<=2)) throw new RangeError('Для внутренних полок недостаточно места.')
    if(drawers && (length<150 || w<2*t+66)) throw new RangeError('Для ящиков нужны глубина от 155 мм и ширина от '+(2*t+66)+' мм.')
    let remaining=h-gap
    let automatic=0
    if(drawers) {
        for(const f of fronts) {
            if(f.pitch) remaining-=f.pitch+gap
            else automatic++
        }
        if(!automatic && remaining!==0) throw new RangeError('Оставьте хотя бы одну высоту на «Авто» или заполните весь проём.')
    }
    let top=y+h-gap,offset=x+gap
    const leaves=fronts.map((f,i)=>{
        const width=pair?(i?w-3*gap-Math.floor((w-3*gap)/2):Math.floor((w-3*gap)/2)):w-2*gap
        let height=h-gap*2
        if(drawers) {
            height=f.pitch || Math.floor(remaining/automatic)-gap
            if(!f.pitch) {remaining-=height+gap;automatic--}
        }
        if(width<60 || height<(drawers?80:60)) throw new RangeError('Проверьте размеры фасадов. Минимальная высота ящика — 80 мм.')
        if(['glass','milled'].includes(f.finish) && Math.min(width,height)<100) throw new RangeError('Для рамки или фрезеровки нужно минимум 100 × 100 мм.')
        const leaf={...f,x:offset,y:top-height,z:front+2,width,height,depth:t,index:i,
            swing:pair?(i?'right':'left'):kind}
        if(drawers) top-=height+gap
        if(pair) offset+=width+gap
        return leaf
    })
    const rear=m.back==='none'?null:{x,y,z,width:w,height:h,depth:t,board:m.back,type:'back'}
    const shelves=Array.from({length:inside},(_,i)=>({
        x:x+1,y:y+Math.round((h+t)*(i+1)/(inside+1))-t,z:front-depth,
        width:w-2,height:t,depth:depth-20,board:m.body,type:'shelf'
    }))
    return {cell,m,depth,length,leaves,rear,shelves}
}

export function buildOpenings(parts,modules) {
    const cells=openings(parts), fitted=[],issues=[]
    for(const [index,m] of modules.entries()) {
        const cell=cells.find(c=>keyOf(c.refs)===keyOf(m.refs))
        if(cell) cell.index=index
        try {
            const unit=fitModule(cell,m)
            if(fitted.some(u=>intersects(u.cell,cell))) throw new RangeError('Наполнение пересекает соседний проём.')
            fitted.push({...unit,index})
        } catch(e) {
            if(!(e instanceof RangeError)) throw e
            issues.push({index,message:'Наполнение №'+(index+1)+'. '+e.message})
        }
    }
    return {cells,fitted,issues}
}

export function slats(leaf,spacing) {
    const vertical=leaf.finish==='slats'
    const span=vertical?leaf.width:leaf.height
    const count=Math.max(1,Math.floor(span/spacing))
    const pitch=span/count
    return {vertical,count,pitch,size:Math.min(18,Math.round(pitch*.6)),length:vertical?leaf.height:leaf.width}
}

export function drawerBox(unit,leaf) {
    const {cell,m,length}=unit
    return {x:cell.x+13,y:leaf.y+14,z:cell.front-length,width:cell.width-26,
        height:leaf.height-30,depth:length,board:m.body}
}

// The drawing, parts list and estimate all consume the same fitted leaves.
export function specification(units) {
    const cuts=[],items=[]
    for(const unit of units) {
        const {index,m,cell,leaves,shelves,rear,length}=unit
        const n=index+1,t=m.thickness
        const add=(name,board,a,b,count=1,edge=2*(a+b))=>cuts.push({n,name,board,a,b,t,count,edge})
        const item=(key,quantity,detail='',group='items')=>items.push({n,key,quantity,detail,group})
        if(rear) {
            add('Задняя стенка',rear.board,rear.width,rear.height,1,0)
            item('screw',4)
        }
        if(shelves.length) {
            const s=shelves[0]
            add('Внутренняя полка',s.board,s.width,s.depth,shelves.length,s.width)
            item('pin',4*shelves.length)
        }
        for(const f of leaves) {
            const {width:w,height:h,board,finish,handle}=f
            const dimensions=(a,b)=>a+' × '+b+' мм'
            const suffix=' №'+(f.index+1)
            if(finish==='glass') {
                add('Вертикаль рамки'+suffix,board,h,40,2)
                add('Горизонталь рамки'+suffix,board,w-80,40,2)
                item('glass',(w-80)*(h-80)/1e6,dimensions(w-80,h-80))
                item('screw',8)
            } else {
                add((m.kind==='drawers'?'Фасад ящика':m.kind==='decor'?'Панель':'Дверца')+suffix,board,h,w)
                if(finish==='mirror') item('mirror',w*h/1e6,dimensions(w,h))
                if(finish==='milled') item('milling',2*(w+h-120)/1000,dimensions(w-60,h-60))
                if(isSlatted(finish)) {
                    const s=slats(f,m.spacing)
                    item('slat',s.length*s.count/1000,s.count+' шт. × '+dimensions(s.length,s.size))
                }
            }
            if(isDoor(m.kind)) {
                item(m.hinge,h>2000?5:h>1500?4:h>900?3:2,'','hinges')
                if(m.kind==='up') item('lift',2)
            } else if(m.kind==='drawers') {
                const box=drawerBox(unit,f)
                add('Боковина ящика'+suffix,m.body,length,box.height,2,length)
                add('Стенка ящика'+suffix,m.body,box.width-2*t,box.height,2,box.width-2*t)
                item('back',box.width*length/1e6,dimensions(box.width,length))
                item('slides',1,length+' мм')
                item('screw',8)
            } else item('screw',4)
            if(handle==='push') item('push',1)
            else if(handle!=='none') item(handle,1,'','handles')
        }
    }
    return {cuts,items}
}
