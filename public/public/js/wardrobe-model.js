export const defaults = {
    width: 1500, height: 2100, depth: 560, thickness: 16,
    sections: [{shelves: 3, rail: false, drawers: 2}, {shelves: 2, rail: true}, {shelves: 3, rail: false}],
    body: 'oak', front: 'cashmere', hinge: 'soft', handle: 'black', markup: 40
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

export function openingWidths({width, thickness, sections}) {
    const fixed = sections.reduce((sum,b) => sum + (b.width ?? 0), 0)
    const free = sections.filter(b => b.width == null).length
    const available = width - (sections.length + 1) * thickness - fixed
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

// Keep the neighbours fixed. A block on the cabinet floor shares its bottom
// panel, whereas a raised block needs its own panel of thickness t.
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
    if(min===floor && max+t>=floor) ranges.push([floor,floor])
    if(max>=Math.max(min,floor+1)) ranges.push([Math.max(min,floor+1),max])
    const gap=(base,side)=>side==='below'?base-lower:upper-base-group.span-(base===floor?t:2*t)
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

export function buildModel(settings, editedShelf = {}) {
    const {width:w, height:h, depth:d, thickness:t, sections} = settings
    const n = sections.length
    const plinth = 80
    const bottom = h - plinth - t
    const lowers=[],owners=Array(n).fill(null)
    sections.forEach(({lower},start)=>{
        if(!lower) return
        const {span,level,type,count}=lower
        const last=start+span-1
        if(!Number.isInteger(span)||span<2||last>=n||owners[start]) throw new RangeError('Для общего низа выберите свободные соседние секции.')
        const clear=level-t/2-plinth-t
        const drawers=type==='drawers'
        if(!['open','doors','drawers'].includes(type)||!Number.isInteger(count)||count<(drawers?1:0)||count>(drawers?12:8)) throw new RangeError('Проверьте наполнение общего низа.')
        if(!Number.isInteger(level)||level>h-t*1.5-10||clear<Math.max(10,drawers?count*60:count*(t+1)+1)) throw new RangeError('Секция '+(start+1)+'. Проверьте высоту и количество элементов общего низа.')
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
        const top=t+clear
        const group={start,last,clear,type,count,top,level:h-top-t/2,doors:[],positions:[],drawers:[],upper:true}
        uppers.push(group)
        upperOwners.fill(group,start,last+1)
    })
    const shared=[...lowers,...uppers]
    const widths = openingWidths(settings)
    const parts = []
    function add(name, length, width, count, edge, material = 'body') {
        if (!count) return
        const part = parts.find(p => p.name === name && p.length === length && p.width === width)
        if (part) part.count += count
        else parts.push({name, length, width, count, edge, material})
    }
    add('Боковина',h,d,2,h)
    add('Крышка и дно',w-2*t,d,2,w-2*t)
    for(let i=1;i<n;i++) {
        const head=upperOwners[i] && upperOwners[i]===upperOwners[i-1]?upperOwners[i].top+t:t
        const length=(owners[i] && owners[i]===owners[i-1]?owners[i].top:bottom)-head
        add('Перегородка',length,d,1,length)
    }
    add('Цоколь',w-2*t,plinth,1,w-2*t)
    add('Задняя стенка',h-plinth,w,1,0,'back')

    let x = t, doorX = 2
    const bays = sections.map((input,i) => {
        const section = sectionDefaults(input)
        const upper=upperOwners[i]
        const ceiling=upper?upper.top+t:t
        const lower=owners[i]
        const floor=lower?lower.level+t/2:plinth+t
        const bottom=h-floor
        if(upper && bottom-ceiling<10) throw new RangeError('Секция '+(i+1)+'. Уменьшите высоту антресоли или общего низа.')
        const frontEnd=lower?h-lower.level-1:h-plinth-2
        const {shelves,rail,drawers} = section
        const width = widths[i]
        // The meeting line of neighbouring fronts follows the divider centre.
        const right = i===n-1 ? w-2 : x+width+t/2-1
        const doorWidth = right-doorX
        const blocks=(drawers?[section,...section.extraBlocks]:[]).map((group,id)=>{
            const fronts=drawerHeights(group)
            if(!group.drawers || fronts.length!==group.drawers || fronts.some(n=>!Number.isInteger(n)||n<56)) throw new RangeError('Секция '+(i+1)+'. Блок '+(id+1)+'. Высота фасада — целое число от 56 мм.')
            const span=drawerSpan(group)
            const base=group.drawerBase??floor
            const raised=base>floor
            const top=h-base-span-t-(raised?t:0)
            if(!Number.isInteger(base)||base<floor||top<ceiling) throw new RangeError('Секция '+(i+1)+'. Блок '+(id+1)+'. Проверьте высоту и положение ящиков.')
            return {id,inner:group.innerDrawers,fronts,span,base,raised,top,bottom:h-base}
        }).sort((a,b)=>a.top-b.top)
        for(let j=1;j<blocks.length;j++) {
            const a=blocks[j-1],b=blocks[j]
            if(a.bottom>b.top) throw new RangeError('Секция '+(i+1)+'. Блоки '+(a.id+1)+' и '+(b.id+1)+' пересекаются. Измените высоту от пола.')
        }
        const span=blocks[0]?.span??0
        const innerDrawers=blocks.some(g=>g.inner)
        const doors=[]
        let cursor=upper?upper.top+t/2+1:2
        function addDoor(end) {
            if(end>cursor) doors.push({y:cursor,height:end-cursor})
        }
        for(const group of blocks) {
            if(group.inner) continue
            addDoor(group.raised?group.top+t:frontEnd-group.span)
            cursor=group.raised?group.bottom-t:frontEnd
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
        doors.forEach((d,j)=>{
            d.key='door'+i+'-'+j
            const glass=j===0?section.mirror:section.extraMirrors[j-1]
            d.mirror=mirrorForDoor(glass,doorWidth,d.height)
            add('Фасад',d.height,doorWidth,1,2*(doorWidth+d.height),'front')
        })
        const {height:doorHeight,mirror}=doors[0]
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
        const gaps = [...positions,lastEnd].map((y,j)=>y-gapStarts[j])
        for(const group of blocks) {
            group.above=group.top-above(group.top)
            group.below=below(group.bottom)-group.bottom
        }
        const bay = {x, width, lower, upper, ceiling, doorWidth, doors, dividers, barriers, thickness:t, fixedRod:section.railHeight!=null, fixedShelves:section.shelfHeights!=null, doorSplits:section.doorSplits, doorHeight, doorX, positions, rodY, end,
            heights, gaps, gapStarts, mirror, innerDrawers, block, blocks, floor:bottom, span,
            rodLength:rail ? width-6 : 0, drawers:[], hingeLeft:i<n/2}
        add('Полка на стыке фасадов',width,d,dividers.length,width)
        add('Полка',width-2,d-20,shelves,width-2)
        for(const group of blocks) {
            const {span,fronts,top:end,inner:innerDrawers}=group
            const doorKey=innerDrawers?doors.find(d=>d.y<=end && d.y+d.height>=group.bottom).key:null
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
            let y=innerDrawers||group.raised?end+t:frontEnd+2-span
            for (let j=0;j<drawers;j++) {
                const height = fronts[j]
                const boxHeight = height+(j===drawers-1?4:2)-40
                add('Боковина ящика',length,boxHeight,2,length)
                add('Стенка ящика',boxWidth-2*t,boxHeight,2,boxWidth-2*t)
                bay.drawers.push({inner:innerDrawers,doorKey,y:y+2,height,boxY:y+7,boxWidth,boxHeight,length,frontWidth,
                    frontX:innerDrawers?x+spacer+2:doorX,frontZ:innerDrawers?recess:-t-2})
                add(innerDrawers?'Фасад внутреннего ящика':'Фасад ящика',height,frontWidth,1,2*(height+frontWidth),innerDrawers?'body':'front')
                y+=height+2
            }
        }
        x += width+t
        doorX = right+2
        return bay
    })
    for(const [j,g] of shared.entries()) {
        const first=bays[g.start],last=bays[g.last]
        const width=last.x+last.width-first.x
        const frontWidth=last.doorX+last.doorWidth-first.doorX
        const y=g.upper?2:h-g.level+1
        const height=g.upper?h-g.level-3:g.level-plinth-3
        Object.assign(g,{x:first.x,width,doorX:first.doorX,doorWidth:frontWidth})
        add(g.upper?'Дно антресоли':'Общая горизонтальная перегородка',width,d,1,width)
        if(g.type!=='drawers') {
            for(let k=1;k<=g.count;k++) g.positions.push((g.upper?0:g.top)+Math.round((g.clear+t)*k/(g.count+1)))
            add(g.upper?'Полка антресоли':'Полка общего отделения',width-2,d-20,g.count,width-2)
            if(g.type==='doors') {
                const config=sections[g.start][g.upper?'upper':'lower']
                const fronts=bays.slice(g.start,g.last+1).map(b=>b.doorWidth)
                const widths=sharedDoorWidths(fronts,config.doorCount)
                let doorX=first.doorX
                for(const [k,a] of widths.entries()) {
                    if(a<1) throw new RangeError('Уменьшите число дверей общего отделения или увеличьте ширину секций.')
                    const mirror=mirrorForDoor(config.mirrors?.[k],a,height)
                    g.doors.push({mirror,key:'door'+(n+j)+'-'+k,y,height,doorX,doorWidth:a,hingeLeft:k<widths.length/2})
                    add(g.upper?'Фасад антресоли':'Фасад общего отделения',height,a,1,2*(height+a),'front')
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
            g.drawers.push({inner:false,frontX:first.doorX,frontZ:-t-2,frontWidth,y:y+offset,height:a,
                boxY:g.top+t+Math.round(g.clear*k/g.count)+7,boxWidth,boxHeight,length})
            add('Фасад общего ящика',a,frontWidth,1,2*(a+frontWidth),'front')
            add('Боковина ящика',length,boxHeight,2,length)
            add('Стенка ящика',boxWidth-2*t,boxHeight,2,boxWidth-2*t)
        }
    }
    const units=[...bays,...shared]
    const leaves=units.flatMap(b=>b.doors)
    const hinges=leaves.reduce((sum,{height})=>sum+(height>2000?5:height>1500?4:height>900?3:2),0)
    const shelves = units.reduce((total,b) => total+b.positions.length,0)
    const rods = bays.filter(b=>b.rodY)
    const slides = units.reduce((total,b)=>total+b.drawers.length,0)
    const fixedPanels = bays.reduce((n,b)=>n+b.barriers.length,0)
    const hardware = {hinges, handles:leaves.length+slides, pin:shelves*4, socket:rods.length*2,slides,
        rail:rods.reduce((total,b)=>total+b.rodLength,0)/1000, screw:8+4*(n-1)+4+(fixedPanels+shared.length)*4+slides*8}
    return {w,h,d,t,plinth,bottom,bays,lowers,uppers,shared,units,parts,hardware}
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
    let edge = 0
    for (const p of model.parts) {
        areas[p.material] += p.length*p.width*p.count/1e6
        edge += p.edge*p.count
    }
    for (const key of ['body','front']) {
        const board = boards[settings[key]]
        line(board,areas[key],'м²',(key==='body'?'Корпус · ':'Фасады · ')+board.name,settings.thickness===18?1.12:1)
    }
    line(items.back,areas.back)
    line(items.edge,edge/1000)
    const mirrorArea = model.units.flatMap(b=>b.doors).reduce((sum,{mirror})=>sum+(mirror?.fits ? mirror.width*mirror.height : 0),0)
    line(items.mirror,mirrorArea/1e6)
    const {hardware} = model
    line(hinges[settings.hinge],hardware.hinges,'шт.')
    line(handles[settings.handle],hardware.handles,'шт.')
    for (const key of ['rail','socket','pin','screw']) line(items[key],hardware[key])
    const slidesByLength=new Map()
    for (const bay of model.units) for(const {length} of bay.drawers) {
        slidesByLength.set(length,(slidesByLength.get(length)??0)+1)
    }
    for(const [length,count] of slidesByLength) line(items.slides,count,'пар',items.slides.name+' '+length+' мм')
    const cost = lines.reduce((sum,row)=>sum+row.sum,0)
    return {lines,cost,total:Math.round(cost*(1+settings.markup/100))}
}
