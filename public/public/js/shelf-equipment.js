import {profile} from './shelf-contour.js'
import {drawerBox} from './shelf-openings.js'

export const supportNames={none:'Без основания',plinth:'Сплошной цоколь',footAdjust:'Регулируемые опоры',footMetal:'Металлические ножки',footWood:'Деревянные ножки',footWheel:'Колёсики'}
export const tones={ledWarm:'#ffbd62',ledNeutral:'#fff2d6',ledCool:'#addfff'}
export const defaultSupport=()=>({kind:'none',height:100,inset:35,margin:20,size:40,pairs:2,board:'graphite',notchH:0,notchD:0})
export const defaultLight=()=>({tone:'ledWarm',profile:'ledInset',offset:35,trim:20,cable:'none'})
export const canLight=p=>p.type==='shelf'||p.type==='side'
export const supportRise=s=>s && s.kind!=='none'?s.height:0

// Clip a straight LED profile to the material at its chosen depth.
// Concave shelves can require several separate runs.
function spans(p,z) {
    const mesh=profile(p)?.mesh
    if(!mesh) return [[0,p.width]]
    const edges=[]
    mesh.forEach((a,i)=>{
        const b=mesh[(i+1)%mesh.length]
        if((a.z>z)!==(b.z>z)) edges.push(a.x+(b.x-a.x)*(z-a.z)/(b.z-a.z))
    })
    edges.sort((a,b)=>a-b)
    return edges.flatMap((x,i)=>i%2?[]:[[Math.ceil(x),Math.floor(edges[i+1])]])
}

export function lightRuns(p,light,index) {
    const {trim,offset}=light
    const vertical=p.type==='side',z=p.depth-offset
    if(!canLight(p)||z<6 || offset<6) return []
    const clear=p.notch && z-6<p.notch.depth?p.notch.height:0
    const ranges=vertical?[[clear,p.height]]:spans(p,z)
    return ranges.flatMap(([lo,hi])=>{
        const length=hi-lo-trim*2
        if(length<20) return []
        const start=lo+trim
        return [{...light,index,length,start,vertical,z:p.z+z,
            x:vertical?p.x+p.width/2:p.x+start,y:vertical?p.y+start:p.y}]
    })
}

export function transferLights(before,after,flipped=false) {
    for(const type of ['side','shelf']) {
        const previous=before.filter(p=>p.type===type)
        const next=after.filter(p=>p.type===type)
        const all=previous.length && previous.every(p=>p.light && JSON.stringify(p.light)===JSON.stringify(previous[0].light))
        // Match columns first, then levels from the bottom.
        function columns(parts) {
            const xs=[...new Set(parts.map(p=>p.x))].sort((a,b)=>flipped?b-a:a-b)
            return xs.map(x=>parts.filter(p=>p.x===x).sort((a,b)=>a.y-b.y))
        }
        const original=columns(previous)
        columns(next).forEach((col,i)=>col.forEach((p,j)=>{
            const light=all?previous[0].light:original[i]?.[j]?.light
            if(light) p.light={...light}
        }))
    }
}

function floorBands(parts,box) {
    const base=parts.filter(p=>p.y===box.y && p.type!=='back').sort((a,b)=>a.x-b.x)
    const bands=[]
    for(const p of base) {
        const last=bands.at(-1)
        if(last && p.x<=last.end) last.end=Math.max(last.end,p.x+p.width)
        else bands.push({x:p.x,end:p.x+p.width})
    }
    return bands
}

export function equipment(data,box,layout,lift=0) {
    const s=data.support??defaultSupport(),rise=supportRise(s)
    const scene=[],cuts=[],items=[],operations=[],lights=[],positions=[]
    let error=''
    const fail=message=>{error||=message}
    const item=(key,quantity,detail='')=>items.push({group:'items',key,quantity,detail})
    const t=data.parts.find(p=>p.type==='shelf')?.height??18
    const floor=box.y-rise
    const notchH=Math.max(0,s.notchH-lift),notchD=s.notchD
    const rear=Math.max(box.z,notchH?notchD:0)
    const baseDepth=Math.max(...data.parts.filter(p=>p.y===box.y).map(p=>p.z+p.depth))-box.z
    if(rise) {
        const bands=floorBands(data.parts,box)
        if(!bands.length || data.parts.some(p=>p.type==='hex')) fail('Для основания нужна нижняя полка или секция с дном.')
        for(const {x,end} of bands) {
            const width=end-x-2*s.margin,front=box.z+baseDepth-s.inset
            const left=x+s.margin
            if(s.kind==='plinth') {
                const depth=front-rear-2*t
                if(width<=2*t || depth<1) {fail('Для цоколя уменьшите боковые отступы или отступ спереди.');continue}
                const add=(name,x,z,w,d,a,count)=>{
                    scene.push({x,y:floor,z,width:w,height:rise,depth:d,board:s.board})
                    positions.push({name,x,z})
                    if(count) cuts.push({name,board:s.board,a,b:rise,t,count,edge:2*a})
                }
                add('Планка цоколя',left,front-t,width,t,width,2)
                add('Планка цоколя',left,rear,width,t,width,0)
                add('Боковина цоколя',left,rear+t,t,depth,depth,2)
                add('Боковина цоколя',left+width-t,rear+t,t,depth,depth,0)
                item('screw',8)
            } else {
                const size=s.size,back=Math.max(rear,box.z+s.inset)
                if(width<size*s.pairs || front-back<2*size) {fail('Опоры не помещаются. Уменьшите их количество, размер или отступы.');continue}
                for(let i=0;i<s.pairs;i++) for(const z of [back,front-size]) {
                    const x=left+Math.round(i*(width-size)/(s.pairs-1))
                    const foot={x,y:floor,z,width:size,height:rise,depth:size}
                    positions.push({name:supportNames[s.kind],x,z})
                    if(s.kind==='footWood') scene.push({...foot,board:s.board})
                    else if(s.kind==='footAdjust') {
                        const pad=Math.min(12,Math.floor(rise/3))
                        scene.push({...foot,height:pad,color:'#303436'},
                            {...foot,x:x+size*.2,z:z+size*.2,y:floor+pad,width:size*.6,depth:size*.6,height:rise-pad,color:'#a2acaf'})
                    } else if(s.kind==='footWheel') {
                        const wheel=Math.min(size,rise*.78)
                        scene.push({...foot,height:wheel,color:'#34393b',wheel:true},
                            {...foot,x:x+size*.2,z:z+size*.2,width:size*.6,depth:size*.6,y:floor+wheel,height:rise-wheel,color:'#959d9e'})
                    } else scene.push({...foot,color:'#3b4144'})
                }
                item(s.kind,s.pairs*2,'Высота '+rise+' мм · опора '+size+' мм')
            }
        }
    }

    const recordLight=(p,light,id)=>{
        const runs=lightRuns(p,light,id)
        if(!runs.length) fail('Деталь '+id+' · профиль не помещается. Уменьшите отступы подсветки.')
        for(const run of runs) {
            lights.push(run)
            const metres=run.length/1000
            item(light.tone,metres)
            item(light.profile,metres)
            if(light.profile==='ledInset') item('ledGroove',metres)
            if(light.cable!=='none') item('cableHole',1)
        }
    }
    const panels=data.parts.map((original,i)=>{
        let p=original
        const dh=Math.min(p.height,notchH-rise-p.y)
        const dz=Math.min(p.depth,notchD-p.z)
        if(dh>0 && dz>0) {
            if(p.type==='hex'||p.type==='slope'||p.contour||dh===p.height && dz===p.depth) {
                fail('Проверьте вырез под плинтус на детали №'+(i+1)+'. Уменьшите его размер или поднимите корпус.')
            } else {
                if(dh===p.height) p={...p,z:p.z+dz,depth:p.depth-dz}
                else if(dz===p.depth) p={...p,y:p.y+dh,height:p.height-dh}
                else p={...p,notch:{height:dh,depth:dz}}
                operations.push({index:i+1,height:dh,depth:dz})
                item('skirtingCut',1)
            }
        }
        if(p.light) recordLight(p,p.light,'№'+(i+1))
        return p
    })
    for(const u of layout.fitted) {
        const n=layout.cells.indexOf(u.cell)+1
        const inSkirting=p=>p.y+rise<notchH && p.z<notchD
        if(u.rear && inSkirting(u.rear)) {
            const dh=notchH-rise-u.rear.y
            if(dh>=u.rear.height) fail('Плинтус перекрывает заднюю стенку проёма №'+n+'.')
            else {
                u.rear={...u.rear,y:u.rear.y+dh,height:u.rear.height-dh}
                operations.push({index:'Стенка проёма '+n,height:dh,depth:Math.min(u.rear.depth,notchD-u.rear.z)})
                item('skirtingCut',1)
            }
        }
        if(u.shelves.some(inSkirting) || (u.m.kind==='drawers' && u.leaves.some(f=>inSkirting(drawerBox(u,f))))) {
            fail('Плинтус задевает наполнение проёма №'+n+'. Поднимите корпус или измените размеры выреза.')
        }
        if(u.m.light) u.shelves.forEach((p,i)=>recordLight(p,u.m.light,'Проём '+n+' · полка '+(i+1)))
    }
    return {scene,panels,lights,cuts,items,operations,positions,rise,support:s,error}
}
