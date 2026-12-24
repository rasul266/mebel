import {portalShape,domeParts,roomFurniture,furnishings} from './kitchen-details.js'
export const walls=['А','Б','В','Г']
export const layouts={line:'Прямая',right:'Угол справа',left:'Угол слева',u:'П-образная',parallel:'Два ряда',island:'С островом',bar:'С полуостровом',empty:'С нуля'}
export const groups=['Низ','Верх','Пеналы','Прочее','Комната']
// Name, group, width, body height, overall depth, elevation, shelves, fronts.
export const types={
    base:['Тумба',0,600,720,600,100,1,2], drawers:['Ящики',0,800,720,600,100,0,3],
    sink:['Мойка',0,800,720,600,100,0,2], hob:['Варочная',0,600,720,600,100,0,2],
    oven:['Плита и духовка',0,600,720,600,100], dishwasher:['Посудомойка',0,600,720,600,100],
    cargo:['Бутылочница',0,200,720,600,100], corner:['Глухой угол',0,1100,720,600,100,1],
    shelves:['Открытая тумба',0,450,720,600,100,2],
    upper:['Навесной',1,600,720,330,1450,2,2], glass:['Витрина',1,600,720,330,1450,2,2],
    lift:['Подъёмный',1,800,720,330,1450,1,2], hood:['Вытяжка',1,600,570,330,1600],
    dome:['Купольная вытяжка',1,900,475,480,1650],
    dining:['Обеденный стол',4,1500,750,850,0], chair:['Стул',4,465,865,510,0],
    pendant:['Подвесной светильник',4,320,1150,320,1550], curtain:['Штора',4,1500,2600,125,30],
    incline:['Наклонная вытяжка',1,900,360,450,1570], microwave:['Шкаф с СВЧ',1,600,450,420,1450],
    loft:['Антресоль',1,600,400,600,2170],
    tall:['Пенал',2,600,2070,600,100,5,2], fridge:['Холодильник',2,600,2070,600,100],
    tower:['Пенал с духовкой',2,600,2070,600,100],
    filler:['Добор',3,60,720,18,100], top:['Столешница',3,1200,38,800,820],
    window:['Окно',4,1200,1200,60,1000], door:['Дверь',4,900,2100,60,0],
    pillar:['Выступ',4,300,2700,300,0], water:['Вода',4,120,100,20,500], socket:['Розетка',4,80,80,20,1100],
}
export const group=u=>types[u.type][1]
export const isPoint=u=>['water','socket'].includes(u.type)
export const isDrawer=u=>['drawers','cargo','hob'].includes(u.type)
export const customTypes=['base','tall','upper','loft']
export const sections={open:'Ниша',door:'Дверца',pair:'Две дверцы',drawer:'Ящик',lift:'Подъёмник'}
export function zones(u) {
    let bottom=0
    return (u.zones??[]).map((zone,i)=>{
        const height=i===u.zones.length-1?u.h-bottom:zone.h
        const result={...zone,bottom,height}
        bottom+=height
        return result
    })
}
export const hasTop=u=>group(u)===0 && u.top
export const finish=(p,u)=>u.finish==='auto'?(u.type==='incline'?'black':group(u)===1?p.upper:p.lower):u.finish
export const tier=u=>u.type==='loft'?'loft':['lower','upper','tall'][group(u)]
export function resolveHandle(p,u,style) {
    return [style?.handle,u.handle,p.handles?.[tier(u)],p.handle].find(key=>key&&key!=='auto')
}
export const plinthBoard=(p,u)=>u.plinth&&u.plinth!=='auto'?u.plinth:p.plinth
export const ductHeight=(p,u)=>u.ductHeight??Math.max(0,p.height-u.y-u.h)
export const ductWidth=u=>u.ductWidth??Math.min(300,u.w)
export const ductDepth=u=>u.ductDepth??Math.min(210,u.d)
export const sinkSize=u=>[u.sinkWidth??Math.min(520,Math.round(u.w*.8)),u.sinkDepth??Math.min(415,Math.round(u.d*.7))]
export const hobSize=u=>[u.hobWidth??Math.max(1,u.w-48),u.hobDepth??Math.max(1,u.d-110)]
export function fixture(u) {
    const sink=u.type==='sink'
    const [w,d]=sink?sinkSize(u):hobSize(u)
    const x=(u.w-w)/2+(u.shiftX??0),z=u.fromBack??Math.round((u.d-d)/2+(sink?30:0))
    const rim=u.rim??(sink?18:10)
    const cut={x:x+rim,z:z+rim,w:w-2*rim,d:d-2*rim}
    const tapX=x+w/2+(u.tapShift??0),tapZ=u.tapBack??Math.round(z/2)
    const yaw=u.tapStyle&&u.tapStyle!=='square'?(u.tapYaw??0)*Math.PI/180:0
    const outletX=tapX+(u.tapReach??185)*Math.sin(yaw),outletZ=tapZ+(u.tapReach??185)*Math.cos(yaw)
    return {x,z,w,d,cut,rim,tapX,tapZ,outletX,outletZ,yaw}
}
export const fridgeSplit=u=>u.splitHeight??Math.round(u.h*.34)
export const rackHeight=(p,u)=>u.rackHeight??Math.round((u.h-p.thickness)/(u.shelves+1))
export function hasStrip(p,u) {
    return group(u)===1&&u.type!=='incline'&&(u.strip??(p.light&&u.type!=='loft'))&&
        !p.units.some(v=>v!==u&&v.wall===u.wall&&v.z===u.z&&v.x<u.x+u.w&&v.x+v.w>u.x&&v.y+v.h===u.y)
}
export function splitPantry(u,fridge) {
    const next=unit(fridge?'fridge':'tall',u.wall,u.x,{w:u.w,h:u.h,d:u.d,y:u.y,z:u.z,finish:u.finish,extra:u.extra})
    for(const k of ['angle','hinge','handle','cornice','recess','plinth']) if(u[k]!=null) next[k]=u[k]
    if(fridge) {
        next.splitHeight=u.zones[0].h
        next.faces=u.zones.flatMap((z,i)=>(z.faces??[]).map(f=>({...f,slot:i,finish:f.finish==='auto'?z.finish:f.finish})))
    } else {
        next.zones=[fridgeSplit(u),0].map((h,i)=>({
            type:'door',h,finish:'auto',shelves:i?4:1,
            faces:(u.faces??[]).filter(f=>f.slot===i).map(f=>({...f,slot:0})),
        }))
    }
    return next
}
export const hoodTilt=u=>u.tilt??30
export function ovenLayout(u) {
    const tower=u.type==='tower',onlyMicro=u.type==='microwave'
    const oven=onlyMicro?0:(u.ovenHeight??Math.min(600,u.h))
    const micro=onlyMicro?u.h:tower&&['above','below'].includes(u.stack)?(u.microHeight??380):0
    const base=tower?(u.ovenBase??Math.round(u.h*(micro ? .24 : .38))):0
    const below=u.stack==='below'&&tower
    return {oven,micro,base,ovenY:base+(below?micro:0),microY:base+(below?0:oven),end:base+oven+micro}
}
export const length=(p,wall)=>wall%2?p.depth:p.width
export const clamp=(n,min,max)=>Math.max(min,Math.min(max,n))

export function unit(type,wall=0,x=0,overrides={}) {
    const [,category,w,h,d,y,shelves=0,count=1]=types[type]
    const setback=({dining:1150,chair:800,pendant:1350,curtain:90})[type]??0
    return {type,wall,x,y,z:setback,w,h,d,shelves,count,blind:type==='corner'?630:0,finish:'auto',flip:false,top:category===0,extra:0,...overrides}
}

export function project() {
    return {kind:'kitchen',units:[],prices:[],width:4200,depth:3400,height:2700,thickness:18,gap:3,slab:38,splash:630,
        body:'cashmere',lower:'forest',upper:'cotton',worktop:'halifax',handle:'brass',light:true,rate:5800,labor:0,markup:35}
}

// Coordinates run clockwise along each wall. Depth always points into the room.
export function world(p,wall,x,z) {
    return [[x,z],[p.width-z,x],[p.width-x,p.depth-z],[z,p.depth-x]][wall]
}
export function local(p,wall,x,z) {
    return [[x,z],[z,p.width-x],[p.width-x,p.depth-z],[p.depth-z,x]][wall]
}
export function boxBounds(p,u,wall=0) {
    const point=(x,z)=>local(p,wall,...world(p,u.wall,x,z))
    const [a,b]=point(u.x,u.z),[c,d]=point(u.x+u.w,u.z+u.d)
    return {left:Math.min(a,c),right:Math.max(a,c),back:Math.min(b,d),front:Math.max(b,d),
        bottom:u.y,top:u.y+u.h}
}
export function bounds(p,u,wall=0) {
    const b=boxBounds(p,u,wall)
    if(group(u)===0||group(u)===2) b.bottom=0
    if(hasTop(u)) b.top+=p.slab
    if(['incline','dome'].includes(u.type)) b.top+=ductHeight(p,u)
    return b
}
// The space beside a narrow exhaust duct is available for neighbouring cabinets.
export function volumes(p,u,wall=0) {
    if(u.type==='dome'||roomFurniture(u)) {
        const parts=u.type==='dome'?domeParts(p,u):furnishings(u)
        return parts.map(b=>boxBounds(p,{wall:u.wall,x:u.x+b.x,y:u.y+b.y,z:u.z+b.z,w:b.w,h:b.h,d:b.d},wall))
    }
    const portal=portalShape(u)
    if(portal?.strips) return [bounds(p,u,wall),...portal.strips.map(b=>boxBounds(p,{wall:u.wall,x:u.x+b.x,y:u.y+b.y,z:u.z+b.z,w:b.w,h:b.h,d:b.d},wall))]
    if(u.type!=='incline') return [bounds(p,u,wall)]
    const boxes=[boxBounds(p,u,wall)],h=ductHeight(p,u),w=ductWidth(u)
    if(h) boxes.push(boxBounds(p,{...u,w,h,d:ductDepth(u),x:u.x+(u.w-w)/2,y:u.y+u.h},wall))
    return boxes
}
const overlap=(a,b,c,d)=>a<d&&c<b
export function intersects(a,b) {
    return overlap(a.left,a.right,b.left,b.right)&&overlap(a.back,a.front,b.back,b.front)&&overlap(a.bottom,a.top,b.bottom,b.top)
}

export function gaps(p,u) {
    const row=bounds(p,u,u.wall), end=length(p,u.wall)
    const used=p.units.filter(v=>v!==u&&!isPoint(v)).flatMap(v=>volumes(p,v,u.wall))
        .filter(b=>overlap(row.bottom,row.top,b.bottom,b.top)&&overlap(row.back,row.front,b.back,b.front))
        .sort((a,b)=>a.left-b.left)
    const free=[]
    let cursor=0
    for(const b of used) {
        if(b.left>cursor) free.push([cursor,Math.min(end,b.left)])
        cursor=Math.max(cursor,b.right)
        if(cursor>=end) break
    }
    if(cursor<end) free.push([cursor,end])
    return free.filter(([a,b])=>b>a)
}

export function place(p,u) {
    const free=gaps(p,u)
    u.x=free.find(([a,b])=>b-a>=u.w)?.[0]??free.sort(([a,b],[c,d])=>d-c-(b-a))[0]?.[0]??0
    return u
}

export function neighbor(p,u,direction) {
    return p.units.find(v=>v!==u&&group(v)<3&&v.wall===u.wall&&v.z===u.z&&
        overlap(v.y,v.y+v.h,u.y,u.y+u.h)&&(direction<0?v.x+v.w===u.x:u.x+u.w===v.x))
}

export function swap(p,u,direction) {
    const v=neighbor(p,u,direction)
    if(!v) return
    const [left,right]=direction<0?[v,u]:[u,v]
    right.x=left.x
    left.x+=right.w
}

export function snap(p,u,x,z,tolerance=35) {
    const along=[0,length(p,u.wall)-u.w], away=[0,length(p,u.wall+1)-u.d]
    for(const v of p.units) {
        if(v===u||isPoint(v)) continue
        const b=bounds(p,v,u.wall)
        along.push(b.left,b.right,b.left-u.w,b.right-u.w)
        away.push(b.back,b.front,b.back-u.d,b.front-u.d)
    }
    const nearest=(n,values)=>{
        const best=values.reduce((best,v)=>Math.abs(n-v)<Math.abs(n-best)?v:best)
        return clamp(Math.round(Math.abs(best-n)<tolerance?best:n),0,20000)
    }
    u.x=nearest(x,along)
    u.z=nearest(z,away)
}

export function layout(p,key) {
    const units=p.units?.filter(v=>group(v)===4)??[]
    if(key==='empty') return units
    const left=['u','left'].includes(key),right=['u','right'].includes(key)
    const push=(...args)=>units.push(unit(...args))
    function run(wall,start,end,main=false,z=0,d=600) {
        let room=end-start
        if(room<150) return
        const list=[]
        function add(type,w) {
            if(room<w) return
            list.push([type,w])
            room-=w
        }
        if(main) {
            if(room>=2400&&!left) add('fridge',600)
            const sinkWidth=room>=2600?800:600
            if(room>=sinkWidth+1850) add('dishwasher',600)
            if(room>=1200) add('sink',sinkWidth)
            if(room>=1200) add('drawers',Math.min(800,room-600))
            if(room>=600) add('oven',600)
        } else if(wall===3&&room>=1200) add('fridge',600)
        else if(wall===2&&!z&&room>=1500) add('tower',600)
        if(room>=150) {
            const n=Math.ceil(room/850),w=Math.floor(room/n)
            for(let i=0;i<n;i++) add(i%2?'base':'drawers',i===n-1?room:w)
        } else if(room>0&&list.length) {
            const adjustable=list.find(([kind])=>kind==='drawers'||kind==='sink')??list.at(-1)
            adjustable[1]+=room
        }
        let x=start
        for(const [type,w] of list) {
            const h=type==='fridge'||type==='tower'?Math.min(2070,p.height-100):720
            push(type,wall,x,{w,z,d,h,...(type==='base'&&w<500?{count:1}:{})})
            if(!z&&group(units.at(-1))===0&&wall===0&&w>=300) {
                const upper=type==='oven'?'hood':type==='sink'?'lift':type==='drawers'?'glass':'upper'
                const y=types[upper][5]
                const cabinet=unit(upper,wall,x,{w,h:Math.min(types[upper][3],p.height-y),...(w<500?{count:1}:{})})
                if(!units.some(u=>u.type==='window'&&intersects(bounds(p,cabinet),bounds(p,u)))) units.push(cabinet)
            }
            x+=w
        }
    }
    if((left||right)&&p.width<1100*(Number(left)+Number(right))+1200) throw Error('Для этой схемы не хватает длины стены А. Увеличьте ширину или выберите другую схему.')
    if(left) {
        push('corner',0,0,{flip:true})
        run(3,0,p.depth-600)
    }
    run(0,left?1100:0,p.width-(right?1100:0),true)
    if(right) {
        push('corner',0,p.width-1100)
        run(1,600,p.depth)
    }
    if(key==='parallel') run(2,0,p.width)
    if(key==='island'||key==='bar') {
        if(p.depth<1450) throw Error('Глубины помещения не хватает для второго ряда.')
        const w=Math.min(1800,p.width-400)
        const x=key==='bar'?0:Math.floor((p.width-w)/2)
        run(0,x,x+w,false,Math.max(600,Math.floor((p.depth-250)/2)),850)
    }
    if(units.length>120) throw Error('Схема превышает лимит в 120 объектов. Уменьшите число объектов комнаты.')
    return units
}

export function check(p) {
    const issues=[],boxes=p.units.map(u=>bounds(p,u)),solids=p.units.map(u=>volumes(p,u))
    function warn(i,message,other=null) { issues.push({i,other,message:'№ '+(i+1)+' · '+message}) }
    p.units.forEach((u,i)=>{
        const b=boxes[i],t=u.type
        if(b.left<0||b.right>p.width||b.back<0||b.front>p.depth||b.top>p.height) warn(i,'За границами помещения')
        if(!isPoint(u)) for(let j=0;j<i;j++) {
            if(!isPoint(p.units[j])&&solids[i].some(a=>solids[j].some(b=>intersects(a,b)))) warn(i,'Пересечение с № '+(j+1)+' · '+types[p.units[j].type][0],j)
        }
        if(group(u)<3&&(u.w<2*p.thickness+50||u.d<120||u.h<(2+(u.zones?0:u.shelves))*p.thickness+50)) warn(i,'Проверьте размеры корпуса и полок')
        if((group(u)===0||group(u)===2)&&u.y&&(u.recess??p.recess??75)>=u.d-25) warn(i,'Уменьшите отступ цоколя')
        if(zones(u).some(s=>s.height<80+(s.shelves+1)*p.thickness)) warn(i,'Для секций не хватает высоты')
        if(u.count===2&&!isDrawer(u)&&!u.zones&&u.firstWidth!=null&&(u.firstWidth<100||u.w-u.firstWidth<100)) warn(i,'Для второй створки не хватает ширины')
        if(hasStrip(p,u)&&(u.stripBack??80)>u.d-8) warn(i,'Отступ подсветки больше глубины шкафа')
        if(isDrawer(u)&&u.h/u.count<90) warn(i,'Недостаточно места для ящиков')
        if(['base','upper','tall','loft'].includes(t)&&!u.zones&&u.w/u.count<100) warn(i,'Проверьте ширину створок')
        if(hasTop(u)&&u.z===0&&b.top+p.splash>p.height) warn(i,'Фартук выше потолка')
        if(t==='corner'&&u.w-u.blind<200) warn(i,'Для створки осталось меньше 200 мм')
        if(['sink','oven','hob','dishwasher','tower','fridge'].includes(t)&&(u.w<450||u.d<500)) warn(i,'Сверьте нишу с размерами техники')
        if(['hob','oven'].includes(t)&&!p.units.some(v=>['hood','incline','dome'].includes(v.type)&&v.wall===u.wall&&v.y>=b.top&&v.z===u.z&&Math.abs(v.x+v.w/2-u.x-u.w/2-(u.shiftX??0))<50)) warn(i,'Вытяжка не совмещена с плитой')
        if(t==='sink'&& (sinkSize(u)[0]>u.w-20||sinkSize(u)[1]>u.d-80)) warn(i,'Мойке и смесителю не хватает места')
        if(['hob','oven'].includes(t)&&(hobSize(u)[0]>u.w-20||hobSize(u)[1]>u.d-20)) warn(i,'Варочная панель выходит за рабочую зону')
        if(['sink','oven','hob'].includes(t)) {
            const {x,z,w,d,cut,tapX,tapZ,outletX,outletZ}=fixture(u)
            if(x<0||x+w>u.w||z<0||z+d>u.d) warn(i,'Прибор выходит за границы столешницы')
            if(cut.w<50||cut.d<50||cut.x<p.thickness||cut.x+cut.w>u.w-p.thickness||cut.z<10||cut.z+cut.d>u.d-20)
                warn(i,'Проверьте вырез и отступы от стенок тумбы')
            if(t==='sink') {
                if(tapX<20||tapX>u.w-20||tapZ<20||tapZ+18>z) warn(i,'Смеситель не помещается за мойкой')
                if((u.bowlDepth??190)>u.h-p.thickness) warn(i,'Чаша глубже тумбы')
                if(outletZ<cut.z||outletZ>cut.z+cut.d||outletX<cut.x||outletX>cut.x+cut.w)
                    warn(i,'Излив смесителя находится за пределами чаши')
            }
        }
        if(t==='fridge'&&(fridgeSplit(u)<100||fridgeSplit(u)>u.h-100)) warn(i,'Проверьте высоту нижней двери холодильника')
        if(t==='upper'&&u.rack&&!u.zones&&u.shelves) {
            const level=rackHeight(p,u),next=2*(u.h-p.thickness)/(u.shelves+1)
            if(level<p.thickness+120||level+100>next) warn(i,'Сушилке не хватает высоты между полками')
        }
        const arch=portalShape(u)
        if(arch?.error) warn(i,arch.error)
        if(arch?.strips&&solids[i].some(b=>b.bottom<0)) warn(i,'Портал ниже пола')
        if(t==='hood'&&u.concealed&&((u.hoodHeight??155)>u.h-p.thickness||(u.hoodDepth??u.d-38)>u.d-38))
            warn(i,'Встроенная вытяжка не помещается в шкаф')
        if(t==='dome'&&(ductWidth(u)>u.w||ductDepth(u)>u.d||(u.hoodHeight??125)>u.h*.8||u.w<300||u.d<150))
            warn(i,'Проверьте сечение короба и высоту пояса купола')
        if(t==='chair'&&(u.seatHeight??465)>u.h*.8) warn(i,'Оставьте место для спинки стула')
        if(t==='dining'&&(u.tableThickness??40)>u.h/2) warn(i,'Слишком толстая столешница')
        if(t==='pendant'&&(u.shadeHeight??440)>u.h) warn(i,'Высота плафона больше подвеса')
        if(t==='incline') {
            if(ductHeight(p,u)>0&&(ductWidth(u)>u.w||ductDepth(u)>u.d)) warn(i,'Короб шире или глубже вытяжки')
            if(u.h*Math.tan(hoodTilt(u)*Math.PI/180)>u.d-70) warn(i,'Уменьшите наклон или увеличьте глубину вытяжки')
            if(u.w<300||u.h<140||u.d<100) warn(i,'Проверьте габариты наклонной вытяжки')
        }
        if(t==='tower') {
            const {base,end}=ovenLayout(u)
            if(base<p.thickness||end+p.thickness>u.h) warn(i,'Техника и опорные полки не помещаются в пенал')
        }
        if(t==='microwave'&&(u.h<250||u.w<400||u.d<280)) warn(i,'Проверьте нишу СВЧ')
        if(t==='water'&&!p.units.some(v=>v.type==='sink'&&v.wall===u.wall&&v.z===u.z&&v.x<=u.x&&v.x+v.w>=u.x+u.w&&v.y<=u.y&&v.y+v.h>=u.y+u.h)) warn(i,'Вывод воды вне тумбы мойки')
        if(t==='socket'&&solids.some((v,j)=>group(p.units[j])<3&&v.some(a=>intersects(b,a)))) warn(i,'Розетка за модулем')
        if(group(u)===0&&u.z>0&&p.units.some(v=>group(v)===0&&v.wall===u.wall&&!v.z&&u.z>=v.d&&u.z-v.d<900&&overlap(v.x,v.x+v.w,u.x,u.x+u.w))) warn(i,'Проверьте проход перед островом')
    })
    return issues
}
