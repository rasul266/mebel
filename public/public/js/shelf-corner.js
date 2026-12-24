import {bounds,generate,conflict} from './shelf-model.js'
import {buildOpenings,specification} from './shelf-openings.js'
import {equipment} from './shelf-equipment.js'

export const wingNames={left:'Левая сторона',right:'Правая сторона',end:'Правая стена'}
export const jointNames={right:'Правая до угла',left:'Левая до угла',clear:'Обе с отступом'}

export function newCorner(rack,board,thickness,wrap=false) {
    function wing(width,height,depth,rows,columns) {
        const recipe={layout:rack?'rack':'wall',width,height,depth,rows,columns,arm:260,back:false,board,thickness}
        return {recipe,parts:generate(recipe),modules:[]}
    }
    if(wrap) return {
        right:wing(2600,2100,350,5,4),left:wing(1080,1800,320,4,2),end:wing(1080,1800,320,4,2),
        corner:{joint:'right',gap:0,leftLift:0,rightLift:0,endLift:0,walls:true}
    }
    return {
        right:rack?wing(1450,2000,350,5,2):wing(1200,900,260,4,1),
        left:rack?wing(780,1600,320,4,1):wing(640,900,260,4,1),
        corner:{joint:'right',gap:0,leftLift:0,rightLift:0,walls:true}
    }
}

export function wingData(data,lift=0) {
    const layout=buildOpenings(data.parts,data.modules)
    const box=bounds(data.parts)
    const fittings=equipment(data,box,layout,lift)
    box.height+=fittings.rise
    box.rise=fittings.rise
    return {parts:data.parts,recipe:data.recipe,box,layout,fittings,spec:specification(layout.fitted),collision:conflict(data.parts)}
}

// In the original corner template each level is a full shelf followed
// by a short return. Keep both blanks, including their edge treatments.
export function splitLegacyCorner({parts,recipe,modules,support}) {
    if(recipe?.layout!=='corner' || modules.length || parts.length!==2*recipe.rows) return null
    const along=[],across=[]
    for(let i=0;i<parts.length;i+=2) {
        const a=parts[i],b=parts[i+1]
        if(a.type!=='shelf' || b.type!=='shelf' || a.contour || b.contour || a.y!==b.y ||
            a.z!==0 || a.x!==0 || b.z!==a.depth || b.x!==(recipe.flipped?a.width-b.width:0)) return null
        along.push({...a})
        across.push({...b,x:0,z:0,width:b.depth,depth:b.width})
    }
    const wing=panels=>({parts:panels,modules:[],support:support?{...support}:undefined,recipe:{...recipe,layout:'wall',
        width:panels[0].width,depth:panels[0].depth,flipped:false}})
    const right=wing(recipe.flipped?across:along),left=wing(recipe.flipped?along:across)
    return {right,left,corner:{joint:recipe.flipped?'left':'right',gap:0,leftLift:0,rightLift:0,walls:true}}
}

// Use the original panel order so that heights still belong to the same
// shelf when the rows of two adjacent sections are no longer aligned.
export function shelfLevels(parts,recipe) {
    if(!['wall','rack','bookcase','steps'].includes(recipe?.layout)) return []
    const columns=new Map()
    parts.forEach((p,index)=>{
        if(p.type!=='shelf') return
        if(!columns.has(p.x)) columns.set(p.x,[])
        columns.get(p.x).push(index)
    })
    const result=[]
    const sorted=[...columns.keys()].sort((a,b)=>a-b)
    sorted.forEach((x,column)=>{
        const ids=columns.get(x)
        const start=recipe.layout==='bookcase'?2:1
        for(let i=start;i<ids.length-1;i++) {
            const prev=parts[ids[i-1]],next=parts[ids[i+1]],p=parts[ids[i]]
            result.push({column:column+1,level:i,index:ids[i],y:p.y,
                min:prev.y+prev.height+1,max:next.y-p.height-1})
        }
    })
    return result
}

export function transferLevels(current,original,parts,next) {
    const defaults=generate(original)
    const custom=shelfLevels(current,original).filter(row=>defaults[row.index]?.y!==row.y)
    if(!custom.length) return
    const levels=shelfLevels(parts,next)
    for(const row of custom) {
        const match=levels.find(l=>l.column===row.column && l.level===row.level)
        if(match) parts[match.index].y=row.y
    }
    if(shelfLevels(parts,next).some(l=>l.y<l.min || l.y>l.max)) {
        throw new RangeError('Заданные вручную высоты не помещаются. Измените уровни или нажмите «Распределить равномерно».')
    }
}

// Each side has its own front elevation. Facing the left wall, x grows
// towards the corner. Facing the right wall, x grows away from it.
export function cornerPlan(left,right,options,end) {
    const {joint,gap,leftLift,rightLift}=options
    const startLeft=joint==='left'?0:right.depth+right.z+gap
    const startRight=joint==='right'?0:left.depth+left.z+gap
    const lengthLeft=startLeft+left.width
    const lengthRight=startRight+right.width
    const height=Math.max(left.y+left.height+leftLift,right.y+right.height+rightLift,end?end.y+end.height+options.endLift:0)
    const lengthEnd=end?startLeft+end.width:0
    return {
        box:{x:0,y:0,z:0,width:Math.max(lengthRight,left.z+left.depth),height,depth:Math.max(lengthLeft,right.z+right.depth,lengthEnd)},
        ...(end?{end:{start:startLeft,length:lengthEnd,lift:options.endLift,
            world:(x,y,z)=>[lengthRight-z,y+options.endLift+(end.rise??0),startLeft+x-end.x]}}:{}),
        left:{start:startLeft,length:lengthLeft,lift:leftLift,
            world:(x,y,z)=>[z,y+leftLift+(left.rise??0),lengthLeft-x+left.x]},
        right:{start:startRight,length:lengthRight,lift:rightLift,
            world:(x,y,z)=>[startRight+x-right.x,y+rightLift+(right.rise??0),z]}
    }
}

export function combinedEstimateInput(left,right,markup) {
    return estimateRuns([left,right],markup)
}

export function estimateRuns(runs,markup) {
    return {
        config:{markup,parts:runs.flatMap(r=>r.fittings.panels)},
        spec:{cuts:runs.flatMap(r=>[...r.spec.cuts,...r.fittings.cuts]),items:runs.flatMap(r=>[...r.spec.items,...r.fittings.items])}
    }
}

export function cornerWarning(sides,plan) {
    if(sides.end) {
        if(plan.left.start-sides.right.box.z-sides.right.box.depth<60 && Object.values(sides).some(r=>r.layout.fitted.some(u=>u.leaves.length))) {
            return 'Проверьте ход фасадов в обоих углах. Для свободного места задайте зазор от 60 мм.'
        }
        return ''
    }
    for(const side of ['left','right']) {
        const other=side==='left'?'right':'left'
        const adjacent=sides[other].box
        const wing=sides[side]
        for(const unit of wing.layout.fitted) {
            if(unit.inset) continue
            for(const f of unit.leaves) {
                const minY=f.y+plan[side].lift+(wing.box.rise??0),otherY=adjacent.y+plan[other].lift
                if(minY>=otherY+adjacent.height || minY+f.height<=otherY) continue
                const fromCorner=side==='left'?plan.left.length+wing.box.x-f.x-f.width:plan.right.start+f.x-wing.box.x
                if(fromCorner<adjacent.z+adjacent.depth+60 && f.z+f.depth+40>plan[other].start) {
                    return wingNames[side]+' · проверьте ход фасада у угла. Для свободного места выберите «Обе с отступом» и задайте зазор от 60 мм.'
                }
            }
        }
    }
    return ''
}
