import test from 'node:test'
import assert from 'node:assert/strict'
import {generate,conflict,bounds} from '../../public/js/shelf-model.js'
import {specialTemplates} from '../../public/js/shelf-special.js'
import {editStairSection,resizeStairs,stairSections,stairRecipe} from '../../public/js/shelf-stairs.js'
import {openings,emptyModule,setKind,resizeStairModules,buildOpenings} from '../../public/js/shelf-openings.js'
import {defaultLight,transferLights} from '../../public/js/shelf-equipment.js'

const recipe={...specialTemplates.stairs,layout:'stairs',board:'oak',thickness:18,back:false,arm:260}

test('existing stair layouts keep their original board positions when editing starts',()=>{
    for(const thickness of [16,18]) for(const back of [false,true]) {
        const r={...recipe,thickness,back}
        const sections=stairSections(r)
        assert.deepEqual(sections.map(s=>s.height),[520,940,1360,1780,2200])
        assert.deepEqual(sections.map(s=>s.gaps.length),[1,2,3,4,5])
        const before=generate(r)
        assert.deepEqual(generate(stairRecipe(r,sections)),before)
        assert.deepEqual(before.filter(p=>p.type==='shelf' && p.x===thickness).map(p=>p.y),[0,520-thickness])
    }
})

test('custom widths, heights, counts and clear gaps are local and account for all board thicknesses',()=>{
    const original=stairSections(recipe)
    let r=editStairSection(recipe,2,'width',625)
    r=editStairSection(r,2,'height',1490)
    r=editStairSection(r,2,'count',3)
    r=editStairSection(r,2,0,420)
    r=editStairSection(r,2,1,275)
    assert.deepEqual(r.stairSections[2],{width:625,height:1490,gaps:[420,275,350,355]})
    assert.equal(r.width,2567)
    for(const i of [0,1,3,4]) assert.deepEqual(r.stairSections[i],original[i])
    const parts=generate(r)
    assert.equal(conflict(parts),null)
    assert.equal(bounds(parts).width,2567)
    const cells=openings(parts).filter(c=>c.width===625).sort((a,b)=>a.y-b.y)
    assert.deepEqual(cells.map(c=>c.height),r.stairSections[2].gaps)
    r=editStairSection(r,2,3,400)
    assert.deepEqual(r.stairSections[2].gaps,[420,275,305,400])
    r=editStairSection(r,2,1,375,true)
    assert.equal(r.stairSections[2].height,1590)
    assert.deepEqual(r.stairSections[2].gaps,[420,375,305,400])
    r=editStairSection(r,2,'count',0)
    assert.deepEqual(r.stairSections[2].gaps,[1554])
    assert.throws(()=>editStairSection(r,2,'width',10000))
    assert.throws(()=>editStairSection(r,1,0,1000))
})

test('shared posts follow the taller neighbour even for descending or mixed sections',()=>{
    const r=editStairSection({...recipe,back:true},1,'height',2410)
    for(const flipped of [false,true]) {
        const parts=generate({...r,flipped})
        assert.equal(conflict(parts),null)
        assert.equal(bounds(parts).height,2410)
        assert.deepEqual(parts.filter(p=>p.type==='side').map(p=>p.height),[520,2410,2410,1780,2200,2200])
    }
    const scaled=resizeStairs(r,{...r,width:2800,height:2600,thickness:16})
    assert.deepEqual(bounds(generate(scaled)),{x:0,y:0,z:0,width:2800,height:2600,depth:350})
    const extra=resizeStairs(r,{...r,columns:6})
    assert.deepEqual(extra.stairSections.slice(0,5),r.stairSections)
    assert.equal(conflict(generate(extra)),null)
})

test('drawers, doors and lighting stay in their column after other shelves change',()=>{
    for(const flipped of [false,true]) {
        const r={...recipe,flipped}
        const before=generate(r)
        const cells=openings(before).filter(c=>c.y===18).sort((a,b)=>flipped?b.x-a.x:a.x-b.x)
        const modules=[emptyModule(cells[2].refs),emptyModule(cells[4].refs)]
        setKind(modules[0],'drawers',2)
        setKind(modules[1],'pair')
        before[cells[2].refs[3]].light=defaultLight()
        const next=editStairSection(r,0,'count',2)
        const after=generate(next)
        const mapped=resizeStairModules(before,after,modules,flipped)
        const layout=buildOpenings(after,mapped)
        assert.deepEqual(layout.issues,[])
        assert.deepEqual(layout.fitted.map(u=>u.cell.x),[cells[2].x,cells[4].x])
        transferLights(before,after,flipped)
        assert.deepEqual(after[mapped[0].refs[3]].light,defaultLight())
        const fewer=generate(resizeStairs(next,{...next,columns:4}))
        assert.throws(()=>resizeStairModules(after,fewer,mapped,flipped),/наполнение/)
    }
})
