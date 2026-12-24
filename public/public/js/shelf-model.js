import {footprintsOverlap,profile} from './shelf-contour.js'
import {buildOpenings,specification} from './shelf-openings.js'
import {specialTemplates,buildSpecial,frontsOverlap,shaped} from './shelf-special.js'
import {equipment} from './shelf-equipment.js'

export const axes={x:'width',y:'height',z:'depth'}
export const types={shelf:'Полка',side:'Стойка',back:'Панель',hex:'Соты',slope:'Наклонная крышка'}
export const thicknessKey={shelf:'height',side:'width',back:'depth'}
export const edgeNames={none:'Без кромки',front:'Один край',three:'Три края',all:'По периметру'}
export const mountCounts={none:0,pin:4,screw:4,bracket:2,hidden:2}
export const templates={
    single:{width:900,height:18,depth:260,rows:1,columns:1},
    wall:{width:1000,height:720,depth:260,rows:3,columns:1},
    box:{width:800,height:360,depth:260,rows:1,columns:1},
    rack:{width:1200,height:1450,depth:320,rows:4,columns:3},
    offset:{width:1200,height:1050,depth:280,rows:3,columns:2},
    steps:{width:1400,height:1400,depth:300,rows:4,columns:4},
    zigzag:{width:900,height:1200,depth:260,rows:4,columns:1},
    corner:{width:900,height:720,depth:800,rows:3,columns:1},
    bookcase:{width:900,height:2100,depth:320,rows:4,columns:1,base:680},
}

export function panel(type,x,y,z,width,height,depth,board,mount='screw',edge='front') {
    return {type,x,y,z,width,height,depth,board,mount,quantity:mountCounts[mount],edge}
}

export function mirror(parts) {
    const box=bounds(parts)
    return parts.map(p=>{
        const reflected={...p,x:2*box.x+box.width-p.x-p.width}
        if(p.type==='slope') reflected.descending=!p.descending
        if(p.light && p.light.cable!=='none' && p.type==='shelf') reflected.light={...p.light,cable:p.light.cable==='start'?'end':'start'}
        if(p.contour) reflected.contour=p.contour.map(q=>({...q,x:p.width-q.x}))
        return reflected
    })
}

export function generate(recipe) {
    const parts=buildTemplate(recipe)
    return recipe.flipped?mirror(parts):parts
}

function buildTemplate(recipe) {
    const {layout,width:w,height:h,depth:d,rows,columns,thickness:t,board,back,arm,base}=recipe
    const parts=[]
    const add=(...args)=>{
        const p=panel(...args)
        parts.push(p)
        return p
    }
    if(Object.hasOwn(specialTemplates,layout)) {
        buildSpecial(recipe,add)
        return parts
    }
    const floating=['wall','single','corner'].includes(layout)
    if(floating) {
        const corner=layout==='corner'
        if(corner && (arm>=w || arm>=d)) throw new RangeError('Ширина крыла должна быть меньше обеих сторон угла.')
        if(rows>1 && h<rows*t+rows-1) throw new RangeError('Увеличьте высоту или уберите уровни.')
        for(let i=0;i<rows;i++) {
            const y=rows===1?0:Math.round((h-t)*i/(rows-1))
            add('shelf',0,y,0,w,t,corner?arm:d,board,'bracket','three')
            if(corner) add('shelf',0,y,arm,arm,t,d-arm,board,'bracket','all')
        }
        return parts
    }
    const steps=layout==='steps', zigzag=layout==='zigzag', offset=layout==='offset'
    const bookcase=layout==='bookcase'
    const count=steps?columns:bookcase?rows+1:rows
    const usable=w-(columns+1)*t
    const z=back?t:0
    if(usable<columns || d<=z || h<(count+1)*t+count) throw new RangeError('Недостаточно места для плит. Увеличьте габариты или уменьшите число ячеек.')
    const divider=base==null?Math.round((h-t)/3):base+t
    if(bookcase && (w<2*t+126 || divider<t+64 || h-t-divider<rows*(t+1))) throw new RangeError('Проверьте ширину шкафа, высоту нижнего проёма и число ярусов над ним.')
    const level=i=>bookcase && i?divider+Math.round((h-t-divider)*(i-1)/rows):Math.round((h-t)*i/count)
    if(offset) {
        for(let i=0;i<=count;i++) {
            add('shelf',0,level(i),z,w,t,d-z,board,'screw','three')
            if(i===count) break
            for(const x of [0, t+Math.round(usable*(i%2?2:1)/3),w-t]) {
                add('side',x,level(i)+t,z,t,level(i+1)-level(i)-t,d-z,board)
            }
        }
    } else if(zigzag) {
        for(let i=0;i<=count;i++) {
            add('shelf',0,level(i),z,w,t,d-z,board,'screw','three')
            if(i<count) add('side',i%2?w-t:0,level(i)+t,z,t,level(i+1)-level(i)-t,d-z,board)
        }
    } else {
        const post=i=>Math.round(usable*i/columns)+t*i
        for(let i=0;i<=columns;i++) {
            const n=steps?Math.min(i+1,count):count
            add('side',post(i),0,z,t,level(n)+t,d-z,board)
            if(i===columns) break
            for(let j=0;j<=n;j++) {
                add('shelf',post(i)+t,level(j),z,post(i+1)-post(i)-t,t,d-z,board,j===0 || j===n || (bookcase && j===1)?'screw':'pin')
            }
            if(back && steps) add('back',post(i),0,0,post(i+1)-post(i)+(i===columns-1?t:0),level(n)+t,t,board,'screw','all')
        }
    }
    if(back && !steps) add('back',0,0,0,w,h,t,board,'screw','all')
    return parts
}

export function bounds(parts) {
    const result={}
    for(const [axis,size] of Object.entries(axes)) {
        result[axis]=Math.min(...parts.map(p=>p[axis]))
        result[size]=Math.max(...parts.map(p=>p[axis]+p[size]))-result[axis]
    }
    return result
}

export function overlaps(a,b) {
    if(!Object.entries(axes).every(([k,s])=>a[k]<b[k]+b[s] && b[k]<a[k]+a[s])) return false
    if((shaped(a)||shaped(b)) && !frontsOverlap(a,b)) return false
    return (!a.contour && !b.contour) || footprintsOverlap(a,b)
}

export function conflict(parts) {
    for(let i=1;i<parts.length;i++) {
        for(let j=0;j<i;j++) if(overlaps(parts[i],parts[j])) return [j,i]
    }
    return null
}

// Find free space around the centre of an opening in the front elevation.
export function insertAt(parts,type,x,y,thickness,board) {
    const box=bounds(parts)
    if(x<box.x || x>box.x+box.width || y<box.y || y>box.y+box.height) return null
    let left=box.x, right=left+box.width, bottom=box.y, top=bottom+box.height
    for(const p of parts) {
        if(p.type==='back') continue
        if(y>=p.y && y<=p.y+p.height) {
            if(p.x+p.width<=x) left=Math.max(left,p.x+p.width)
            if(p.x>=x) right=Math.min(right,p.x)
        }
        if(x>=p.x && x<=p.x+p.width) {
            if(p.y+p.height<=y) bottom=Math.max(bottom,p.y+p.height)
            if(p.y>=y) top=Math.min(top,p.y)
        }
    }
    const side=type==='side'
    const width=side?thickness:right-left, height=side?top-bottom:thickness
    if(right-left<width || top-bottom<height) return null
    const candidate=panel(type,side?Math.min(right-width,Math.max(left,x-Math.floor(width/2))):left,
        side?bottom:Math.min(top-height,Math.max(bottom,y-Math.floor(height/2))),
        box.z,width,height,box.depth,board,side?'screw':'pin')
    for(const p of parts) if(p.type==='back' && overlaps(candidate,p)) {
        candidate.z=p.z+p.depth
        candidate.depth=box.z+box.depth-candidate.z
    }
    return candidate.depth>0 && candidate.depth<=10000 && width<=10000 && height<=10000 &&
        !parts.some(p=>overlaps(candidate,p))?candidate:null
}

export function repeat(parts,index,axis,gap,count) {
    const original=parts[index]
    const step=gap+original[axes[axis]]
    return Array.from({length:count},(_,i)=>({...structuredClone(original),[axis]:original[axis]+step*(i+1)}))
}

export function gaps(parts,p) {
    const axis=p.type==='side'?'x':'y',size=axes[axis]
    let before=Infinity,after=Infinity
    for(const q of parts) {
        if(p===q || Object.entries(axes).some(([k,s])=>k!==axis && (q[k]>=p[k]+p[s] || p[k]>=q[k]+q[s]))) continue
        if(q[axis]>=p[axis]+p[size]) after=Math.min(after,q[axis]-p[axis]-p[size])
        if(p[axis]>=q[axis]+q[size]) before=Math.min(before,p[axis]-q[axis]-q[size])
    }
    return {axis,before,after}
}

export function fillOpening(parts,type,x,y,thickness,board,count) {
    const first=insertAt(parts,type,x,y,thickness,board)
    if(!first || count===1) return first?[first]:[]
    const {axis,before,after}=gaps(parts,first)
    const box=bounds(parts)
    const start=Math.max(box[axis],first[axis]-before)
    const end=Math.min(box[axis]+box[axes[axis]],first[axis]+thickness+after)
    const free=end-start-thickness*count
    if(free<count+1) return []
    return Array.from({length:count},(_,i)=>({
        ...first,[axis]:start+i*thickness+Math.round(free*(i+1)/(count+1))
    }))
}

export function cut(p) {
    if(shaped(p)) {
        const hex=p.type==='hex'
        const length=hex?p.width/2:Math.ceil(Math.hypot(p.width,p.rise))
        const count=hex?6:1
        const edge={none:0,front:length,three:length+p.depth*2,all:2*(length+p.depth)}[p.edge]
        return {length,width:p.depth,thickness:p.gauge,edge:edge*count,area:length*p.depth*count,count}
    }
    const length=p.type==='side'?p.height:p.width
    const width=p.type==='back'?p.height:p.depth
    const shape=profile(p)
    const edge=shape?.edge?.[p.edge]??{none:0,front:length,three:length+width*2,all:2*(length+width)}[p.edge]
    return {length,width,thickness:p[thicknessKey[p.type]],edge,area:shape?.area??length*width-(p.notch?p.notch.height*p.notch.depth:0)}
}

export function estimate({parts,markup,modules=[],support},catalog,spec) {
    if(!spec) {
        const layout=buildOpenings(parts,modules)
        const fittings=equipment({parts,support},bounds(parts),layout)
        parts=fittings.panels
        spec=specification(layout.fitted)
        spec.items.push(...fittings.items)
        spec.cuts.push(...fittings.cuts)
    }
    const areas=new Map(), mounts=new Map()
    let edges=0
    function boardArea(board,thickness,area,edge) {
        const key=board+'-'+thickness
        if(!areas.has(key)) areas.set(key,{board:catalog.boards[board],thickness,area:0})
        areas.get(key).area+=area
        edges+=edge
    }
    for(const p of parts) {
        const {area,thickness,edge}=cut(p)
        boardArea(p.board,thickness,area,edge)
        if(p.mount!=='none') mounts.set(p.mount,(mounts.get(p.mount)??0)+p.quantity)
    }
    for(const c of spec.cuts) boardArea(c.board,c.t,c.a*c.b*c.count,c.edge*c.count)
    const lines=[]
    function line(name,quantity,unit,price) {
        lines.push({name,quantity,unit,price,sum:Math.round(price*quantity)})
    }
    for(const {board,thickness,area} of areas.values()) {
        line(board.name+' · '+thickness+' мм',area/1e6,'м²',Math.round(board.price*(thickness===18?1.12:1)))
    }
    if(edges) line(catalog.items.edge.name,edges/1000,'м',catalog.items.edge.price)
    for(const [key,n] of mounts) line(catalog.items[key].name,n,'шт.',catalog.items[key].price)
    const extras=new Map()
    for(const {group,key,quantity,detail} of spec.items) {
        const item=catalog[group][key]
        const name=item.name+(key==='slides'?' '+detail:'')
        if(!extras.has(name)) extras.set(name,{...item,quantity:0})
        extras.get(name).quantity+=quantity
    }
    for(const [name,item] of extras) line(name,item.quantity,item.unit??'шт.',item.price)
    const cost=lines.reduce((sum,row)=>sum+row.sum,0)
    return {lines,cost,total:Math.round(cost*(1+markup/100))}
}
