import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,conflict,mirror,bounds,cut,estimate,templates} from '../../public/js/shelf-model.js'
import {emptyModule,openings} from '../../public/js/shelf-openings.js'
import {newCorner,wingData,cornerPlan,estimateRuns} from '../../public/js/shelf-corner.js'
import {specialTemplates} from '../../public/js/shelf-special.js'
import {defaultLight,defaultSupport,lightRuns,transferLights} from '../../public/js/shelf-equipment.js'

function build(layout,options={}) {
    return generate({layout,board:'oak',thickness:18,back:false,...(specialTemplates[layout]??templates[layout]),...options})
}

test('special layouts support reflection, both thicknesses and rear panels',()=>{
    for(const layout of Object.keys(specialTemplates)) for(const thickness of [16,18]) for(const back of [false,true]) {
        const parts=build(layout,{thickness,back})
        assert.equal(conflict(parts),null,layout)
        assert.equal(conflict(mirror(parts)),null,layout)
        assert.deepEqual(mirror(mirror(parts)),parts)
        assert.ok(parts.every(p=>p.width>0 && p.height>0 && p.depth>0 && cut(p).area>0))
        if(layout!=='honey') assert.ok(openings(parts).length,layout)
    }
    assert.throws(()=>build('attic',{low:2400}))
    assert.throws(()=>build('doorway',{clear:2470}))
    assert.throws(()=>build('desk',{worktop:250}))
    assert.throws(()=>build('honey',{width:10000,columns:10}))
    assert.equal(cut(build('honey')[0]).area,6*240*230)
    assert.equal(cut(build('attic')[0]).length,Math.ceil(Math.hypot(2400,1200)))
    assert.equal(bounds(build('desk')).depth,620)
    assert.ok(build('floating').every(p=>p.mount==='hidden'))
})

test('portal openings keep the specified clear size and a walk-through has separate bases',()=>{
    const parts=build('window',{span:1210,clear:1450,sill:710})
    assert.ok(openings(parts).some(c=>c.width===1210 && c.height===1450 && c.y===710))
    const support={...defaultSupport(),kind:'plinth'}
    const run=wingData({parts:build('doorway'),modules:[],support})
    assert.equal(run.box.height,2580)
    assert.equal(run.fittings.cuts.reduce((n,p)=>n+p.count,0),8)
    assert.ok(run.fittings.scene.every(p=>p.x+p.width<=510 || p.x>=1490))
})

test('skirting cuts are local, reversible, and account for support and lift',()=>{
    const parts=build('rack',{columns:1})
    const before=structuredClone(parts)
    const support={...defaultSupport(),notchH:100,notchD:25}
    const data={parts,support,modules:[]}
    const {panels,operations}=wingData(data).fittings
    assert.deepEqual(panels[0].notch,{height:100,depth:25})
    assert.equal(cut(panels[0]).area,1450*320-100*25)
    assert.equal(panels[1].depth,295)
    assert.equal(operations.length,3)
    assert.deepEqual(parts,before)
    const light={...defaultLight(),offset:300}
    assert.equal(lightRuns(panels[0],light,1)[0].start,120)
    support.kind='plinth'
    support.height=80
    assert.equal(wingData(data,10).fittings.panels[0].notch.height,10)
    assert.equal(wingData(data,20).fittings.operations.length,0)
    assert.equal(wingData(data,20).fittings.scene[1].z,25)
    assert.equal(wingData(data,110).fittings.scene[1].z,0)
    for(const kind of ['footWood','footMetal','footWheel','footAdjust']) {
        Object.assign(support,{kind,pairs:3})
        assert.equal(wingData(data).fittings.items.find(i=>i.key===kind).quantity,6)
    }
    support.margin=590
    assert.ok(wingData(data).fittings.error)
})

test('two separated runs on a U-shaped shelf are measured separately',()=>{
    const p=build('single')[0]
    p.contour=[[0,0],[900,0],[900,260],[600,260],[600,100],[300,100],[300,260],[0,260]].map(([x,z])=>({x,z,r:0}))
    const runs=lightRuns(p,defaultLight(),1)
    assert.deepEqual(runs.map(r=>[r.start,r.length]),[[20,260],[620,260]])
    assert.equal(lightRuns(p,{...defaultLight(),trim:150},1).length,0)
})

test('light follows shelf resizing, mirror and internal shelves with lengths reflected in the quote',()=>{
    const parts=build('bookcase')
    parts[2].light={...defaultLight(),cable:'start'}
    const after=build('bookcase',{width:1200})
    transferLights(parts,after)
    assert.equal(mirror(after)[2].light.cable,'end')
    const m=emptyModule(openings(after).at(-1).refs)
    Object.assign(m,{inside:2,light:{...defaultLight(),profile:'ledSurface'}})
    const data={parts:after,markup:0,modules:[m]}
    const run=wingData(data)
    assert.deepEqual(run.fittings.lights.map(l=>l.length),[1124,1122,1122])
    const item=key=>({name:key,price:100})
    const catalog={boards:{oak:item('oak')},items:Object.fromEntries(['pin','screw','edge','ledWarm','ledInset','ledSurface','ledGroove','cableHole'].map(k=>[k,item(k)]))}
    const quote=estimate(data,catalog)
    const combined=estimateRuns([run],0)
    assert.deepEqual(quote,estimate(combined.config,catalog,combined.spec))
    const quantity=key=>quote.lines.find(i=>i.name===key).quantity
    assert.equal(quantity('cableHole'),1)
    assert.equal(quantity('ledGroove'),1.124)
    assert.equal(quantity('ledSurface'),2.244)
})

test('third wall runs outwards, faces the centre, and sets overall depth and height',()=>{
    const {left,right,corner,end}=newCorner(true,'oak',18,true)
    end.support={...defaultSupport(),kind:'footAdjust'}
    corner.endLift=500
    corner.gap=60
    const plan=cornerPlan(wingData(left).box,wingData(right).box,corner,wingData(end).box)
    assert.deepEqual(plan.end.world(0,0,320),[2280,600,410])
    assert.deepEqual(plan.end.world(1080,1800,0),[2600,2400,1490])
    assert.equal(plan.box.height,2400)
    assert.equal(plan.box.depth,1490)
})
