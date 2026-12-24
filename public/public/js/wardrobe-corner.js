import {buildModel,estimate} from './wardrobe-model.js'

import {cornerModule,moduleLeaves} from './wardrobe-module.js'

export const wingNames={left:'Левое крыло',right:'Правое крыло'}

export function cornerAssembly(left,catalog,active,editedShelf) {
    const {right,leftGap,rightGap}=left.corner
    if(left.ends?.right || right.ends?.left) throw new RangeError('Боковые секции ставятся на внешние торцы крыльев.')
    if(![leftGap,rightGap].every(n=>Number.isInteger(n)&&n>=0)) throw new RangeError('Отступы у угла задаются в целых миллиметрах от нуля.')
    const module=cornerModule(left,catalog)
    const wings={}
    for(const side of ['left','right']) {
        const config=side==='left'?left:right
        const model=buildModel(config,side===active?editedShelf:undefined)
        // The left filler covers the end of the right filler at the butt joint.
        const filler=module?0:side==='left' ? leftGap+(leftGap&&rightGap?right.thickness:0) : rightGap
        const {clearance}=model.bounds.fit
        const length=model.h-clearance.top-clearance.bottom
        if(filler) model.parts.push({name:'Угловая планка',material:'front',length,width:filler,
            edge:2*(length+filler),count:1})
        wings[side]={config,model,filler,quote:estimate(model,config,catalog)}
    }
    const cost=wings.left.quote.cost+wings.right.quote.cost+(module?.quote.cost??0)
    return {...wings,module,leftGap,rightGap,leftWall:wings.left.model.totalWidth+leftGap+(module?module.r+3:wings.right.model.bounds.depth),
        rightWall:wings.right.model.totalWidth+rightGap+(module?module.d+3:wings.left.model.bounds.depth),cost,total:Math.round(cost*(1+left.markup/100))}
}

// Local z goes into the cabinet. In the left coordinate system the right
// cabinet runs towards the viewer, with its back along the perpendicular wall.
export function cornerFrame(assembly,view,width,height) {
    const {left,right,leftGap,rightGap}=assembly
    const yaw=Math.min(-.12,Math.max(.12-Math.PI/2,view.yaw-Math.PI/4))
    const sin=Math.sin(yaw),cos=Math.cos(yaw),up=Math.sin(view.pitch),down=Math.cos(view.pitch)
    function project(x,y,z) {
        return [x*cos+z*sin,y*down+(x*sin-z*cos)*up]
    }
    const projections={
        left:project,
        right:(x,y,z)=>project(left.model.w+leftGap+z,y,-rightGap-x)
    }
    const bounds=[]
    for(const side of ['left','right']) {
        const {w,h,d}=assembly[side].model
        const extension=side===view.wing?Math.max(0,...assembly[side].model.faces.map(f=>
            (f.doorWidth?(f.layout.opening==='down'?f.height:f.doorWidth):f.length*.82)*
            Math.sin((view.motion.get(f.motionKey)?.value||0)*Math.PI/2))):0
        const ends=assembly[side].model.ends
        for(const x of [-(ends.left?.width??0),w+(ends.right?.width??0)]) for(const y of [0,-h]) for(const z of [-extension,d+assembly[side].model.bounds.fit.clearance.back]) bounds.push(projections[side](x,y,z))
    }
    if(assembly.module) {
        const m=assembly.module
        const leaves=moduleLeaves(m,view.motion.get('corner')?.value??0,view.motion.get('corner-right')?.value??0)
        for(const [x,y] of [...m.outline,...leaves.flatMap(l=>[l.p,l.q])]) {
            for(const z of [0,-m.h]) bounds.push(project(left.model.w+x,z,-y))
        }
    }
    const [xs,ys]=[0,1].map(i=>bounds.map(p=>p[i]))
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
    const pad=view.sizes?46:17
    const scale=view.zoom*Math.min(Math.max(1,width-2*pad)/(maxX-minX),Math.max(1,height-2*pad)/(maxY-minY))
    const frames={}
    for(const side of ['left','right']) {
        frames[side]={side,scale,yaw:yaw+(side==='right'?Math.PI/2:0),filler:assembly[side].filler,
            point(x,y,z) {
                const [u,v]=projections[side](x,y-assembly[side].model.h,z)
                return [width/2+scale*(u-(minX+maxX)/2),height/2+scale*(v-(minY+maxY)/2)]
            }}
    }
    return frames
}
