import {milling} from './kitchen-details.js'
export const faces={solid:'Глухой',clear:'Прозрачное стекло',frosted:'Матовое стекло',smoke:'Дымчатое стекло',bronze:'Бронзовое стекло',mirror:'Зеркало'}
export const patterns={none:'Без узора',frame:'Рамка',double:'Двойная рамка',fluted:'Вертикали',lines:'Горизонтали',grid:'Решётка',diamond:'Ромбы',arch:'Арка'}
export const glassColors={clear:'#85c4d34d',frosted:'#dce4e5e6',smoke:'#19323caa',bronze:'#84573599',mirror:'#b5c8ce'}

export function facadeStyle(u,zone,slot) {
    const owner=zone<0?u:u.zones[zone]
    return owner.faces?.find(f=>f.slot===slot)??{
        slot,kind:u.type==='glass'?'smoke':'solid',pattern:'none',finish:'auto',frame:50,pitch:80,
    }
}

export function assignFacade(u,leaf,style) {
    const owner=leaf.zone<0?u:u.zones[leaf.zone]
    const rest=(owner.faces??[]).filter(f=>f.slot!==leaf.style.slot)
    if(style) rest.push({...style,slot:leaf.style.slot})
    if(rest.length) owner.faces=rest
    else delete owner.faces
}

// The same paths drive the drawing and the length of decorative machining.
export function ornament(style,w,h) {
    const paths=[],pitch=style.pitch
    const m=Math.min(style.kind==='solid'?style.frame:12,w/4,h/4)
    if(w<=0||h<=0||style.pattern==='none') return {paths,length:0}
    const frame=a=>paths.push([[a,a],[w-a,a],[w-a,h-a],[a,h-a],[a,a]])
    const vertical=()=>{for(let x=w/2-Math.floor((w/2-m)/pitch)*pitch;x<=w-m;x+=pitch) paths.push([[x,m],[x,h-m]])}
    const horizontal=()=>{for(let y=h/2-Math.floor((h/2-m)/pitch)*pitch;y<=h-m;y+=pitch) paths.push([[m,y],[w-m,y]])}
    switch(style.pattern) {
        case 'double': frame(Math.min(m+15,w*.4,h*.4));frame(m);break
        case 'frame': frame(m);break
        case 'grid': vertical();horizontal();break
        case 'fluted': vertical();break
        case 'lines': horizontal();break
        case 'diamond': {
            const width=w-2*m,height=h-2*m
            for(let c=pitch;c<width+height;c+=pitch) {
                const x=Math.max(0,c-height),X=Math.min(c,width)
                paths.push([[m+x,m+c-x],[m+X,m+c-X]],[[w-m-x,m+c-x],[w-m-X,m+c-X]])
            }
            break
        }
        case 'arch': {
            const radius=w/2-m,rise=Math.min(radius,(h-2*m)/2)
            const arch=[[m,m]]
            for(let i=0;i<=32;i++) {
                const a=i*Math.PI/32
                arch.push([w/2-radius*Math.cos(a),h-m-rise+rise*Math.sin(a)])
            }
            arch.push([w-m,m],[m,m])
            paths.push(arch)
        }
    }
    let length=0
    for(const path of paths) for(let j=1;j<path.length;j++) length+=Math.hypot(path[j][0]-path[j-1][0],path[j][1]-path[j-1][1])
    return {paths,length}
}

export function paintSurface(ctx,box,pts,path,scale) {
    const {style,decor}=box
    const [origin,x,,y]=pts
    const point=([a,b])=>[0,1].map(k=>origin[k]+(x[k]-origin[k])*a/box.w+(y[k]-origin[k])*b/box.h)
    ctx.save()
    ctx.clip(path)
    if(style.kind!=='solid') {
        const shine=ctx.createLinearGradient(...point([0,box.h]),...point([box.w,0]))
        shine.addColorStop(0,'#e6f4ff11')
        shine.addColorStop(.28,'#ffffff77')
        shine.addColorStop(.31,'#ffffff18')
        shine.addColorStop(.65,'#14303d22')
        shine.addColorStop(.68,'#ffffff55')
        shine.addColorStop(1,'#e6f4ff11')
        ctx.fillStyle=shine
        ctx.fill(path)
    }
    const rings=milling(style,box.w,box.h)
    if(rings) {
        let last
        for(const [a,d] of rings) {
            const ring=[[a,a],[box.w-a,a],[box.w-a,box.h-a],[a,box.h-a]].map(point)
            if(last&&last.a) for(let j=0;j<4;j++) {
                const k=(j+1)%4
                ctx.beginPath()
                for(const q of [last.ring[j],last.ring[k],ring[k],ring[j]]) ctx.lineTo(...q)
                ctx.fillStyle=(j===0||j===3)===(last.d>d)?'#ffffff80':'#35271944'
                ctx.fill()
            }
            last={a,d,ring}
        }
    } else if(decor.paths.length) {
        ctx.beginPath()
        for(const points of decor.paths) points.forEach((v,i)=>i?ctx.lineTo(...point(v)):ctx.moveTo(...point(v)))
        ctx.lineWidth=Math.max(.85,scale*7)
        ctx.strokeStyle=style.kind==='solid'?'#18181280':'#2436386b'
        ctx.stroke()
        ctx.translate(0,Math.max(.7,scale*4))
        ctx.lineWidth=Math.max(.55,scale*3)
        ctx.strokeStyle=style.kind==='solid'?'#ffffff88':'#ffffffe6'
        ctx.stroke()
    }
    ctx.restore()
}
