import test from 'node:test'
import assert from 'node:assert/strict'
import {templates,generate,mirror,panel,bounds,conflict,cut,estimate,repeat,fillOpening,gaps} from '../../public/js/shelf-model.js'
import {projection} from '../../public/js/shelf-view.js'

function build(layout,options={}) {
    return generate({layout,...templates[layout],board:'oak',thickness:18,arm:260,back:false,...options})
}

for(const [layout,template] of Object.entries(templates)) {
    test(layout+' fits the requested envelope without overlaps',()=>{
        for(const thickness of [16,18]) for(const back of [false,true]) {
            const parts=build(layout,{thickness,back})
            assert.equal(conflict(parts),null)
            assert.deepEqual(bounds(parts),{
                x:0,y:0,z:0,width:template.width,depth:template.depth,
                height:layout==='single'?thickness:template.height,
            })
            assert.ok(parts.every(p=>cut(p).thickness===thickness))
        }
    })
}

test('rounding is shared between openings with full depth including a rear panel',()=>{
    const parts=build('rack',{width:1201,depth:321,back:true})
    const bottom=parts.filter(p=>p.type==='shelf' && !p.y)
    assert.deepEqual(bottom.map(p=>p.width),[376,377,376])
    assert.equal(bottom.at(-1).x+bottom.at(-1).width,1183)
    assert.deepEqual([bottom[0].z,bottom[0].depth],[18,303])
    assert.equal(cut(parts.at(-1)).edge,5302)
})

test('corner wings share a seam, moving either wing through it creates an intersection',()=>{
    const parts=build('corner',{rows:1})
    assert.equal(parts[1].depth,540)
    assert.equal(parts[1].z,260)
    parts[1].z--
    assert.deepEqual(conflict(parts),[0,1])
})

test('impossible presets explain the geometry problem',()=>{
    assert.throws(()=>build('steps',{width:70}),/Недостаточно/)
    assert.throws(()=>build('corner',{arm:800}),/крыла/)
    assert.throws(()=>build('wall',{rows:5,height:50}),/высоту/)
})

test('reflected corner changes handedness and preserves material and dimensions',()=>{
    const right=build('corner',{flipped:true})
    assert.equal(right[1].x,640)
    assert.equal(conflict(right),null)
    assert.deepEqual(mirror(right),build('corner'))
})

test('insert shelves and then a shorter divider into the resulting opening',()=>{
    const box=build('box',{back:true,height:601})
    const shelves=fillOpening(box,'shelf',300,210,16,'white',3)
    assert.deepEqual(shelves.map(p=>p.y),[147,293,438])
    assert.deepEqual(shelves.map(p=>[p.width,p.depth,p.z]),Array(3).fill([764,242,18]))
    const parts=[...box,...shelves]
    assert.equal(conflict(parts),null)
    assert.deepEqual(gaps(parts,shelves[1]),{axis:'y',before:130,after:129})
    const [post]=fillOpening(parts,'side',400,222,18,'oak',1)
    assert.deepEqual([post.x,post.y,post.height],[391,163,130])
    assert.equal(conflict([...parts,post]),null)
    assert.deepEqual(fillOpening(parts,'side',-10,222,18,'oak',1),[])
    assert.deepEqual(fillOpening(parts,'shelf',300,222,18,'oak',12),[])
})

test('copy spacing measures the gap, excluding the previous panel',()=>{
    const parts=build('single')
    const copies=repeat(parts,0,'y',200,3)
    assert.deepEqual(copies.map(p=>p.y),[218,436,654])
    assert.equal(bounds(copies).height,454)
    assert.equal(parts[0].y,0)
})

test('price includes separate thicknesses, edges and individual mounting quantities',()=>{
    const parts=[
        panel('shelf',0,0,0,1000,18,500,'oak','bracket','three'),
        panel('shelf',0,250,0,1000,18,500,'oak','none','none'),
        panel('side',1000,0,0,16,1000,500,'oak','screw','front'),
    ]
    const catalog={boards:{oak:{name:'Oak',price:1000}},items:{
        edge:{name:'Edge',price:36},bracket:{name:'Bracket',price:190},screw:{name:'Screw',price:4},
    }}
    const quote=estimate({parts,markup:40},catalog)
    assert.deepEqual(quote.lines.map(r=>r.sum),[1120,500,108,380,16])
    assert.equal(quote.cost,2124)
    assert.equal(quote.total,2974)
})

test('orthographic views map a pointer back to the same offsets',()=>{
    const box={x:300,y:50,z:120,width:840,height:600,depth:420}
    for(const [mode,axes] of [['front','xy'],['top','xz'],['side','zy']]) {
        const {point,plane}=projection(box,720,540,{mode,zoom:1,sizes:true})
        const position=plane(...point(620,130,225))
        for(const key of axes) assert.equal(position[key],{x:620,y:130,z:225}[key])
    }
})
