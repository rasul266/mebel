export const slidingDefaults={
    kind:'sliding',width:2100,height:2400,depth:650,thickness:16,
    body:'oak',front:'cashmere',handle:'black',markup:40,
    sections:[{shelves:1,rail:true,innerDrawers:true},{shelves:3,rail:false,drawers:2,innerDrawers:true},{shelves:4,rail:false,innerDrawers:true}],
    sliding:{tracks:2,trackDepth:100,overlap:26,deduction:40,profile:'graphite',reverse:false,soft:false,
        leaves:[['front'],['mirror'],['front']]}
}

export const fitSides=['left','right','top','bottom']

// The niche contains the unfilled clearance, the finishing strips and the
// cabinet. Long strips run through both corners. The other pair fits between.
export function nicheFit(settings) {
    const options=settings.builtIn?settings.mounting:null
    const {width:w,height:h}=settings
    const clearance={},filler={},offset={}
    for(const side of [...fitSides,'back']) {
        clearance[side]=Number(options?.clearance?.[side]??0)
        if(side==='back') continue
        filler[side]=Number(options?.filler?.[side]??0)
        offset[side]=clearance[side]+filler[side]
    }
    const {left,right,top,bottom}=offset
    const width=w-left-right,height=h-top-bottom
    const vertical=options?.joint!=='horizontal'
    const strips=[]
    for(const side of fitSides) {
        const size=filler[side]
        if(!size) continue
        const upright=side==='left'||side==='right'
        const length=upright?(vertical?h-clearance.top-clearance.bottom:height)
            :(vertical?width:w-clearance.left-clearance.right)
        const x=upright?(side==='left'?clearance.left:w-right):(vertical?left:clearance.left)
        const y=upright?(vertical?clearance.top:top):(side==='top'?clearance.top:h-bottom)
        strips.push({side,x,y,length,size,width:upright?size:length,height:upright?length:size})
    }
    return {...offset,width,height,clearance,filler,strips,vertical,board:options?.board||settings.front,
        active:!!strips.length||Object.values(clearance).some(Boolean)}
}

// The same offsets locate the cabinet interior and the sliding tracks.
// The applied back sits outside the nominal depth.
export function cabinetBounds(settings) {
    const t=settings.thickness
    const panels=settings.builtIn
    const fit=nicheFit(settings)
    const present=key=>!panels || Boolean(Number(panels[key]))
    const left=present('left')?t:0, right=present('right')?t:0
    const top=present('top')?t:0, bottom=present('bottom')?t:0
    const back=present('back')?3:0
    const plinth=bottom?Number(settings.plinth??80):0
    const floor=fit.bottom+bottom+plinth,ceiling=fit.top+top
    // Swing fronts use full-height mounting strips in place of omitted sides.
    const hinged=panels && settings.kind!=='sliding'
    const start=fit.left+(hinged?t:left), end=fit.right+(hinged?t:right)
    const defaultGaps={left:4,right:4,top:5,bottom:10}
    const gaps={}
    for(const side of fitSides) {
        if(!hinged || present(side) || fit.filler[side]) defaultGaps[side]=2
        gaps[side]=hinged?Number(settings.mounting?.reveal?.[side]??defaultGaps[side]):2
    }
    return {left,right,start,end,gaps,defaultGaps,top,bottom,back,plinth,floor,ceiling,fit,width:settings.width-start-end,
        height:settings.height-ceiling-floor,depth:settings.depth+back+fit.clearance.back}
}

// Coordinates are relative to the clear opening. The overlap is also the visible stile width.
export function slidingLayout(settings,bounds=cabinetBounds(settings)) {
    const {tracks,trackDepth,overlap,deduction,leaves,reverse,heights}=settings.sliding
    const {width,height}=bounds
    const usable=settings.depth-trackDepth
    const count=leaves.length
    if(![2,3].includes(tracks)||count<tracks||count>6) throw new RangeError('Число створок должно быть от числа дорожек до 6.')
    if(!Number.isInteger(trackDepth)||trackDepth<30*tracks||trackDepth>250) throw new RangeError('Под направляющие нужно от '+30*tracks+' до 250 мм.')
    if(usable<100) throw new RangeError('Увеличьте глубину шкафа. После направляющих нужно хотя бы 100 мм.')
    if(!Number.isInteger(overlap)||overlap<10||overlap>60) throw new RangeError('Нахлёст створок — от 10 до 60 мм.')
    if(!Number.isInteger(deduction)||deduction<10||deduction>150) throw new RangeError('Вычет по высоте — от 10 до 150 мм.')
    const total=width+(count-1)*overlap
    const step=i=>Math.round(i*total/count)
    const leafHeight=height-deduction
    const lanes=Array.from({length:tracks},()=>[])
    const doors=leaves.map((materials,i)=>{
        const lane=reverse?i%tracks:tracks-1-i%tracks
        const x=step(i)-i*overlap
        const w=step(i+1)-step(i)
        const inner=w-2*overlap
        const bars=materials.length-1
        const clear=leafHeight-44-14*bars
        if(inner<=0||clear<materials.length) throw new RangeError('Створка '+(i+1)+'. Для рамки и вставок не хватает места. Увеличьте проём или уменьшите число делений.')
        const fixed=heights?.[i]??materials.map(()=>null)
        const free=fixed.filter(value=>value==null).length
        const rest=clear-fixed.reduce((sum,value)=>sum+(value??0),0)
        if(fixed.length!==materials.length || !free || rest<free || fixed.some(v=>v!=null && (!Number.isInteger(v)||v<1))) {
            throw new RangeError('Створка '+(i+1)+'. Проверьте высоты вставок. Доступно '+clear+' мм, одна вставка должна быть автоматической.')
        }
        let y=22,auto=0
        const panels=materials.map((material,j)=>{
            const height=fixed[j]??(Math.round(rest*(auto+1)/free)-Math.round(rest*auto/free))
            if(fixed[j]==null) auto++
            const panel={material:material==='front'?settings.front:material,width:inner,y,height}
            y+=height+14
            return panel
        })
        lanes[lane].push(i)
        return {key:'slide'+i,index:i,x,lane,width:w,height:leafHeight,inner,panels}
    })
    return {doors,lanes,width,height,usable,overlap,trackDepth,deduction}
}

// Pack each lane against its two ends without changing the order of its doors.
// Every possible clear interval is contained in one of these arrangements.
export function sectionAccess(system,bay,openingLeft) {
    const {width,doors,lanes}=system
    const drawer=bay.drawers[0]
    const left=(drawer?.frontX??bay.x)-openingLeft
    const right=left+(drawer?.frontWidth??bay.width)
    let best
    const offsets=[]
    function pack(lane,a,b) {
        if(lane===lanes.length) {
            const clear=Math.max(0,Math.min(right,b)-Math.max(left,a))
            const travel=offsets.reduce((sum,v)=>sum+Math.abs(v),0)
            if(!best||clear>best.clear||clear===best.clear && travel<best.travel) {
                best={offsets:[...offsets],clear,travel,blocked:right-left-clear,from:a,to:b}
            }
            return
        }
        const ids=lanes[lane]
        for(let split=0;split<=ids.length;split++) {
            let start=0,end=width
            for(const i of ids.slice(0,split)) {
                offsets[i]=start-doors[i].x
                start+=doors[i].width
            }
            for(const i of ids.slice(split).reverse()) {
                end-=doors[i].width
                offsets[i]=end-doors[i].x
            }
            pack(lane+1,Math.max(a,start),Math.min(b,end))
        }
    }
    pack(0,0,width)
    return best
}

export function travelRange(system,index,offsets) {
    const door=system.doors[index],ids=system.lanes[door.lane],j=ids.indexOf(index)
    const prev=system.doors[ids[j-1]],next=system.doors[ids[j+1]]
    const left=prev?prev.x+offsets[prev.index]+prev.width:0
    const right=next?next.x+offsets[next.index]:system.width
    return [left-door.x,right-door.x-door.width]
}

export function slidingEstimate(system,settings,catalog,line) {
    const {items,boards,profiles}=catalog
    const {doors,width,lanes}=system
    const {profile,soft}=settings.sliding
    const areas=new Map()
    let vertical=0,cross=0,dividers=0,gasket=0
    for(const door of doors) {
        vertical+=2*door.height
        cross+=2*door.inner
        dividers+=(door.panels.length-1)*door.inner
        for(const p of door.panels) {
            areas.set(p.material,(areas.get(p.material)??0)+p.width*p.height)
            if(['mirror','glass'].includes(p.material)) gasket+=2*(p.width+p.height)
        }
    }
    for(const [key,area] of areas) {
        if(key==='mirror'||key==='glass') line(key==='mirror'?items.inlayMirror:items.glass,area/1e6)
        else line(boards[key],area/1e6,'м²','Вставка ЛДСП 10 мм · '+boards[key].name)
    }
    const finish=profiles[profile]
    for(const [label,length] of [['стойки',vertical],['поперечины',cross],['разделители',dividers]]) {
        line(finish,length/1000,'м',finish.name+' · '+label)
    }
    line(items['track'+lanes.length],width/1000)
    line(items.rollers,doors.length)
    line(items.stop,doors.length)
    if(soft) line(items.damper,doors.length)
    line(items.brush,vertical/1000)
    line(items.gasket,gasket/1000)
}
