// All moving parts use the same local hinge as their front, including handles and glass.
export function movePoint(leaf,value,x,y,z) {
    if(!value) return [x,y,z]
    if(leaf.kind==='slide') return [x,y,z+leaf.travel*value]
    const swing=leaf.kind==='swing'
    const sign=(swing?leaf.right:leaf.kind==='lift')?-1:1
    const angle=sign*value*leaf.angle*Math.PI/180
    const c=Math.cos(angle),s=Math.sin(angle)
    const axis=swing?leaf.x:leaf.y
    const along=(swing?x:y)-axis,depth=z-leaf.z
    const a=axis+along*c-depth*s,b=leaf.z+along*s+depth*c
    return swing?[a,y,b]:[x,a,b]
}

export function animateFronts(view,draw) {
    view.motion=new Map()
    let frame
    const opened=leaf=>view.motion.get(leaf.key)?.target===1
    function animate(now) {
        frame=null
        for(const [key,item] of view.motion) {
            if(item.value===item.target) continue
            const t=Math.max(0,Math.min(1,(now-item.time)/420))
            item.value=item.start+(item.target-item.start)*t*t*(3-2*t)
            if(t<1) frame??=requestAnimationFrame(animate)
            else if(!item.target) view.motion.delete(key)
        }
        draw()
    }
    function play(plan) {
        view.motion.clear()
        const time=performance.now()-(matchMedia('(prefers-reduced-motion: reduce)').matches?420:0)
        for(const [key,[value,target]] of plan) {
            view.motion.set(key,{start:value,value,target,time})
        }
        frame??=requestAnimationFrame(animate)
    }
    return {play,opened}
}
