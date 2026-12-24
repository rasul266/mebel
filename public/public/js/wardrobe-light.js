export const lightTypes={
    top:'Под крышей',shelves:'Под полками',vertical:'По бокам',spots:'Точечные',
    rod:'Под штангой',drawers:'В ящиках',plinth:'У цоколя',crown:'Над шкафом'
}
export const lightTones={ledWarm:'3000 К',ledNeutral:'4000 К',ledCool:'6000 К'}
export const lightControls={manual:'Выключатель',touch:'Сенсор касания',motion:'Датчик движения',open:'При открывании',dimmer:'Диммер'}
export const externalLight=type=>type==='plinth'||type==='crown'
export const numberedLight=type=>type==='shelves'||type==='drawers'
export const depthLight=type=>['top','shelves','vertical','spots','crown'].includes(type)
export function newLight(type) {
    return {type,target:'all',level:0,side:'both',tone:type==='rod'?'ledNeutral':'ledWarm',
        profile:'ledSurface',trim:20,offset:type==='spots'?100:40,exit:'none',watts:9.6,
        count:2,control:type==='drawers'?'open':type==='plinth'?'motion':'manual',
        brightness:type==='plinth'?45:90,wire:2}
}

export function lightTargets(model) {
    return model.units.map((unit,i)=>{
        const shared=i>=model.bays.length
        const title=shared?(unit.upper?'Антресоль ':'Общий низ ')+(unit.start+1)+'–'+(unit.last+1):'Секция '+(i+1)
        const key=shared?(unit.upper?'u':'l')+unit.start:'s'+i
        const top=shared?(unit.upper?model.bounds.ceiling:unit.top+model.t):unit.ceiling
        const end=shared?(unit.upper?unit.top:model.bottom):unit.floor
        const shelves=[...unit.positions,...(unit.dividers??[]).map(d=>d.top)].sort((a,b)=>a-b)
        return {unit,key,title,top,end,shelves,index:i}
    })
}

export function lightLevels(target,type) {
    if(type==='shelves') return target.shelves.length
    if(type==='drawers') return target.unit.drawers.length
    if(type==='rod') return target.unit.rodY!=null?1:0
    return target.unit.drawers.length && !target.unit.blocks?0:1
}

function freeSpans(target,t) {
    const {unit,top,end}=target
    const occupied=unit.positions.map(y=>[y,y+t])
    for(const block of unit.barriers??[]) occupied.push([block.top,block.bottom])
    const spans=[]
    let cursor=top
    for(const [a,b] of [...occupied.sort(([x],[y])=>x-y),[end,end]]) {
        if(a>cursor) spans.push([cursor,a])
        cursor=b
    }
    return spans
}

function placeZone(m,targets,z) {
    const {type,trim,offset}=z
    const {t,bounds:b}=m
    const reserve=m.sliding?.trackDepth??0
    const depth=m.d-reserve
    const fixtures=[],warnings=new Set()
    const warn=text=>warnings.add(text)
    const result=error=>({zone:z,fixtures:error?[]:fixtures,warnings:[...warnings],error})
    if(!Number.isInteger(z.count)||z.count<1||z.count>6) return result('Выберите от 1 до 6 светильников на отделение.')
    if((z.profile==='ledInset' && ['drawers','rod'].includes(type)) || (type==='spots' && z.exit==='end')) return result('Проверьте тип профиля и вывод провода.')
    if(!Number.isInteger(offset)||offset<6||offset>9994) return result('Отступ по глубине — от 6 до 9994 мм.')
    const strip=(data,length)=>{
        const size=length-2*trim
        if(size<20) return false
        fixtures.push({...data,length:size,x:data.x+(data.vertical?0:trim),y:data.y+(data.vertical?trim:0)})
        return true
    }
    if(!Number.isInteger(z.wire)||z.wire<0||z.wire>100) return result('Длина провода на зону — от 0 до 100 м.')
    if(!Number.isInteger(trim)||trim<0||trim>4990) return result('Отступ от концов — от 0 до 4990 мм.')
    if(depthLight(type)) {
        const margin=type==='spots'?30:6
        const max=(type==='crown'?m.d:depth)-(type==='shelves'?20:0)-margin
        if(!Number.isInteger(offset)||offset<margin||offset>max) return result('Отступ по глубине — '+margin+'–'+max+' мм. Проверьте глубину шкафа.')
    }
    if(externalLight(type)) {
        const plinth=type==='plinth'
        if(plinth && (!m.plinth || m.inset<12)) return result('Нужны дно и цоколь с утоплением от 12 мм.')
        if(!plinth && (!b.top || (m.builtIn && b.fit.top<20))) return result('Нужна крыша и не менее 20 мм над ней до потолка.')
        if(!strip({key:type,title:lightTypes[type],x:b.start,y:plinth?m.bottom+t:b.fit.top,z:plinth?m.inset/2:offset,reach:plinth?m.plinth:m.builtIn?Math.min(180,b.fit.top):180,up:!plinth},b.width)) return result('Недостаточно места между отступами.')
        if(!plinth) warn('Для верхней подсветки оставьте место над крышей и доступ к профилю.')
        return result()
    }
    const selected=targets.filter(u=>(z.target==='all'||u.key===z.target)&&lightLevels(u,type))
    if(!selected.length) return result('Нет подходящего места. Измените секцию или наполнение.')
    for(const target of selected) {
        const {unit:u,key,title,top,end,shelves}=target
        const spans=freeSpans(target,t)
        const base={key,title,x:u.x,y:top,z:reserve+offset}
        if(z.control==='open' && !m.sliding && type!=='drawers' && !u.doors.length)
            return result(title+'. У открытого отделения нет двери для датчика. Выберите другое управление или секцию.')
        if(type==='top'||type==='spots') {
            if(top===b.ceiling && !b.top) {
                if(z.profile==='ledInset' && type==='top') return result('Без крыши выберите накладной профиль на закладную.')
                warn('Вместо крыши нужна монтажная поверхность в нише. Закладная в смету не входит.')
            }
            const reach=(spans[0]?.[0]===top?spans[0][1]:top)-top
            if(reach<20) return result(title+'. Сверху недостаточно места для света.')
            if(type==='spots') {
                if(u.width/z.count<60) return result(title+'. Уменьшите число светильников.')
                for(let i=0;i<z.count;i++) fixtures.push({...base,spot:true,length:0,x:Math.round(u.x+u.width*(i+.5)/z.count),reach})
            } else if(!strip({...base,reach},u.width)) return result(title+'. Уменьшите отступы от концов.')
        }
        if(type==='shelves') for(const [i,y] of shelves.entries()) {
            if(z.level && z.level!==i+1) continue
            const fixed=!u.positions.includes(y)
            const a=y+t,reach=(spans.find(([start])=>start===a)?.[1]??a)-a
            if(reach<12) return result(title+'. Нет места под полкой '+(i+1)+'.')
            if(!strip({...base,title:title+' · полка '+(i+1),x:u.x+(fixed?0:1),y:a,z:reserve+offset+(fixed?0:20),reach},u.width-(fixed?0:2)))
                return result(title+'. Профиль не помещается на полке.')
        }
        if(type==='vertical') {
            const sides=z.side==='both'?['left','right']:[z.side]
            for(const side of sides) {
                const left=side==='left'
                const outer=left?u.x===b.start:u.x+u.width===m.w-b.end
                if(outer && !b[side]) {
                    if(m.sliding && z.profile==='ledInset') return result(title+'. Без боковины используйте накладной профиль на опоре.')
                    if(!m.sliding && offset>94 && offset<m.d-94) return result(title+'. Перенесите профиль на переднюю или заднюю стойку шириной 100 мм.')
                    if(m.sliding) warn('На стороне без боковины крепление профиля к нише подбирается по месту.')
                }
                const start=fixtures.length
                for(const [a,c] of spans) {
                    if(!strip({...base,title:title+(left?' · слева':' · справа'),vertical:true,left,x:left?u.x:u.x+u.width,y:a,reach:u.width},c-a))
                        warn('Короткие промежутки между деталями пропущены.')
                }
                if(fixtures.length===start) return result(title+'. Нет свободной вертикали. Уменьшите отступы.')
            }
            if(!m.sliding && offset<80) warn('Сверьте положение профиля с петлями при открытой двери.')
            if(z.profile==='ledInset' && z.side==='both' && selected.length>1) warn('Проверьте встречные пазы на общих перегородках. При необходимости разнесите их по глубине.')
        }
        if(type==='rod') {
            const reach=(spans.find(([a,c])=>a<=u.rodY && u.rodY<c)?.[1]??end)-u.rodY-13
            if(reach<12 || !strip({...base,x:u.x+3,y:u.rodY+13,z:reserve+depth/2,reach},u.rodLength))
                return result(title+'. Проверьте длину штанги и расстояние до полки.')
        }
        if(type==='drawers') for(const [i,r] of u.drawers.entries()) {
            if(z.level && z.level!==i+1) continue
            if(!strip({...base,title:title+' · ящик '+(i+1),x:u.x+13+(r.inner?2*t:t),y:r.boxY,z:(r.inner?reserve+r.frontZ+t:0)+12,drawer:r.motionKey,reach:r.length-12},r.boxWidth-2*t))
                return result(title+'. Уменьшите отступы в ящике.')
        }
    }
    if(!fixtures.length) return result('Выбранной полки или ящика больше нет. Измените номер.')
    if(type==='rod') warn('Предусмотрите крепление световой линии под штангой. В смете учтена обычная штанга.')
    if(type==='drawers') warn('Для ящиков предусмотрите гибкий подвод питания вне хода направляющих.')
    if(type==='shelves') warn('Для переставных полок предусмотрите разъёмное соединение.')
    if(z.control==='open' && m.sliding && type!=='drawers') warn('Проверьте срабатывание датчиков при перекрытии створок купе.')
    return result()
}

function overlaps(a,b) {
    if(a.drawer!==b.drawer||a.key!==b.key) return false
    const size=a.spot||b.spot?36:12
    if(Math.abs(a.z-b.z)>=size) return false
    const width=f=>f.vertical?0:f.length
    const height=f=>f.vertical?f.length:0
    return a.x<b.x+width(b)+size && b.x<a.x+width(a)+size && a.y<b.y+height(b)+size && b.y<a.y+height(a)+size
}

export function planLighting(model,lights=[]) {
    const targets=lightTargets(model),zones=[],items={}
    const add=(name,quantity=1)=>{if(quantity) items[name]=(items[name]??0)+quantity}
    let length=0,spots=0,watts=0
    const ends=Object.values(model.ends??{}).map(e=>e.lighting).filter(Boolean)
    for(const plan of [...lights.map(z=>placeZone(model,targets,z)),...ends]) {
        const z=plan.zone
        const conflict=zones.findIndex(p=>p.fixtures.some(a=>plan.fixtures.some(b=>overlaps(a,b))))
        if(conflict>=0) {
            plan.error='Пересечение с зоной '+(conflict+1)+'. Смените место или отступ.'
            plan.fixtures=[]
        }
        if(!ends.includes(plan)) zones.push(plan)
        const runs=plan.fixtures
        plan.length=runs.reduce((n,f)=>n+f.length,0)
        plan.watts=z.type==='spots'?runs.length*3:plan.length*z.watts/1000
        if(!runs.length) continue
        length+=plan.length
        watts+=plan.watts
        if(z.type==='spots') {
            spots+=runs.length
            add('ledSpot',runs.length)
        } else {
            add(z.tone,plan.length)
            add(z.profile,plan.length)
            if(z.profile==='ledInset') add('ledGroove',plan.length)
        }
        if(z.exit!=='none') add('cableHole',runs.length)
        add('ledWire',z.wire)
        const sensors=z.control==='open'?new Set(runs.map(r=>r.drawer??r.key)).size:1
        add('ledControl_'+z.control,sensors)
    }
    for(const key of ['ledWarm','ledNeutral','ledCool','ledSurface','ledInset','ledGroove']) if(items[key]) items[key]/=1000
    const required=Math.ceil(watts*1.2-1e-8)
    const supplies=Math.ceil(required/150)
    const rating=[30,60,100,150].find(n=>n*supplies>=required)
    if(supplies) add('ledSupply'+rating,supplies)
    return {zones,ends,items,watts,length,spots,supplies,rating,required,targets}
}
