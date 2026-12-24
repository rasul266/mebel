import {cabinetBounds,slidingLayout,sectionAccess,slidingEstimate} from './sliding-model.js'
import {planLighting} from './wardrobe-light.js'
import {attachEnds} from './wardrobe-ends.js'

export const defaults = {
    width: 1500, height: 2100, depth: 560, thickness: 16,
    sections: [{shelves: 3, rail: false, drawers: 2}, {shelves: 2, rail: true}, {shelves: 3, rail: false}],
    body: 'oak', front: 'cashmere', hinge: 'soft', handle: 'black', markup: 40
}

export function emptyCabinet(initial,{width,height,depth,thickness,bays,leaves}) {
    const project={...initial,width:Number(width),height:Number(height),depth:Number(depth),thickness:Number(thickness),
        sections:Array.from({length:Number(bays)},()=>({shelves:0,rail:false,drawers:0,innerDrawers:!!initial.sliding}))}
    if(initial.sliding) project.sliding={...initial.sliding,leaves:Array.from({length:Number(leaves)},()=>['front'])}
    return project
}

// Round boundaries, not individual widths, so the last section ends at the side panel.
function divide(total, count, i) {
    return Math.round(total * (i + 1) / count) - Math.round(total * i / count)
}

// Each section front owns the 2 mm gap to its right. Reuse those pitches
// so moving a divider also moves the corresponding shared door joint.
function sharedDoorWidths(fronts, choice) {
    const span=fronts.length
    if(choice==null) {
        const usable=fronts.reduce((sum,w)=>sum+w+2,0)-4
        return [Math.floor(usable/2),Math.ceil(usable/2)]
    }
    const count=choice==='auto'?span:Number(choice)
    if(!Number.isInteger(count)||count<1||count>12) throw new RangeError('Выберите от 1 до 12 дверей общего отделения.')
    if(count<=span) {
        return Array.from({length:count},(_,i)=>{
            const start=Math.round(span*i/count),end=Math.round(span*(i+1)/count)
            return fronts.slice(start,end).reduce((sum,w)=>sum+w+2,-2)
        })
    }
    return fronts.flatMap((w,i)=>{
        const pieces=divide(count,span,i)
        return Array.from({length:pieces},(_,j)=>divide(w+2,pieces,j)-2)
    })
}

export function sectionDefaults(bay = {shelves:3,rail:false}) {
    const mirror = bay.mirror
    const dimension = key => mirror[key] == null ? null : Number(mirror[key])
    return {
        shelves: Number(bay.shelves), rail: Boolean(Number(bay.rail)),
        mirror: mirror == null ? null : {
            width:dimension('width'), height:dimension('height'), left:dimension('left'), top:dimension('top')
        },
        shelfHeights: bay.shelfHeights?.map(Number) ?? null,
        width: bay.width == null ? null : Number(bay.width),
        railHeight: bay.railHeight == null ? null : Number(bay.railHeight),
        upper:bay.upper ? {...bay.upper,level:Number(bay.upper.level),count:Number(bay.upper.count),span:Number(bay.upper.span)} : null,
        lower:bay.lower ? {...bay.lower,level:Number(bay.lower.level),count:Number(bay.lower.count),span:Number(bay.lower.span)} : null,
        paired:Boolean(Number(bay.paired)),
        doorSplits:(bay.doorSplits??[]).map(Number),
        extraMirrors: (bay.extraMirrors??[]).map(m=>m && Object.fromEntries(Object.entries(m).map(([k,v])=>[k,v==null?null:Number(v)]))),
        extraBlocks: (bay.extraBlocks??[]).map(b=>({
            innerDrawers:b.innerDrawers==null || Boolean(Number(b.innerDrawers)), drawers:Number(b.drawers), pitch:Number(b.pitch??180),
            drawerHeights:b.drawerHeights?.map(Number)??null,
            drawerBase:b.drawerBase==null?null:Number(b.drawerBase)
        })),
        drawers: Number(bay.drawers ?? 0), pitch: Number(bay.pitch ?? 180),
        drawerHeights: bay.drawerHeights?.map(Number) ?? null,
        drawerBase: bay.drawerBase == null ? null : Number(bay.drawerBase),
        innerDrawers: Boolean(Number(bay.innerDrawers))
    }
}

// Null dimensions follow the leaf. Null offsets keep the mirror centred.
export function mirrorForDoor(mirror, doorWidth, doorHeight) {
    if (!mirror) return null
    const width = mirror.width ?? doorWidth
    const height = mirror.height ?? doorHeight
    const left = mirror.left ?? Math.floor((doorWidth-width)/2)
    const top = mirror.top ?? Math.floor((doorHeight-height)/2)
    const fits = [width,height,left,top].every(Number.isInteger) && width>0 && height>0 &&
        left>=0 && top>=0 && left+width<=doorWidth && top+height<=doorHeight
    return {width,height,left,top,fits}
}

export function openingWidths(settings,bounds=cabinetBounds(settings)) {
    const {thickness,sections}=settings
    const fixed = sections.reduce((sum,b) => sum + (b.width ?? 0), 0)
    const free = sections.filter(b => b.width == null).length
    const available = bounds.width - (sections.length - 1) * thickness - fixed
    if (!free || available < free * 10) {
        throw new RangeError('Ширины не хватает. Уменьшите закреплённые секции или нажмите «Поровну».')
    }
    let j = 0
    return sections.map(b => b.width ?? divide(available,free,j++))
}

// Editing the last automatic opening transfers the remainder to its neighbour.
export function setOpening(sections, index, width) {
    if (sections.length === 1) return
    sections[index].width = width
    if (sections.every(b => b.width != null)) sections[index ? index-1 : 1].width = null
}

// Coordinates in the sketch increase downwards. User dimensions are always
// measured upwards from the floor to the top face, ordered from top to bottom.
export function shelfRanges(bay, h, t, index) {
    const min = h - (bay.positions[index+1] ?? bay.floor ?? bay.end) + t
    const max = h - (index ? bay.positions[index-1]+t : (bay.ceiling??t))
    let ranges=[[min,max]]
    for(const [top,bottom] of obstacles(bay.barriers??bay.blocks,bay.rodY)) {
        ranges=ranges.flatMap(([a,b])=>[[a,Math.min(b,h-bottom)],[Math.max(a,h-top+t),b]])
            .filter(([a,b])=>a<=b)
    }
    return ranges
}

function obstacles(blocks,rodY) {
    const limits=(blocks??[]).map(b=>[b.top,b.bottom])
    if(rodY!=null) limits.push([rodY-13,rodY+13])
    return limits.sort(([a],[b])=>a-b)
}

export function drawerHeights(section) {
    return section.drawerHeights ?? Array.from({length:section.drawers},(_,j)=>section.pitch-(j===section.drawers-1?4:2))
}

export function drawerSpan(section) {
    return section.drawers ? drawerHeights(section).reduce((sum,n)=>sum+n+2,2) : 0
}

// Only a block seated on an existing board shares it. At room level
// (floor = 0) the block has its own base, just like a raised block.
export function blockMovement(bay, group, h, t) {
    const floor=h-bay.floor
    const lower=group.base-group.below
    const upper=h-group.top+group.above
    let min=lower, max=upper-group.span-2*t
    if(bay.rodY!=null) {
        const axis=h-bay.rodY
        if(bay.rodY<group.top) max=Math.min(max,axis-13-group.span-2*t)
        else min=Math.max(min,axis+13)
    }
    const ranges=[]
    const hasBase=bay.hasBase??(floor>0)
    if(hasBase && min===floor && max+t>=floor) ranges.push([floor,floor])
    const first=Math.max(min,hasBase?floor+1:0)
    if(max>=first) ranges.push([first,max])
    const gap=(base,side)=>side==='below'?base-lower:upper-base-group.span-(hasBase && base===floor?t:2*t)
    return {
        clamp(base) {
            const choices=ranges.map(([lo,hi])=>Math.max(lo,Math.min(hi,base)))
            return choices.sort((a,b)=>Math.abs(a-base)-Math.abs(b-base))[0]
        },
        forGap(side,value) {
            const allowed=ranges.map(([lo,hi])=>[gap(lo,side),gap(hi,side)].sort((a,b)=>a-b)).sort(([a],[b])=>a-b)
            for(const [lo,hi] of ranges) {
                const base=lo+(value-gap(lo,side))*(side==='above'?-1:1)
                if(Number.isInteger(base) && base>=lo && base<=hi) return base
            }
            throw new RangeError('Чистый проём — '+allowed.map(([a,b])=>a===b?a:a+'–'+b).join(' или ')+' мм, целым числом.')
        }
    }
}

// Gaps are numbered from the lid down. The last gap has a fixed lower edge
// (bottom panel or drawer divider), so move the shelf above it instead.
export function shelfForGap(bay, h, t, gapIndex, gap) {
    const bottom = gapIndex === bay.heights.length
    const index = bottom ? gapIndex-1 : gapIndex
    const direction = bottom ? 1 : -1
    const anchor = bay.heights[index] - direction*bay.gaps[gapIndex]
    const height = anchor + direction*gap
    const ranges = shelfRanges(bay,h,t,index).filter(([a,b])=>
        (bay.barriers??bay.blocks).every(block=>bay.positions[index]<block.top ? a>=h-block.top+t : b<=h-block.bottom))
    if (!Number.isInteger(gap) || !ranges.some(([a,b])=>height>=a && height<=b)) {
        const allowed = ranges.map(([low,high])=>bottom ? [low-anchor,high-anchor] : [anchor-high,anchor-low])
            .sort(([a],[b])=>a-b).map(([a,b])=>a===b ? a : a+'–'+b).join(' или ')
        throw new RangeError('Чистый проём — '+allowed+' мм, целым числом.')
    }
    return {index,height}
}

export function insertShelf(bay, h, t) {
    const heights = [...bay.heights]
    let best = null
    for (let i=0; i<=heights.length; i++) {
        const opening = {...bay, positions:[...bay.positions]}
        opening.positions.splice(i,0,null)
        for (const [low,high] of shelfRanges(opening,h,t,i)) {
            if (high>=low && (!best || high-low>best.space)) {
                best = {index:i, height:Math.round((low+high)/2), space:high-low}
            }
        }
    }
    if (!best) return null
    heights.splice(best.index,0,best.height)
    return heights
}

function interior(section, top, end, h, t, index, editedIndex, blocks, floor) {
    const raised=blocks.some(b=>b.raised || b.divider)
    const {shelves, rail, railHeight} = section
    const space = end - top
    const fail = message => { throw new RangeError('Секция '+(index+1)+'. '+message) }
    const positions = []
    function fill(a, b, count) {
        for (let j=1; j<=count; j++) positions.push(a + Math.round((b-a+t)*j/(count+1))-t)
    }
    if (space < (raised?0:Math.max(10,shelves*(t+1)+1))) fail('Уменьшите число полок или ящиков либо увеличьте высоту.')
    const autoY = top + (shelves ? Math.round(space*.15)+t : 0) + 85
    const freeStart=blocks.find((b,j)=>(blocks[j+1]?.top??floor)-b.bottom>=26)?.bottom
    let autoRod=raised && space<26 ? (freeStart??floor)+13 : Math.min(autoY,end-13)
    if(rail && railHeight==null && blocks.some(b=>b.divider)) {
        const fixed=obstacles(blocks,null)
        for(const level of section.shelfHeights??[]) fixed.push([h-level,h-level+t])
        let start=top, largest=25
        for(const [a,b] of [...fixed.sort(([a],[b])=>a-b),[floor,floor]]) {
            if(a-start>largest) {
                largest=a-start
                autoRod=Math.min(start+85,a-13)
            }
            start=b
        }
    }
    const rodY = !rail ? null : railHeight==null ? autoRod : h-railHeight
    const min = h-floor+13, max = h-top-13
    if (rail && blocks.some(block=>rodY+13>block.top && rodY-13<block.bottom)) fail('Штанга пересекает блок ящиков или полку стыка. Измените высоту штанги или стыка.')
    if (rail && (min>max || h-rodY<min || h-rodY>max)) {
        fail('Штанга вне свободного проёма. '+(min>max?'Уменьшите блок ящиков.':'Ось от пола — '+min+'–'+max+' мм.'))
    }
    if (section.shelfHeights != null) {
        if (section.shelfHeights.length!==shelves) fail('Проверьте количество полок.')
        const manual = section.shelfHeights.map(height=>h-height)
        const bay = {positions:manual, end, rodY, blocks, floor, ceiling:top}
        // A collision invalidates both neighbours. Report the shelf being moved first.
        const order = [...manual.keys()]
        if (order.includes(editedIndex)) order.unshift(...order.splice(editedIndex,1))
        for (const i of order) {
            const height = section.shelfHeights[i]
            const ranges = shelfRanges(bay,h,t,i)
            if (!Number.isInteger(height) || !ranges.some(([a,b])=>height>=a && height<=b)) {
                const allowed = ranges.filter(([a,b])=>a<=b).map(([a,b])=>a+'–'+b).join(' или ')
                fail('Полка '+(i+1)+'. '+(allowed?'Высота от пола — '+allowed+' мм.':'Нет места. Измените соседние высоты или верните «Авто».'))
            }
        }
        return {positions:manual,rodY}
    }
    if(raised) {
        const zones=[]
        let start=top
        for(const [a,b] of [...obstacles(blocks,rodY),[floor,floor]]) {
            zones.push({start,end:a,count:0})
            start=b
        }
        for(let i=0;i<shelves;i++) {
            const score=z=>(z.end-z.start+t)/(z.count+2)
            const largest=zones.reduce((best,z)=>score(z)>score(best)?z:best)
            if(score(largest)<t+1) fail('Недостаточно места для обычных полок.')
            largest.count++
        }
        for(const z of zones) fill(z.start,z.end,z.count)
        return {positions,rodY}
    }
    if (!rail) {
        fill(top,end,shelves)
        return {positions,rodY:null}
    }
    // A Ø25 mm rail needs at least 13 mm on each side of its axis.
    const above = Math.floor((rodY-top-13)/(t+1))
    const below = Math.floor((end-rodY-13)/(t+1))
    if (above+below<shelves) fail('Полки не помещаются со штангой. Уменьшите их количество.')
    const up = Math.min(shelves,above,Math.max(1,shelves-below))
    if (up===1) positions.push(rodY-t-Math.min(85,rodY-top-t-1))
    else fill(top,rodY-13,up)
    const lower = shelves-up
    if (lower) {
        const step=Math.min(240,Math.max(t+1,Math.floor(space*.46/lower)),Math.floor((end-rodY-13)/lower))
        for(let j=lower;j>0;j--) positions.push(end-j*step)
    }
    return {positions,rodY}
}

// Coordinates run down from the roof. Leave 1 mm on either side of the joint.
function splitRanges(doors,blocks,minHeight) {
    let ranges=doors.map(d=>[d.y+minHeight+1,d.y+d.height-minHeight-1])
    for(const g of blocks) {
        if(!g.inner) continue
        ranges=ranges.flatMap(([a,b])=>[[a,Math.min(b,g.top-1)],[Math.max(a,g.bottom+1),b]])
            .filter(([a,b])=>a<=b)
    }
    return ranges.filter(([a,b])=>a<=b)
}

export function suggestSplit(bay,h) {
    for(const min of [200,1]) {
        const half=bay.thickness/2
        let ranges=splitRanges(bay.doors,bay.blocks,min)
        const fixed=obstacles(bay.barriers,bay.fixedRod?bay.rodY:null)
        if(bay.fixedShelves) fixed.push(...bay.positions.map(y=>[y,y+bay.thickness]))
        for(const [top,bottom] of fixed) {
            ranges=ranges.flatMap(([a,b])=>[[a,Math.min(b,top-half)],[Math.max(a,bottom+half),b]])
                .filter(([a,b])=>a<=b)
        }
        ranges=ranges.map(([a,b])=>[Math.max(a,bay.ceiling+half),Math.min(b,bay.floor-half)]).filter(([a,b])=>a<=b)
        if(!ranges.length) continue
        const [start,end]=ranges.sort(([a,b],[c,d])=>(d-c)-(b-a))[0]
        return h-Math.min(start+400-min,Math.round((start+end)/2))
    }
    return null
}

export function faceLayout(face,options,settings) {
    const drawer=face.frontWidth!=null
    const width=drawer?face.frontWidth:face.doorWidth
    const height=face.height
    const opening=drawer?'drawer':options.opening??(face.hingeLeft?'left':'right')
    const drop=opening==='down'
    const kind=options.kind??'bar'
    const vertical=(options.axis??(drawer||drop?'horizontal':'vertical'))==='vertical'
    const length=kind==='knob'?Math.min(24,width,height):Number(options.length??Math.max(1,Math.min(160,Math.floor((vertical?height:width)*.6))))
    const across=kind==='knob'?length:Math.min(10,width,height)
    const w=vertical?across:length,h=vertical?length:across
    const clamp=(v,size,limit)=>Math.max(size/2,Math.min(limit-size/2,Math.round(v)))
    const edge=Math.min(49,width*.32)
    const x=options.x!=null?Number(options.x):clamp(drawer||drop?width/2:opening==='left'?width-edge:edge,w,width)
    const y=options.y!=null?Number(options.y):clamp(drawer?height/2:drop?45:Math.min(height*.7,Math.max(height*.3,settings.height-face.y-1030)),h,height)
    const visible=kind!=='none' && kind!=='push'
    const fits=!visible || ([options.x,options.y,kind==='knob'?null:options.length].every(v=>v==null||Number.isInteger(Number(v))) && length>0 && x>=w/2 && x+w/2<=width && y>=h/2 && y+h/2<=height)
    return {opening,kind,vertical,length,x,y,w,h,visible,fits,finish:options.finish??settings.handle}
}

// Sketch only. Index a partition by its centre so fittings on both sides
// share the same exclusion zones. Coordinates here run down from the roof.
function planHinges(units,t,ends) {
    const zones=new Map()
    const support=(unit,left)=>{
        const x=left?unit.x-t/2:unit.x+unit.width+t/2
        if(!zones.has(x)) zones.set(x,[])
        return zones.get(x)
    }
    for(const unit of units) {
        const obstacles=unit.positions.map(y=>[y-30,y+t+30])
        for(const b of unit.barriers??[]) obstacles.push([b.top-30,b.bottom+30])
        if(!unit.barriers) obstacles.push([unit.top-30,unit.top+t+30])
        for(const left of [true,false]) support(unit,left).push(...obstacles)
    }
    for(const end of Object.values(ends)) {
        if(end.inner) continue
        const x=end.left?t/2:end.x-t/2
        const taken=zones.get(x)
        if(taken) for(const b of end.boards) taken.push([b.y-30,b.y+t+30])
    }
    for(const unit of units) for(const door of unit.doors) {
        if(!door.hinges || door.mountError) continue
        const taken=support(unit,door.hingeLeft)
        const {height,y,hinges}=door
        const margin=Math.min(100,Math.round(height/4))
        const offsets=[]
        // Prefer even spacing, with one hinge in each band of the leaf.
        for(let i=0;i<hinges;i++) {
            const target=y+margin+Math.round((height-2*margin)*i/(hinges-1))
            const low=y+Math.max(50,Math.ceil(height*i/hinges))
            const high=y+Math.min(height-50,Math.floor(height*(i+1)/hinges))
            let ranges=low<=high?[[low,high]]:[]
            for(const [a,b] of taken) {
                ranges=ranges.flatMap(([l,r])=>[[l,Math.min(r,a)],[Math.max(l,b),r]]).filter(([l,r])=>l<=r)
            }
            if(!ranges.length) break
            const best=ranges.map(([l,r])=>Math.max(l,Math.min(r,target)))
                .sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]
            offsets.push(best-y)
            taken.push([best-70,best+70])
        }
        door.hingeOffsets=offsets.length===hinges?offsets:[]
    }
}

export function buildModel(settings, editedShelf = {}) {
    const {width:w, height:h, depth, thickness:t, sections} = settings
    const bounds=cabinetBounds(settings)
    const {fit,ceiling:headroom}=bounds
    if([...Object.values(fit.clearance),...Object.values(fit.filler)].some(v=>!Number.isSafeInteger(v)||v<0||v>10000)) {
        throw new RangeError('Зазоры и доборы задаются целыми миллиметрами от 0 до 10 000.')
    }
    if(fit.active && (bounds.width<(sections.length-1)*t+10*sections.length || bounds.height<10)) {
        throw new RangeError('Зазоры и доборы занимают слишком много места. Уменьшите отступы или увеличьте нишу.')
    }
    const sliding=settings.kind==='sliding'?slidingLayout(settings,bounds):null
    const d=sliding?.usable??depth
    const n = sections.length
    const {plinth,gaps}=bounds
    if(Object.values(gaps).some(v=>!Number.isInteger(v)||v<1||v>=t)) {
        throw new RangeError('Краевые зазоры фасадов — от 1 до '+(t-1)+' мм. Для автоматического расчёта очистите поле.')
    }
    const builtIn=settings.builtIn && !sliding
    const posts=[]
    if(builtIn) {
        for(const side of ['left','right']) {
            if(bounds[side]) continue
            if(depth<200) throw new RangeError('Для передней и задней монтажных стоек нужна глубина от 200 мм. Увеличьте глубину или верните боковины.')
            posts.push({side,x:side==='left'?fit.left:w-fit.right-t,depth:100})
        }
    }
    const inset=Number(settings.inset??Math.min(35,depth-t))
    if(!Number.isInteger(plinth)||plinth<0||bounds.height<=0) throw new RangeError('Проверьте высоту цоколя.')
    if(plinth && (!Number.isInteger(inset)||inset<0||inset>depth-t)) throw new RangeError('Утопление цоколя от переднего края корпуса — 0–'+(depth-t)+' мм.')
    const bottom = h - bounds.floor
    const frontTop=fit.top+gaps.top,frontBottom=h-fit.bottom-plinth-gaps.bottom
    if(builtIn && frontBottom<=frontTop) throw new RangeError('После вычета зазоров и доборов нет места для фасада.')
    const lowers=[],owners=Array(n).fill(null)
    sections.forEach(({lower},start)=>{
        if(!lower) return
        const {span,level,type,count}=lower
        const last=start+span-1
        if(!Number.isInteger(span)||span<2||last>=n||owners[start]) throw new RangeError('Для общего низа выберите свободные соседние секции.')
        const clear=level-t/2-bounds.floor
        const drawers=type==='drawers'
        if(!['open','doors','drawers'].includes(type)||!Number.isInteger(count)||count<(drawers?1:0)||count>(drawers?12:8)) throw new RangeError('Проверьте наполнение общего низа.')
        if(!Number.isInteger(level)||level>h-headroom-t/2-10||clear<Math.max(10,drawers?count*60:count*(t+1)+1)) throw new RangeError('Секция '+(start+1)+'. Проверьте высоту и количество элементов общего низа.')
        const group={start,last,level,type,count,clear,top:h-level-t/2,doors:[],positions:[],drawers:[]}
        lowers.push(group)
        owners.fill(group,start,last+1)
    })
    const uppers=[],upperOwners=Array(n).fill(null)
    sections.forEach(({upper},start)=>{
        if(!upper) return
        const {span,level:clear,type,count}=upper
        const last=start+span-1
        if(!Number.isInteger(span)||span<2||last>=n||upperOwners[start]) throw new RangeError('Для антресоли выберите свободные соседние секции.')
        if(!['open','doors'].includes(type)||!Number.isInteger(count)||count<0||count>8||
            !Number.isInteger(clear)||clear<Math.max(10,count*(t+1)+1)) {
            throw new RangeError('Секция '+(start+1)+'. Проверьте чистую высоту антресоли и количество полок.')
        }
        const top=headroom+clear
        const group={start,last,clear,type,count,top,level:h-top-t/2,doors:[],positions:[],drawers:[],upper:true}
        uppers.push(group)
        upperOwners.fill(group,start,last+1)
    })
    const shared=[...lowers,...uppers]
    const widths = openingWidths(settings,bounds)
    const parts = []
    function add(name, length, width, count, edge, material = 'body', decor = material==='body'?settings.interior:null) {
        if (!count) return
        const part = parts.find(p => p.name === name && p.length === length && p.width === width && p.material===material && p.decor===(decor||null))
        if (part) part.count += count
        else parts.push({name, length, width, count, edge, material,decor:decor||null})
    }
    const trimNames={left:'левый',right:'правый',top:'верхний',bottom:'нижний'}
    for(const {side,length,size} of fit.strips) {
        parts.push({name:'Добор '+trimNames[side],length,width:size,count:1,edge:2*(length+size),material:'front',decor:fit.board,trim:true})
    }
    if(settings.leftBoard || settings.rightBoard || !bounds.left || !bounds.right) {
        if(bounds.left) add('Боковина левая',fit.height,depth,1,fit.height,'body',settings.leftBoard||null)
        if(bounds.right) add('Боковина правая',fit.height,depth,1,fit.height,'body',settings.rightBoard||null)
    } else add('Боковина',fit.height,depth,2,fit.height,'body',null)
    for(const post of posts) add('Монтажная стойка · '+(post.side==='left'?'слева':'справа'),fit.height,post.depth,2,fit.height,'body',null)
    if(bounds.top && bounds.bottom) add('Крышка и дно',bounds.width,depth,2,bounds.width,'body',null)
    else if(bounds.top || bounds.bottom) add(bounds.top?'Крышка':'Дно',bounds.width,depth,1,bounds.width,'body',null)
    for(let i=1;i<n;i++) {
        const head=upperOwners[i] && upperOwners[i]===upperOwners[i-1]?upperOwners[i].top+t:headroom
        const length=(owners[i] && owners[i]===owners[i-1]?owners[i].top:bottom)-head
        add('Перегородка',length,d,1,length)
    }
    if(plinth) add('Цоколь',bounds.width,plinth,1,bounds.width,'body',settings.plinthBoard||null)
    if(bounds.back) add('Задняя стенка',fit.height-plinth,fit.width,1,0,'back')

    let x = bounds.start, doorX = fit.left+gaps.left
    const bays = sections.map((input,i) => {
        const section = sectionDefaults(input)
        const upper=upperOwners[i]
        const ceiling=upper?upper.top+t:headroom
        const lower=owners[i]
        const floor=lower?lower.level+t/2:bounds.floor
        const hasBase=!!(lower||bounds.bottom)
        const bottom=h-floor
        if(upper && bottom-ceiling<10) throw new RangeError('Секция '+(i+1)+'. Уменьшите высоту антресоли или общего низа.')
        const frontEnd=lower?h-lower.level-1:frontBottom
        const {shelves,rail,drawers} = section
        const width = widths[i]
        // The meeting line of neighbouring fronts follows the divider centre.
        const right = i===n-1 ? w-fit.right-gaps.right : x+width+t/2-1
        const doorWidth = right-doorX
        const blocks=(drawers?[section,...section.extraBlocks]:[]).map((group,id)=>{
            const fronts=drawerHeights(group)
            if(!group.drawers || fronts.length!==group.drawers || fronts.some(n=>!Number.isInteger(n)||n<56)) throw new RangeError('Секция '+(i+1)+'. Блок '+(id+1)+'. Высота фасада — целое число от 56 мм.')
            const span=drawerSpan(group)
            const base=group.drawerBase??floor
            // A block on the room floor needs a base even without a cabinet bottom.
            const raised=base>floor || !hasBase
            const top=h-base-span-t-(raised?t:0)
            if(!Number.isInteger(base)||base<floor||top<ceiling) throw new RangeError('Секция '+(i+1)+'. Блок '+(id+1)+'. Проверьте высоту и положение ящиков.')
            // External fronts on the floor line up with the adjacent doors.
            // Keep the 2 mm reveal independent of the block's own base.
            const aligned=!group.innerDrawers && (builtIn?base===floor:!raised)
            const frontStart=aligned?frontEnd+2-span:top+t
            return {id,inner:group.innerDrawers,fronts,span,base,raised,top,bottom:h-base,frontStart}
        }).sort((a,b)=>a.top-b.top)
        for(let j=1;j<blocks.length;j++) {
            const a=blocks[j-1],b=blocks[j]
            if(a.bottom>b.top) throw new RangeError('Секция '+(i+1)+'. Блоки '+(a.id+1)+' и '+(b.id+1)+' пересекаются. Измените высоту от пола.')
        }
        const span=blocks[0]?.span??0
        const innerDrawers=blocks.some(g=>g.inner)
        const doors=[]
        let cursor=upper?upper.top+t/2+1:frontTop
        function addDoor(end) {
            if(!sliding && end>cursor) doors.push({y:cursor,height:end-cursor})
        }
        for(const group of blocks) {
            if(group.inner) continue
            addDoor(group.frontStart-(!builtIn && !group.raised?2:0))
            cursor=group.base>floor?group.bottom-t:frontEnd
        }
        addDoor(frontEnd)
        for(const level of section.doorSplits) {
            const y=h-level
            if(!Number.isInteger(level) || !splitRanges(doors,blocks,1).some(([a,b])=>y>=a && y<=b)) {
                throw new RangeError('Секция '+(i+1)+'. Укажите высоту разделения внутри дверцы. Линия не должна проходить через блок ящиков или другой стык.')
            }
            const j=doors.findIndex(d=>d.y<y && y<d.y+d.height)
            const d=doors[j]
            doors.splice(j,1,{y:d.y,height:y-1-d.y},{y:y+1,height:d.y+d.height-y-1})
        }
        if(section.paired) {
            const left=Math.floor((doorWidth-2)/2)
            if(left<1) throw new RangeError('Для двух дверей требуется более широкая секция.')
            const rows=doors.splice(0)
            for(const row of rows) doors.push(
                {...row,doorX,doorWidth:left,hingeLeft:true},
                {...row,doorX:doorX+left+2,doorWidth:doorWidth-left-2,hingeLeft:false})
        }
        doors.forEach((d,j)=>{
            d.doorWidth??=doorWidth
            d.doorX??=doorX
            d.hingeLeft??=i<n/2
            d.id='s'+i+'d'+j
            d.key='door'+i+'-'+j
            const glass=j===0?section.mirror:section.extraMirrors[j-1]
            d.mirror=mirrorForDoor(glass,d.doorWidth,d.height)
        })
        const {height:doorHeight,mirror}=doors[0]??{}
        // A joint fixes the centre plane of a full-depth shelf. Keep these out
        // of shelfHeights so editing loose shelves cannot detach a joint.
        const dividers=section.doorSplits.map(level=>({
            divider:true,level,top:h-level-t/2,bottom:h-level+t/2
        })).sort((a,b)=>a.top-b.top)
        const barriers=[...blocks,...dividers].sort((a,b)=>a.top-b.top)
        if(barriers.some((g,j)=>g.top<ceiling || g.bottom>bottom || (j && g.top<barriers[j-1].bottom))) {
            throw new RangeError('Секция '+(i+1)+'. Полка стыка пересекает корпус, ящики или другую полку стыка. Измените высоту стыка.')
        }
        const end=barriers[0]?.top??bottom
        const block=blocks[0]?.raised?blocks[0]:null
        const {positions,rodY} = interior(section,ceiling,end,h,t,i,editedShelf.section===i ? editedShelf.index : undefined,barriers,bottom)
        const heights = positions.map(y=>h-y)
        const above=y=>Math.max(ceiling,...barriers.filter(b=>b.bottom<=y).map(b=>b.bottom),...positions.filter(p=>p+t<=y).map(p=>p+t))
        const below=y=>Math.min(bottom,...barriers.filter(b=>b.top>=y).map(b=>b.top),...positions.filter(p=>p>=y))
        const gapStarts=positions.map(above)
        gapStarts.push(positions.length?positions.at(-1)+t:ceiling)
        const lastEnd=below(gapStarts.at(-1))
        const shelfGaps = [...positions,lastEnd].map((y,j)=>y-gapStarts[j])
        for(const group of blocks) {
            group.above=group.top-above(group.top)
            group.below=below(group.bottom)-group.bottom
        }
        const bay = {x, width, lower, upper, ceiling, doorWidth, doors, dividers, barriers, thickness:t, fixedRod:section.railHeight!=null, fixedShelves:section.shelfHeights!=null, doorSplits:section.doorSplits, doorHeight, doorX, positions, rodY, end,
            heights, gaps:shelfGaps, gapStarts, mirror, innerDrawers, block, blocks, floor:bottom, hasBase, span,
            rodLength:rail ? width-6 : 0, drawers:[], hingeLeft:i<n/2}
        add('Полка на стыке фасадов',width,d,dividers.length,width)
        add('Полка',width-2,d-20,shelves,width-2)
        for(const group of blocks) {
            const {span,fronts,top:end,inner:innerDrawers}=group
            const doorKeys=innerDrawers?doors.filter(d=>d.y<=end+t && d.y+d.height>=end+t+span).map(d=>d.key):[]
            const doorKey=doorKeys[0]??null
            const drawers=fronts.length
            group.first=bay.drawers.length
            // Side spacers leave room for the open door. Recess the pull behind the closed leaf.
            const spacer = innerDrawers ? t : 0
            const recess = innerDrawers ? 40 : 0
            const frontWidth = innerDrawers ? width-2*spacer-4 : doorWidth
            const boxWidth = width-2*spacer-26
            const length = Math.min(600, Math.floor((d-20-recess-spacer)/50)*50)
            if (boxWidth<=2*t || length<=2*t) {
                throw new RangeError('Секция '+(i+1)+'. Для ящиков нужен проём шире '+(26+2*t+2*spacer)+' мм и глубина от '+(70+recess+spacer)+' мм.')
            }
            add('Полка над ящиками',width,d,1,width)
            if(group.raised) add('Полка под ящиками',width,d,1,width)
            if(innerDrawers) add('Проставка под направляющие',span,length,2,span)
            add('Дно ящика',length,boxWidth,drawers,0,'back')
            let y=group.frontStart
            for (let j=0;j<drawers;j++) {
                const height = fronts[j]
                const boxHeight = height+(j===drawers-1?4:2)-40
                add('Боковина ящика',length,boxHeight,2,length)
                add('Стенка ящика',boxWidth-2*t,boxHeight,2,boxWidth-2*t)
                bay.drawers.push({id:'s'+i+'b'+group.id+'r'+j,inner:innerDrawers,doorKey,doorKeys,y:y+2,height,boxY:y+7,boxWidth,boxHeight,length,frontWidth,
                    frontX:innerDrawers?x+spacer+2:doorX,frontZ:innerDrawers?recess:-t-2})
                y+=height+2
            }
        }
        if(sliding) bay.access=sectionAccess(sliding,bay,bounds.start)
        x += width+t
        doorX = right+2
        return bay
    })
    for(const [j,g] of shared.entries()) {
        const first=bays[g.start],last=bays[g.last]
        const width=last.x+last.width-first.x
        const frontWidth=last.doorX+last.doorWidth-first.doorX
        const y=g.upper?frontTop:h-g.level+1
        const height=g.upper?h-g.level-y-1:frontBottom-y
        Object.assign(g,{x:first.x,width,doorX:first.doorX,doorWidth:frontWidth})
        add(g.upper?'Дно антресоли':'Общая горизонтальная перегородка',width,d,1,width)
        if(g.type!=='drawers') {
            for(let k=1;k<=g.count;k++) g.positions.push((g.upper?headroom-t:g.top)+Math.round((g.clear+t)*k/(g.count+1)))
            add(g.upper?'Полка антресоли':'Полка общего отделения',width-2,d-20,g.count,width-2)
            if(g.type==='doors') {
                const config=sections[g.start][g.upper?'upper':'lower']
                const fronts=bays.slice(g.start,g.last+1).map(b=>b.doorWidth)
                const widths=sharedDoorWidths(fronts,config.doorCount)
                let doorX=first.doorX
                for(const [k,a] of widths.entries()) {
                    if(a<1) throw new RangeError('Уменьшите число дверей общего отделения или увеличьте ширину секций.')
                    const mirror=mirrorForDoor(config.mirrors?.[k],a,height)
                    g.doors.push({id:(g.upper?'u':'l')+g.start+'d'+k,mirror,key:'door'+(n+j)+'-'+k,y,height,doorX,doorWidth:a,hingeLeft:k<widths.length/2})
                    doorX+=a+2
                }
            }
            continue
        }
        const length=Math.min(600,Math.floor((d-20)/50)*50),boxWidth=width-26
        if(length<=2*t || boxWidth<=2*t) throw new RangeError('Для общих ящиков не хватает ширины или глубины.')
        add('Дно ящика',length,boxWidth,g.count,0,'back')
        for(let k=0;k<g.count;k++) {
            const offset=Math.round((height+2)*k/g.count)
            const a=divide(height+2,g.count,k)-2
            const boxHeight=divide(g.clear,g.count,k)-40
            g.drawers.push({id:'l'+g.start+'r'+k,inner:false,frontX:first.doorX,frontZ:-t-2,frontWidth,y:y+offset,height:a,
                boxY:g.top+t+Math.round(g.clear*k/g.count)+7,boxWidth,boxHeight,length})
            add('Боковина ящика',length,boxHeight,2,length)
            add('Стенка ящика',boxWidth-2*t,boxHeight,2,boxWidth-2*t)
        }
    }
    const units=[...bays,...shared]
    // Runners and rod sockets need a mounting plane between the two uprights.
    for(const post of posts) {
        const ranges=[]
        for(const unit of units) {
            if(post.side==='left'?unit.x!==bounds.start:unit.x+unit.width!==w-bounds.end) continue
            for(const block of unit.blocks??[]) ranges.push([block.top,block.bottom])
            if(!unit.blocks && unit.drawers.length) ranges.push([unit.top,bottom])
            if(unit.rodY) ranges.push([Math.max(fit.top,unit.rodY-50),Math.min(h-fit.bottom,unit.rodY+50)])
        }
        post.inserts=[]
        const width=depth-2*post.depth
        if(!width) continue
        for(const [top,end] of ranges.sort((a,b)=>a[0]-b[0])) {
            const last=post.inserts.at(-1)
            if(last && last.end>=top) last.end=Math.max(last.end,end)
            else post.inserts.push({top,end})
        }
        for(const {top,end} of post.inserts) add('Вставка между стойками под фурнитуру',end-top,width,1,0,'body',null)
    }
    const leaves=units.flatMap(b=>b.doors)
    const faces=[]
    for(const [i,unit] of units.entries()) {
        const shared=i>=n
        const title=shared?(unit.upper?'Антресоль ':'Общий низ ')+(unit.start+1)+'–'+(unit.last+1):'Секция '+(i+1)
        for(const [drawer,rows] of [[false,unit.doors],[true,unit.drawers]]) {
            rows.forEach((f,j)=>{
                const opts=settings.faces?.[f.id]??{}
                f.motionKey=drawer?'box'+i+'-'+j:f.key
                f.label=title+' · '+(drawer?(f.inner?'внутр. ящик ':'ящик '):'дверь ')+(j+1)
                f.layout=faceLayout(f,opts,settings)
                f.hingeLeft=f.layout.opening!=='right'
                if(!drawer && builtIn) {
                    const left=f.doorX===unit.doorX
                    const right=f.doorX+f.doorWidth===unit.doorX+unit.doorWidth
                    const down=!!bounds.bottom || f.y+f.height<frontBottom
                    f.support={left,right,down}
                    const direction=f.layout.opening
                    if(!f.support[direction]) {
                        f.mountError=direction==='down'?'Нет дна под откидным фасадом. Верните дно или смените открывание.'
                            :!left && !right?'У средней двери нет стойки. Оставьте две двери или выберите откидную при наличии опоры снизу.'
                            :'На стыке створок нет стойки. Выберите петли с внешнего края пары.'
                    } else if(direction==='down') {
                        f.mount=f.y+f.height===frontBottom?'На дно':'На горизонтальную перегородку'
                    } else {
                        const outer=direction==='left'?unit.x===bounds.start:unit.x+unit.width===w-bounds.end
                        f.halfOverlay=!outer
                        f.overlay=outer?t-gaps[direction]:t/2-1
                        f.wallHinge=outer && !bounds[direction]
                        f.mount=outer?(bounds[direction]?'Боковина':'Передняя стойка')+' · накладные':'Перегородка · полунакладные'
                    }
                }
                f.decor=opts.board||(f.inner?settings.interior||settings.body:settings.front)
                const width=f.frontWidth??f.doorWidth
                const name=drawer?(f.inner?'Фасад внутреннего ящика':shared?'Фасад общего ящика':'Фасад ящика')
                    :unit.upper && shared?'Фасад антресоли':shared?'Фасад общего отделения':'Фасад'
                add(name,f.height,width,1,2*(width+f.height),f.inner?'body':'front',opts.board||(f.inner?settings.interior:null))
                faces.push(f)
            })
        }
    }
    const drops=leaves.filter(f=>f.layout.opening==='down').length
    let hinges=0,halfOverlay=0
    for(const leaf of leaves) {
        if(leaf.layout.opening==='down') continue
        leaf.hinges=leaf.height>2000?5:leaf.height>1500?4:leaf.height>900?3:2
        hinges+=leaf.hinges
        if(leaf.halfOverlay) halfOverlay+=leaf.hinges
    }
    const shelves = units.reduce((total,b) => total+b.positions.length,0)
    const rods = bays.filter(b=>b.rodY)
    const slides = units.reduce((total,b)=>total+b.drawers.length,0)
    const fixedPanels = bays.reduce((n,b)=>n+b.barriers.length,0)
    const hardware = {hinges, handles:faces.filter(f=>f.layout.visible).length,push:faces.filter(f=>f.layout.kind==='push').length,drops, pin:shelves*4, socket:rods.length*2,slides,
        rail:rods.reduce((total,b)=>total+b.rodLength,0)/1000, screw:8+4*(n-1)+(plinth?4:0)+(fixedPanels+shared.length)*4+slides*8}
    if(settings.builtIn) {
        // Two fixings per end. At the niche replace board joints and shelf pins
        // with angle brackets. Shared compartments can terminate a partition.
        const ends=unit=>Number(unit.x===fit.left)+Number(unit.x+unit.width===w-fit.right)
        const outerEnds=Number(bounds.start===fit.left)+Number(bounds.end===fit.right)
        if(builtIn) hardware.halfOverlay=halfOverlay
        const horizontal=Number(!!bounds.top)+Number(!!bounds.bottom)+Number(!!plinth)
        const loose=units.reduce((sum,b)=>sum+b.positions.length*ends(b),0)
        let wallEnds=horizontal*outerEnds
        let joints=horizontal*(2-outerEnds)
        for(let i=1;i<n;i++) {
            for(const [groups,panel] of [[upperOwners,bounds.top],[owners,bounds.bottom]]) {
                if(panel || (groups[i] && groups[i]===groups[i-1])) joints++
                else wallEnds++
            }
        }
        for(const unit of units) {
            const fixed=unit.blocks?unit.blocks.reduce((sum,b)=>sum+(b.raised?2:1),0)+unit.dividers.length:1
            wallEnds+=fixed*ends(unit)
            joints+=fixed*(2-ends(unit))
        }
        hardware.screw=joints*2+slides*8
        hardware.pin-=loose*2
        hardware.angle=(wallEnds+loose)*2
    }
    const model={w,h,d:depth,t,bounds,posts,sliding,plinth,inset,faces,bottom,bays,lowers,uppers,shared,units,parts,hardware,builtIn:!!settings.builtIn}
    attachEnds(model,settings)
    if(builtIn||(!sliding&&settings.ends)) planHinges(units,t,model.ends)
    model.lighting=planLighting(model,settings.lighting)
    return model
}

export function estimate(model, settings, catalog) {
    const {boards,items,handles,hinges} = catalog
    const lines = []
    function line(item, quantity, unit, label, factor=1) {
        if (!quantity) return
        const price = Math.round(item.price * factor)
        lines.push({name:label || item.name, quantity, unit:unit || item.unit, price, sum:Math.round(price*quantity)})
    }
    const areas = {body:0,front:0,back:0}
    const extras=new Map()
    let edge = 0,trimArea=0
    for (const p of model.parts) {
        const area=p.length*p.width*p.count/1e6
        if(p.trim) trimArea+=area
        else if(p.decor && p.decor!==settings[p.material]) extras.set(p.decor,(extras.get(p.decor)??0)+area)
        else areas[p.material]+=area
        edge += p.edge*p.count
    }
    for (const key of ['body','front']) {
        const board = boards[settings[key]]
        line(board,areas[key],'м²',(key==='body'?'Корпус · ':'Фасады · ')+board.name,settings.thickness===18?1.12:1)
    }
    for(const [key,area] of extras) line(boards[key],area,'м²','Детали · '+boards[key].name,settings.thickness===18?1.12:1)
    if(trimArea) {
        const decor=boards[model.bounds.fit.board]
        line(decor,trimArea,'м²','Доборы · '+decor.name,settings.thickness===18?1.12:1)
    }
    line(items.back,areas.back)
    line(items.edge,edge/1000)
    const hardwareStart=lines.length
    if(model.sliding) slidingEstimate(model.sliding,settings,catalog,line)
    const mirrorArea = model.units.flatMap(b=>b.doors).reduce((sum,{mirror})=>sum+(mirror?.fits ? mirror.width*mirror.height : 0),0)
    line(items.mirror,mirrorArea/1e6)
    const {hardware} = model
    const hinge=hinges[settings.hinge]
    if(hardware.halfOverlay!=null && hinge) {
        line(hinge,hardware.hinges-hardware.halfOverlay,'шт.',hinge.name+' · накладная')
        line(hinge,hardware.halfOverlay,'шт.',hinge.name+' · полунакладная')
    } else line(hinge,hardware.hinges,'шт.')
    const pulls=new Map()
    for(const {layout:p} of model.faces) if(p.visible) {
        const key=p.kind+'-'+p.finish+'-'+p.length
        if(!pulls.has(key)) pulls.set(key,{p,count:0})
        pulls.get(key).count++
    }
    for(const {p,count} of pulls.values()) {
        const item=handles[p.finish]
        const name={bar:'Скоба',profile:'Рейлинг',knob:'Кнопка'}[p.kind]
        line(item,count,'шт.',name+' '+p.length+' мм · '+(item.name??'').split(' · ').at(-1),p.kind==='knob'?.6:p.kind==='profile'?1.25:1)
    }
    line(items.push,hardware.push)
    line(items.drop,hardware.drops)
    for (const key of ['rail','socket','pin','screw','angle','bracket','hidden','backScrew']) line(items[key],hardware[key])
    const slidesByLength=new Map()
    for (const bay of model.units) for(const {length} of bay.drawers) {
        slidesByLength.set(length,(slidesByLength.get(length)??0)+1)
    }
    for(const [length,count] of slidesByLength) line(items.slides,count,'пар',items.slides.name+' '+length+' мм')
    for(const [key,qty] of Object.entries(model.lighting?.items??{})) line(items[key],qty)
    const cost = lines.reduce((sum,row)=>sum+row.sum,0)
    return {lines,hardwareStart,cost,total:Math.round(cost*(1+settings.markup/100))}
}
