import test from 'node:test'
import assert from 'node:assert/strict'
import {templates,generate,mirror,fillOpening,estimate} from '../../public/js/shelf-model.js'
import {openings,buildOpenings,emptyModule,setKind,resizeModules,reflectModule,fitModule,drawerBox,slats,specification,doorSpan,planDoors} from '../../public/js/shelf-openings.js'

const frame=(layout,overrides={})=>generate({layout,...templates[layout],board:'oak',thickness:18,arm:260,back:false,...overrides})
function fill(cell,kind,count) {
    const m=emptyModule(cell.refs)
    setKind(m,kind,count)
    return m
}

test('one shared door covers two bays and the shelf edge without changing the frame or interiors',()=>{
    const parts=frame('bookcase'),original=structuredClone(parts)
    const cells=openings(parts),pair=fill(cells[4],'pair'),upper=emptyModule(cells[3].refs)
    pair.inside=2
    pair.fronts[0].board='blue'
    upper.back='sage'
    const modules=[pair,upper]
    const selected=buildOpenings(parts,modules).cells.slice(3)
    const plan=planDoors(parts,modules,selected,'left')
    assert.equal(plan.replaced,1)
    assert.equal(pair.kind,'pair')
    assert.deepEqual(parts,original)
    const layout=buildOpenings(parts,plan.modules)
    assert.deepEqual(layout.issues,[])
    const [inside,rear,door]=layout.fitted
    assert.equal(inside.shelves.length,2)
    assert.equal(rear.rear.board,'sage')
    assert.equal(door.leaves.length,1)
    assert.equal(door.leaves[0].height,cells[3].height+18+cells[4].height-4)
    assert.equal(door.leaves[0].board,'blue')
    assert.deepEqual(layout.cells.slice(3).map(c=>c.index),[2,2])
    assert.equal(specification(layout.fitted).cuts.filter(c=>c.name.startsWith('Дверца')).length,1)
    assert.deepEqual(buildOpenings(parts,plan.modules.slice(0,2)).issues,[])
})

test('a rectangular group supports a pair, resizing, reflection and a later change of members',()=>{
    const parts=frame('rack'),cells=openings(parts)
    const {modules,span}=planDoors(parts,[],[cells[0],cells[1],cells[3],cells[4]],'pair')
    assert.equal(span.width,cells[0].width+18+cells[1].width)
    const layout=buildOpenings(parts,modules)
    assert.equal(layout.fitted[0].leaves.length,2)
    assert.deepEqual(buildOpenings(mirror(parts),modules.map(reflectModule)).issues,[])
    const taller=frame('rack',{height:1900,rows:5,columns:4})
    const resized=buildOpenings(taller,resizeModules(cells,taller,modules))
    assert.deepEqual(resized.issues,[])
    assert.equal(resized.fitted[0].members.length,4)
    const edited=planDoors(parts,modules,layout.cells.slice(0,2),'left',0)
    assert.equal(edited.modules.length,1)
    assert.equal(buildOpenings(parts,edited.modules).cells[3].index,undefined)
})

test('groups reject gaps, overlaps, inconsistent planes and fixed panels',()=>{
    const parts=frame('rack'),cells=openings(parts)
    for(const selection of [[0],[0,2],[0,4],[0,0],[0,1,3]]) {
        assert.throws(()=>doorSpan(parts,selection.map(i=>cells[i])),RangeError)
    }
    assert.throws(()=>doorSpan(parts,[cells[0],{...cells[1],front:400}]),RangeError)
    const decor=fill(cells[0],'decor')
    const selected=buildOpenings(parts,[decor]).cells.slice(0,2)
    assert.throws(()=>planDoors(parts,[decor],selected,'pair'),RangeError)
    const plan=planDoors(parts,[],cells.slice(0,2),'pair')
    assert.equal(buildOpenings(parts,[...plan.modules,decor]).issues.length,1)
})

test('drawers and shelves in separate bays coexist under a shared front in either module order',()=>{
    const parts=frame('bookcase'),cells=openings(parts)
    const bottom=emptyModule(cells[4].refs),drawers=fill(cells[3],'drawers')
    bottom.inside=2
    bottom.back='white'
    drawers.fronts[0].pitch=140
    drawers.fronts[0].finish='slats'
    drawers.fronts[1].handle='push'
    const selected=buildOpenings(parts,[bottom,drawers]).cells.slice(2)
    const plan=planDoors(parts,[bottom,drawers],selected,'pair')
    for(const modules of [plan.modules,[...plan.modules].reverse()]) {
        const layout=buildOpenings(parts,modules)
        assert.deepEqual(layout.issues,[])
        const [upper,middle,lower]=layout.cells.slice(2)
        assert.equal(upper.content,undefined)
        assert.equal(middle.group,lower.group)
        assert.equal(modules[middle.group].kind,'pair')
        assert.equal(modules[middle.content],drawers)
        assert.equal(modules[lower.content],bottom)
        const inner=layout.fitted.find(u=>u.m===drawers)
        assert.equal(inner.inset,62)
        assert.equal(inner.length,250)
        assert.equal(inner.leaves[0].height,140)
        assert.equal(inner.leaves[0].z+18+32+8,middle.front-2)
        assert.equal(drawerBox(inner,inner.leaves[0]).z,8)
        assert.equal(layout.fitted.find(u=>u.m===bottom).shelves.length,2)
        const spec=specification(layout.fitted)
        assert.equal(spec.items.filter(i=>i.key==='slides' && i.detail==='250 мм').length,2)
        assert.equal(spec.cuts.filter(c=>c.name.startsWith('Фасад внутреннего ящика')).length,2)
    }
    const exposed=buildOpenings(parts,[drawers]).fitted[0]
    assert.equal(exposed.inset,0)
    assert.equal(exposed.length,300)
})

test('internal slides account for the back panel, handle and front thickness',()=>{
    const parts=frame('rack',{depth:195}),cells=openings(parts)
    const drawers=fill(cells[0],'drawers',1)
    drawers.back='white'
    const members=buildOpenings(parts,[drawers]).cells.slice(0,2)
    assert.throws(()=>planDoors(parts,[drawers],members,'left'),RangeError)
    drawers.fronts[0].handle='push'
    const {modules}=planDoors(parts,[drawers],members,'left')
    const layout=buildOpenings(parts,modules)
    assert.equal(layout.fitted[0].length,150)
    assert.equal(drawerBox(layout.fitted[0],layout.fitted[0].leaves[0]).z,23)
    assert.equal(buildOpenings(frame('rack',{depth:194}),modules).issues.length,1)
    assert.equal(buildOpenings(parts,[...modules,drawers]).issues.length,1)
})

test('finds gaps in closed, stepped, staggered and open-sided frames',()=>{
    for(const [layout,n] of Object.entries({single:0,wall:2,rack:12,box:1,offset:6,steps:10,zigzag:4,bookcase:5})) {
        const parts=frame(layout),cells=openings(parts)
        assert.equal(cells.length,n,layout)
        assert.deepEqual(buildOpenings(parts,cells.map(c=>fill(c,'left'))).issues,[])
    }
})

test('the base stays below adjustable book rows, independent of frame dimensions and rear panel',()=>{
    const cells=openings(frame('bookcase'))
    const pair=fill(cells.at(-1),'pair')
    pair.fronts[1].finish='glass'
    const parts=frame('bookcase',{width:1001,base:545,rows:6,back:true})
    const [m]=resizeModules(cells,parts,[pair])
    const {cell,leaves}=buildOpenings(parts,[m]).fitted[0]
    assert.deepEqual([cell.y,cell.height,cell.depth],[18,545,302])
    assert.deepEqual(leaves.map(f=>[f.width,f.height,f.finish]),[[479,541,'plain'],[480,541,'glass']])
    assert.throws(()=>resizeModules(cells,frame('bookcase',{rows:3}),[fill(cells[0],'up')]),RangeError)
    assert.throws(()=>frame('bookcase',{base:2050}),RangeError)
})

test('a divider invalidates only the affected module and creates two new editable cells',()=>{
    const parts=frame('rack'),cells=openings(parts)
    const modules=[fill(cells[0],'left'),fill(cells[1],'drawers')]
    const added=fillOpening(parts,'side',cells[0].x+100,cells[0].y+100,18,'oak',1)
    const result=buildOpenings([...parts,...added],modules)
    assert.equal(result.cells.length,13)
    assert.deepEqual(result.issues.map(i=>i.index),[0])
    assert.equal(result.fitted[0].m,modules[1])
    assert.equal(buildOpenings(parts,[modules[0],modules[0]]).issues.length,1)
})

test('mirroring swaps hinges, boundary references and individual pair finishes',()=>{
    const parts=frame('offset'),cells=openings(parts)
    const pair=fill(cells[0],'pair'),door=fill(cells[1],'right')
    pair.fronts[0].board='walnut'
    const flipped=[pair,door].map(reflectModule)
    assert.deepEqual(flipped.map(reflectModule),[pair,door])
    const {fitted,issues}=buildOpenings(mirror(parts),flipped)
    assert.deepEqual(issues,[])
    assert.equal(fitted[0].leaves[1].board,'walnut')
    assert.equal(fitted[1].leaves[0].swing,'left')
})

test('fixed and automatic drawer fronts share the opening including every reveal',()=>{
    const [cell]=openings(frame('box',{height:601,depth:340}))
    const m=fill(cell,'drawers',3)
    m.back='white'
    m.fronts[1].pitch=140
    const unit=fitModule(cell,m)
    assert.deepEqual(unit.leaves.map(f=>f.height),[208,140,209])
    assert.equal(unit.leaves[2].y,cell.y+2)
    assert.equal(unit.length,300)
    assert.equal(drawerBox(unit,unit.leaves[1]).height,110)
    const spec=specification([unit])
    assert.equal(spec.items.filter(i=>i.key==='slides').length,3)
    assert.equal(spec.cuts.reduce((n,c)=>n+c.count,0),16)
    assert.throws(()=>fitModule({...cell,depth:172},m),RangeError)
    m.fronts[0].pitch=150
    m.fronts[2].pitch=150
    assert.throws(()=>fitModule(cell,m),RangeError)
    m.fronts[2].pitch=0
    m.fronts[0].pitch=380
    assert.throws(()=>fitModule(cell,m),RangeError)
})

test('door specification includes frames, inserts, shelf pins, backing, lifts and push hardware',()=>{
    const parts=frame('bookcase'),cells=openings(parts)
    const pair=fill(cells.at(-1),'pair'),up=fill(cells[0],'up')
    pair.back='white'
    pair.inside=2
    Object.assign(pair.fronts[0],{finish:'glass',handle:'push'})
    pair.fronts[1].finish='mirror'
    up.fronts[0].finish='milled'
    const {fitted}=buildOpenings(parts,[pair,up])
    const {items,cuts}=specification(fitted)
    const qty=key=>items.filter(i=>i.key===key).reduce((n,i)=>n+i.quantity,0)
    assert.equal(qty('soft'),6)
    assert.equal(qty('pin'),8)
    assert.equal(qty('lift'),2)
    assert.equal(qty('push'),1)
    assert.equal(qty('glass'),349*596/1e6)
    assert.equal(qty('mirror'),429*676/1e6)
    assert.ok(qty('milling')>0)
    assert.equal(cuts.find(c=>c.board==='white').b,680)
    assert.equal(fitted[0].shelves[0].depth,282)
})

test('decor screens use the specified pitch, symmetric margins and no handles or hinges',()=>{
    const parts=frame('box'),[cell]=openings(parts)
    const m=fill(cell,'decor')
    m.fronts[0].finish='horizontal'
    const {fitted}=buildOpenings(parts,[m])
    const leaf=fitted[0].leaves[0]
    const sl=slats(leaf,32)
    assert.equal(sl.start*2+sl.size+(sl.count-1)*32,leaf.height)
    assert.equal(sl.length,leaf.width)
    assert.deepEqual(specification(fitted).items.map(i=>i.key),['slat','screw'])
    const catalog={boards:{oak:{name:'oak',price:100},sage:{name:'sage',price:200}},
        items:{edge:{name:'edge',price:10},screw:{name:'screw',price:1},slat:{name:'slat',price:125,unit:'м'}}}
    const quote=estimate({parts,modules:[m],markup:25},catalog)
    assert.equal(quote.lines.find(i=>i.name==='slat').sum,Math.round(sl.count*leaf.width/1000*125))
    assert.equal(quote.total,Math.round(quote.cost*1.25))
})
