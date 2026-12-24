export const portals={none:'Без портала',straight:'Прямой',arch:'Полукруглые углы',ellipse:'Свод'}
export const profiles={flat:'Контур',bevel:'Фаска',classic:'Классическая',raised:'Филёнка'}
export const collections={none:'Пусто',goblets:'Бокалы',china:'Фарфор',vases:'Вазы',mix:'Смешанное'}
export const arrangements={none:'Без декора',flowers:'Букет',jars:'Банки',set:'Букет и банки',branches:'Ветки и сервировка'}
export const taps={square:'Угловой',swan:'Лебединая шея',round:'Скруглённый',flex:'Гибкий излив'}
export const finishes={black:'Чёрное стекло',ivory:'Слоновая кость',steel:'Сталь',gold:'Шампань'}
export const enamel={black:'#171c20',ivory:'#f3ede1',steel:'#adb3b5',gold:'#bf9655'}
export const burnerSets={2:[[0,-.22],[0,.22]],3:[[-.23,-.22],[-.23,.22],[.23,0]],
    4:[[-.24,-.22],[-.24,.22],[.24,-.22],[.24,.22]],5:[[-.29,-.23],[-.29,.23],[0,0],[.29,-.23],[.29,.23]]}

// The cut edge is continuous in the view. Each strip encloses its local arc for clearance tests.
export function portalShape(u) {
    if(u.type!=='hood'||!u.portal||u.portal==='none') return
    const {w}=u,h=u.portalHeight??300,side=u.portalSide??65,rise=u.portalRise??150
    const thickness=u.portalDepth??22,z=u.d-18-thickness-(u.portalInset??0)
    const radius=u.portal==='ellipse'?w/2-side:Math.min(w/2-side,rise)
    const start=u.concealed?0:-55
    if(side*2>=w-10||rise>=h||z<0) return {error:'Проверьте ширину стоек, подъём свода и отступ портала'}
    const points=[[0,0],[side,0]]
    if(u.portal==='straight') points.push([side,rise])
    else for(let j=0;j<=24;j++) {
        const a=j*Math.PI/48
        points.push([side+radius*(1-Math.cos(a)),rise*Math.sin(a)])
    }
    const edge=points.concat(points.slice().reverse().map(([x,y])=>[w-x,y]))
    const strips=[]
    let length=0
    for(let i=1;i<edge.length;i++) {
        const [x,y]=edge[i-1],[X,Y]=edge[i],base=Math.min(y,Y)
        length+=Math.hypot(X-x,Y-y)
        if(X-x>.00001) strips.push({x,y:start-h+base,z,w:X-x,h:h-base,d:thickness,arc:[y-base,Y-base]})
    }
    return {strips,h,side,rise,thickness,length,edge}
}

export function pullPosition(style,w,h,top,frame) {
    const turn=(style.pullAngle??0)*Math.PI/180
    const length=style.pullLength??Math.min(160,w*.65)
    const depth=style.pullDepth??30
    const dx=Math.abs(Math.cos(turn))*length/2+Math.abs(Math.sin(turn))*7
    const dy=Math.abs(Math.sin(turn))*length/2+Math.abs(Math.cos(turn))*7
    const inset=frame?frame/2:top?54:52
    const x=style.pullX??w/2,y=style.pullY??(top?h-Math.max(inset,dy+5):Math.max(inset,dy+5))
    const invalid=x<dx-.001||x>w-dx+.001||y<dy-.001||y>h-dy+.001
    return {x,y,length,turn,depth,invalid}
}

// Rings are ordered from the panel perimeter to its recessed centre.
export function milling(style,width,height) {
    const {profile,pattern,kind}=style
    if(kind!=='solid'||!['frame','double'].includes(pattern)||!profile||profile==='flat') return
    const m=Math.min(width,height)/2,offset=Math.min(style.frame,m-2)
    const span=Math.min(style.millWidth??24,m-offset-1),depth=style.millDepth??7
    if(span<1) return
    const path=profile==='bevel'?[[0,0],[1,1]]:profile==='classic'?
        [[0,0],[.13,.14],[.22,.55],[.34,.66],[.45,.32],[.55,.29],[.71,.9],[.8,1],[1,1]]:
        [[0,0],[.15,.68],[.25,1],[.44,1],[.87,.28],[1,.19]]
    const result=[[0,0]]
    const runs=pattern==='double'?[0,.56]:[0]
    for(const start of runs) for(const [x,y] of path)
        result.push([offset+span*(start+x*(runs.length===1?1:.44)),depth*y])
    return result
}

export function tapPath(u) {
    const reach=u.tapReach??185,height=u.tapHeight??300,r=u.tapRadius??11
    const bend=Math.min(reach/2,(height-r)*.48)
    const a=u.tapStyle==='round'?Math.min(bend,38):bend
    const path=[[0,0]]
    for(let j=0;j<=16;j++) {
        const t=Math.PI*j/32
        path.push([height-r-a+a*Math.sin(t),a-a*Math.cos(t)])
    }
    for(let j=0;j<=16;j++) {
        if(j===0&&reach===2*a) continue
        const t=Math.PI*j/32
        path.push([height-r-a+a*Math.cos(t),reach-a+a*Math.sin(t)])
    }
    path.push([Math.max(20,height-r-a-(u.tapStyle==='flex'?75:34)),reach])
    return path
}

// Mesh generation uses panel coordinates so the relief and hardware follow every hinge.
export function detailRenderer(quad,camera,rgba,moving) {
    const delta=(a,b)=>a.map((n,i)=>n-b[i])
    const dot=(a,b)=>a.reduce((s,n,i)=>s+n*b[i],0)
    const unit=a=>{const d=Math.hypot(...a)||1;return a.map(n=>n/d)}
    function patch(points,color,material=15) {
        const [o,x,,y]=points,a=delta(x,o),b=delta(y,o)
        const n=unit([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]])
        const sign=dot(delta(camera,o),n)<0?-1:1
        quad(points,n.map(v=>v*sign),Math.hypot(...a),Math.hypot(...b),color,material)
    }
    function sweep(point,count,color,kind,steps=moving?8:16) {
        let last
        for(let i=0;i<count;i++) {
            const ring=Array.from({length:steps},(_,j)=>point(i,2*Math.PI*j/steps))
            if(last) for(let j=0;j<steps;j++) {
                const k=(j+1)%steps
                patch([last[j],ring[j],ring[k],last[k]],color,kind)
            }
            last=ring
        }
    }
    function turned(point,shape,color,kind) {
        sweep((i,t)=>point(shape[i][0]*Math.cos(t),shape[i][1],shape[i][0]*Math.sin(t)),shape.length,color,kind)
    }
    function part(box,corners,color,kind,u) {
        const [X,Y,Z]=[1,2,4].map(bit=>unit(delta(corners[bit],corners[0])))
        const at=(x,y,z)=>corners[0].map((n,i)=>n+X[i]*x+Y[i]*y+Z[i]*z)
        const {w,h,d}=box
        if(box.taper) {
            const [dx,dz]=box.taper
            const base=[at(0,0,0),at(w,0,0),at(w,0,d),at(0,0,d)]
            const top=[at(dx,h,0),at(w-dx,h,0),at(w-dx,h,d-dz),at(dx,h,d-dz)]
            for(let i=0;i<4;i++) {
                const j=(i+1)%4
                patch([base[i],base[j],top[j],top[i]],color,28)
            }
            if(box.cap) patch(top,color)
            return true
        }
        if(box.band) {
            const inset=Math.min(21,w*.1,d*.1)
            const rows=[[0,.38],[.08,.38],[.15,1],[.73,1],[.79,.65],[.87,.65],[.92,0],[1,0]]
            for(let i=1;i<rows.length;i++) {
                const [y0,r0]=rows[i-1],[y1,r1]=rows[i]
                const edge=(x,y,r)=>at(x?w-inset*r:inset*r,y*h,d-inset*r)
                patch([edge(0,y0,r0),edge(1,y0,r0),edge(1,y1,r1),edge(0,y1,r1)],color,28)
                for(const x of [0,1]) {
                    const a=x?w:0
                    patch([at(a,y0*h,0),edge(x,y0,r0),edge(x,y1,r1),at(a,y1*h,0)],color,28)
                }
            }
            if(u.crownArc) {
                const relief=(t,y,z)=>at(w*(.17+.66*t),h*(.2+.4*Math.sin(t*Math.PI)+y),d-inset*(1-z))
                for(let j=0;j<24;j++) {
                    const a=j/24,b=(j+1)/24
                    for(const [y,z,v,r] of [[0,0,.03,.7],[.03,.7,.08,.7],[.08,.7,.11,0]])
                        patch([relief(a,y,z),relief(b,y,z),relief(b,v,r),relief(a,v,r)],color,28)
                }
                const r=Math.min(inset,h*.13)
                turned((x,y,z)=>at(w/2+x,h*.32+z,d-inset+y),[[r,0],[r*.9,r*.55],[.1,r]],rgba('#b18a51'),19)
            }
            patch([at(0,0,0),at(w,0,0),at(w,0,d),at(0,0,d)],rgba('#625e57'))
            return true
        }
        if(box.shape==='lamp') {
            const levels=moving?10:22
            sweep((i,t)=>{
                const y=i/levels
                const r=u.shade==='cone'?1-.76*y:u.shade==='drum'?1:.37+.63*Math.pow(Math.sin(y*Math.PI),.68)
                return at(w*(1+r*Math.cos(t))/2,y*h,d*(1+r*Math.sin(t))/2)
            },levels+1,color,u.weave===false?30:29,moving?16:40)
            const r=Math.min(w,d,h)*.1
            if(u.lampPower!==0) turned((x,y,z)=>at(w/2+x,h*.38+y,d/2+z),[[0,-r],[r,0],[0,r]],rgba('#fff2c4'),31)
            return true
        }
        if(box.shape==='cloth') {
            const folds=u.folds??8,n=folds*(moving?5:12),layers=moving?5:12
            const pt=(i,j)=>{
                const t=i/n,s=j/layers
                const outside=box.x>0||u.drape==='right'?1:0
                const pull=(u.tie??22)/100*Math.pow(Math.sin(Math.PI*s),1.6)
                const x=w*(outside*pull+t*(1-pull))
                const v=t*folds*2*Math.PI+.35*Math.sin(5*s+7*t)
                return at(x,h*s,d*(.52+.37*Math.sin(v)+.08*Math.sin(2*v+s)))
            }
            const cloth=[...color.slice(0,3),(u.density??68)/100]
            for(let i=0;i<n;i++) for(let j=0;j<layers;j++)
                patch([pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1)],cloth,32)
            return true
        }
        if(box.shape==='seat'||box.shape==='backrest') {
            const back=box.shape==='backrest'
            const profile=back?[[0,.86],[.1,.98],[.78,1],[.93,.94],[.99,.81],[1,0]]:
                [[0,0],[.04,.8],[.2,.96],[.58,1],[.88,.96],[1,.74],[1,0]]
            const curve=x=>Math.sign(x)*Math.pow(Math.abs(x),.46)
            sweep((i,t)=>{
                const [v,s]=profile[i]
                const a=curve(Math.cos(t)),b=curve(Math.sin(t))
                const z=back?.29+.38*v+.28*s*b+.04*(1-a*a):.5+.5*s*b
                return at(w*(1+s*a)/2,h*v,z*d)
            },profile.length,color,33,moving?12:32)
            return true
        }
        if(box.shape==='leg'&&u.legs==='round') {
            turned((x,y,z)=>at(w/2+x,y,d/2+z),[[w*.31,0],[w*.5,h]],color,9)
            return true
        }
        if(box.tube) {
            if(box.tube===true) return true
            const path=box.tube,r=w/2,c=Math.cos(box.yaw),s=Math.sin(box.yaw)
            const place=(x,y,z)=>at(r+x*c+z*s,r+y,r+z*c-x*s)
            const points=path.map(([y,z],i)=>{
                const [a,b]=delta(path[Math.min(path.length-1,i+1)],path[Math.max(0,i-1)])
                const l=Math.hypot(a,b)
                return (x,t)=>place(x,y-b*t/l,z+a*t/l)
            })
            const metal=kind===19?19:9
            sweep((i,t)=>points[i](r*Math.cos(t),r*Math.sin(t)),path.length,color,metal)
            const [y,z]=path.at(-1)
            turned((a,b,c)=>place(a,y+b,z+c),[[0,0],[r*1.25,0],[r*1.25,18],[r,20]],color,metal)
            if(box.flex) for(let j=2;j<path.length-2;j+=2) {
                sweep((i,t)=>points[j+i](r*1.04*Math.cos(t),r*1.04*Math.sin(t)),2,rgba('#36332f'),9)
            }
            return true
        }
        if(box.pull) {
            const mat=box.brass?19:9
            const metal=box.brass?rgba('#b5823f'):color
            turned((x,y,z)=>at(y,7+x,d-7+z),[[0,0],[6,0],[7,2],[7,w-2],[6,w],[0,w]],metal,mat)
            for(const a of [w*.1,w*.9]) turned((x,y,z)=>at(a+x,7+z,y),[[6,0],[6,d-7]],metal,mat)
            return true
        }
        if(box.arc) {
            const [a,b]=box.arc
            for(const z of [0,d]) patch([at(0,a,z),at(w,b,z),at(w,h,z),at(0,h,z)],color)
            patch([at(0,a,0),at(w,b,0),at(w,b,d),at(0,a,d)],color.map((x,i)=>i===3?x:x*.69))
            return true
        }
        return false
    }
    function relief(points,normal,color,width,height,style) {
        const path=milling(style,width,height)
        if(!path) return false
        const x=unit(delta(points[1],points[0])),y=unit(delta(points[3],points[0]))
        let last
        for(const [a,depth] of path) {
            const ring=[[a,a],[width-a,a],[width-a,height-a],[a,height-a]].map(([u,v])=>
                points[0].map((n,i)=>n+x[i]*u+y[i]*v-normal[i]*depth))
            if(last) for(let j=0;j<4;j++) {
                const k=(j+1)%4
                const shade=1-.23*depth/(style.millDepth??7)
                patch([last[j],last[k],ring[k],ring[j]],color.map((n,i)=>i===3?n:n*shade),27)
            }
            last=ring
        }
        patch(last,color,27)
        return true
    }
    function display(local,u,levels,t) {
        const count=u.displayCount??3,span=(u.w-2*t)/count
        const white=rgba('#faf2dd'),gold=rgba('#c6954c')
        for(const [row,[y,clear]] of levels.entries()) {
            const type=u.display==='mix'?['china','goblets','vases','goblets'][row%4]:u.display
            const radius=Math.min(span*.38,(u.d-95)*.43,clear*.36,92)
            if(radius<10) continue
            for(let j=0;j<count;j++) {
                const x=t+span*(j+.5),z=u.d-66-radius
                const loc=(a,b,c)=>local(x+a,y+b,z+c)
                if(type==='goblets') {
                    const r=Math.min(radius,clear/5.6,43)
                    const scale=(a,b,c)=>loc(a*r,b*r,c*r)
                    turned(scale,[[.02,0],[.85,.06],[.78,.13],[.12,.19],[.078,2.1],[.76,2.55],[1,3.54],[.85,4.85],[.8,4.85],[.92,3.58],[.72,2.66],[.12,2.24]],rgba('#e6dcca'),25)
                    turned(scale,[[.86,4.79],[.86,4.87]],gold,19)
                } else if(type==='china') {
                    const n=2+j%3
                    for(let k=0;k<n;k++) turned((a,b,c)=>loc(a*radius,k*17+b*radius,c*radius),
                        [[.1,0],[.46,.03],[.98,.24],[1,.3],[.58,.22],[.01,.22]],white,26)
                    turned((a,b,c)=>loc(a*radius,(n-1)*17+b*radius,c*radius),[[1,.24],[1,.3]],gold,19)
                } else {
                    const r=Math.min(62,clear/4.5,radius)*(j%2?.76:1)
                    turned((a,b,c)=>loc(a*r,b*r,c*r),[[.62,0],[.85,.12],[1,1.3],[.9,1.93],[.4,2.5],[.4,3.43],[.52,3.5],[.02,3.5]],j%2?gold:white,j%2?19:26)
                }
            }
        }
    }
    function counter(local,u) {
        const flowers=['flowers','set'].includes(u.counter)
        const jars=['jars','set'].includes(u.counter)
        const scale=Math.min(u.w/(flowers&&jars?680:flowers?390:300),u.d/390,(u.decorScale??100)/100)
        const at=(x,y,z)=>local(u.w*(u.decorX??50)/100+x*scale,y*scale,u.d*(u.decorZ??34)/100+z*scale)
        const gold=rgba('#b18a51'),cream=rgba('#fbefe0')
        if(jars) for(let j=0;j<2;j++) {
            const x=(flowers?180:0)+(j-.5)*140,h=j?163:206
            const jar=(a,b,c)=>at(x+a,b,c+28*j)
            turned(jar,[[.1,0],[52,0],[59,7],[59,h-12],[52,h],[.1,h]],cream,26)
            turned(jar,[[60,6],[60,13]],gold,19)
            turned(jar,[[59,h-12],[62,h-6],[62,h+2],[35,h+15],[6,h+19],[11,h+34],[.1,h+39]],gold,19)
            turned((a,b,c)=>jar(a,b+h*.5,c+59),[[.1,-19],[14,-7],[14,7],[.1,19]],gold,19)
        }
        if(u.counter==='branches') {
            const twig=rgba('#534137'),bud=rgba('#ebe2c8')
            turned((x,y,z)=>at(x-146,y,z),[[1,0],[52,0],[78,32],[85,89],[68,129],[28,156],[24,190],[19,190]],rgba('#80674e'),9)
            for(let j=0;j<7;j++) {
                const end=290*Math.cos(j*2.39),depth=162*Math.sin(j*2.39),height=375+138*Math.sin(j*9.3)
                const stem=(t,x=0,y=0,z=0)=>at(-146+x+t*end,y+168+t*height,z+t*depth)
                turned((x,y,z)=>stem(y,x,0,z),[[4,0],[1.6,1]],twig,15)
                for(let i=1;i<=5;i++){
                    const t=.17*i,a=2.7*i+j
                    const node=(x,y,z)=>stem(t,x+y*77*Math.cos(a),y*91,z+y*65*Math.sin(a))
                    turned(node,[[2.5,0],[1,1]],twig,15)
                    for(const k of [.6,1]) turned((x,y,z)=>node(x,k+y/91,z),[[1,-5],[8,0],[4,10],[.5,12]],bud,26)
                }
            }
            const dish=(x,y,z)=>at(159+x,y,z)
            turned(dish,[[0,0],[140,4],[174,24],[165,28],[141,16],[0,16]],cream,26)
            turned(dish,[[0,16],[118,16],[121,76],[112,96],[90,110],[.1,116]],rgba('#b67543'),27)
            turned(dish,[[120,68],[123,85],[114,101],[86,111],[.1,116]],cream,26)
            return
        }
        if(!flowers) return
        const base=flowers&&jars?-138:0
        turned((x,y,z)=>at(base+x,y,z),[[.1,0],[76,0],[82,9],[61,136],[81,224],[73,234],[57,210]],rgba('#747151'),9)
        turned((x,y,z)=>at(base+x,y,z),[[81,218],[82,226],[74,237]],gold,19)
        for(let i=0;i<16;i++) {
            const angle=i*2.39996,r=138*Math.sqrt(i/16),x=Math.cos(angle)*r,z=Math.sin(angle)*r
            const y=513-r*r*.004+14*Math.cos(i*13)
            turned((a,b,c)=>at(base+a+x*(b-146)/(y-146),b,c+z*(b-146)/(y-146)),[[5,150],[5,y]],rgba('#38492a'),15)
            const leaf=(w,t)=>at(base+x*t*1.24+w*Math.sin(angle),226+t*119+41*Math.sin(t*Math.PI),z*t*1.24-w*Math.cos(angle))
            patch([leaf(0,0),leaf(33,.63),leaf(0,1.3),leaf(-33,.63)],rgba(i%2?'#465438':'#657346'),15)
            const flower=(a,b,c)=>at(base+x+a,y+b,z+c)
            const petal=rgba(['#fff9e2','#f4e3c9','#fef3cf'][i%3])
            turned(flower,[[1,-44],[34,-35],[57,2],[49,23],[21,47],[.1,50]],petal,26)
            if(!moving) for(let j=0;j<8;j++) {
                const t=j*Math.PI/4+i
                turned((a,b,c)=>flower(a+41*Math.cos(t),b+9*Math.sin(t*3),c+41*Math.sin(t)),
                    [[2,-24],[22,4],[17,28],[.1,39]],j%3?petal:cream,26)
            }
        }
    }
    return {part,relief,display,counter}
}
// The same conservative envelopes drive placement, swing checks and both renderers.
export function domeParts(p,u) {
    const {w,d,h}=u
    const neck=Math.min(w,u.ductWidth??300),back=Math.min(d,u.ductDepth??210)
    const belt=Math.min(h*.8,u.hoodHeight??125)
    const parts=[{x:0,y:0,z:0,w,h:belt,d,band:true}]
    const steps=!u.slope||u.slope==='straight'?8:20
    function ring(t) {
        const f=t+(u.slope==='bell'?.24:u.slope==='bow'?-.18:0)*Math.sin(Math.PI*t)
        const x=(w-neck)*f/2
        return {x,y:belt+(h-belt)*t,w:w-2*x,d:d-(d-back)*f}
    }
    for(let i=0;i<steps;i++) {
        const a=ring(i/steps),b=ring((i+1)/steps)
        parts.push({...a,z:0,h:b.y-a.y,taper:[b.x-a.x,a.d-b.d]})
    }
    const duct=u.ductHeight??Math.max(0,p.height-u.y-h)
    if(!duct) parts.at(-1).cap=true
    if(duct) parts.push({x:(w-neck)/2,y:h,z:0,w:neck,h:duct,d:back})
    return parts
}

export function furnishings(u) {
    const {w,h,d,type}=u
    const pieces=[]
    const add=(x,y,z,w,h,d,color,shape)=>pieces.push({x,y,z,w,h,d,color,shape})
    const color=u.finish!=='auto'?u.finish:({dining:'walnut',chair:'cashmere',pendant:'oak',curtain:'cotton'})[type]
    const metal=u.accent??'graphite'
    if(type==='curtain') {
        const side=u.drape??'left',both=side==='both'
        const width=w*(u.cover??45)/100/(both?2:1)
        if(both||side==='left') add(0,0,0,width,h,d,color,'cloth')
        if(both||side==='right') add(w-width,0,0,width,h,d,color,'cloth')
    }
    if(type==='pendant') {
        const height=Math.min(h,u.shadeHeight??440)
        if(height<h) add(w/2-3,height,d/2-3,6,h-height,6,metal)
        add(0,0,0,w,height,d,color,'lamp')
    }
    if(type==='dining'||type==='chair') {
        const table=type==='dining'
        const level=table?h:Math.min(h*.8,u.seatHeight??465)
        const slab=Math.min(level*.5,table?(u.tableThickness??40):85)
        const leg=Math.min(table?55:33,w*.13,d*.13)
        const inset=Math.min(w*.16,d*.16,table?115:44)
        add(0,level-slab,0,w,slab,d,color,table?'top':'seat')
        if(!table) add(0,level,d*.77,w,h-level,d*.23,color,'backrest')
        for(const x of [inset,w-inset-leg]) for(const z of [inset,d-inset-leg])
            add(x,0,z,leg,level-slab,leg,metal,'leg')
    }
    return pieces
}
export const roomFurniture=u=>['dining','chair','pendant','curtain'].includes(u.type)

