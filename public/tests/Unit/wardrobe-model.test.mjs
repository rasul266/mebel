import test from 'node:test'
import { bindJoint,moduleReport } from '../../public/js/wardrobe-joint-editor.js'
import { moduleLeaves } from '../../public/js/wardrobe-module.js'
import { cornerAssembly, cornerFrame } from '../../public/js/wardrobe-corner.js'
import { paint, paintCorner } from '../../public/js/wardrobe-view.js'
import assert from 'node:assert/strict'
import { slidingDefaults } from '../../public/js/sliding-model.js'
import { newEnd } from '../../public/js/wardrobe-ends.js'
import { moveEnd } from '../../public/js/wardrobe-end-editor.js'
import { emptyCabinet, buildModel, suggestSplit, defaults, estimate, openingWidths, sectionDefaults, setOpening, insertShelf, shelfRanges, shelfForGap, blockMovement } from '../../public/js/wardrobe-model.js'

test('external shelves mirror the free corner without taking space from tracks, doors or drawers',()=>{
    for(const initial of [defaults,slidingDefaults]) {
        const base=buildModel(initial)
        const end={...newEnd(),levels:[450,950,1450,1950]}
        const m=buildModel({...initial,ends:{left:end,right:structuredClone(end)}})
        assert.deepEqual(m.sliding,base.sliding)
        assert.deepEqual(m.bounds,base.bounds)
        assert.deepEqual(m.faces.map(f=>[f.doorWidth,f.height,f.length]),base.faces.map(f=>[f.doorWidth,f.height,f.length]))
        assert.equal(m.totalWidth,initial.width+700)
        assert.equal(m.hardware.bracket,16)
        const {left,right}=m.ends
        assert.equal(left.x,-350)
        assert.equal(right.x,initial.width)
        assert.equal(left.boards[0].y,m.h-450)
        assert.equal(left.plan.mesh.length,right.plan.mesh.length)
        left.plan.mesh.forEach((v,i)=>assert.ok(Math.abs(v.x+right.plan.mesh[i].x-350)<1e-6))
        assert.equal(left.parts[0].edge,Math.round((350+initial.depth-20-220+Math.PI*55)*10)/10)
        assert.equal(m.parts.length,base.parts.length+8)
    }
})

test('end panel thickness, filler clearance, removable shelves and profile trimming share one cut list',()=>{
    const light={tone:'ledWarm',control:'touch',profile:'ledInset',watts:9.6,trim:20,offset:6,wire:3,level:0}
    const end={...newEnd(),depth:520,back:'board',mount:'pin',top:true,bottom:true,outer:true,light}
    const s={...slidingDefaults,builtIn:{left:true,right:false,top:true,bottom:false,back:false},
        mounting:{filler:{left:30}},ends:{left:end,right:newEnd()}}
    const m=buildModel(s),e=m.ends.left
    assert.ok(e.inner&&m.ends.right.inner)
    assert.equal(e.run,504)
    assert.equal(e.panels[1].depth,394)
    assert.equal(e.panels[1].z+e.panels[1].depth,m.d-16)
    assert.deepEqual(e.boards.map(b=>b.width),[318,316,316,316,316,318])
    assert.ok(Math.max(...e.gaps)-Math.min(...e.gaps)<=1)
    assert.equal(e.items.pin,16)
    assert.equal(m.lighting.length,4*(316-110-40))
    assert.equal(m.lighting.items.ledGroove,.664)
    assert.equal(m.lighting.items.ledSupply30,1)
    for(const patch of [{levels:[400,401,501,600]},{light:{...light,trim:120}},{light:{...light,level:5}},{radius:317},
        {shape:'bevel',cutWidth:99,cutDepth:430},{outer:false},{depth:900},{lift:2330}]) {
        assert.throws(()=>buildModel({...s,ends:{left:{...end,...patch}}}),RangeError)
    }
})

test('a shared end keeps the hinge drilling away from outside boards, unlike a separate upright',()=>{
    const s={...defaults,sections:[{rail:false,shelves:0}],builtIn:{left:true,right:true,bottom:true,top:true,back:true}}
    const first=m=>m.faces[0].hingeOffsets[0]+m.faces[0].y
    const axis=first(buildModel(s))
    const left={...newEnd(),count:1,levels:[s.height-axis]}
    s.ends={left}
    assert.ok(Math.abs(first(buildModel(s))-axis)>=30)
    left.inner=true
    assert.equal(first(buildModel(s)),axis)
})

test('corner wall lengths and prices include each outside end once',()=>{
    const item={name:'Item',price:100,color:'#abcdef'}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},items:new Proxy({},{get:()=>item})}
    const s={...defaults,corner:{leftGap:75,rightGap:70,right:structuredClone(defaults)}}
    const base=cornerAssembly(s,catalog,'left')
    s.ends={left:{...newEnd(),shape:'arc'},right:{...newEnd(),shape:'bevel',width:280,cutWidth:110,cutDepth:160}}
    assert.throws(()=>cornerAssembly(s,catalog,'left'),RangeError)
    moveEnd(s,s.corner.right,'right')
    const m=cornerAssembly(s,catalog,'right')
    assert.equal(m.leftWall,base.leftWall+350)
    assert.equal(m.rightWall,base.rightWall+280)
    assert.equal(m.cost,m.left.quote.cost+m.right.quote.cost)
    assert.ok(m.cost>base.cost+1600)
    moveEnd(s.corner.right,s,'right')
    assert.equal(s.corner.right.ends,undefined)
    assert.equal(s.ends.right.width,280)
})

test('new cabinets use the requested dimensions and empty independent sections',()=>{
    for(const initial of [defaults,slidingDefaults]) {
        const before=structuredClone(initial)
        const cabinet=emptyCabinet(initial,{width:'1650',height:'2030',depth:'610',thickness:'18',bays:'2',leaves:'2'})
        assert.deepEqual([cabinet.width,cabinet.height,cabinet.depth,cabinet.thickness],[1650,2030,610,18])
        const model=buildModel(cabinet)
        assert.equal(model.bays.length,2)
        assert.ok(model.bays.every(bay=>!bay.positions.length&&!bay.drawers.length))
        assert.ok(cabinet.sections.every(bay=>!bay.rail))
        cabinet.sections[0].shelves=2
        assert.equal(cabinet.sections[1].shelves,0)
        if(initial.sliding) {
            assert.deepEqual(cabinet.sliding.leaves,[['front'],['front']])
            cabinet.sliding.leaves[0][0]='mirror'
            assert.equal(cabinet.sliding.leaves[1][0],'front')
        }
        assert.deepEqual(initial,before)
    }
})

const niche={left:false,right:false,top:false,bottom:false,back:false}

test('niche trim changes the cabinet envelope, keeps floor datums and leaves hinge support independent',()=>{
    const config={...defaults,builtIn:niche,sections:[{rail:false,shelves:1,shelfHeights:[850],paired:true}],
        mounting:{clearance:{left:5,right:7,top:15,bottom:3,back:22},filler:{left:40,right:60,top:80,bottom:50},board:'oak'}}
    const m=buildModel(config)
    assert.deepEqual([m.bounds.fit.width,m.bounds.fit.height,m.bounds.depth],[1388,1952,582])
    assert.deepEqual(m.posts.map(p=>p.x),[45,1417])
    assert.equal(m.bays[0].x,61)
    assert.equal(m.bays[0].width,1356)
    assert.deepEqual(m.bays[0].positions,[1250])
    assert.deepEqual(m.faces.map(f=>[f.doorX,f.doorWidth,f.y,f.height,f.overlay]),[[47,691,97,1948,14],[740,691,97,1948,14]])
    assert.equal(m.faces[0].support.down,false)
    assert.deepEqual(m.parts.filter(p=>p.trim).map(p=>[p.length,p.width,p.decor]),[[2082,40,'oak'],[2082,60,'oak'],[1388,80,'oak'],[1388,50,'oak']])
    config.mounting.joint='horizontal'
    config.mounting.reveal={left:5,top:4,right:6,bottom:12}
    const other=buildModel(config)
    assert.deepEqual(other.parts.filter(p=>p.trim).map(p=>p.length),[1952,1952,1488,1488])
    assert.deepEqual(other.faces.map(f=>f.overlay),[11,10])
    assert.equal(other.faces[0].height,1936)
    assert.equal(other.bays[0].width,m.bays[0].width)
    assert.equal(other.faces[0].doorX,50)
    assert.equal(other.faces[1].doorX+other.faces[1].doorWidth,1427)
    config.mounting.reveal.left=16
    assert.throws(()=>buildModel(config),/Краевые/)
})

test('horizontal front joints respect the room datum and staggered niche edges',()=>{
    const upper={span:2,type:'doors',level:360,count:1,doorCount:2}
    const lower={span:2,type:'drawers',level:600,count:2}
    const sections=[{shelves:1,rail:false,upper,lower},{shelves:0,rail:false}]
    const mounting={clearance:{left:10,top:15,bottom:10},filler:{right:50,top:60,bottom:40}}
    const m=buildModel({...defaults,builtIn:niche,sections,mounting})
    const [door]=m.uppers[0].doors
    assert.equal(door.y,77)
    assert.equal(door.height,365)
    assert.equal(door.y+door.height+2,m.bays[0].doors[0].y)
    assert.equal(m.bays[0].doors[0].y+m.bays[0].doorHeight,1499)
    assert.equal(m.lowers[0].drawers[0].y,1501)
    const last=m.lowers[0].drawers.at(-1)
    assert.equal(last.frontX,14)
    assert.equal(last.frontWidth,1434)
    assert.equal(last.y+last.height,2048)
})

test('a raised niche with no bottom still needs drawer bases, including when dragged',()=>{
    const config={...defaults,builtIn:niche,mounting:{clearance:{bottom:5},filler:{bottom:60}}}
    const m=buildModel(config)
    const bay=m.bays[0],block=bay.blocks[0]
    assert.equal(block.base,65)
    assert.ok(block.raised)
    assert.equal(block.bottom-block.top,block.span+2*m.t)
    assert.equal(blockMovement(bay,block,m.h,m.t).clamp(0),65)
    assert.ok(m.parts.some(p=>p.name==='Полка под ящиками'))
    assert.equal(m.faces.find(f=>f.id==='s1d0').support.down,false)
    assert.equal(bay.drawers.at(-1).y+bay.drawers.at(-1).height,m.h-67)
    assert.throws(()=>buildModel({...config,mounting:{filler:{left:-5}}}),/целыми/)
    assert.throws(()=>buildModel({...config,mounting:{clearance:{top:1.5}}}),/целыми/)
    assert.throws(()=>buildModel({...config,mounting:{filler:{left:1200,right:300}}}),/слишком много/)
})

test('hinged built-ins retain hinge supports and clear openings in every shell combination',()=>{
    for(const thickness of [16,18]) for(let mask=0;mask<32;mask++) {
        const builtIn=Object.fromEntries(Object.keys(niche).map((key,i)=>[key,!!(mask & (1<<i))]))
        const settings={...defaults,thickness,builtIn,width:1501}
        const m=buildModel(settings)
        const {left,right,top,bottom,back}=builtIn
        assert.deepEqual(m.bays.map(b=>b.width),openingWidths({...settings,builtIn:null}))
        assert.equal(m.posts.length,2-Number(left)-Number(right))
        assert.equal(m.parts.filter(p=>p.name.startsWith('Монтажная стойка')).reduce((n,p)=>n+p.count,0),2*m.posts.length)
        assert.equal(m.parts.some(p=>p.name==='Задняя стенка'),back)
        assert.equal(m.bounds.depth,560+(back?3:0))
        assert.equal(m.plinth,bottom?80:0)
        assert.equal(m.bays[0].doorX,left?2:4)
        assert.equal(m.bays[0].drawers[0].frontX,left?2:4)
        assert.equal(m.bays[0].doors.length,1)
        assert.equal(m.bays[0].drawers[0].y-m.bays[0].doors[0].y-m.bays[0].doorHeight,2)
        const drawer=m.bays[0].drawers.at(-1)
        assert.equal(drawer.y+drawer.height,m.h-(bottom?82:10))
        assert.equal(m.bays[0].doors[0].overlay,thickness-(left?2:4))
        assert.equal(m.bays[1].doors[0].overlay,thickness/2-1)
        assert.equal(m.parts.some(p=>p.name==='Полка под ящиками'),!bottom)
        assert.equal(m.bays[2].doorX+m.bays[2].doorWidth,m.w-(right?2:4))
        assert.equal(m.bays[2].doorHeight,m.h-(top?2:5)-(bottom?82:10))
        assert.equal(m.bays[2].doors[0].mount.includes('стойка'),!right)
        assert.equal(m.hardware.halfOverlay,m.bays[1].doors[0].hinges)
        assert.equal(m.hardware.angle,4*(Number(!bottom)+Number(!top)))
        assert.ok(m.faces.every(f=>!f.mountError))
        assert.ok(m.parts.every(p=>p.length>0 && p.width>0))
    }
})

test('hinge support follows the outside of a pair and the fixed shelf under a flap',()=>{
    const config={...defaults,builtIn:niche,sections:[{rail:false,shelves:0,paired:true,doorSplits:[1100],innerDrawers:true,drawers:2}]}
    const m=buildModel(config)
    const [a,b,c,d]=m.bays[0].doors
    assert.deepEqual(a.support,{left:true,right:false,down:true})
    assert.deepEqual(d.support,{left:false,right:true,down:false})
    assert.deepEqual(m.bays[0].drawers[0].doorKeys,[c.key,d.key])
    assert.equal(m.posts.filter(p=>p.inserts.length===1).length,2)
    assert.ok(b.mount.includes('стойка'))
    const faces={s0d0:{opening:'down'},s0d1:{opening:'left'},s0d2:{opening:'down'}}
    const changed=buildModel({...config,faces})
    assert.match(changed.faces[0].mount,/перегородку/)
    assert.match(changed.faces[1].mountError,/стыке/)
    assert.match(changed.faces[2].mountError,/дна/)
    assert.throws(()=>buildModel({...config,depth:199}),/стоек/)
})

test('hinge sketches clear shelves and stagger opposing plates on the same divider',()=>{
    const config={...defaults,builtIn:niche,sections:[{rail:false,shelves:1,shelfHeights:[1050]},{rail:false,shelves:0}],
        faces:{s0d0:{opening:'right'},s1d0:{opening:'left'}}}
    const m=buildModel(config)
    const [left,right]=m.faces
    for(const f of m.faces) {
        assert.equal(f.hingeOffsets.length,5)
        assert.ok(f.hingeOffsets.every(y=>y+f.y<=1020 || y+f.y>=1096))
    }
    assert.ok(left.hingeOffsets.every(a=>right.hingeOffsets.every(b=>Math.abs(a-b)>=70)))
    const short=buildModel({...config,sections:[{rail:false,shelves:0,doorSplits:[1980]}]})
    assert.deepEqual(short.faces[0].hingeOffsets,[])
})

test('shared doors and drawers use the niche reveals and avoid hinges between unsupported leaves',()=>{
    const upper={span:3,type:'doors',level:360,count:0,doorCount:'auto'}
    const lower={span:3,type:'drawers',level:540,count:2}
    const sections=[{shelves:0,rail:false,upper,lower},{shelves:1,rail:false},{shelves:2,rail:false}]
    const config={...defaults,builtIn:niche,sections}
    const m=buildModel(config)
    assert.equal(m.uppers[0].doors[0].height,362)
    assert.match(m.uppers[0].doors[1].mountError,/средней/)
    assert.equal(m.lowers[0].drawers[0].frontWidth,m.w-8)
    const last=m.lowers[0].drawers.at(-1)
    assert.equal(last.y+last.height,m.h-10)
    const fixed=buildModel({...config,faces:{u0d1:{opening:'down'}}})
    assert.ok(fixed.faces.every(f=>!f.mountError))
    assert.equal(fixed.hardware.drops,1)
})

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


test('switching corner types restores blind offsets and preserves custom shelf settings',t=>{
    const elements=new Map()
    const field=id=>{
        if(!elements.has(id)) elements.set(id,{value:'',validity:{}})
        return elements.get(id)
    }
    const previous=globalThis.document
    globalThis.document={getElementById:field}
    t.after(()=>{if(previous===undefined) delete globalThis.document
        else globalThis.document=previous})
    const project={corner:{leftGap:65,rightGap:85}}
    const view={motion:new Map()}
    let opened
    const editor=bindJoint(project,view,()=>{},value=>{opened=value})
    editor.setup()
    const type=field('joint-type')
    assert.equal(type.value,'blind')
    type.value='diagonal'
    type.onchange()
    assert.equal(project.corner.leftGap,450)
    for(const [key,value] of [['doors','2'],['shelves','2'],['levels','520 1200']]) {
        const input=field('joint-'+key)
        input.value=value
        input.oninput()
    }
    assert.equal(field('joint-direction').hidden,true)
    field('joint-open').onclick()
    assert.equal(opened,true)
    view.motion.set('corner-right',{target:1})
    field('joint-open').onclick()
    assert.equal(opened,false)
    type.value='blind'
    type.onchange()
    assert.deepEqual(project.corner,{leftGap:65,rightGap:85})
    type.value='fold'
    type.onchange()
    assert.equal(field('joint-direction').hidden,false)
    assert.deepEqual(project.corner.module.levels,[520,1200])
})

test('accessible, diagonal and folding corner cabinets have usable shelves, fronts and separate pricing',()=>{
    const item={name:'Item',price:100,color:'#abcdef'}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},
        items:{back:item,edge:item,screw:item,pin:item,cornerFold:{...item,name:'Fold'},cornerDiagonal:{...item,name:'Diagonal'}}}
    const right={...defaults,depth:420,height:1900,sections:[{rail:false,shelves:0}]}
    const module={type:'access',side:'left',doors:1,shelves:2,levels:[480,1040]}
    const left={...right,depth:560,height:2100,corner:{leftGap:400,rightGap:300,right,module}}
    const assembly=()=>cornerAssembly(left,catalog,'left')
    const m=assembly()
    assert.equal(m.left.filler,0)
    assert.equal(m.right.filler,0)
    assert.equal(m.module.h,1900)
    assert.deepEqual(m.module.levels,[480,1040])
    assert.equal(m.module.outline.length,6)
    assert.equal(m.module.w,820)
    assert.equal(m.module.depth,860)
    assert.equal(m.module.parts.find(p=>p.name.startsWith('Полка')).count,2)
    assert.equal(m.cost,m.left.quote.cost+m.right.quote.cost+m.module.quote.cost)
    assert.deepEqual(moduleLeaves(m.module,0)[1],moduleLeaves(m.module,1)[1])
    module.type='diagonal'
    const diagonal=assembly().module
    assert.deepEqual(diagonal.widths,[496])
    assert.equal(diagonal.outline.length,5)
    assert.match(moduleReport(diagonal,left,catalog,true,String,String),/480 \/ 1040/)
    assert.match(moduleReport(diagonal,left,catalog,false,String,String),/Diagonal/)
    assert.ok(diagonal.quote.lines.some(l=>l.name==='Diagonal'))
    module.doors=2
    assert.deepEqual(assembly().module.widths,[247,247])
    module.type='fold'
    for(const side of ['left','right']) {
        module.side=side
        const fold=assembly().module
        assert.ok(fold.quote.lines.some(l=>l.name==='Fold' && l.quantity===1))
        for(const progress of [0,.5,1]) {
            const [a,b]=moduleLeaves(fold,progress)
            assert.ok(Math.hypot(a.q[0]-b.p[0],a.q[1]-b.p[1])<=4.001)
            for(const leaf of [a,b]) assert.ok(leaf.p.concat(leaf.q).every(Number.isFinite))
        }
    }
    module.levels=[480,495]
    assert.throws(assembly,RangeError)
    delete module.levels
    assert.equal(assembly().module.levels.length,2)
    left.corner.leftGap=0
    assert.throws(assembly,RangeError)
})

test('corner wall lengths, fillers and totals use both independent wings',()=>{
    const item={name:'Item',price:100,color:'#abcdef'}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},
        items:{back:item,edge:item,screw:item,slides:item,pin:item,push:item,drop:item}}
    const right={...defaults,width:900,height:1800,depth:420,thickness:18,sections:[{rail:false,shelves:4,paired:true}]}
    const left={...defaults,sections:[{rail:false,shelves:0,drawers:1}],corner:{leftGap:75,rightGap:90,right}}
    const m=cornerAssembly(left,catalog,'left')
    assert.equal(m.leftWall,1998)
    assert.equal(m.rightWall,1553)
    assert.equal(m.left.model.parts.at(-1).width,93)
    assert.equal(m.right.model.parts.at(-1).width,90)
    assert.equal(m.right.model.bays[0].doors.length,2)
    assert.equal(m.total,Math.round((m.left.quote.cost+m.right.quote.cost)*1.4))
    const view={wing:'left',yaw:0,pitch:.28,zoom:1,sizes:true,motion:new Map()}
    const frame=cornerFrame(m,view,800,600)
    const joint=frame.left.point(1575,2100,0)
    assert.deepEqual(frame.right.point(-90,1800,0),joint)
    assert.ok(frame.left.point(0,2100,0)[0]<joint[0])
    assert.ok(frame.right.point(900,1800,0)[0]>joint[0])
    left.corner.leftGap=left.corner.rightGap=0
    const noFillers=cornerAssembly(left,catalog,'right')
    assert.ok(noFillers.cost<m.cost)
    assert.equal(noFillers.left.filler,0)
    left.corner.rightGap=-1
    assert.throws(()=>cornerAssembly(left,catalog,'right'),RangeError)
})

test('lower drawer slides, mirrors and independent 3D hit regions',()=>{
    const item={name:'Item',price:100,color:'#abcdef'}
    const catalog={boards:{oak:item,cashmere:item},handles:{black:item},hinges:{soft:item},
        items:{back:item,edge:item,screw:item,slides:item,pin:item,push:item,drop:item,mirror:{...item,name:'Glass'}}}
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
        settings.faces={l0d0:{opening:'down',kind:'profile'},l0d2:{kind:'knob'},u0d0:{kind:'push'}}
        settings.sections[1].paired=true
        settings.sections[0].upper={type:'doors',span:2,count:0,level:400,doorCount:3}
        const both=buildModel(settings)
        paint(canvas,both,settings,catalog,view)
        view.mode='3d'
        view.facades='all'
        view.motion.set('door3-0',{value:1})
        paint(canvas,both,settings,catalog,view)
        const assembly=cornerAssembly({...settings,corner:{leftGap:70,rightGap:80,right:structuredClone(settings)}},catalog,'right')
        view.wing='right'
        paintCorner(canvas,assembly,catalog,view)
        for(const side of ['left','right']) assert.ok(view.hits.some(hit=>hit.key==='door3-0' && hit.side===side))
        catalog.items.cornerFold=catalog.items.cornerDiagonal=item
        for(const type of ['access','fold','diagonal']) {
            const module={type,doors:2,side:'right',shelves:3}
            const joint=cornerAssembly({...settings,corner:{leftGap:450,rightGap:400,module,right:structuredClone(settings)}},catalog,'right')
            view.motion.set('corner',{value:.6})
            paintCorner(canvas,joint,catalog,view)
            assert.equal(view.hits.filter(h=>h.key==='corner').length,type==='fold'?2:1)
            assert.equal(view.hits.some(h=>h.key==='corner-right'),type==='diagonal')
            assert.ok(view.hits.every(hit=>hit.polygon.flat().every(Number.isFinite)))
        }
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

test('paired leaves share a single opening and the same inner drawers at each level',()=>{
    const section={shelves:1,rail:false,paired:true,drawers:1,innerDrawers:true,doorSplits:[1600],extraMirrors:[{width:333}]}
    const m=buildModel({...defaults,width:1001,sections:[section]})
    const b=m.bays[0]
    assert.equal(b.doors.length,4)
    assert.deepEqual(b.doors.map(d=>d.doorWidth),[497,498,497,498])
    assert.equal(b.doors[1].doorX,501)
    assert.deepEqual(b.doors.map(d=>d.hingeLeft),[true,false,true,false])
    assert.equal(b.doors[1].mirror.width,333)
    assert.deepEqual(b.drawers[0].doorKeys,['door0-2','door0-3'])
    assert.equal(m.parts.some(p=>p.name==='Перегородка'),false)
    assert.equal(m.hardware.handles,5)
})

test('custom plinth and finish allocations change cut list and pricing, zero removes the plinth',()=>{
    const settings={...defaults,plinth:110,inset:65,leftBoard:'sage',rightBoard:'black',plinthBoard:'sage',interior:'white',
        sections:[{shelves:2,rail:false},{shelves:0,rail:false}],
        faces:{s0d0:{kind:'push',board:'sage'},s1d0:{opening:'right',kind:'profile',finish:'brass',length:320,x:25,y:1100}}}
    const m=buildModel(settings)
    assert.equal(m.inset,65)
    assert.equal(m.bays[0].doorHeight,1986)
    assert.equal(m.parts.find(p=>p.name==='Цоколь').width,110)
    assert.equal(m.parts.find(p=>p.name==='Боковина правая').decor,'black')
    assert.equal(m.parts.find(p=>p.name==='Полка').decor,'white')
    assert.equal(m.hardware.handles,1)
    assert.equal(m.hardware.push,1)
    assert.equal(m.faces[1].layout.x,25)
    assert.equal(m.faces[1].layout.fits,true)
    const item={price:100,name:'Item'}
    const catalog={boards:{black:item,sage:{...item,name:'Sage'},white:item,oak:item,cashmere:item},
        handles:{brass:{...item,name:'Скоба · латунь'}},hinges:{soft:item},items:{push:{...item,name:'Push'},back:item,edge:item,pin:item,screw:item}}
    const q=estimate(m,settings,catalog)
    assert.ok(q.lines.some(l=>l.name==='Push' && l.quantity===1))
    assert.ok(q.lines.some(l=>l.name==='Рейлинг 320 мм · латунь'))
    assert.ok(q.lines.some(l=>l.name==='Детали · Sage'))
    const bare=buildModel({...settings,plinth:0})
    assert.equal(bare.bays[0].doorHeight,2096)
    assert.ok(!bare.parts.some(p=>p.name==='Цоколь'))
    assert.equal(m.hardware.screw-bare.hardware.screw,4)
    assert.throws(()=>buildModel({...settings,inset:545}),RangeError)
})

test('a wide drawer and a bottom hinged front have independent hardware',()=>{
    const lower={type:'drawers',level:580,span:2,count:1}
    const settings={...defaults,plinth:100,sections:[{rail:false,shelves:0,lower},{rail:false,shelves:0}],
        faces:{s0d0:{kind:'none'},l0r0:{axis:'horizontal',y:20,length:240},l0d0:{opening:'down',kind:'knob'}}}
    const m=buildModel(settings)
    assert.equal(m.lowers[0].drawers[0].layout.y,20)
    assert.equal(m.hardware.handles,2)
    settings.faces.l0r0.y=2
    assert.equal(buildModel(settings).lowers[0].drawers[0].layout.fits,false)
    Object.assign(lower,{type:'doors',doorCount:1,count:0})
    const flap=buildModel(settings)
    assert.equal(flap.hardware.slides,0)
    assert.equal(flap.hardware.drops,1)
    assert.equal(flap.lowers[0].doors[0].height,477)
    assert.equal(flap.lowers[0].doors[0].layout.opening,'down')
    assert.equal(flap.hardware.hinges,m.hardware.hinges)
})
