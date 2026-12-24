import {outline} from './shelf-contour.js'

export const endNames={left:'Слева',right:'Справа'}
export const endMounts={bracket:'Кронштейны',hidden:'Скрытые держатели',screw:'Конфирматы',pin:'Съёмные · полкодержатели'}
export const newEnd=()=>({width:350,lift:0,count:4,shape:'radius',radius:110,back:'none',
    top:false,bottom:false,outer:false,inner:false,mount:'bracket',edge:'exposed'})

export function endShape(s,width,depth,left) {
    const r=s.shape==='arc'?Math.min(width,depth):s.shape==='radius'?s.radius:0
    const bevel=s.shape==='bevel'
    const a=bevel?s.cutWidth:r,b=bevel?s.cutDepth:r
    if(a>width||b>depth) throw new RangeError('Скругление или скос выходит за заготовку '+width+' × '+depth+' мм.')
    // Local x runs from the free end towards the cabinet. Mirror around
    // the centre, keeping the rear edge at z=0 on both ends.
    const vertices=[[0,0],[width,0]]
    if(!bevel || a<width) vertices.push([width,depth])
    if(bevel) {
        vertices.push([a,depth])
        if(b<depth) vertices.push([0,depth-b])
    } else vertices.push([0,depth,r])
    const contour=vertices.map(([x,z,r=0])=>({x:left?x:width-x,z,r}))
    const plan=outline(contour,width,depth)
    if(plan.error) throw new RangeError(plan.error)
    const description=bevel?'Скос '+a+' × '+b:r?'Радиус R'+r:'Прямоугольная'
    return {...plan,a,b,r,description}
}

function endModule(m,settings,side,s) {
    const {w,h,d,t,bounds}=m, {fit}=bounds
    const left=side==='left',title=endNames[side],board=s.board||settings.body
    const check=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
    const fail=text=>{throw new RangeError(text)}
    const inner=s.inner||!bounds[side]||!!fit[side]
    const lift=s.lift, height=s.height??h-fit.top-lift
    const depth=s.depth??Math.max(80,d-20)
    const back=s.back==='board'?t:s.back==='hdf'?3:0
    const x=left?-s.width:w
    const start=x+((left?s.outer:inner)?t:0)
    const clear=s.width-(Number(inner)+Number(s.outer))*t
    const loose=s.mount==='pin'?1:0
    const width=clear-loose*2,run=depth-back
    if(!check(s.width,100,2000)||width<80) fail('Ширина секции 100–2000 мм. На полку нужно минимум 80 мм.')
    if(!check(depth,80,d)||run<70) fail('Глубина от 80 до '+d+' мм. Оставьте 70 мм перед задником.')
    if(!check(lift,0,h)||!check(height,80,h-fit.top-lift)) fail('Проверьте высоту и подъём секции. Верх ограничен отметкой '+(h-fit.top)+' мм.')
    if(!inner && lift<fit.bottom) fail('Поднимите секцию до низа боковины или добавьте свою стойку.')
    if(!check(s.count,0,24)||(!s.count&&!s.top&&!s.bottom)) fail('Добавьте полки (до 24), дно или крышу.')
    if((s.shape==='radius'&&!check(s.radius,1,2000)) || (s.shape==='bevel'&&(!check(s.cutWidth,1,2000)||!check(s.cutDepth,1,10000)))) fail('Укажите положительные размеры контура в целых мм.')
    if(s.mount==='pin'&&(!s.outer||!s.top||!s.bottom||!s.count)) fail('Для съёмных полок нужны наружная стойка, дно и крыша.')
    if(s.mount==='screw'&&!s.outer&&s.back!=='board') fail('Для стяжек добавьте наружную стойку или задник ЛДСП.')
    const plan=endShape(s,width,run,left)
    const fixed=loose?endShape(s,clear,run,left):plan
    const outerDepth=run-Math.max(plan.b,fixed.b)
    if(s.outer&&outerDepth<80) fail('Для наружной стойки оставьте прямой участок глубиной от 80 мм.')
    const base=lift+(s.bottom?t:0),limit=lift+height-(s.top?t:0)
    const free=limit-base-s.count*t
    const levels=s.levels??Array.from({length:s.count},(_,i)=>base+(i+1)*t+Math.round(free*(i+1)/(s.count+1)))
    if(levels.length!==s.count) fail('Число отметок не совпадает с числом полок.')
    const gaps=[...levels,limit+t].map((v,i)=>v-t-(i?levels[i-1]:base))
    if(levels.some(v=>!check(v,1,h))||gaps.some(v=>v<20)) fail('Высоты задаются снизу вверх от пола. Оставьте просветы от 20 мм или выровняйте полки.')
    const panels=[],parts=[],items={},warnings=[]
    const add=(name,length,width,edge,count=1,hdf=false)=>{
        if(count) parts.push({name:title+' · '+name,material:hdf?'back':'body',decor:hdf?undefined:board,length,width,edge:Math.round(edge*10)/10,count})
    }
    const item=(key,count)=>{if(count) items[key]=(items[key]??0)+count}
    const upright=(name,x,depth,outer)=>{
        panels.push({x,y:h-lift-height,z:d-back-depth,width:t,height,depth,outer})
        add(name,height,depth,s.edge==='all'?2*(height+depth):height+2*depth)
        item('angle',2)
    }
    if(inner) upright('Приставная стойка',left?x+s.width-t:x,run,false)
    if(s.outer) upright('Наружная стойка',left?x:x+s.width-t,outerDepth,true)
    if(back) {
        add('Задник',height,s.width,back===3?0:s.edge==='all'?2*(height+s.width):height,1,back===3)
        const fixedCount=(s.mount==='pin'?0:s.count)+Number(s.top)+Number(s.bottom)
        if(back===3) {
            item('backScrew',panels.length*(Math.ceil(height/200)+1)+fixedCount*(Math.ceil(clear/200)+1))
        } else {
            // A shelf fastened to the back already includes two rear screws.
            const rearJoints=s.mount==='screw'&&!s.outer?0:fixedCount
            item('screw',2*(panels.length+rearJoints))
        }
    }
    const boards=[]
    const boardAt=(name,level,plan,width,x,gap,index)=>{
        const edge=s.edge==='all'?plan.edge.all:plan.edge.all-width-run-(s.outer?run-plan.b:0)
        add(name,width,run,edge)
        boards.push({name,level,plan,width,x,y:h-level,gap,index})
    }
    if(s.bottom) boardAt('Дно',lift+t,fixed,clear,start,0)
    levels.forEach((v,i)=>boardAt('Полка '+(i+1),v,plan,width,start+loose,gaps[i],i))
    if(s.top) boardAt('Крыша',lift+height,fixed,clear,start,gaps.at(-1))
    if(s.mount==='pin') {
        item('pin',4*s.count)
        item('screw',8)
    } else item(s.mount,boards.length*(s.mount==='screw'?4:2))
    if(!inner) warnings.push('Сверьте присадку с '+(m.sliding?'треками и наполнением':'петлями и крепежом с обратной стороны боковины')+'.')
    if(inner) warnings.push('Предусмотрите фиксацию приставной стойки к основанию.')
    if(lift&&(back||panels.length)) warnings.push('Приподнятую секцию закрепите к несущему основанию. Уточните подвесы по нагрузке.')
    if(!lift&&(back||panels.length)) warnings.push('Проверьте плинтус и возможность установки вертикальных деталей до пола.')
    if(back===3) warnings.push('ХДФ не служит опорой. Задник крепите к стойкам и торцам стационарных деталей.')
    if(['hidden','bracket'].includes(s.mount)) warnings.push('Подберите опоры по материалу стены, толщине плиты, вылету и нагрузке.')
    if(width>800||(!s.outer&&width>500)) warnings.push('Проверьте прогиб и необходимость дополнительной опоры.')
    if(!m.sliding&&depth>d-20) warnings.push('Проверьте ход крайней двери за 90° и выступ ручки.')
    const light=s.light
    let lighting
    if(light) {
        const {offset,trim,level}=light
        if(!check(light.wire,0,100)) fail('Провод для подсветки — от 0 до 100 м.')
        if(!s.count||!check(level,0,s.count)) fail('Для подсветки выберите существующую полку.')
        if(!check(offset,6,run-6)||!check(trim,0,1000)) fail('Проверьте отступы подсветки от краёв полки.')
        // Check the whole 12 mm profile, including its front lip.
        const y=offset-6
        const cut=y>=plan.b?0:Math.ceil(plan.r?plan.r-Math.sqrt(plan.r**2-(plan.r-y)**2):plan.a*(1-y/plan.b))
        const length=width-cut-2*trim
        if(length<20) fail('Профиль выходит за контур. Увеличьте отступ от фасада или уменьшите отступы по краям.')
        const fixtures=boards.filter(b=>b.index!=null&&(!level||level===b.index+1)).map(b=>({
            key:side,title:title+' · '+b.name,x:b.x+trim+(left?cut:0),y:b.y+t,z:d-depth+offset,length,reach:b.gap
        }))
        lighting={zone:{...light,type:'shelves',brightness:90,exit:'none'},fixtures,warnings:['Проверьте трассу кабеля и положение креплений.']}
    }
    return {side,left,title,x,width:s.width,depth,height,lift,board,inner,back,panels,boards,run,levels,gaps,plan,parts,items,warnings,lighting}
}

export function attachEnds(m,settings) {
    m.ends={}
    m.totalWidth=m.w
    for(const side of ['left','right']) {
        const s=settings.ends?.[side]
        if(!s) continue
        try {
            const end=endModule(m,settings,side,s)
            m.ends[side]=end
            m.totalWidth+=end.width
            m.parts.push(...end.parts)
            for(const [key,n] of Object.entries(end.items)) m.hardware[key]=(m.hardware[key]??0)+n
        } catch(e) {
            if(!(e instanceof RangeError)) throw e
            throw new RangeError('Боковая секция · '+endNames[side]+'. '+e.message)
        }
    }
}
