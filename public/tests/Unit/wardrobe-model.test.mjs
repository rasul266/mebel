import test from 'node:test'
import { paint } from '../../public/js/wardrobe-view.js'
import assert from 'node:assert/strict'
import { buildModel, suggestSplit, defaults, estimate, openingWidths, sectionDefaults, setOpening, insertShelf, shelfRanges, shelfForGap, blockMovement } from '../../public/js/wardrobe-model.js'

test('two 548 mm bays fit inside a 1150 mm wardrobe', () => {
    const sections = [{ shelves: 5, rail: false }, { shelves: 2, rail: true }]
    const model = buildModel({ ...defaults, width: 1150, thickness: 18, sections })
    assert.deepEqual(model.bays.map(b => b.width), [548, 548])
    assert.equal(model.bays[1].rodLength, 542)
    assert.equal(model.hardware.pin, 28)
    assert.equal(model.hardware.socket, 2)
    const shelf = model.parts.find(p => p.name === 'Полка')
    assert.deepEqual([shelf.count, shelf.length, shelf.width], [7, 546, 540])
})

test('panel and door widths include all millimetres, even with uneven division', () => {
    for (const width of [350, 901, 1500, 2047, 2400]) {
        for (const thickness of [16, 18]) {
            for (let count = 1; count <= 4; count++) {
                const sections = Array.from({length: count}, () => ({shelves: 8, rail: true}))
                const {bays, bottom} = buildModel({...defaults, width, thickness, sections, height: 1200})
                const last = bays.at(-1)
                assert.equal(last.x + last.width + thickness, width)
                assert.equal(last.doorX + last.doorWidth + 2, width)
                assert.ok(last.positions.every((y, i, all) => y+thickness < (all[i+1] ?? bottom)))
                assert.ok(last.rodY < last.positions[1])
            }
        }
    }
})

test('test quote uses parts area, perimeters, hardware and markup', () => {
    const settings = {...defaults, width: 600, sections: [{shelves: 0, rail: false}]}
    const model = buildModel(settings)
    const item = {price: 100}
    const catalog = {
        boards: {oak: item, cashmere: item},
        items: {back:item, edge:item, screw:item},
        handles: {black:item}, hinges: {soft:item}
    }
    const {lines, cost, total} = estimate(model, settings, catalog)
    assert.equal(lines.length, 7)
    assert.equal(lines[3].quantity, (4200 + 568*3 + (2016+596)*2)/1000)
    assert.equal(cost, lines.reduce((acc,row) => acc+row.sum,0))
    assert.equal(total, Math.round(cost*1.4))
})

test('full mirrors follow actual door sizes while custom mirrors retain size and position', () => {
    const config={...defaults,sections:[
        {shelves:0,rail:false,drawers:2,mirror:{width:null,height:null}},
        {shelves:0,rail:false},
        {shelves:0,rail:false,mirror:{width:300,height:1400,left:35}}
    ]}
    for (const width of [1500,1880]) {
        const [first,second,third]=buildModel({...config,width}).bays
        assert.deepEqual(first.mirror,{width:first.doorWidth,height:1656,left:0,top:0,fits:true})
        assert.equal(second.mirror,null)
        assert.deepEqual(third.mirror,{width:300,height:1400,left:35,top:308,fits:true})
    }
    config.sections[0].drawers=3
    assert.equal(buildModel(config).bays[0].mirror.height,1476)
})

test('mirror bounds include offsets, material is priced separately from the facade', () => {
    const settings={...defaults,width:600,sections:[{rail:false,shelves:0}]}
    const item={price:100}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},
        items:{back:item,edge:item,screw:item,mirror:{name:'Зеркало',price:2400,unit:'м²'}}}
    const before=buildModel(settings)
    const cost=estimate(before,settings,catalog).cost
    const mirror={width:400,height:1500,left:196,top:516}
    settings.sections[0].mirror=mirror
    const model=buildModel(settings)
    assert.deepEqual(model.parts,before.parts)
    assert.ok(model.bays[0].mirror.fits)
    const quote=estimate(model,settings,catalog)
    assert.equal(quote.cost-cost,1440)
    assert.equal(quote.lines.find(r=>r.name==='Зеркало').quantity,.6)
    for(const override of [{left:197},{height:1501},{width:0},{top:-1},{width:4.5}]) {
        settings.sections[0].mirror={...mirror,...override}
        assert.equal(buildModel(settings).bays[0].mirror.fits,false)
    }
})

test('hidden drawers use a full door, inset fronts and shorter slides than external drawers', () => {
    const bay={rail:false,shelves:0,drawers:2,mirror:{width:null,height:null}}
    const config={...defaults,sections:[{...bay,innerDrawers:true},bay]}
    const model=buildModel(config)
    const [inside,outside]=model.bays
    assert.equal(inside.mirror.height,2016)
    assert.equal(outside.mirror.height,1656)
    assert.equal(inside.end,outside.end)
    assert.equal(inside.drawers[0].frontZ,40)
    assert.equal(inside.drawers[0].frontWidth,inside.width-36)
    assert.equal(inside.drawers[1].y+inside.drawers[1].height,model.bottom-2)
    assert.equal(model.parts.find(p=>p.name==='Фасад внутреннего ящика').material,'body')
    const item={price:100}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},
        items:{back:item,edge:item,screw:item,mirror:item,slides:{name:'Рельсы',price:100}}}
    assert.deepEqual(estimate(model,config,catalog).lines.slice(-2).map(l=>[l.name,l.quantity]),[['Рельсы 450 мм',2],['Рельсы 500 мм',2]])
    assert.throws(()=>buildModel({...config,depth:125}),RangeError)
})

test('raised unequal drawers leave usable space above and below, with exact front sizes', () => {
    const section={shelves:3,rail:false,drawers:2,drawerHeights:[150,230],innerDrawers:true,drawerBase:800}
    const build=overrides=>buildModel({...defaults,sections:[{...section,...overrides}]})
    const {bays:[auto]}=build({})
    assert.equal(auto.doorHeight,2016)
    assert.deepEqual(auto.drawers.map(r=>[r.y,r.height]),[[900,150],[1052,230]])
    assert.ok(auto.positions.some(y=>y>1300) && auto.positions.some(y=>y<882))
    const {bays:[manual]}=build({shelfHeights:[1650,600,300]})
    assert.deepEqual(manual.gaps,[434,200,284,188])
    assert.equal(manual.block.above,416)
    assert.equal(manual.block.below,200)
    assert.deepEqual(shelfForGap(manual,2100,16,1,250),{index:1,height:550})
    assert.throws(()=>shelfForGap(manual,2100,16,1,1000),RangeError)
    assert.throws(()=>build({shelfHeights:[1650,900,300]}),RangeError)
    assert.throws(()=>build({drawerBase:1800}),RangeError)
    assert.throws(()=>build({rail:true,railHeight:820}),RangeError)
    assert.doesNotThrow(()=>build({rail:true,railHeight:500}))
    const outer=build({innerDrawers:false,drawerBase:null}).bays[0]
    assert.equal(outer.doorHeight,2016-386)
    assert.equal(outer.block,null)
})

test('multiple drawer groups share one door and leave room for shelves between them', () => {
    const upper={drawers:2,pitch:180,drawerBase:1100,drawerHeights:[150,230]}
    const section={shelves:4,rail:false,innerDrawers:true,drawers:2,extraBlocks:[upper]}
    const build=change=>buildModel({...defaults,sections:[{...section,...change}]})
    const model=build({})
    const bay=model.bays[0]
    assert.equal(bay.doorHeight,2016)
    assert.equal(model.hardware.slides,4)
    assert.deepEqual(bay.drawers.map(d=>d.height),[150,230,178,176])
    assert.deepEqual(bay.blocks.map(b=>[b.base,b.first]),[[1100,0],[96,2]])
    assert.equal(bay.heights.filter(h=>h>472 && h<=1100).length,2)
    assert.equal(model.parts.find(p=>p.name==='Полка над ящиками').count,2)
    const manual=build({shelfHeights:[1900,1700,950,650]}).bays[0]
    assert.deepEqual(manual.gaps,[184,184,150,284,162])
    assert.throws(()=>build({extraBlocks:[{...upper,drawerBase:440}]}),RangeError)
    assert.throws(()=>build({shelfHeights:[1900,1700,1300,650]}),RangeError)
    assert.throws(()=>build({rail:true,railHeight:280}),RangeError)
    assert.doesNotThrow(()=>build({rail:true,railHeight:800}))
    assert.equal(build({extraBlocks:[upper,{drawers:1,pitch:120,drawerBase:760}]}).bays[0].drawers.length,5)
})

test('block dragging and clear gaps keep adjacent shelves and the second block stationary', () => {
    for (const thickness of [16,18]) {
        const build=drawerBase=>buildModel({...defaults,thickness,sections:[{
            shelves:2,shelfHeights:[1900,700],rail:false,innerDrawers:true,drawers:2,
            extraBlocks:[{drawers:2,drawerBase,pitch:180}]
        }]}).bays[0]
        const bay=build(1100)
        const move=blockMovement(bay,bay.blocks[0],2100,thickness)
        assert.equal(move.clamp(0),700)
        assert.equal(move.clamp(3000),1900-3*thickness-360)
        for(const side of ['above','below']) {
            const after=build(move.forGap(side,350))
            assert.equal(after.blocks[0][side],350)
            assert.deepEqual(after.heights,bay.heights)
            assert.equal(after.blocks[1].base,bay.blocks[1].base)
            for(const value of [-1,0.5,NaN,850]) assert.throws(()=>move.forGap(side,value),RangeError)
        }
    }
})

test('lifting a floor block accounts for the lower panel and stops at the rail', () => {
    const bay=buildModel({...defaults,sections:[{rail:true,railHeight:900,drawers:2,innerDrawers:true,shelves:1,shelfHeights:[1100]}]}).bays[0]
    const move=blockMovement(bay,bay.blocks[0],2100,16)
    assert.equal(move.forGap('above',612),96)
    assert.throws(()=>move.forGap('above',600),RangeError)
    assert.equal(move.forGap('above',350),342)
    assert.equal(move.clamp(1300),495)
    assert.equal(move.clamp(0),96)
})

test('pinned internal widths, divider positions and automatic remainder', () => {
    const sections = Array.from({length:5}, () => sectionDefaults())
    const config = {...defaults, width:3221, sections}
    assert.deepEqual(openingWidths(config),[625,625,625,625,625])
    setOpening(sections,0,789)
    setOpening(sections,1,510)
    assert.deepEqual(openingWidths(config),[789,510,609,608,609])
    const {bays} = buildModel(config)
    for (const [i, bay] of bays.slice(1).entries()) {
        assert.equal(bay.doorX-1, bay.x-config.thickness/2)
        assert.equal(bays[i].doorX+bays[i].doorWidth+2,bay.doorX)
    }
    assert.deepEqual(openingWidths({...config, width:3251}),[789,510,619,618,619])
    setOpening(sections,2,590)
    setOpening(sections,3,595)
    setOpening(sections,4,570)
    assert.deepEqual(openingWidths(config),[789,510,590,666,570])
    assert.throws(()=>openingWidths({...config,width:1600}),RangeError)
})

test('drawer blocks shorten doors and add box parts, slides and handles', () => {
    const section = {shelves:1,rail:false,drawers:3,pitch:210}
    const config = {...defaults,width:600,sections:[section]}
    const model = buildModel(config)
    const bay=model.bays[0]
    assert.equal(bay.doorHeight,1386)
    assert.equal(model.hardware.slides,3)
    assert.equal(model.hardware.handles,4)
    assert.equal(bay.drawers[0].length,500)
    assert.equal(bay.drawers[0].boxWidth,542)
    assert.equal(model.parts.find(p=>p.name==='Боковина ящика').count,6)
    assert.equal(model.parts.find(p=>p.name==='Дно ящика').count,3)
    assert.ok(bay.positions[0]+model.t < bay.end)
    assert.ok(bay.drawers.at(-1).boxY + bay.drawers.at(-1).boxHeight + 3 <= model.bottom)
    assert.throws(()=>buildModel({...config, height:680}),RangeError)
    assert.throws(()=>buildModel({...config, depth:60}),RangeError)
})

test('custom rail heights remain measured from the floor and shelves stay clear', () => {
    const section = {shelves:4, rail:true, drawers:1, pitch:160}
    for (const height of [945, 2819]) {
        for (let railHeight=285; railHeight<=height-29; railHeight+=7) {
            const {bays:[bay], t} = buildModel({...defaults,height,sections:[{...section,railHeight}]})
            assert.equal(height-bay.rodY, railHeight)
            assert.ok(bay.positions.every(y=>y+t<=bay.rodY-13 || y>=bay.rodY+13))
            assert.ok(bay.positions.every((y,i,a)=>y>=t && y+t<=(a[i+1]??bay.end)))
        }
    }
    assert.throws(()=>buildModel({...defaults,sections:[{...section,railHeight:200}]}),RangeError)
})

test('manual levels stay independent and gaps exclude board thickness', () => {
    const config={...defaults,sections:[
        {shelves:3,shelfHeights:[1700,1210,680],drawers:2,rail:false},
        {shelves:3,shelfHeights:[1800,1270,340],rail:true,railHeight:1500},
        {shelves:3,rail:false}
    ]}
    const initial=buildModel(config)
    assert.deepEqual(initial.bays[0].gaps,[384,474,514,192])
    assert.deepEqual(shelfRanges(initial.bays[1],2100,16,1),[[356,1487],[1529,1784]])
    config.sections[0].shelfHeights[1]=1360
    const moved=buildModel(config)
    assert.deepEqual(moved.bays[0].gaps,[384,324,664,192])
    assert.deepEqual(moved.bays.slice(1),initial.bays.slice(1))
    assert.deepEqual(moved.parts,initial.parts)
    const taller=buildModel({...config,height:2400})
    assert.deepEqual(taller.bays[0].heights,[1700,1360,680])
    assert.notDeepEqual(taller.bays[2].heights,initial.bays[2].heights)
})

test('a collision reports the range for the shelf being edited', () => {
    const config={...defaults,sections:[{shelves:2,shelfHeights:[1600,1590],rail:false}]}
    assert.throws(()=>buildModel(config,{section:0,index:1}),/Полка 2.*112–1584/)
})

test('a 350 mm opening moves only the shelf below it and includes the upper board thickness', () => {
    for (const thickness of [16,18]) {
        const config={...defaults,thickness}
        const {bays,h,t}=buildModel(config)
        const bay=bays[0]
        for (const gapIndex of [0,1,2]) {
            const {index,height}=shelfForGap(bay,h,t,gapIndex,350)
            assert.equal(index,gapIndex)
            assert.equal(height,(bay.heights[index-1]??h)-t-350)
            const shelfHeights=[...bay.heights]
            shelfHeights[index]=height
            const sections=[{...config.sections[0],shelfHeights},...config.sections.slice(1)]
            const edited=buildModel({...config,sections})
            assert.equal(edited.bays[0].gaps[gapIndex],350)
            assert.deepEqual(edited.bays[0].heights,shelfHeights)
            assert.deepEqual(edited.bays.slice(1),bays.slice(1))
        }
    }
})

test('bottom gap measures from the bottom panel or the top of the drawer divider', () => {
    for (const drawers of [0,2]) {
        const section={shelves:1,rail:false,drawers,pitch:180}
        const {bays,h,t}=buildModel({...defaults,sections:[section]})
        const {index,height}=shelfForGap(bays[0],h,t,1,350)
        assert.equal(index,0)
        assert.equal(height,drawers ? 838 : 462)
        const edited=buildModel({...defaults,sections:[{...section,shelfHeights:[height]}]})
        assert.equal(edited.bays[0].gaps.at(-1),350)
    }
})

test('gap input rejects collisions, fractional and missing values and reports ranges around the rail', () => {
    const section={shelves:2,rail:true,railHeight:1720,shelfHeights:[1850,336]}
    const {bays:[bay],h,t}=buildModel({...defaults,sections:[section]})
    assert.throws(()=>shelfForGap(bay,h,t,0,350),/0–335 или 377–1732/)
    for (const gap of [-1,350.5,NaN,2000]) {
        assert.throws(()=>shelfForGap(bay,h,t,1,gap),RangeError)
        assert.throws(()=>shelfForGap(bay,h,t,2,gap),RangeError)
    }
})

test('insertion preserves existing shelves and rejects collisions', () => {
    const section={shelves:2,rail:true,railHeight:1410,drawers:2}
    for (const shelfHeights of [[2100,700],[1400,800],[1600,1590],[1400,1500],[1600,450],[1600]]) {
        assert.throws(()=>buildModel({...defaults,sections:[{...section,shelfHeights}]}),RangeError)
    }
    const original={...section,shelfHeights:[1710,900]}
    const {bays,h,t}=buildModel({...defaults,sections:[original]})
    const inserted=insertShelf(bays[0],h,t)
    assert.equal(inserted.length,3)
    assert.ok(original.shelfHeights.every(y=>inserted.includes(y)))
    assert.doesNotThrow(()=>buildModel({...defaults,sections:[{...section,shelves:3,shelfHeights:inserted}]}))
})
test('raised external fronts split the door above an internal stack',()=>{
    const section={shelves:1,rail:false,innerDrawers:true,drawers:2,extraMirrors:[{width:300}],
        extraBlocks:[{drawerBase:800,drawers:2,pitch:180,innerDrawers:false}]}
    const model=buildModel({...defaults,sections:[section]})
    const {doors,drawers}=model.bays[0]
    assert.deepEqual(doors.map(d=>[d.y,d.height]),[[2,922],[1284,734]])
    assert.equal(drawers[0].y,926)
    assert.equal(drawers[0].doorKey,null)
    assert.equal(drawers[2].doorKey,doors[1].key)
    assert.equal(doors[1].mirror.height,734)
    assert.equal(model.hardware.handles,6)
    assert.equal(model.hardware.hinges,5)
    section.extraBlocks.push({drawerBase:1500,drawers:1,pitch:180,innerDrawers:false})
    const bay=buildModel({...defaults,sections:[section]}).bays[0]
    assert.equal(new Set(bay.doors.map(d=>d.key)).size,3)
    assert.equal(bay.drawers.at(-1).doorKey,bay.doors[2].key)
})
test('manual joints use floor levels, leave 2 mm and preserve adjacent sections',()=>{
    const section={shelves:3,rail:false,doorSplits:[1700],extraMirrors:[{width:300}]}
    const build=()=>buildModel({...defaults,sections:[section,{rail:false,shelves:0}]})
    const model=build(), bay=model.bays[0]
    assert.deepEqual(bay.doors.map(d=>[d.y,d.height]),[[2,397],[401,1617]])
    assert.equal(bay.doors[1].mirror.height,1617)
    assert.equal(model.bays[1].doors.length,1)
    assert.equal(model.hardware.handles,3)
    assert.equal(model.hardware.hinges,11)
    section.doorSplits.push(suggestSplit(bay,2100))
    assert.equal(build().bays[0].doors.length,3)
    section.doorSplits=[]
    assert.equal(build().bays[0].doors.length,1)
    assert.equal(build().bays[0].dividers.length,0)
    assert.equal(build().bays[0].positions.length,bay.positions.length)
    assert.ok(bay.positions.every(y=>y+16<=392 || y>=408))
})

test('manual joints avoid drawer blocks and assign the correct door',()=>{
    const section={shelves:0,rail:false,drawers:2,innerDrawers:true,
        extraBlocks:[{drawers:2,pitch:180,innerDrawers:false,drawerBase:800}]}
    const build=doorSplits=>buildModel({...defaults,sections:[{...section,doorSplits}]}).bays[0]
    for(const level of [0,200,900,2099,1300.5]) assert.throws(()=>build([level]),RangeError)
    assert.throws(()=>build([1500,1500]),RangeError)
    const bay=build([600,1700])
    assert.equal(bay.doors.length,4)
    assert.equal(bay.drawers.at(-1).doorKey,bay.doors[3].key)
})

test('joint shelves follow their centre and board thickness without changing manual shelves',()=>{
    for(const thickness of [16,18]) {
        const section={shelves:1,shelfHeights:[1000],rail:false}
        const build=doorSplits=>buildModel({...defaults,thickness,sections:[{...section,doorSplits}]})
        const original=build([])
        for(const level of [1700,1600]) {
            const m=build([level,500]), bay=m.bays[0]
            assert.equal(bay.dividers[0].top,2100-level-thickness/2)
            assert.equal(bay.dividers[0].bottom,2100-level+thickness/2)
            assert.deepEqual(bay.heights,[1000])
            assert.deepEqual(bay.gaps,[level-thickness/2-1000,1000-thickness-500-thickness/2])
            assert.equal(m.parts.find(p=>p.name==='Полка на стыке фасадов').count,2)
            assert.equal(m.hardware.screw,original.hardware.screw+8)
            assert.equal(m.hardware.pin,original.hardware.pin)
        }
        for(const levels of [[1000],[100,200],[1600,1615],[2080]]) assert.throws(()=>build(levels),RangeError)
    }
})

test('fixed joint shelves constrain the rod, drawer travel and new shelves',()=>{
    const build=opts=>buildModel({...defaults,sections:[{doorSplits:[1700],rail:true,shelves:0,...opts}]}).bays[0]
    assert.equal(build({}).rodY,493)
    assert.throws(()=>build({railHeight:1720}),RangeError)
    assert.throws(()=>build({drawers:2,drawerBase:1301}),RangeError)
    const bay=build({rail:false,drawers:2})
    assert.equal(bay.blocks[0].above,1692-472)
    assert.equal(blockMovement(bay,bay.blocks[0],2100,16).clamp(1800),1300)
    assert.ok(insertShelf(bay,2100,16)[0]<=1692)
})

test('shared base spans adjacent openings and shortens only the divider above it',()=>{
    const lower={type:'drawers',span:2,level:600,count:2}
    const sections=[{...defaults.sections[0],lower,width:450},...defaults.sections.slice(1)]
    const build=()=>buildModel({...defaults,sections})
    const m=build(),g=m.lowers[0]
    assert.equal(g.width,450+m.bays[1].width+16)
    assert.equal(g.clear,496)
    assert.equal(m.bays[0].blocks[0].base,608)
    assert.equal(m.bays[2].floor,2004)
    assert.deepEqual(m.parts.filter(p=>p.name==='Перегородка').map(p=>p.length),[1476,1988])
    assert.equal(g.drawers[0].boxWidth,g.width-26)
    assert.equal(g.drawers[1].y+g.drawers[1].height,2018)
    assert.equal(m.hardware.slides,4)
    lower.type='doors'
    const doors=build().lowers[0]
    assert.equal(doors.doors.length,2)
    assert.equal(doors.doors[1].doorX+doors.doors[1].doorWidth,m.bays[2].doorX-2)
    assert.deepEqual(doors.doors.map(d=>d.hingeLeft),[true,false])
    assert.equal(doors.positions.length,2)
    lower.type='open'
    lower.span=3
    assert.equal(build().lowers[0].width,1468)
    assert.equal(build().lowers[0].doors.length,0)
    sections[0].lower=null
    assert.equal(build().bays[0].blocks[0].base,96)
})

test('independent groups reject overlapping, out-of-bounds and conflicting interiors',()=>{
    const group={span:2,type:'open',level:580,count:1}
    const sections=Array.from({length:4},()=>({shelves:0,rail:false}))
    const build=()=>buildModel({...defaults,sections})
    sections[0].lower=group
    sections[2].lower={...group,level:680}
    assert.deepEqual(build().bays.map(b=>b.floor),[1512,1512,1412,1412])
    for(const lower of [{...group,span:3},{...group,level:100},{...group,type:'drawers',count:10}]) {
        sections[0].lower=lower
        assert.throws(build,RangeError)
    }
    sections[0].lower=group
    sections[1].shelves=1
    sections[1].shelfHeights=[590]
    assert.throws(build,RangeError)
})


test('lower drawer slides, mirrors and independent 3D hit regions',()=>{
    const item={name:'Item',price:100,color:'#abcdef'}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},
        items:{back:item,edge:item,screw:item,slides:item,mirror:{...item,name:'Glass'}}}
    const lower={type:'drawers',span:2,count:2,level:600}
    const settings={...defaults,sections:[{rail:false,shelves:0,lower},{rail:false,shelves:0}]}
    const model=buildModel(settings)
    assert.equal(estimate(model,settings,catalog).lines.find(l=>l.unit==='пар').quantity,2)
    lower.type='doors'
    lower.count=0
    lower.mirrors=[null,{width:300,height:400}]
    const doors=buildModel(settings)
    assert.equal(estimate(doors,settings,catalog).lines.find(l=>l.name==='Glass').quantity,0.12)
    const ctx=new Proxy({measureText:()=>({width:30}),createLinearGradient:()=>({addColorStop(){}})},{
        get:(target,key)=>target[key]??(()=>{})
    })
    const canvas={clientWidth:700,clientHeight:500,getContext:()=>ctx}
    const view={mode:'3d',facades:'all',sizes:true,zoom:1,yaw:.32,pitch:.16,motion:new Map()}
    const prev=globalThis.window
    globalThis.window={devicePixelRatio:1}
    try {
        for(const [m,key] of [[model,'box2-'],[doors,'door2-']]) {
            view.motion.set(key+'0',{value:1})
            paint(canvas,m,settings,catalog,view)
            for(const i of [0,1]) assert.ok(view.hits.some(hit=>hit.key===key+i))
            assert.ok(view.hits.every(hit=>hit.polygon.flat().every(Number.isFinite)))
        }
        view.mode='front'
        view.facades='none'
        paint(canvas,doors,settings,catalog,view)
        assert.equal(view.hits.length,0)
        lower.doorCount=4
        settings.sections[0].upper={type:'doors',span:2,count:0,level:400,doorCount:3}
        const both=buildModel(settings)
        paint(canvas,both,settings,catalog,view)
        view.mode='3d'
        view.facades='all'
        view.motion.set('door3-0',{value:1})
        paint(canvas,both,settings,catalog,view)
        for(const key of ['door2-0','door2-1','door2-2','door2-3','door3-0','door3-1','door3-2']) assert.ok(view.hits.some(hit=>hit.key===key))
        assert.ok(view.hits.every(hit=>hit.polygon.flat().every(Number.isFinite)))
    } finally {
        if(prev===undefined) delete globalThis.window
        else globalThis.window=prev
    }
})

test('one continuous mezzanine above three unequal sections with a shared bottom under two',()=>{
    const upper={span:3,type:'doors',level:400,count:0,mirrors:[{height:421}]}
    const lower={span:2,type:'open',level:600,count:1}
    const sections=[{upper,lower,shelves:2,rail:false,width:450},{shelves:1,rail:true},{shelves:0,rail:false}]
    const build=()=>buildModel({...defaults,sections})
    const m=build(),g=m.uppers[0]
    assert.equal(g.width,1468)
    assert.equal(g.top-16,400)
    assert.equal(g.level,1676)
    assert.equal(g.doors[0].mirror.fits,true)
    assert.equal(g.doors[0].height,421)
    assert.equal(g.doors[0].y+g.doors[0].height+2,m.bays[0].doors[0].y)
    assert.equal(m.parts.find(p=>p.name==='Дно антресоли').length,1468)
    assert.deepEqual(m.parts.filter(p=>p.name==='Перегородка').map(p=>p.length),[1060,1572])
    for(const bay of m.bays) {
        assert.equal(bay.ceiling,432)
        assert.ok(bay.positions.every(y=>y>=432))
        assert.equal(bay.gapStarts[0],432)
    }
    upper.level=500
    upper.type='open'
    upper.count=1
    upper.span=2
    const resized=build()
    assert.equal(resized.uppers[0].positions[0],258)
    assert.equal(resized.uppers[0].doors.length,0)
    assert.deepEqual(resized.bays.map(b=>b.ceiling),[532,532,16])
    assert.equal(resized.bays[2].doors[0].y,2)
    delete sections[0].upper
    assert.deepEqual(build().bays.map(b=>b.ceiling),[16,16,16])
})

test('upper shelf limits manual shelves, rod, drawers, splits and overlapping groups',()=>{
    const upper={span:2,type:'open',level:400,count:0}
    const bay={rail:false,shelves:0}
    const build=opts=>buildModel({...defaults,thickness:18,sections:[{...bay,upper},{...bay,...opts},bay]})
    assert.equal(build({shelves:1,shelfHeights:[1664]}).bays[1].gaps[0],0)
    for(const opts of [{shelves:1,shelfHeights:[1665]},{rail:true,railHeight:1652},{drawers:2,drawerBase:1400},
        {doorSplits:[1800]},{upper},{lower:{...upper,level:1660}}]) assert.throws(()=>build(opts),RangeError)
})

test('mezzanine doors track actual front edges for unequal, resized and offset sections',()=>{
    for(const thickness of [16,18]) {
        const upper={span:3,level:400,count:0,type:'doors',doorCount:'auto',mirrors:[null,null,{height:280}]}
        const sections=[{}, {upper,width:321}, {width:475}, {}, {}].map(s=>({shelves:0,rail:false,...s}))
        const build=()=>buildModel({...defaults,width:2483,thickness,sections})
        for(const count of ['auto',3]) {
            upper.doorCount=count
            sections[1].width+=53
            const m=build(),g=m.uppers[0]
            assert.deepEqual(g.doors.map(d=>[d.doorX,d.doorWidth]),m.bays.slice(1,4).map(b=>[b.doorX,b.doorWidth]))
            assert.equal(g.doors[2].mirror.width,m.bays[3].doorWidth)
            assert.equal(m.hardware.handles,8)
            assert.equal(m.parts.filter(p=>p.name==='Фасад антресоли').reduce((n,p)=>n+p.count,0),3)
        }
        upper.span=2
        upper.doorCount='auto'
        assert.equal(build().uppers[0].doors.length,2)
    }
})

test('fixed mezzanine door counts keep the outer edges, 2 mm gaps and available lower joints',()=>{
    const upper={span:3,level:400,count:0,type:'doors'}
    const sections=[{upper,width:350},{width:410},{}].map(s=>({shelves:0,rail:false,...s}))
    const build=()=>buildModel({...defaults,sections})
    const old=build()
    assert.equal(old.uppers[0].doors[0].doorWidth,747)
    for(let n=1;n<=12;n++) {
        upper.doorCount=n
        const m=build(),doors=m.uppers[0].doors
        assert.equal(doors.length,n)
        assert.equal(doors[0].doorX,2)
        assert.equal(doors.at(-1).doorX+doors.at(-1).doorWidth,m.w-2)
        for(let i=1;i<n;i++) assert.equal(doors[i].doorX-doors[i-1].doorX-doors[i-1].doorWidth,2)
        const aligned=doors.filter(d=>m.bays.some(b=>d.doorX===b.doorX))
        assert.equal(aligned.length,Math.min(n,3))
        assert.equal(m.hardware.hinges,old.hardware.hinges+(n-2)*2)
    }
    upper.doorCount=13
    assert.throws(build,RangeError)
})

test('shared base tracks uneven section doors independently of mezzanine and preserves legacy widths',()=>{
    for(const thickness of [16,18]) {
        const lower={type:'doors',level:580,span:3,count:0,mirrors:[null,null,{height:350}]}
        const upper={type:'doors',level:400,span:3,count:0,doorCount:1}
        const sections=[{},{lower,upper,width:411},{width:527},{},{}].map(s=>({shelves:0,rail:false,...s}))
        const build=()=>buildModel({...defaults,width:2450,thickness,sections})
        const legacy=build().lowers[0].doors
        assert.equal(legacy.length,2)
        assert.ok(Math.abs(legacy[0].doorWidth-legacy[1].doorWidth)<=1)
        for(const count of ['auto',3]) {
            lower.doorCount=count
            sections[1].width+=45
            const m=build(),doors=m.lowers[0].doors
            assert.equal(m.uppers[0].doors.length,1)
            assert.deepEqual(doors.map(d=>[d.doorX,d.doorWidth]),m.bays.slice(1,4).map(b=>[b.doorX,b.doorWidth]))
            assert.equal(doors[2].mirror.width,m.bays[3].doorWidth)
            assert.equal(m.parts.filter(p=>p.name==='Фасад общего отделения').reduce((n,p)=>n+p.count,0),3)
            assert.equal(m.hardware.handles,9)
        }
        lower.doorCount='auto'
        lower.span=2
        assert.equal(build().lowers[0].doors.length,2)
        lower.span=3
        for(let n=1;n<=12;n++) {
            lower.doorCount=n
            const m=build(),doors=m.lowers[0].doors
            assert.equal(doors.length,n)
            assert.equal(doors[0].doorX,m.bays[1].doorX)
            assert.equal(doors.at(-1).doorX+doors.at(-1).doorWidth,m.bays[4].doorX-2)
            for(let i=1;i<n;i++) assert.equal(doors[i].doorX-doors[i-1].doorX-doors[i-1].doorWidth,2)
        }
    }
})
