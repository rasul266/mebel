import {group,finish,volumes,boxBounds,intersects,length,isPoint} from './kitchen-model.js'

export const profiles={plain:'Прямой',step:'Две ступени',classic:'Три ступени'}
export const eligible=u=>[1,2].includes(group(u))&&!['incline','dome'].includes(u.type)
export const defaultCornice=()=>({
    enabled:false,profile:'step',finish:'auto',height:90,thickness:18,projection:12,
    offset:0,left:0,right:0,ends:'auto',ceiling:false,
})

// A unit override replaces the common rule, including an explicit opt-out.
export function cornices(p) {
    const sections=[],runs=[],issues=[],pieces=[]
    const warning=(i,message)=>issues.push({i,message:'№ '+(i+1)+' · Карниз · '+message})
    for(const [i,u] of p.units.entries()) {
        const c=u.cornice??p.cornice
        if(!eligible(u)||!c?.enabled) continue
        const base=u.y+u.h
        const covered=p.units.some(v=>eligible(v)&&v.wall===u.wall&&v.z===u.z&&v.y===base&&v.x<u.x+u.w&&v.x+v.w>u.x)
        if(covered&&!u.cornice) continue
        const y=base+c.offset,h=c.ceiling?p.height-y:c.height
        const color=c.finish==='auto'?finish(p,u):c.finish
        const signature=JSON.stringify([u.wall,u.z,u.d,y,h,color,c.profile,c.projection,c.thickness,c.left,c.right,c.ends])
        sections.push({i,ids:[i],wall:u.wall,x:u.x,w:u.w,y,h,z:u.z,d:u.d,color,c,signature})
    }
    sections.sort((a,b)=>a.signature.localeCompare(b.signature)||a.x-b.x)
    for(const row of sections) {
        const previous=runs.at(-1)
        if(previous&&previous.signature===row.signature&&previous.x+previous.w===row.x) {
            previous.w+=row.w
            previous.ids.push(row.i)
        } else runs.push(row)
    }
    for(const run of runs) {
        const {i,c,wall,y,h,z,color,ids}=run
        const bands={plain:1,step:2,classic:3}[c.profile]
        const width=run.w+c.left+c.right,x=run.x-c.left,t=c.thickness
        const depth=run.d-18+c.projection
        if(h<bands*5||width<2*t||depth<=t) {
            warning(i,'Недостаточно места для профиля. Проверьте высоту, глубину и выпуски.')
            continue
        }
        const side=right=>{
            if(c.ends!=='auto') return c.ends==='both'||c.ends===(right?'right':'left')
            const end=right?x+width:x
            if(end===0||end===length(p,wall)) return false
            return !runs.some(r=>r!==run&&r.wall===wall&&r.y<=y&&r.y+r.h>=y+h&&r.z===z&&r.d>=run.d&&
                (right?r.x===end:r.x+r.w===end))
        }
        const left=side(false),right=side(true)
        const add=(name,x,y,z,w,h,d,front)=>{
            pieces.push({name,i,ids,color,wall,x,y,z,w,h,d,span:front?w:d,thickness:t})
        }
        for(let band=0;band<bands;band++) {
            const bottom=Math.floor(h*band/bands),height=Math.floor(h*(band+1)/bands)-bottom
            const reach=depth+band*Math.min(10,Math.floor(t/2))
            const title=bands===1?'Карниз':'Карниз · ярус '+(band+1)
            add(title,x,y+bottom,z+reach-t,width,height,t,true)
            if(left) add(title+' · левый торец',x,y+bottom,z,t,height,reach-t,false)
            if(right) add(title+' · правый торец',x+width-t,y+bottom,z,t,height,reach-t,false)
        }
    }
    const envelopes=pieces.map(piece=>boxBounds(p,piece))
    const units=p.units.map(u=>volumes(p,u)),warned=new Set()
    for(const [j,b] of envelopes.entries()) {
        const {i,ids}=pieces[j]
        if(warned.has(i)) continue
        if(b.left<0||b.back<0||b.right>p.width||b.front>p.depth||b.top>p.height) warning(i,'Выходит за границы помещения')
        else {
            const other=units.findIndex((box,k)=>!ids.includes(k)&&!isPoint(p.units[k])&&box.some(v=>intersects(b,v)))
            if(other!==-1) warning(i,'Пересекает модуль № '+(other+1))
            else if(envelopes.some((box,k)=>k<j&&pieces[k].i!==i&&intersects(b,box))) warning(i,'Пересечение двух карнизов')
            else continue
        }
        warned.add(i)
    }
    return {runs,pieces,issues}
}
