import test from 'node:test'
import assert from 'node:assert/strict'
import {blockMovement,buildModel,estimate} from '../../public/js/wardrobe-model.js'
import {slidingDefaults,slidingLayout,travelRange} from '../../public/js/sliding-model.js'
import {cornerAssembly} from '../../public/js/wardrobe-corner.js'

test('the starting wardrobe fits a drawer behind the middle door without shortening the shell',()=>{
    const m=buildModel(slidingDefaults)
    const depth=name=>m.parts.find(p=>p.name===name).width
    assert.equal(depth('Боковина'),650)
    assert.equal(depth('Крышка и дно'),650)
    assert.equal(depth('Перегородка'),550)
    assert.equal(depth('Полка'),530)
    assert.equal(m.bays[1].drawers[0].length,450)
    assert.equal(m.bays[1].access.blocked,0)
    assert.equal(m.bays[1].access.clear,642)
    assert.equal(m.hardware.hinges,0)
    assert.equal(m.faces.length,2)
    assert.ok(m.faces.every(f=>f.inner))
    assert.ok(m.units.every(b=>!b.doors.length))
    assert.deepEqual(m.sliding.doors.map(d=>d.width),[707,706,707])
    assert.equal(m.sliding.doors[1].height,2248)
})

test('an obstructed outer drawer has a measurable conflict and becomes accessible with three lanes',()=>{
    const config=structuredClone(slidingDefaults)
    config.sections.reverse()
    config.sections[0].drawers=2
    assert.equal(buildModel(config).bays[0].access.blocked,7)
    config.sliding.tracks=3
    assert.equal(buildModel(config).bays[0].access.blocked,0)
})

test('closed leaves span the opening and every parked position respects its own neighbours',()=>{
    for(const tracks of [2,3]) for(let count=tracks;count<=6;count++) for(const reverse of [false,true]) {
        const config=structuredClone(slidingDefaults)
        config.width=2551
        config.thickness=18
        Object.assign(config.sliding,{tracks,reverse,leaves:Array.from({length:count},()=>['mirror','front','glass'])})
        const {sliding,bays}=buildModel(config)
        const {doors,width}=sliding
        assert.equal(doors[0].x,0)
        assert.equal(doors.at(-1).x+doors.at(-1).width,width)
        for(const [i,d] of doors.entries()) {
            if(i) assert.equal(doors[i-1].x+doors[i-1].width-d.x,26)
            assert.equal(d.panels.reduce((s,p)=>s+p.height,0)+44+28,d.height)
            assert.equal(d.panels.at(-1).y+d.panels.at(-1).height,d.height-22)
            for(const bay of bays) {
                const {offsets,from,to}=bay.access
                const [low,high]=travelRange(sliding,i,offsets)
                assert.ok(offsets[i]>=low && offsets[i]<=high)
                const x=d.x+offsets[i]
                assert.ok(x>=to || x+d.width<=from)
            }
        }
    }
})

test('rejects invalid tracks, shallow interiors and frames that do not fit',()=>{
    const config=structuredClone(slidingDefaults)
    config.sliding.tracks=3
    config.sliding.trackDepth=80
    assert.throws(()=>slidingLayout(config),/направляющие/)
    config.sliding.trackDepth=130
    assert.throws(()=>buildModel({...config,depth:220}),/глубину/)
    assert.throws(()=>buildModel({...config,depth:245}),/ящиков/)
    assert.throws(()=>slidingLayout({...config,width:100}),/рамки/)
    assert.throws(()=>slidingLayout({...config,height:190}),/рамки/)
})

test('a fixed mirror band keeps its height while the other inserts share the remaining opening',()=>{
    const config=structuredClone(slidingDefaults)
    config.sliding.leaves[0]=['front','mirror','oak']
    config.sliding.heights=[[null,301,null],[null],[null]]
    const inserts=()=>slidingLayout(config).doors[0].panels
    assert.deepEqual(inserts().map(p=>p.height),[938,301,937])
    assert.deepEqual(inserts().map(p=>p.y),[22,974,1289])
    config.height+=100
    assert.deepEqual(inserts().map(p=>p.height),[988,301,987])
    config.height=400
    assert.throws(inserts,/высоты вставок/)
})

function testCatalog() {
    const item=name=>({name,price:100})
    const items=Object.fromEntries(['back','edge','rail','socket','pin','screw','angle','slides','track2','track3','rollers','stop','damper','brush','inlayMirror','glass','gasket'].map(key=>[key,item(key)]))
    return {items,profiles:{graphite:item('profile')},boards:{oak:item('oak'),cashmere:item('cashmere')},handles:{black:item('handle')},hinges:{}}
}

test('the estimate counts framed inserts, track pairs and per-door hardware independently per wing',()=>{
    const config=structuredClone(slidingDefaults)
    const catalog=testCatalog()
    const right=structuredClone(config)
    right.sliding.soft=true
    right.sliding.tracks=3
    right.sliding.leaves[1]=['mirror','glass']
    const single=estimate(buildModel(config),config,catalog)
    const quantity=(quote,key)=>quote.lines.find(r=>r.name===key)?.quantity
    assert.equal(quantity(single,'rollers'),3)
    assert.equal(quantity(single,'track2'),2.068)
    assert.equal(quantity(single,'inlayMirror'),654*2204/1e6)
    assert.equal(quantity(single,'damper'),undefined)
    assert.equal(quantity(single,'profile · стойки'),13.488)
    assert.equal(quantity(single,'profile · поперечины'),3.928)
    assert.equal(quantity(single,'Вставка ЛДСП 10 мм · cashmere'),2*655*2204/1e6)
    config.corner={right,leftGap:0,rightGap:0}
    const both=cornerAssembly(config,catalog,'right')
    const quote=both.right.quote
    assert.equal(quantity(quote,'track3'),2.068)
    assert.equal(quantity(quote,'damper'),3)
    assert.equal(quantity(quote,'profile · разделители'),.654)
    assert.equal(quantity(quote,'glass'),654*1095/1e6)
    assert.equal(both.total,Math.round((single.cost+quote.cost)*1.4))
})

const bare={left:false,right:false,top:false,bottom:false,back:false}

test('trim is priced once, clearance stays empty and the tracks follow the actual aperture',()=>{
    const mounting={clearance:{left:5,right:10,top:20,back:15},filler:{left:45,right:60,top:80,bottom:50},board:'oak'}
    const config={...slidingDefaults,builtIn:{...bare,left:true,top:true,back:true},mounting}
    const m=buildModel(config)
    assert.deepEqual([m.bounds.start,m.bounds.end,m.bounds.ceiling,m.bounds.floor],[66,70,116,50])
    assert.deepEqual([m.sliding.width,m.sliding.height,m.sliding.doors[0].height],[1964,2234,2194])
    assert.deepEqual(m.parts.filter(p=>p.name==='Задняя стенка').map(p=>[p.length,p.width]),[[2250,1980]])
    const reference=buildModel({...config,mounting:undefined,width:1980,height:2250})
    assert.deepEqual(m.bays.map(b=>b.access),reference.bays.map(b=>b.access))
    assert.equal(m.hardware.angle,reference.hardware.angle)
    assert.equal(m.bounds.depth,668)
    const quote=estimate(m,config,testCatalog())
    assert.equal(quote.lines.find(r=>r.name==='track2').quantity,1.964)
    assert.equal(quote.lines.find(r=>r.name==='Доборы · oak').quantity,(2380*105+1980*130)/1e6)
    assert.equal(quote.lines.filter(r=>r.name==='Фасады · oak').length,0)
    const left={...config,corner:{leftGap:75,rightGap:90,right:{...slidingDefaults,builtIn:bare,mounting:{clearance:{back:24}}}}}
    const assembly=cornerAssembly(left,testCatalog(),'left')
    assert.equal(assembly.leftWall,2100+75+650+24)
    assert.equal(assembly.rightWall,2100+90+668)
    assert.equal(assembly.left.model.parts.find(p=>p.name==='Угловая планка').length,2380)
})

test('all shell and trim combinations leave the sliding track and drawer access origin aligned',()=>{
    for(let mask=0;mask<32;mask++) {
        const builtIn=Object.fromEntries(Object.keys(bare).map((key,i)=>[key,!!(mask & (1<<i))]))
        for(const joint of ['vertical','horizontal']) {
            const mounting={joint,clearance:{left:6,right:8,top:13,bottom:2},filler:{left:55,right:40,top:90,bottom:60}}
            const m=buildModel({...slidingDefaults,builtIn,mounting})
            const fit=m.bounds.fit
            assert.equal(fit.strips.reduce((a,s)=>a+s.length*s.size,0)+fit.width*fit.height,(m.w-14)*(m.h-15))
            assert.equal(m.bays[0].x,61+(builtIn.left?16:0))
            assert.equal(m.bays.at(-1).x+m.bays.at(-1).width,m.w-48-(builtIn.right?16:0))
            assert.equal(m.sliding.height,m.h-103-62-(builtIn.top?16:0)-(builtIn.bottom?96:0))
            assert.equal(m.bays[1].blocks[0].raised,!builtIn.bottom)
        }
    }
})

test('every shell combination keeps the opening, drawer coordinates, cuts and tracks in agreement',()=>{
    for(const thickness of [16,18]) for(let mask=0;mask<32;mask++) {
        const builtIn=Object.fromEntries(Object.keys(bare).map((key,i)=>[key,!!(mask & (1<<i))]))
        const config={...slidingDefaults,builtIn,thickness,plinth:90,width:2111,leftBoard:'oak',rightBoard:'oak'}
        const m=buildModel(config)
        const {left,right,top,bottom,back}=builtIn
        const width=2111-(left+right)*thickness
        const height=2400-(top+bottom)*thickness-(bottom?90:0)
        const cuts=name=>m.parts.filter(p=>p.name===name)
        assert.equal(m.bays[0].x,left?thickness:0)
        assert.equal(m.bays.at(-1).x+m.bays.at(-1).width,2111-(right?thickness:0))
        assert.equal(m.bays[0].ceiling,top?thickness:0)
        assert.equal(m.bays[0].floor,2400-(bottom?90+thickness:0))
        assert.equal(cuts('Боковина левая').length,Number(left))
        assert.equal(cuts('Боковина правая').length,Number(right))
        assert.equal(cuts('Задняя стенка').length,Number(back))
        assert.equal(cuts('Дно ящика')[0].count,2)
        assert.equal(cuts('Цоколь').length,Number(bottom))
        assert.equal(cuts('Полка под ящиками').length,Number(!bottom))
        const panels=m.parts.filter(p=>['Крышка и дно','Крышка','Дно'].includes(p.name))
        assert.equal(panels.reduce((s,p)=>s+p.count,0),top+bottom)
        assert.ok(panels.every(p=>p.length===width))
        assert.equal(cuts('Перегородка')[0].length,height)
        assert.equal(m.sliding.width,width)
        assert.equal(m.sliding.doors[0].height,height-40)
        assert.equal(m.bounds.depth,back?653:650)
        const bay=m.bays[1],drawer=bay.drawers[0]
        assert.equal(bay.access.blocked,0)
        assert.ok(drawer.frontX>=m.bays[0].x+bay.access.from)
        assert.ok(drawer.frontX+drawer.frontWidth<=m.bays[0].x+bay.access.to)
        const quote=estimate(m,config,testCatalog())
        assert.equal(quote.lines.find(r=>r.name==='track2').quantity,width/1000)
        assert.ok(Number.isFinite(quote.total))
    }
})

test('bare niche retains only local drawer bases and substitutes mounting brackets for missing supports',()=>{
    const config={...slidingDefaults,builtIn:bare}
    const m=buildModel(config)
    assert.equal(m.hardware.angle,18)
    assert.equal(m.hardware.pin,22)
    assert.equal(m.hardware.screw,24)
    const bay=m.bays[1],block=bay.blocks[0]
    assert.equal(block.base,0)
    assert.equal(m.h-block.top,392)
    const move=blockMovement(bay,block,m.h,m.t)
    assert.equal(move.clamp(-2),0)
    assert.equal(move.forGap('above',block.above),0)
    assert.equal(move.forGap('above',block.above-10),10)
    const empty={...config,sections:[{rail:false,shelves:0}]}
    const onlyDoors=buildModel(empty)
    assert.deepEqual(onlyDoors.parts,[])
    assert.equal(onlyDoors.hardware.screw,0)
    assert.equal(onlyDoors.hardware.angle,0)
    assert.ok(!estimate(onlyDoors,empty,testCatalog()).lines.some(r=>['angle','back','edge','screw','pin'].includes(r.name)))
})

test('shelves and partitions follow the niche ceiling and floor across joined openings',()=>{
    const config=structuredClone(slidingDefaults)
    config.builtIn=bare
    config.sections[0].upper={type:'open',span:2,level:400,count:1}
    config.sections[0].lower={type:'open',span:2,level:408,count:1}
    const m=buildModel(config)
    assert.equal(m.uppers[0].top,400)
    assert.deepEqual(m.uppers[0].positions,[192])
    assert.equal(m.lowers[0].clear,400)
    assert.deepEqual(m.lowers[0].positions,[2192])
    assert.equal(m.bays[1].ceiling,416)
    assert.equal(m.bays[1].floor,1984)
    assert.equal(m.parts.find(p=>p.name==='Перегородка').length,1568)
    assert.ok(!m.parts.some(p=>p.name==='Полка под ящиками'))
})

test('only an installed back adds 3 mm to the adjacent wall of a corner',()=>{
    const right={...slidingDefaults,width:1500,depth:600}
    const config={...slidingDefaults,builtIn:bare,corner:{leftGap:75,rightGap:90,right}}
    const m=cornerAssembly(config,testCatalog(),'left')
    assert.equal(m.leftWall,2778)
    assert.equal(m.rightWall,2240)
    assert.equal(m.left.model.sliding.width,2100)
    assert.equal(m.right.model.sliding.width,1468)
})
