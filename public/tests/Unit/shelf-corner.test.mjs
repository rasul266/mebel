import test from 'node:test'
import assert from 'node:assert/strict'
import {newCorner,splitLegacyCorner,wingData,cornerPlan,cornerWarning,combinedEstimateInput,shelfLevels,transferLevels} from '../../public/js/shelf-corner.js'
import {generate,estimate,bounds} from '../../public/js/shelf-model.js'
import {openings,emptyModule,setKind} from '../../public/js/shelf-openings.js'

test('two wall runs meet across their full depth, with local x increasing in opposite directions',()=>{
    const {left,right,corner}=newCorner(false,'oak',18)
    const plan=cornerPlan(bounds(left.parts),bounds(right.parts),corner)
    assert.deepEqual(plan.left.world(0,0,0),[0,0,900])
    assert.deepEqual(plan.left.world(640,0,260),plan.right.world(260,0,260))
    assert.deepEqual(plan.right.world(1200,0,0),[1200,0,0])
    assert.deepEqual(plan.box,{x:0,y:0,z:0,width:1200,height:900,depth:900})
})

test('legacy corner pairs can be separated without losing panel sizes, handedness or edge treatment',()=>{
    for(const flipped of [false,true]) {
        const recipe={layout:'corner',width:1030,height:940,depth:850,arm:240,rows:3,columns:1,board:'oak',thickness:18,back:false,flipped}
        const parts=generate(recipe)
        const {left,right,corner}=splitLegacyCorner({parts,recipe,modules:[]})
        const plan=cornerPlan(bounds(left.parts),bounds(right.parts),corner)
        assert.equal(plan[flipped?'left':'right'].length,1030)
        assert.equal(plan[flipped?'right':'left'].length,850)
        assert.equal((flipped?right:left).parts[0].edge,'all')
        assert.equal(left.parts.length+right.parts.length,parts.length)
    }
})

test('changing the joint, lift and clearance never resizes the panels',()=>{
    const {left,right,corner}=newCorner(true,'oak',16)
    const a=bounds(left.parts),b=bounds(right.parts)
    const first=cornerPlan(a,b,{...corner,joint:'left',gap:45,leftLift:600})
    assert.equal(first.left.length,a.width)
    assert.equal(first.right.start,a.depth+45)
    assert.equal(first.box.height,2200)
    assert.deepEqual(first.left.world(0,100,0),[0,700,a.width])
    const clear=cornerPlan(a,b,{...corner,joint:'clear',gap:60})
    assert.equal(clear.left.start,b.depth+60)
    assert.equal(clear.right.start,a.depth+60)
    assert.equal(clear.box.width,a.depth+60+b.width)
    assert.equal(clear.left.length-clear.left.start,a.width)
})

test('custom elevations remain independent across sections, size changes and the perpendicular run',()=>{
    const {left,right}=newCorner(true,'oak',18)
    const original=structuredClone(left)
    const levels=shelfLevels(right.parts,right.recipe)
    right.parts[levels[0].index].y=460
    const next={...right.recipe,width:1700,depth:400,rows:6}
    const parts=generate(next)
    transferLevels(right.parts,right.recipe,parts,next)
    const adjusted=shelfLevels(parts,next)
    assert.equal(adjusted[0].y,460)
    assert.notEqual(adjusted.find(l=>l.column===2 && l.level===1).y,460)
    assert.deepEqual(left,original)
    const short={...next,height:1000}
    assert.throws(()=>transferLevels(right.parts,right.recipe,generate(short),short),RangeError)
})

test('each wing has its own opening indices and corner warnings depend on placement',()=>{
    const {left,right,corner}=newCorner(true,'oak',18)
    const m=emptyModule(openings(right.parts).at(-2).refs)
    setKind(m,'left')
    right.modules.push(m)
    const a=wingData(left),b=wingData(right)
    assert.equal(a.layout.fitted.length,0)
    assert.equal(b.layout.fitted.length,1)
    assert.match(cornerWarning({left:a,right:b},cornerPlan(a.box,b.box,corner)),/Правая/)
    assert.equal(cornerWarning({left:a,right:b},cornerPlan(a.box,b.box,{...corner,joint:'clear',gap:60})),'')
})

test('the quote includes both runs and one markup without counting the room walls',()=>{
    const {left,right}=newCorner(false,'oak',18)
    const m=emptyModule(openings(left.parts)[0].refs)
    m.back='white'
    left.modules.push(m)
    const {config,spec}=combinedEstimateInput(wingData(left),wingData(right),20)
    const catalog={boards:{oak:{name:'oak',price:100},white:{name:'white',price:110}},items:{
        edge:{name:'edge',price:5},bracket:{name:'bracket',price:2},screw:{name:'screw',price:1}
    }}
    const quote=estimate(config,catalog,spec)
    assert.equal(config.parts.length,8)
    assert.equal(quote.lines.find(l=>l.name.startsWith('oak')).quantity,(640+1200)*260*4/1e6)
    assert.equal(quote.lines.find(l=>l.name==='bracket').quantity,16)
    assert.equal(quote.lines.find(l=>l.name==='screw').quantity,4)
    assert.equal(quote.total,Math.round(quote.cost*1.2))
})
