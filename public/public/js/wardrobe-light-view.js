import {externalLight} from './wardrobe-light.js'

const colors={ledWarm:'#ffb54d',ledNeutral:'#ffedbb',ledCool:'#a1dfff'}

// Door sensors respond to a clear part of the actual section, even when
// the moving leaf on the front track still covers the rear one.
export function lightExposed(m,target,progress,facades) {
    if(facades==='none') return true
    if(!target) return m.sliding?m.sliding.doors.some(d=>Math.abs(progress(d.key))>1)
        :m.units.some(u=>u.doors.some(d=>progress(d.key)>.05))
    const {unit:u,index}=target
    if(!m.sliding) {
        if(facades==='part' && (u.last??index)!==m.bays.length-1) return true
        return !u.doors.length || u.doors.some(d=>progress(d.key)>.05)
    }
    const panels=m.sliding.doors.map(d=>[m.bounds.start+d.x+progress(d.key),d.width]).sort(([x],[y])=>x-y)
    let cursor=u.x
    const end=u.x+u.width
    for(const [x,width] of panels) {
        if(Math.min(end,x)-cursor>2) return true
        cursor=Math.max(cursor,x+width)
        if(cursor>=end) return false
    }
    return cursor<end-2
}

export function paintLights(ctx,m,view,point,progress,scale,layer,drawer=null,travel=0) {
    if(!m.lighting?.zones.length) return
    const targets=m.lighting.targets
    for(const {zone:z,fixtures} of m.lighting.zones) {
        const outside=externalLight(z.type)
        if(layer!==(outside?'outside':z.type==='drawers'?'drawer':'inside')) continue
        const hue=colors[z.tone]
        for(const f of fixtures) {
            if(drawer && f.drawer!==drawer) continue
            const target=outside?null:targets.find(t=>t.key===f.key)
            const lit=(!view.lightSolo || view.lightSolo===z) && view.lightMode!=='off' && (view.lightMode!=='auto' || z.control!=='open' ||
                (drawer?travel>1:lightExposed(m,target,progress,view.facades)))
            const intensity=lit?z.brightness/100:0
            ctx.save()
            const clip=corners=>{
                ctx.beginPath()
                for(const [x,y] of corners) ctx.lineTo(x,y)
                ctx.closePath()
                ctx.clip()
            }
            if(target && !drawer) {
                const {unit:u,top,end}=target
                const plane=target.plane??0
                clip([point(u.x,top,plane),point(u.x+u.width,top,plane),point(u.x+u.width,end,plane),point(u.x,end,plane)])
            }
            const zPos=f.z-travel
            if(drawer && zPos>=0) {ctx.restore();continue}
            const from=point(f.x,f.y,zPos)
            const to=point(f.x+(f.vertical?0:f.length),f.y+(f.vertical?f.length:0),zPos)
            const direction=f.up?-1:1
            const depth=Math.min(f.reach,drawer?-zPos:430)
            const shift=(x,y)=>drawer?point(x,y,zPos+depth):point(x+(f.vertical?(f.left?depth:-depth):0),y+(f.vertical?0:direction*depth),zPos)
            const near=shift(f.x,f.y)
            const far=shift(f.x+(f.vertical?0:f.length),f.y+(f.vertical?f.length:0))
            if(lit && depth>0) {
                ctx.save()
                ctx.globalCompositeOperation='screen'
                const strength=intensity*(view.evening ? 1 : .78)
                const gradient=ctx.createLinearGradient(...from,...near)
                gradient.addColorStop(0,hue)
                gradient.addColorStop(.45,hue+(drawer?'cf':'75'))
                gradient.addColorStop(1,hue+'00')
                ctx.fillStyle=gradient
                const spread=Math.min(220,depth*.53)*scale
                const pad=(p,n)=>f.vertical?[p[0],p[1]+n]:[p[0]+n,p[1]]
                // Feather the beam at the sides without blurring the furniture behind it.
                const layers=drawer?1:f.spot?16:6
                ctx.globalAlpha=strength*(drawer?1:1.55/layers)
                for(let i=1;i<=layers;i++) {
                    const s=drawer?0:spread*(i/layers)*1.5
                    const start=f.spot?scale*(12+24*i/layers):0
                    ctx.beginPath()
                    for(const p of [pad(from,-start),pad(to,start),pad(far,s),pad(near,-s)]) ctx.lineTo(...p)
                    ctx.closePath()
                    ctx.fill()
                }
                if(f.spot) {
                    const radius=Math.max(9,scale*100)
                    const glow=ctx.createRadialGradient(...from,0,...from,radius)
                    glow.addColorStop(0,'#fffdf2')
                    glow.addColorStop(.36,hue+'bc')
                    glow.addColorStop(1,hue+'00')
                    ctx.globalAlpha=strength
                    ctx.fillStyle=glow
                    ctx.fillRect(from[0]-radius,from[1]-radius,radius*2,radius*2)
                }
                ctx.restore()
            }
            const body=(width,color)=>{
                ctx.strokeStyle=color
                ctx.fillStyle=color
                ctx.lineCap='round'
                ctx.lineWidth=width
                ctx.beginPath()
                if(f.spot) {
                    ctx.ellipse(...from,Math.max(3,scale*26),Math.max(2,scale*11),0,0,Math.PI*2)
                    ctx.fill()
                } else {
                    ctx.moveTo(...from)
                    ctx.lineTo(...to)
                    ctx.stroke()
                }
            }
            body(Math.max(2.4,scale*13),'#74786f')
            if(lit) {
                ctx.shadowColor=hue
                ctx.shadowBlur=14*intensity
                ctx.globalAlpha=intensity
                body(Math.max(3,scale*15),hue)
                body(Math.max(1.6,scale*7),'#fffdf2')
            } else body(Math.max(1,scale*7),'#d0d5d3')
            ctx.restore()
        }
    }
}
