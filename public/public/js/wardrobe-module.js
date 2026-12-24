import {cabinetBounds} from './sliding-model.js'
import {estimate} from './wardrobe-model.js'

export const moduleNames={access:'Полезный Г-образный угол',diagonal:'Пятистенный шкаф',fold:'Складные двери «гармошка»'}

// Coordinates in plan, in mm. The origin is the front end of the left wing.
// Positive y runs along the right wall towards the room.
export function cornerModule(left,catalog) {
    const {module:m,right,leftGap:a,rightGap:b}=left.corner
    if(!m) return null
    const t=left.thickness,plinth=cabinetBounds(left).plinth
    const h=Number(m.height??Math.min(left.height,right.height))
    const count=Number(m.shelves),bottom=plinth+t,span=h-t-bottom
    if(!Object.hasOwn(moduleNames,m.type)||!['left','right'].includes(m.side)||![1,2].includes(Number(m.doors))) throw new RangeError('Проверьте вид углового модуля.')
    if(Math.min(a,b)<2*t+10) throw new RangeError('Стороны угла должны быть от '+(2*t+10)+' мм.')
    if(!Number.isInteger(h)||!Number.isInteger(count)||count<0||count>12||span<count*(t+1)+1) throw new RangeError('Недостаточно места для угловых полок.')
    const levels=m.levels?.map(Number)??Array.from({length:count},(_,i)=>bottom+Math.round((span+t)*(i+1)/(count+1)))
    if(levels.length!==count||levels.some((v,i)=>!Number.isInteger(v)||v<=(levels[i-1]??bottom)+t||v>=h-t))
        throw new RangeError('Проверьте высоты угловых полок снизу вверх. Между плитами нужен зазор.')
    const d=Math.max(left.depth,cabinetBounds(left).depth-3),r=Math.max(right.depth,cabinetBounds(right).depth-3),w=a+r,depth=b+d
    const diagonal=m.type==='diagonal',fold=m.type==='fold',reverse=m.side==='right'
    const run=Math.hypot(a,b),doorH=h-plinth-4
    const front=m.front??left.front,parts=[]
    function part(name,length,width,count=1,edge=0,material='body',decor=null) {
        if(count) parts.push({name,length,width,count,edge,material,decor})
    }
    const contour=diagonal?[[t,0],[a*(1-t/b),b-t]]:[[t,0],[a,0],[a,b-t]]
    // Intersections with the inset side panels on the diagonal.
    if(diagonal) contour[0][1]=b*t/a
    const outline=[[t,-d],[w,-d],[w,b-t],...[...contour].reverse()]
    const edge=diagonal?Math.round(run*(1-t/a-t/b)):a+b-2*t
    const cut=diagonal?'диагональ':'Г-вырез'
    part('Боковина слева',h,d,1,h)
    part('Боковина справа',h,r,1,h)
    part('Крышка и дно · '+cut,w-t,depth-t,2,edge)
    part('Полка · '+cut,w-t,depth-t,count,edge,'body',left.interior)
    part('ХДФ вдоль левой стены',h,w,1,0,'back')
    part('ХДФ вдоль правой стены',h,depth,1,0,'back')
    if(plinth) {
        if(diagonal) part('Цоколь по диагонали',edge,plinth,1,edge)
        else {
            part('Цоколь слева',a-t,plinth,1,a-t)
            part('Цоколь справа',b-t,plinth,1,b-t)
        }
    }
    const paired=diagonal&&Number(m.doors)===2
    const widths=diagonal?(paired?[Math.floor((run-6)/2),Math.floor((run-6)/2)]:[Math.floor(run-4)]):
        [a-t-4,b-t-4]
    widths.forEach((width,i)=>{
        const fixed=m.type==='access'&&i!==Number(reverse)
        part((fixed?'Глухая панель':'Фасад')+' угла '+(i+1),doorH,width,1,2*(doorH+width),'front',front)
    })
    const hinges=Math.max(2,Math.ceil(doorH/550)),pulls=paired?2:1
    const faces=Array.from({length:pulls},()=>({layout:{visible:true,kind:'bar',length:160,finish:left.handle}}))
    const quote=estimate({parts,faces,units:[],hardware:{hinges:m.type==='access'?hinges:0,pin:count*6,screw:12}},left,catalog)
    if(fold||diagonal) {
        const item=catalog.items[fold?'cornerFold':'cornerDiagonal']
        const quantity=fold?1:hinges*pulls
        quote.lines.push({...item,quantity,sum:item.price*quantity})
        quote.cost+=item.price*quantity
        quote.total=Math.round(quote.cost*(1+left.markup/100))
    }
    return {type:m.type,side:m.side,front,diagonal,fold,paired,reverse,parts,quote,levels,outline,contour,
        widths,a,b,w,depth,d,r,h,t,plinth,bottom,doorH,angle:Math.atan2(b,a)*180/Math.PI}
}

export function moduleLeaves(module,progress,rightProgress=progress) {
    const {diagonal,fold,paired,reverse,widths,t,a,b}=module
    const angle=Math.PI/2*progress
    const leaves=[]
    const along=(p,dir,length)=>[p[0]+Math.cos(dir)*length,p[1]+Math.sin(dir)*length]
    if(diagonal) {
        const base=Math.atan2(b,a)
        for(const right of paired?[false,true]:[reverse]) {
            const dir=base+(right?Math.PI:0)
            const p=along(right?[a,b]:[0,0],dir,2)
            const swing=paired&&right?rightProgress*Math.PI/2:angle
            leaves.push({p,q:along(p,dir+(right?-swing:swing),widths[0]),handle:true,second:paired&&right})
        }
    } else {
        const map=([x,y])=>reverse?[a-y,b-x]:[x,y]
        const p=[2,t],q=along(p,angle,widths[Number(reverse)])
        const joint=fold?along(q,angle,2):[(reverse?b:a)-t,t]
        const dir=Math.PI/2+(fold?angle*1.94:0)
        const start=along(joint,dir,2)
        leaves.push({p:map(p),q:map(q),handle:!fold},
            {p:map(start),q:map(along(start,dir,widths[Number(!reverse)])),fixed:!fold,handle:fold})
    }
    return leaves
}
