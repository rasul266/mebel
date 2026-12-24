import {buildStairs} from './shelf-stairs.js'

export const portals=['tv','window','doorway','desk']
export const specialTemplates={
    stairs:{width:2400,height:2200,depth:350,rows:5,columns:5,low:520},
    attic:{width:2400,height:2150,depth:350,rows:4,columns:4,low:950},
    tv:{width:2400,height:2100,depth:380,rows:5,columns:3,span:1440,sill:560,clear:980},
    window:{width:2600,height:2500,depth:300,rows:6,columns:3,span:1460,sill:780,clear:1380},
    doorway:{width:2000,height:2480,depth:320,rows:6,columns:2,span:980,clear:2100},
    desk:{width:2200,height:2100,depth:320,rows:5,columns:3,span:1280,sill:750,clear:840,worktop:620},
    screen:{width:1800,height:1700,depth:360,rows:4,columns:4},
    honey:{width:480,height:416,depth:230,rows:2,columns:3,space:16},
    floating:{width:1200,height:960,depth:260,rows:4,columns:1}
}

export const hexHeight=w=>Math.round(w*Math.sqrt(3)/2)
export const shaped=p=>p.type==='hex'||p.type==='slope'
export function frontPolygon(p) {
    const {width:w,height:h}=p
    if(p.type==='hex') return [[0,h/2],[w/4,0],[3*w/4,0],[w,h/2],[3*w/4,h],[w/4,h]]
    if(p.type==='slope') {
        const rise=p.rise
        const a=p.descending?rise:0,b=rise-a
        return [[0,a],[w,b],[w,b+h-rise],[0,a+h-rise]]
    }
    return [[0,0],[w,0],[w,h],[0,h]]
}

export function frontsOverlap(a,b) {
    const poly=p=>frontPolygon(p).map(([x,y])=>[x+p.x,y+p.y])
    const A=poly(a),B=poly(b)
    for(const shape of [A,B]) for(let i=0;i<shape.length;i++) {
        const [x,y]=shape[i],[u,v]=shape[(i+1)%shape.length]
        const dot=([px,py])=>px*(v-y)-py*(u-x)
        const first=A.map(dot),second=B.map(dot)
        if(Math.max(...first)<=Math.min(...second)||Math.max(...second)<=Math.min(...first)) return false
    }
    return true
}

export function buildSpecial(r,add) {
    const {layout,width:w,height:h,depth:d,rows,columns:n,thickness:t,board,back,low,span,clear,worktop}=r
    const z=back && !['screen','floating'].includes(layout)?t:0
    const check=(ok,message='Для выбранной схемы не хватает места. Проверьте габариты, число секций и рядов.')=>{
        if(!ok) throw new RangeError(message)
    }
    const shelf=(x,y,width,depth=d-z,mount='screw')=>add('shelf',x,y,z,width,t,depth,board,mount)
    const post=(x,height=h,y=0)=>add('side',x,y,z,t,height,d-z,board)
    const rear=(x,y,width,height)=>{if(back) add('back',x,y,0,width,height,t,board,'screw','all')}
    const shape=(type,x,y,width,height)=>{
        const p=add(type,x,y,0,width,height,d,board,type==='hex'?'hidden':'screw')
        p.gauge=t
        return p
    }
    if(layout==='honey') {
        const hh=hexHeight(w)
        check(w>=120 && n*rows<=100)
        const dx=Math.ceil(.75*w+r.space),dy=hh+r.space
        check((n-1)*dx<=50000 && (rows-1)*dy+(n>1?Math.ceil(dy/2):0)<=50000,
            'Уменьшите размер сот, их число или зазор между ними.')
        for(let i=0;i<n;i++) for(let j=0;j<rows;j++) {
            shape('hex',i*dx,j*dy+(i%2?Math.ceil(dy/2):0),w,hh)
        }
        return
    }
    check(d>z)
    if(layout==='stairs') return buildStairs(r,{post,shelf,rear})
    if(layout==='floating') {
        check(h>=rows*t+rows-1)
        for(let i=0;i<rows;i++) shelf(0,rows===1?0:Math.round((h-t)*i/(rows-1)),w,d,'hidden')
        return
    }
    if(portals.includes(layout)) {
        const isDoor=layout==='doorway',desk=layout==='desk'
        const sill=isDoor?0:r.sill
        const a=Math.floor((w-span)/2),b=a+span,top=sill+clear
        check(a>2*t && span>n*(t+1) && top+2*t<h && h>=(rows+1)*t+rows && (isDoor||sill>2*t),
            'Проверьте размеры ниши. Оставьте место для боковых секций и полки над проёмом.')
        if(desk) check(worktop>=d,'Глубина столешницы должна быть не меньше глубины стеллажа.')
        for(const x of [0,a-t,b,w-t]) post(x)
        for(let j=0;j<=rows;j++) {
            const y=Math.round((h-t)*j/rows)
            shelf(t,y,a-2*t)
            shelf(b+t,y,w-b-2*t)
        }
        rear(0,0,a,h)
        rear(b,0,w-b,h)
        shelf(a,top,span)
        shelf(a,h-t,span)
        rear(a,top,span,h-top)
        if(!isDoor) {
            shelf(a,sill-t,span,desk?worktop-z:d-z)
            if(!desk) {
                shelf(a,0,span)
                rear(a,0,span,sill)
            }
        }
        for(let i=1;i<n;i++) {
            const x=a+Math.round((span+t)*i/n)-t
            post(x,h-top-2*t,top+t)
            if(!isDoor && !desk) post(x,sill-2*t,t)
        }
        return
    }
    const usable=w-(n+1)*t
    check(usable>=n && h>=(rows+1)*t+rows)
    const x=i=>Math.round(usable*i/n)+t*i
    if(layout==='screen') {
        for(let j=0;j<=rows;j++) {
            const step=i=>Math.round((h-t)*i/rows)
            shelf(0,step(j),w)
            if(j===rows) break
            for(let i=0;i<=n;i++) {
                if(i && i<n && (i+j)%3===0) continue
                post(x(i),step(j+1)-step(j)-t,step(j)+t)
            }
        }
        return
    }
    const rise=h-low
    check(low>2*t && rise>0 && n>1,'Задайте минимум две секции и высоту низкой стороны меньше общей высоты.')
    const cover=Math.ceil(t*Math.hypot(w,rise)/w)
    check(low>cover+2*t+1)
    Object.assign(shape('slope',0,low-cover,w,rise+cover),{descending:false,rise})
    const ceiling=i=>low-cover+Math.floor(x(i)*rise/w)
    for(let i=0;i<=n;i++) {
        post(x(i),ceiling(i))
        if(i===n) break
        const height=ceiling(i),width=x(i+1)-x(i)-t
        const levels=Math.min(Math.floor((height-t)/(t+1)),Math.max(1,Math.round(rows*height/h)))
        for(let j=0;j<=levels;j++) shelf(x(i)+t,Math.round((height-t)*j/levels),width)
        rear(x(i),0,width+t+(i===n-1?t:0),height)
    }
}
