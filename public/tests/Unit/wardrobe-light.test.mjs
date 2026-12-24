import test from 'node:test'
import assert from 'node:assert/strict'
import {buildModel,defaults,estimate} from '../../public/js/wardrobe-model.js'
import {slidingDefaults} from '../../public/js/sliding-model.js'
import {lightTypes,newLight} from '../../public/js/wardrobe-light.js'
import {lightExposed} from '../../public/js/wardrobe-light-view.js'
import {cornerAssembly} from '../../public/js/wardrobe-corner.js'

const light=(type,opts={})=>({...newLight(type),...opts})
const item=name=>({name,price:100})
const catalog={boards:{oak:item('oak'),cashmere:item('cashmere')},handles:{black:item('handle')},hinges:{soft:item('hinge')},
    items:new Proxy({},{get:(_,key)=>item(key)})}
const single={...defaults,width:1000,sections:[{rail:false,shelves:2,shelfHeights:[1500,850]}]}
const bare={left:false,right:false,top:false,bottom:false,back:false}

test('light cut lengths, operations, full-load power and pricing follow real board widths',()=>{
    const zone=light('shelves',{control:'open',exit:'end',profile:'ledInset',brightness:25})
    const config={...single,lighting:[zone]}
    const m=buildModel(config),p=m.lighting
    assert.deepEqual(p.zones[0].fixtures.map(f=>[f.x,f.y,f.z,f.length]),[[37,616,60,926],[37,1266,60,926]])
    assert.deepEqual(p.items,{ledWarm:1.852,ledInset:1.852,ledGroove:1.852,cableHole:2,ledWire:2,ledControl_open:1,ledSupply30:1})
    assert.equal(p.required,22)
    const quote=estimate(m,config,catalog)
    const baseline=estimate(buildModel(single),single,catalog)
    assert.equal(quote.cost-baseline.cost,1155)
    assert.equal(buildModel({...config,lighting:[{...zone,brightness:100}]}).lighting.watts,p.watts)
    assert.equal(buildModel({...config,width:1200}).lighting.length,2252)
})

test('all eight fixture types coexist and the two wings have separate supplies',()=>{
    const lighting=Object.keys(lightTypes).map(type=>light(type))
    for(const settings of [defaults,slidingDefaults]) {
        const {zones,spots,required,rating,supplies,items}=buildModel({...settings,lighting}).lighting
        assert.ok(zones.every(z=>!z.error && z.fixtures.length))
        assert.equal(spots,6)
        assert.equal(items.ledControl_open,2)
        assert.ok(rating*supplies>=required)
    }
    const right={...single,lighting:[light('spots',{count:4})]}
    const left={...single,lighting:[light('top')],corner:{leftGap:75,rightGap:70,right}}
    const assembly=cornerAssembly(left,catalog,'left')
    assert.equal(assembly.left.model.lighting.length,928)
    assert.equal(assembly.right.model.lighting.watts,12)
    assert.equal(assembly.right.model.lighting.items.ledSpot,4)
    for(const wing of [assembly.left,assembly.right]) assert.equal(wing.quote.lines.find(r=>r.name==='ledSupply30').quantity,1)
})

test('vertical strips break at shelves, door joints and blocks and stay behind sliding tracks',()=>{
    const config={...slidingDefaults,lighting:[light('vertical',{target:'s1',side:'left'})]}
    const m=buildModel(config),bay=m.bays[1]
    const runs=m.lighting.zones[0].fixtures
    assert.equal(runs.length,4)
    for(const f of runs) {
        assert.equal(f.z,140)
        assert.equal(f.x,bay.x)
        assert.ok(f.y+f.length<=bay.blocks[0].top-20)
        assert.ok(bay.positions.every(y=>f.y>=y+36 || f.y+f.length<=y-20))
    }
    const m2=buildModel({...single,sections:[{shelves:0,rail:false,doorSplits:[1100]}],lighting:[light('vertical')]})
    assert.equal(m2.lighting.zones[0].fixtures.length,4)
})

test('zone references survive geometry edits or report the missing component instead of charging it',()=>{
    const lighting=[light('shelves',{target:'s0',level:2}),light('shelves',{target:'s0',level:2}),light('rod')]
    const p=buildModel({...single,lighting}).lighting
    assert.equal(p.zones[0].fixtures.length,1)
    assert.match(p.zones[1].error,/Пересечение/)
    assert.match(p.zones[2].error,/Нет подходящего/)
    assert.equal(p.items.ledWire,2)
    assert.equal(p.length,926)
    const removed=buildModel({...single,sections:[{shelves:1,rail:false}],lighting}).lighting
    assert.equal(removed.length,0)
    assert.deepEqual(removed.items,{})
    const invalid=[light('top',{trim:480}),light('spots',{count:0}),light('top',{offset:555}),light('rod',{target:'s8'})]
    assert.ok(buildModel({...single,lighting:invalid}).lighting.zones.every(p=>p.error))
})

test('niche supports and shelf clearances constrain the allowed light profiles',()=>{
    const lighting=[light('crown'),light('plinth'),light('top',{profile:'ledInset'}),light('vertical',{offset:170})]
    const p=buildModel({...single,builtIn:bare,lighting}).lighting
    assert.ok(p.zones.every(z=>z.error))
    const m=buildModel({...slidingDefaults,builtIn:bare,lighting:[light('vertical',{profile:'ledInset'}),light('top')]})
    assert.match(m.lighting.zones[0].error,/боковины/)
    assert.match(m.lighting.zones[1].warnings[0],/крыши/)
    const fitted=buildModel({...single,builtIn:{...bare,top:true},mounting:{clearance:{top:30},filler:{left:70}},lighting:[light('crown')]})
    assert.equal(fitted.lighting.zones[0].fixtures[0].y,30)
    assert.equal(fitted.lighting.length,858)
})

test('shared upper and lower targets follow their own clear openings and not the adjacent doors',()=>{
    const upper={span:2,type:'open',level:360,count:1},lower={span:2,type:'drawers',level:540,count:2}
    const sections=[{rail:false,shelves:1,upper,lower},{rail:false,shelves:1}]
    const lighting=[light('shelves',{target:'u0'}),light('drawers',{target:'l0',level:2})]
    const m=buildModel({...defaults,sections,lighting})
    const [shelf,drawer]=m.lighting.zones
    assert.equal(shelf.fixtures[0].y,m.uppers[0].positions[0]+16)
    assert.equal(drawer.fixtures[0].drawer,m.lowers[0].drawers[1].motionKey)
    assert.equal(drawer.fixtures.length,1)
    const sensor=light('shelves',{control:'open',target:'u0'})
    assert.match(buildModel({...defaults,sections,lighting:[sensor]}).lighting.zones[0].error,/нет двери/)
    upper.type='doors'
    assert.equal(buildModel({...defaults,sections,lighting:[sensor]}).lighting.items.ledControl_open,1)
})

test('sensors use uncovered space across every sliding lane and the correct hinged bay',()=>{
    for(const config of [defaults,slidingDefaults]) {
        const m=buildModel(config)
        const target=m.lighting.targets[1]
        assert.equal(lightExposed(m,target,()=>0,'all'),false)
        assert.equal(lightExposed(m,target,()=>0,'none'),true)
        const offsets=m.sliding?new Map(m.sliding.doors.map((d,i)=>[d.key,m.bays[1].access.offsets[i]])):new Map([[m.bays[1].doors[0].key,1]])
        assert.equal(lightExposed(m,target,key=>offsets.get(key)??0,'all'),true)
        if(!m.sliding) assert.equal(lightExposed(m,m.lighting.targets[0],key=>offsets.get(key)??0,'all'),false)
    }
})
