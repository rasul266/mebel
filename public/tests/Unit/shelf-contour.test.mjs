import test from 'node:test'
import assert from 'node:assert/strict'
import {outline,preset,resizeContour} from '../../public/js/shelf-contour.js'
import {panel,mirror,repeat,overlaps,estimate,cut} from '../../public/js/shelf-model.js'

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' ≠ '+expected)
function shaped(name,w=800,d=400) {
    return {...panel('shelf',0,0,0,w,18,d,'oak','none','all'),contour:preset(name,w,d)}
}

test('a square at maximum radius gives an exact circle even with an odd diameter',()=>{
    const p=shaped('capsule',401,401)
    const result=cut(p)
    near(result.area,Math.PI*200.5**2)
    near(result.edge,401*Math.PI)
    assert.equal(outline(p.contour,401,401).limits[0],200.5)
})

test('different convex radii shorten the adjoining lengths and increase the front edging by both arcs',()=>{
    const p=shaped('rectangle')
    const radii=[0,25.5,73,125]
    p.contour.forEach((v,i)=>v.r=radii[i])
    const shape=outline(p.contour,p.width,p.depth)
    near(shape.area,320000-(1-Math.PI/4)*(25.5**2+73**2+125**2))
    near(shape.edge.front,800+(73+125)*(Math.PI/2-1))
    near(shape.edge.three,shape.edge.all-(800-25.5))
    assert.equal(shape.limits[1],327)
})

test('inside fillets add material to a notch and outside fillets remove it',()=>{
    const p=shaped('corner')
    p.contour[3].r=80
    p.contour[2].r=20
    const result=cut(p)
    near(result.area,800*160+320*240+(80**2-20**2)*(1-Math.PI/4))
    near(result.edge,2400-(80+20)*(2-Math.PI/2))
    const flipped=mirror([p])[0]
    near(cut(flipped).area,result.area)
    assert.equal(flipped.contour[3].x,480)
    assert.deepEqual(mirror([flipped]),[p])
})

test('a non-right angle uses the tangent distance on each side',()=>{
    const p=shaped('triangle',400,400)
    p.contour[1].r=100
    const shape=outline(p.contour,400,400)
    const trim=100*Math.tan(3*Math.PI/8)
    near(shape.edge.all,800+Math.hypot(400,400)-2*trim+100*3*Math.PI/4)
    near(shape.area,80000-trim*100+100**2*3*Math.PI/8)
})

test('crossed edges, reversed lines, coincident points and excessive radii are rejected',()=>{
    const [a,b,c,d]=preset('rectangle',400,300)
    for(const points of [[a,c,b,d],[a,b,b,d],[a,b,{x:100,z:0,r:0},c,d],
        [{...a,r:101},b,c,{...d,r:200}],[a,b,{...c,x:401},d]]) {
        assert.ok(outline(points,400,300).error)
    }
})

test('a radius cannot cut through a non-adjacent side of a narrow return',()=>{
    const points=[[0,0],[400,0],[400,400],[200,400],[200,50],[100,50],[100,400],[0,400]]
        .map(([x,z],i)=>({x,z,r:i===1?400:0}))
    assert.match(outline(points,400,400).error,/пересекает/)
})

test('a post fits in the open part of the cutout but not through the tangent arc',()=>{
    const shelf=shaped('corner')
    shelf.contour[3].r=100
    const post=panel('side',420,0,160,18,500,200,'oak')
    assert.equal(overlaps(shelf,post),false)
    assert.equal(overlaps(shelf,{...post,x:325}),true)
    assert.equal(overlaps(shelf,{...post,x:325,y:18}),false)
})

test('complementary triangles may share their diagonal but not their interiors',()=>{
    const a=shaped('triangle',500,500),b=shaped('triangle',500,500)
    b.contour=b.contour.map(p=>({...p,x:500-p.x,z:500-p.z}))
    assert.equal(overlaps(a,b),false)
    assert.equal(overlaps(a,{...b,z:-1}),true)
    assert.equal(overlaps(a,a),true)
})

test('copies have independent vertices and proportional resizing keeps the radius in millimetres',()=>{
    const p=shaped('notch')
    p.contour[3].r=35
    const [copy]=repeat([p],0,'y',200,1)
    copy.contour[3].r=7
    const resized=resizeContour(p.contour,800,400,1000,500)
    assert.deepEqual(resized[3],{x:600,z:200,r:35})
})

test('the estimate uses area and edging along the actual contour',()=>{
    const p=shaped('capsule',1000,1000)
    const catalog={boards:{oak:{name:'Oak',price:1000}},items:{edge:{name:'Edge',price:36}}}
    const result=estimate({parts:[p],markup:0},catalog)
    near(result.lines[0].quantity,Math.PI/4)
    near(result.lines[1].quantity,Math.PI)
    assert.equal(result.cost,993)
})
