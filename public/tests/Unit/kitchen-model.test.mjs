import test from 'node:test'
import assert from 'node:assert/strict'
import {boxCorners,pickBox,checkTravel} from '../../public/js/kitchen-interior.js'
import {milling,portalShape} from '../../public/js/kitchen-details.js'
import {checkPairs,contactRegion,contactAt} from '../../public/js/kitchen-collisions.js'
import {fitWall,wallColumns} from '../../public/js/kitchen-fitting.js'
import {fixture,splitPantry,ovenLayout,resolveHandle,project,unit,types,layout,layouts,check,bounds,world,local,swap,gaps,snap,zones,place} from '../../public/js/kitchen-model.js'
import {build,runs} from '../../public/js/kitchen-build.js'
import {movePoint} from '../../public/js/kitchen-motion.js'
import {defaultCornice,cornices} from '../../public/js/kitchen-cornice.js'
import {ornament,patterns,assignFacade} from '../../public/js/kitchen-facades.js'

const items=new Proxy({},{get:(_,key)=>({name:key,price:100})})
const catalog={boards:{cashmere:{name:'Кашемир',price:100},forest:{name:'Зелёный',price:200},cotton:{name:'Белый',price:200},
    halifax:{name:'Дуб',price:300},walnut:{name:'Орех',price:250}},items,handles:items,hinges:items}

test('new kitchens contain only the room until a module is added',()=>{
    const p=project(),m=build(p,catalog)
    assert.deepEqual(p.units,[])
    assert.deepEqual(m.objects,[])
    assert.deepEqual(m.parts,[])
    assert.equal(m.total,0)
    p.units.push(unit('base'))
    assert.equal(build(p,catalog).objects.length,1)
    assert.deepEqual(project().units,[])
})

test('hinges preserve dimensions, paired doors turn outwards and drawer sides travel with the front',()=>{
    const p=project()
    p.units=['base','lift','drawers','oven','dishwasher','fridge'].map(type=>unit(type,0,0,{angle:90}))
    const {fronts,objects}=build(p,catalog)
    const [left,right]=fronts[0]
    assert.equal(left.right,false)
    assert.equal(right.right,true)
    for(const leaf of [left,right]) {
        assert.deepEqual(movePoint(leaf,1,leaf.x,0,leaf.z),[leaf.x,0,leaf.z])
        assert.equal(movePoint(leaf,1,300,0,leaf.z)[2],leaf.z+298.5)
    }
    const lift=fronts[1][0],drawer=fronts[2][1]
    assert.equal(movePoint(lift,1,0,lift.y-140,lift.z)[2],lift.z+140)
    assert.equal(movePoint(drawer,.5,0,0,12)[2],262)
    assert.equal(objects[2].filter(box=>box.leaf===drawer).length,7)
    assert.ok(fronts[3].some(l=>l.kind==='drop'))
    assert.equal(fronts[4][0].kind,'drop')
    assert.equal(fronts[5][0].kind,'swing')
})

test('cornices merge equal runs, use ceiling height and keep individual exclusions',()=>{
    const u=unit('upper',0,200),v=unit('upper',0,800)
    const p={...project(),units:[u,v]}
    const old=build(p,catalog)
    p.cornice={...defaultCornice(),enabled:true,profile:'classic',left:20,right:10,offset:10,ceiling:true}
    const m=build(p,catalog)
    assert.equal(m.cornice.runs.length,1)
    assert.equal(m.cornice.pieces.length,9)
    assert.equal(m.cornice.pieces[0].span,1230)
    assert.equal(m.cornice.runs[0].h,520)
    assert.equal(m.parts.filter(r=>r.name.startsWith('Карниз')).length,9)
    assert.ok(m.net>old.net)
    assert.deepEqual(m.cornice.issues,[])
    v.cornice=defaultCornice()
    assert.equal(cornices(p).pieces[0].span,630)
    p.units.push(unit('loft',0,200))
    assert.deepEqual(cornices(p).runs[0].ids,[2])
    p.cornice.ceiling=false
    p.cornice.height=500
    assert.equal(cornices(p).issues.length,1)
})

test('individual glass and wood designs survive rebuilding and use distinct material and machining lines',()=>{
    const u=unit('base'),p={...project(),units:[u]}
    const [a,b]=build(p,catalog).fronts[0]
    assignFacade(u,a,{...a.style,kind:'clear',frame:40,pattern:'diamond'})
    assignFacade(u,b,{...b.style,finish:'walnut',pattern:'arch'})
    const m=build(JSON.parse(JSON.stringify(p)),catalog)
    assert.equal(m.fronts[0][0].style.kind,'clear')
    assert.equal(m.fronts[0][1].style.kind,'solid')
    assert.equal(m.parts.find(r=>r.material==='glass').a,217)
    assert.ok(m.parts.some(r=>r.material==='Орех'))
    assert.equal(m.rows.find(r=>r.name==='glassPattern').qty,m.fronts[0][0].decorLength/1000)
    assert.equal(m.rows.find(r=>r.name==='facadePattern').qty,m.fronts[0][1].decorLength/1000)
    assignFacade(u,a,{...a.style,kind:'mirror',frame:160})
    assert.equal(build(p,catalog).facadeIssues.length,1)
    assignFacade(u,a,null)
    assert.equal(build(p,catalog).fronts[0][0].style.kind,'solid')
})

test('ornament paths stay within their panel and match the charged length',()=>{
    for(const pattern of Object.keys(patterns)) {
        const {length,paths}=ornament({pattern,kind:'solid',pitch:65,frame:35},315,702)
        assert.equal(length===0,pattern==='none')
        assert.ok(paths.flat().every(([x,y])=>x>=0&&y>=0&&x<=315&&y<=702))
        if(pattern==='frame') assert.equal(length,2*(315+702-140))
    }
})

test('standard layouts fit varied rooms including non-round dimensions',()=>{
    for(const key of Object.keys(layouts)) for(const width of [3400,3586,4200,4971,7630]) {
        const p={...project(),width}
        p.units=layout(p,key)
        assert.deepEqual(check(p),[],key+' '+width)
        if(key==='empty') continue
        assert.ok(p.units.some(u=>u.type==='sink'))
        assert.ok(p.units.some(u=>u.type==='oven'))
        assert.ok(build(p,catalog).total>0)
    }
    assert.throws(()=>layout({...project(),width:3000},'u'))
    assert.throws(()=>layout({...project(),depth:1200},'island'))
})

test('wall coordinates are reversible and unoccupied intervals include perpendicular cabinets',()=>{
    const p=project()
    for(let i=0;i<4;i++) assert.deepEqual(local(p,i,...world(p,i,470,180)),[470,180])
    const corner=unit('corner',0,3100),side=unit('base',1,600)
    p.units=[corner,side]
    assert.equal(bounds(p,side).left,3600)
    assert.deepEqual(gaps(p,side),[[600,3400]])
    assert.deepEqual(check(p),[])
    side.x--
    assert.equal(check(p)[0].other,0)
    place(p,side)
    assert.equal(side.x,600)
})

test('a plan drag snaps to neighbours and a swap preserves run length',()=>{
    const p=project(),a=unit('base'),b=unit('drawers')
    p.units=[a,b]
    snap(p,b,612,10)
    assert.deepEqual([b.x,b.z],[600,0])
    swap(p,b,-1)
    assert.deepEqual([b.x,a.x],[0,800])
    assert.equal(runs(p)[0].w,1400)
    snap(p,a,815,7,0)
    assert.equal(runs(p).length,2)
})

test('openings and service points survive regeneration, wall cabinets avoid windows',()=>{
    const p=project(),window=unit('window',0,630,{w:1120})
    p.units=[window,unit('water',0,1500)]
    p.units=layout(p,'line')
    assert.deepEqual(check(p),[])
    assert.equal(p.units[0],window)
    p.units[1].x=0
    assert.match(check(p)[0].message,/воды/)
    window.y=300
    assert.ok(check(p).some(q=>q.message.includes('Пересечение')))
    assert.equal(layout(p,'empty').length,2)
})

test('fronts, dividers, drawers and edge banding reflect the custom zones',()=>{
    const p=project(),u=unit('base')
    p.units=[u]
    u.zones=[{type:'drawer',h:200,finish:'auto',shelves:0},{type:'pair',h:0,finish:'walnut',shelves:2}]
    assert.deepEqual(zones(u).map(s=>s.height),[200,520])
    const {parts,rows,net,total}=build(p,catalog)
    assert.equal(parts.filter(r=>r.material==='Орех').length,2)
    assert.equal(parts.find(r=>r.name==='Полка').n,2)
    assert.equal(parts.find(r=>r.name==='Перегородка').n,1)
    assert.equal(rows.find(r=>r.name==='slides').qty,1)
    assert.equal(parts.reduce((sum,r)=>sum+r.edge,0),rows.find(r=>r.name==='edge').qty)
    assert.equal(total,Math.round(net*1.35))
    u.zones[0].h=700
    assert.match(check(p)[0].message,/секций/)
})

test('a project rate changes the estimate without mutating the shared catalog',()=>{
    const p=project()
    p.units=layout(p,'right')
    const initial=build(p,catalog)
    const qty=initial.rows.find(r=>r.code==='boards_forest').qty
    p.prices=[{code:'boards_forest',price:0}]
    assert.equal(build(p,catalog).net,initial.net-Math.round(qty*200))
    assert.equal(catalog.boards.forest.price,200)
})

test('every type has drawable geometry, positive parts and a finite estimate',()=>{
    for(const type of Object.keys(types)) {
        const p=project()
        p.units=[unit(type)]
        const model=build(p,catalog)
        assert.ok(model.objects[0].length,type)
        assert.ok(model.parts.every(r=>Math.min(r.a,r.b,r.t,r.n)>0),type)
        assert.ok(Number.isFinite(model.total),type)
    }
})


test('dome tapers continuously to a narrow chimney and leaves free space above its shoulders',()=>{
    for(const slope of ['straight','bell','bow']) {
        const hood=unit('dome',0,0,{slope,ductWidth:300,ductDepth:220,hoodHeight:110,strip:false})
        const side=unit('loft',0,0,{w:290,d:250,y:2180})
        const p={...project(),units:[hood,side]}
        const m=build(p,catalog)
        assert.deepEqual(check(p),[])
        assert.equal(m.fronts[0].length,0)
        assert.equal(m.equipment[0][1],'Купольная вытяжка')
        const boxes=m.objects[0]
        for(let i=1;i<boxes.length-1;i++) {
            const a=boxes[i],b=boxes[i+1]
            assert.ok(Math.abs(a.w-2*a.taper[0]-b.w)<.001)
            assert.ok(Math.abs(a.d-a.taper[1]-b.d)<.001)
            assert.ok(Math.abs(a.y+a.h-b.y)<.001)
        }
        assert.equal(bounds(p,hood).top,p.height)
        side.w=330
        assert.ok(check(p).some(q=>q.other===0))
        hood.ductHeight=0
        assert.equal(check(p).length,0)
        hood.ductWidth=1200
        assert.ok(check(p).some(q=>q.i===0))
    }
})

test('chairs, lights, curtains and table have physical clearance but do not add cabinet costs',()=>{
    const drawer=unit('drawers')
    const p={...project(),units:[drawer]}
    const plain=build(p,catalog)
    const chair=unit('chair',0,80,{z:680,legs:'round'})
    p.units.push(chair,unit('dining',0,1100),unit('pendant',0,1100),unit('curtain',0,2200,{drape:'both',cover:50}))
    const m=build(p,catalog)
    assert.equal(m.total,plain.total)
    assert.deepEqual(m.parts,plain.parts)
    assert.equal(m.objects[4].length,2)
    assert.equal(m.objects[4][1].x,1125)
    assert.deepEqual(check(p),[])
    assert.ok(checkTravel(p,m).length>0)
    chair.z=1230
    assert.deepEqual(checkTravel(p,build(p,catalog)),[])
    chair.seatHeight=900
    assert.ok(check(p).some(q=>q.i===1))
})

test('joined slabs split on changes in height, depth and setback, and can be disabled',()=>{
    const p=project()
    p.units=[unit('base'),unit('drawers',0,600),unit('sink',0,1400)]
    assert.equal(build(p,catalog).parts.find(r=>r.name==='Столешница').a,2200)
    for(const key of ['y','d','z']) {
        p.units[1][key]++
        assert.equal(runs(p).length,3)
        p.units[1][key]--
    }
    p.units[1].top=false
    assert.equal(runs(p).length,2)
})

test('straight brass kitchen has seven bays, matching hinges, two-tier rack and metered edge profiles',()=>{
    const p=brassKitchen()
    const sample={...catalog,boards:{...catalog.boards,grey:catalog.boards.cashmere,dust:catalog.boards.forest,
        white:catalog.boards.cotton,satin:catalog.boards.halifax,calacatta:catalog.boards.cotton},
        handles:{edgeBrass:{name:'Brass',color:'#b68445',unit:'м',price:530},railBrass:{name:'Rail',color:'#b68445',unit:'м',price:530}}}
    const m=build(p,sample)
    assert.deepEqual(check(p),[])
    assert.deepEqual(m.cornice.issues,[])
    assert.deepEqual(m.facadeIssues,[])
    assert.equal(p.units.filter(u=>u.type==='loft').length,7)
    assert.deepEqual(m.fronts.flat().filter(l=>l.style).map(l=>l.style.pattern).every(k=>k==='frame'),true)
    const rack=p.units.findIndex(u=>u.rack)
    assert.equal(m.fronts[rack][0].right,true)
    assert.equal(m.fronts[p.units.findIndex(u=>u.type==='dishwasher')][0].kind,'drop')
    const edge=m.rows.find(r=>r.name==='Brass')
    assert.equal(edge.unit,'м')
    assert.ok(Math.abs(edge.qty-4*.597)<.001)
    assert.ok(Math.abs(m.rows.find(r=>r.name==='Rail').qty-5*.597)<.001)
    assert.deepEqual(checkTravel(p,m),[])
    assert.deepEqual(checkPairs(p,m,null,{independent:true}),[])
    assert.equal(m.objects.flat().find(b=>b.fixed).leaf,undefined)
    assert.ok(m.rows.some(r=>r.name==='dishRack'))
    assert.ok(m.equipment.some(r=>r[1]==='Газовая панель'))
    p.units[rack].rack=false
    const ordinary=build(p,sample)
    assert.ok(!ordinary.rows.some(r=>r.name==='dishRack'))
    assert.equal(ordinary.parts.find(r=>r.id===rack+1&&r.name==='Полка').n,2)
})

test('fit wall changes widths at shared seams, preserves locked appliances and keeps the original for undo',()=>{
    const p=brassKitchen(),before=structuredClone(p)
    const widths=wallColumns(p,0).map(c=>c.locked?c.width:0)
    const options={span:4500,left:0,right:0,widths,level:2440,moveTo:2380}
    const {next,segments}=fitWall(p,0,options)
    assert.deepEqual(segments.map(s=>s.w),[600,700,600,600,600,700,700])
    assert.deepEqual(next.units.filter(u=>u.type==='loft').map(u=>[u.x,u.w,u.y]),segments.map(s=>[s.x,s.w,2380]))
    assert.equal(next.units.find(u=>u.type==='hood').x,1300)
    assert.equal(next.units.find(u=>u.type==='socket').x,690)
    assert.deepEqual(check(next),[])
    assert.deepEqual(p,before)
    assert.throws(()=>fitWall(p,0,{...options,span:2200}))
    assert.throws(()=>fitWall(p,0,{...options,widths:widths.map(()=>600)}))
    const offset=fitWall(p,0,{...options,span:4251,left:20,right:31,level:1450,moveTo:1500}).next
    assert.equal(offset.units[0].x,20)
    assert.equal(offset.splash,627)
})

test('appliance coordinates follow the joined slab and its cutout remains clear',()=>{
    const p=project(),u=unit('sink',0,600,{shiftX:40,fromBack:110,sinkWidth:510,sinkDepth:390,rim:12,mount:'under',tapShift:-80})
    p.units=[unit('base'),u]
    const {cut,tapX,tapZ}=fixture(u)
    const m=build(p,catalog)
    assert.deepEqual(m.cutouts,[[2,'Мойка',600+cut.x,122,486,366],[2,'Центр смесителя',600+tapX,tapZ,'—','—']])
    assert.equal(m.tops.length,1)
    const top=m.objects[1].filter(b=>b.isTop)
    assert.equal(top.length,4)
    assert.equal(top.reduce((s,b)=>s+b.w*b.d,0),u.w*u.d-cut.w*cut.d)
    assert.deepEqual(check(p),[])
    u.tapShift=500
    assert.ok(check(p).some(q=>q.message.includes('Излив')))
    u.shiftX=-400
    assert.ok(check(p).some(q=>q.message.includes('Прибор')))
})

test('switching a two-zone pantry to a fridge and back keeps the front split and finishes',()=>{
    const p=brassKitchen(),pantry=p.units.find(u=>u.type==='tall')
    const fridge=splitPantry(pantry,true)
    assert.equal(fridge.splitHeight,750)
    assert.equal(fridge.faces[0].handle,'railBrass')
    assert.equal(fridge.faces[1].pattern,'frame')
    fridge.splitHeight=866
    const converted=splitPantry(fridge,false)
    assert.equal(converted.zones[0].h,866)
    assert.equal(converted.zones[1].h,0)
    assert.equal(converted.zones[1].faces[0].slot,0)
    assert.equal(converted.h,pantry.h)
})

test('per-door opening overrides, unequal widths and independent LED circuits survive rebuilding',()=>{
    const p=project(),u=unit('upper',0,0,{w:900,firstWidth:360,strip:false,insideLight:true})
    p.units=[u]
    let m=build(p,catalog)
    const leaf=m.fronts[0][0]
    assignFacade(u,leaf,{...leaf.style,hinge:'right',angle:49})
    m=build(p,catalog)
    assert.deepEqual(m.fronts[0].map(l=>l.width),[357,537])
    assert.equal(m.fronts[0][0].angle,49)
    assert.ok(m.fronts[0][0].right)
    assert.equal(m.objects[0].filter(b=>b.material==='strip').length,3)
    assert.ok(!m.objects[0].some(b=>b.external))
    p.light=false
    u.strip=true
    u.insideLight=false
    assert.equal(build(p,catalog).objects[0].filter(b=>b.material==='strip').length,1)
})

test('the photo kitchen has a matching hood, recessed oak plinth and independent appliances',()=>{
    const p=photoKitchen()
    const {parts,fronts,equipment,objects}=build(p,{...catalog,boards:{...catalog.boards,white:catalog.boards.cotton,slate:catalog.boards.forest}})
    assert.deepEqual(check(p),[])
    const [tower]=p.units
    assert.deepEqual(fronts[0].filter(f=>f.title).map(f=>[f.title,f.kind]),[['Духовка','drop'],['СВЧ','swing']])
    assert.equal(equipment.find(r=>r[1]==='СВЧ')[5],1190)
    assert.equal(equipment.find(r=>r[1]==='Мойка')[2],690)
    assert.equal(equipment.find(r=>r[1]==='Короб вытяжки')[3],700)
    assert.equal(parts.find(r=>r.name==='Цоколь').material,'Дуб')
    const plinth=objects[0].find(b=>b.plinth)
    assert.equal(plinth.z+plinth.d,tower.d-75)
    assert.equal(fronts[1][0].height,377)
    tower.stack='below'
    assert.equal(ovenLayout(tower).ovenY,860)
    tower.ovenBase=1400
    assert.ok(check(p).some(q=>q.message.includes('пенал')))
    tower.ovenBase=480
    p.units.find(u=>u.type==='sink').sinkWidth=940
    assert.ok(check(p).some(q=>q.message.includes('Мойке')))
})

test('handle overrides have separate hardware costs for each door, module and tier',()=>{
    const p=project(),u=unit('upper')
    p.units=[u]
    p.handles={upper:'none',loft:'push'}
    assert.equal(resolveHandle(p,unit('loft')),'push')
    const baseline=build(p,catalog)
    assert.equal(baseline.fronts[0][0].handle,'none')
    u.handle='brass'
    const both=build(p,catalog)
    assert.equal(both.net-baseline.net,200)
    const leaf=both.fronts[0][1]
    assignFacade(u,leaf,{...leaf.style,handle:'none'})
    const single=build(p,catalog)
    assert.equal(single.net-baseline.net,100)
    assert.equal(single.objects[0].filter(b=>b.material==='handle').length,1)
    assert.equal(resolveHandle(p,u,{handle:'auto'}),'brass')
})

test('duct width limits collisions above the inclined hood independently of its body',()=>{
    const p=project(),hood=unit('incline',0,0,{ductWidth:300}),side=unit('loft',0,0,{w:300})
    p.units=[hood,side]
    assert.deepEqual(check(p),[])
    side.x++
    assert.ok(check(p).some(q=>q.other===0))
    hood.ductHeight=0
    assert.deepEqual(check(p),[])
    hood.tilt=65
    assert.ok(check(p).some(q=>q.message.includes('наклон')))
    hood.tilt=30
    const box=build(p,catalog).objects[0].find(b=>b.tilt)
    const corners=boxCorners(p,hood,box,0)
    assert.ok(Math.abs(corners[6][2]-hood.d)<.01)
    assert.equal(pickBox([{corners,hit:0}],[450,1700,1800],[0,0,-1]).hit,0)
    assert.equal(pickBox([{corners,hit:0}],[920,1700,1800],[0,0,-1]),undefined)
})

test('travel checks catch a door crossing a side wall and a drawer approaching another unit',()=>{
    const p=project(),door=unit('base',0,0,{count:1,hinge:'left',angle:110})
    p.units=[door]
    let hits=checkTravel(p,build(p,catalog))
    assert.equal(hits[0].other,-1)
    assert.ok(hits[0].fraction<1)
    door.angle=80
    assert.deepEqual(checkTravel(p,build(p,catalog)),[])
    p.units=[unit('drawers'),unit('base',0,0,{z:850})]
    hits=checkTravel(p,build(p,catalog))
    assert.equal(hits.filter(q=>q.i===0&&q.other===1).length,3)
})

test('interior picking follows a microwave door when it swings clear of its opening',()=>{
    const p=project(),u=unit('microwave',0,0,{angle:90})
    p.units=[u]
    const {objects,fronts}=build(p,catalog)
    const box=objects[0].find(b=>b.leaf)
    assert.equal(fronts[0][0].title,'СВЧ')
    const pick=value=>pickBox([{corners:boxCorners(p,u,box,value),leaf:box.leaf}],[150,1600,1400],[0,0,-1])
    assert.equal(pick(0).leaf,fronts[0][0])
    assert.equal(pick(1),undefined)
})

test('joint opening identifies each drawer and the actual contact line on a rotating door',()=>{
    const p={...project(),width:2400,depth:2200,units:[
        unit('base',0,1000,{count:1,hinge:'right'}),unit('drawers',1,710),
    ]}
    const before=structuredClone(p),m=build(p,catalog)
    const hits=checkPairs(p,m)
    assert.equal(hits.length,3)
    for(const [j,{time,pair,region}] of hits.entries()) {
        assert.deepEqual(pair.map(q=>q.key),['0:0','1:'+j])
        assert.ok(time>.63&&time<.632)
        assert.equal(contactAt(p,m,pair,.995),null)
        assert.deepEqual(contactAt(p,m,pair,1),region)
        assert.deepEqual(region.center.map(Math.round),[1503,220+j*240,712])
        assert.ok(region.vertices.length>=6)
        for(const q of pair) {
            const leaf=m.fronts[q.i][q.j]
            const parts=m.objects[q.i].filter(b=>b.leaf===leaf)
            assert.ok(parts.some(box=>{
                const corners=boxCorners(p,p.units[q.i],box,q.value)
                const delta=point=>point.map((x,k)=>x-corners[0][k])
                return [1,2,4].every(bit=>{
                    const edge=delta(corners[bit])
                    const projection=d=>d.reduce((sum,x,k)=>sum+x*edge[k],0)
                    return [...region.vertices,region.center].every(v=>{
                        const n=projection(delta(v))
                        return n>=-1e-5&&n<=projection(edge)+1e-5
                    })
                })
            }))
        }
    }
    const plan=new Map([['0:0',[.65,.65]],['1:0',[0,1]]])
    const [held]=checkPairs(p,m,plan)
    assert.equal(held.pair[0].value,.65)
    assert.ok(held.pair[1].value>0&&held.pair[1].value<1)
    plan.delete('1:0')
    assert.deepEqual(checkPairs(p,m,plan),[])
    assert.deepEqual(p,before)
})

test('corner kitchen distinguishes simultaneous and different opening amounts',()=>{
    const p=photoKitchen()
    const m=build(p,{...catalog,boards:{...catalog.boards,white:catalog.boards.cotton,slate:catalog.boards.forest}})
    const synced=checkPairs(p,m),all=checkPairs(p,m,null,{independent:true})
    assert.deepEqual(synced.map(h=>h.pair.map(q=>q.key)),[['3:0','4:0'],['3:0','5:0']])
    const [handleHit]=checkPairs(p,m,new Map([['6:0',[1,1]],['5:0',[0,1]]]))
    assert.deepEqual(handleHit.pair.map(q=>q.part),['Фасад','Ручка'])
    assert.equal(handleHit.pair[1].value,1)
    assert.equal(handleHit.pair[1].from,1)
    assert.deepEqual(all.slice(0,2),synced)
    assert.deepEqual(all.slice(2).map(h=>h.pair.map(q=>q.key)),[['4:0','5:0'],['5:0','6:0']])
    for(const {pair,independent} of all) {
        assert.equal(independent,pair[0].value!==pair[1].value)
        assert.ok(contactAt(p,m,pair,1))
        assert.equal(contactAt(p,m,pair,.99),null)
    }
})

test('opposing drawers collide only on the same level and clear after increasing the aisle',()=>{
    const p={...project(),width:2200,depth:1800,units:[
        unit('drawers',0,500),unit('drawers',2,900),
    ]}
    const m=build(p,catalog)
    const hits=checkPairs(p,m,null,{independent:true})
    assert.deepEqual(hits.map(h=>h.pair.map(q=>q.j)),[[0,0],[1,1],[2,2]])
    assert.ok(hits.every(h=>h.pair.every(q=>q.slide)))
    p.depth=2400
    assert.deepEqual(checkPairs(p,m,null,{independent:true}),[])
})

test('a brief crossing between two clear endpoints is caught and flush faces are allowed',()=>{
    const p={...project(),width:2200,depth:2200,units:[unit('drawers',0,0),unit('drawers',1,0)]}
    const fronts=[0,1].map(i=>[{key:i+':0',kind:'slide',travel:1000}])
    const objects=fronts.map(([leaf],i)=>[{x:i?543:1655,y:0,z:100,w:2,h:50,d:2,leaf}])
    const m={fronts,objects}
    const [hit]=checkPairs(p,m)
    assert.ok(hit.time>.441&&hit.time<.445)
    assert.equal(contactAt(p,m,hit.pair.map(q=>({...q,value:1})),1),null)
    const corners=y=>boxCorners(p,p.units[0],{...objects[0][0],y},0)
    assert.equal(contactRegion(corners(0),corners(50)),null)
    assert.equal(contactRegion(corners(0),corners(49.6)),null)
    assert.deepEqual(contactRegion(corners(0),corners(48)).center,[1656,149,101])
})


test('vases and dishes are excluded from the cut list, collision geometry and estimate',()=>{
    const p={...project(),units:[unit('base'),unit('glass')]}
    const plain=build(p,catalog)
    Object.assign(p.units[0],{counter:'set',decorX:40,decorZ:38,decorScale:90})
    Object.assign(p.units[1],{display:'mix',displayCount:4})
    const staged=build(p,catalog)
    for(const key of ['objects','parts','total']) assert.deepEqual(staged[key],plain[key])
})

test('one portal follows the cut edge and keeps the central opening free',()=>{
    for(const portal of ['arch','ellipse','straight']) {
        const hood=unit('hood',0,300,{portal,w:900,d:480,y:1800,concealed:true,portalHeight:300,portalSide:60,portalRise:145})
        const piece=unit('filler',0,720,{y:1510,w:60,h:100,z:448,d:12})
        const p={...project(),units:[hood,piece]}
        const shape=portalShape(hood)
        assert.ok(Math.abs(shape.strips.reduce((a,b)=>a+b.w,0)-hood.w)<.001)
        assert.equal(build(p,catalog).parts.filter(r=>r.name.startsWith('Портал')).length,1)
        assert.deepEqual(check(p),[])
        piece.x=301
        assert.ok(check(p).some(q=>q.other===0))
        hood.portalRise=301
        assert.ok(check(p).some(q=>q.message.includes('портала')))
    }
})

test('glass lattice, rotated pull and recess profiles use the dimensions of each front',()=>{
    const u=unit('glass',0,150,{w:450,count:1})
    const p={...project(),units:[u]}
    const [leaf]=build(p,catalog).fronts[0]
    assignFacade(u,leaf,{...leaf.style,kind:'bronze',pattern:'grid',bars:true,barWidth:15,columns:2,rows:4,
        opacity:40,pullAngle:90,pullLength:200,pullX:25,pullY:300,pullDepth:38})
    const m=build(p,catalog)
    assert.deepEqual(m.facadeIssues,[])
    const bars=m.objects[0].filter(b=>b.part==='Раскладка')
    assert.equal(bars.length,7)
    assert.ok(bars.every(b=>b.leaf===m.fronts[0][0]))
    assert.ok(m.objects[0].find(b=>b.part==='Стекло').color.endsWith('66'))
    const handle=m.objects[0].find(b=>b.pull)
    const points=boxCorners(p,u,handle,0)
    assert.equal(handle.d,38)
    assert.ok(Math.abs(points[1][1]-points[0][1]-200)<.001)
    assert.ok(Math.abs(points[1][0]-points[0][0])<.001)
    assert.notDeepEqual(boxCorners(p,u,handle,1),points)
    u.faces[0].pullY=25
    assert.ok(build(p,catalog).facadeIssues.some(q=>q.message.includes('Ручка')))
    for(const profile of ['classic','bevel','raised']) {
        const rings=milling({kind:'solid',pattern:'double',frame:50,profile,millWidth:25,millDepth:9},240,700)
        assert.equal(Math.max(...rings.map(q=>q[1])),9)
        assert.ok(rings.every(([x],j)=>x<120&&(!j||x>rings[j-1][0])))
    }
})

test('the curved outlet rotates over the bowl and hob controls are independent of cutouts',()=>{
    const sink=unit('sink',0,0,{tapYaw:-40,tapStyle:'swan',tapRadius:12,tapReach:180,tapHeight:425})
    const hob=unit('hob',0,1000,{burners:5,knobs:true,applianceFinish:'ivory'})
    const p={...project(),units:[sink,hob,unit('hood',0,1000)]}
    const m=build(p,catalog),{tapX,outletX}=fixture(sink)
    assert.ok(outletX<tapX)
    assert.deepEqual(check(p),[])
    const tube=m.objects[0].find(b=>Array.isArray(b.tube))
    assert.equal(Math.max(...tube.tube.map(q=>q[0]))+sink.tapRadius,425)
    assert.equal(m.objects[1].filter(b=>b.material==='ring').length,5)
    assert.equal(m.objects[1].filter(b=>b.material==='dial').length,5)
    sink.tapYaw=90
    assert.ok(check(p).some(q=>q.message.includes('Излив')))
    hob.burners=2
    assert.deepEqual(build(p,catalog).cutouts,m.cutouts)
})

function photoKitchen() {
    const p={...project(),width:3600,depth:2550,height:2600,lower:'slate',upper:'halifax',handle:'black',body:'white',worktop:'halifax',slab:38,splash:550,light:false,
        handles:{upper:'none',loft:'none'},plinth:'halifax',sinkColor:'black',splashBoard:'white',units:[]}
    const add=(type,wall,x,w,options={})=>p.units.push(unit(type,wall,x,{w,...options}))
    const base={y:110,h:750}
    add('tower',0,0,600,{y:110,h:2090,stack:'above',ovenBase:480,ovenHeight:600,microHeight:380})
    add('base',0,600,800,{...base,zones:[380,185,0].map(h=>({type:'drawer',h,shelves:0,finish:'auto'}))})
    add('base',0,1400,800,{...base,count:1})
    add('sink',0,2200,800,{...base,count:1,sinkWidth:690,sinkDepth:465})
    add('corner',1,0,1000,{...base,flip:true})
    add('hob',1,1000,800,{...base,count:1})
    add('base',1,1800,600,{...base,count:1})
    for(let i=0;i<3;i++) add('upper',0,600+1000*i,1000,{y:1448,h:732,d:335})
    add('loft',0,0,600,{y:2200,h:400,finish:'slate'})
    for(let i=0;i<4;i++)add('loft',0,600+750*i,750,{y:2200,h:400,finish:'slate'})
    add('filler',0,600,3000,{y:2180,h:20,d:600,finish:'halifax'})
    add('incline',1,900,1000,{y:1550,h:350,d:445,tilt:32})
    add('socket',0,740,240,{y:1030,z:8,h:75})
    return p
}

function brassKitchen() {
    const p={...project(),width:4200,depth:3000,height:3000,slab:28,splash:577,body:'grey',
        lower:'dust',upper:'dust',handle:'push',handles:{lower:'railBrass'},worktop:'calacatta',
        splashBoard:'calacatta',sinkColor:'white',tapColor:'brass',plinth:'satin',recess:50,
        wallFinish:'paint',floorFinish:'marble',daylight:true,brightness:100,warmth:16,gloss:18,units:[],
        cornice:{enabled:true,profile:'classic',finish:'white',ceiling:true,height:70,offset:0,
            thickness:18,projection:14,left:0,right:0,ends:'auto'}}
    const add=(type,index,options={})=>{
        const u=unit(type,0,index*600,{w:600,count:1,...options})
        const slots=u.type==='tower'?2:u.count
        u.faces=Array.from({length:slots},(_,slot)=>({
            slot,kind:'solid',pattern:'frame',finish:'auto',frame:19,pitch:80,
            ...(type==='tower'&&slot===0?{handle:'railBrass'}:{}),
        }))
        p.units.push(u)
    }
    const base={y:95,h:750}
    add('tower',0,{y:95,h:2345,stack:'above',ovenBase:750,ovenHeight:600,microHeight:380})
    add('drawers',1,{...base,count:2,handle:'edgeBrass'})
    add('hob',2,{...base,count:2,gas:true,hobWidth:580,handle:'edgeBrass'})
    add('dishwasher',3,{...base,angle:43,startOpen:[0]})
    add('sink',4,{...base,sinkWidth:500,sinkDepth:420,mount:'under',tapShift:-70,tapHeight:275,tapReach:205})
    add('base',5,base)
    add('tall',6,{y:95,h:2345,hinge:'right'})
    const pantry=p.units.at(-1)
    pantry.zones=[750,0].map((h,i)=>({
        type:'door',h,finish:'auto',shelves:i?4:1,faces:[{...pantry.faces[0],handle:i?'push':'railBrass'}],
    }))
    delete pantry.faces
    for(let i=1;i<=5;i++) {
        const options=i===2?{concealed:true}:i===4?{rack:true,rackHeight:365,insideLight:true,startOpen:[0],angle:48,hinge:'right'}:{}
        add(i===2?'hood':'upper',i,{y:1450,h:990,d:350,...options})
    }
    for(let i=0;i<7;i++) add('loft',i,{y:2440,h:490,d:i===0||i===6?600:350})
    for(const x of [690,3080]) p.units.push(unit('socket',0,x,{y:960,z:8,w:195,h:78}))
    return p
}
