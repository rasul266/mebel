import {group,length,types,check} from './kitchen-model.js'

// Anchors are the floor cabinets. Other tiers follow the same seams, even
// when a single wall cabinet spans two or more floor cabinets.
export function wallColumns(p,wall) {
    const row=p.units.filter(u=>u.wall===wall&&!u.z&&group(u)<3)
    const lower=row.filter(u=>group(u)!==1)
    return (lower.length?lower:row.filter(u=>u.type!=='loft'))
        .sort((a,b)=>a.x-b.x).map(u=>({
            unit:u,width:u.w,locked:['oven','hob','dishwasher','tower','sink','fridge','corner','microwave','hood','incline','dome'].includes(u.type)
        }))
}

export function fitWall(p,wall,{span,left,right,widths,level,moveTo}) {
    const columns=wallColumns(p,wall)
    if(!Number.isInteger(span)||span<1200||span>20000||![left,right,...widths].every(n=>Number.isInteger(n)&&n>=0)||widths.length!==columns.length)
        throw Error('Проверьте длину стены, отступы и ширины.')
    if(!columns.length) throw Error('Нет шкафов у этой стены.')
    const last=columns.at(-1).unit,end=last.x+last.w
    const sum=values=>values.reduce((a,b)=>a+b,0)
    const gap=end-columns[0].unit.x-sum(columns.map(c=>c.width))
    if(columns.some(({unit},i)=>i&&unit.x<columns[i-1].unit.x+columns[i-1].width))
        throw Error('Сначала устраните пересечения нижних шкафов.')
    const available=span-left-right-gap-sum(widths)
    const free=sum(columns.map((c,i)=>widths[i]?0:c.width))
    if(!free&&available!==0) throw Error('Разница '+available+' мм. Освободите ширину хотя бы одного модуля.')
    let weight=0,allocated=0,shift=left-columns[0].unit.x
    const segments=columns.map(({unit},i)=>{
        let w=widths[i]
        if(!w) {
            weight+=unit.w
            const total=Math.round(available*weight/free)
            w=total-allocated
            allocated=total
        }
        if(w<100||w>6000) throw Error('Слишком мало или слишком много места для модуля «'+types[unit.type][0]+'».')
        const x=unit.x+shift
        shift+=w-unit.w
        return {unit,x,w}
    })
    function at(x) {
        for(const s of segments) {
            const delta=x-s.unit.x
            if(delta<=s.unit.w) return s.x+(delta<0?delta:Math.round(delta*s.w/s.unit.w))
        }
        return x+shift
    }
    const next=structuredClone(p)
    next[wall%2?'depth':'width']=span
    for(const u of next.units) {
        if(u.wall!==wall||u.z||group(u)>=4) continue
        if(['incline','dome'].includes(u.type)) u.x=Math.round(at(u.x+u.w/2)-u.w/2)
        else {
            const right=at(u.x+u.w)
            u.x=at(u.x)
            u.w=right-u.x
        }
        if(level>0&&moveTo!==level) {
            const delta=moveTo-level
            if(u.y===level) {
                u.y=moveTo
                if(group(u)!==3) u.h-=delta
            } else if(u.y+u.h===level) u.h+=delta
        }
        if(u.w<10||u.w>6000||u.h<10||u.h>6000||u.x<0||u.x>20000||u.zones&&sum(u.zones.map(z=>z.h))>=u.h)
            throw Error('Проверьте габариты модуля «'+types[u.type][0]+'».')
    }
    if(level>0&&level!==moveTo&&p.splash) {
        const tops=p.units.filter(u=>group(u)===0&&u.top&&!u.z)
        const height=tops[0]?.y+tops[0]?.h
        if(tops.length&&tops.every(u=>u.wall===wall&&u.h+u.y===height)) {
            if(level===height) next.splash-=moveTo-level
            if(level===height+p.slab+p.splash) next.splash+=moveTo-level
            if(next.splash<0||next.splash>1500) throw Error('Высота фартука должна быть от 0 до 1500 мм.')
        }
    }
    const prior=new Set(check(p).map(q=>q.message))
    const conflict=check(next).find(q=>!prior.has(q.message))
    if(conflict) throw Error(conflict.message)
    return {next,segments}
}

export function fittingPanel(p,wall) {
    const columns=wallColumns(p,wall)
    if(!columns.length) return ''
    const levels=new Set()
    for(const u of p.units) {
        if(u.wall!==wall||u.z||group(u)>=3) continue
        if(u.y) levels.add(u.y)
        levels.add(u.y+u.h)
    }
    const span=length(p,wall),last=columns.at(-1).unit
    const number=(id,val,min=0,max=20000)=>`<input type="number" id="${id}" value="${val}" min="${min}" max="${max}" required>`
    return `<details id="wall-fit" class="k-zone">
        <summary>Подогнать ряд · стена ${['А','Б','В','Г'][wall]}</summary>
        <p class="note">Задайте длину стены и отступы. Отметьте ширины, которые нужно сохранить. Остальное место распределится пропорционально.</p>
        <div class="k-grid k-3"><label>Стена${number('fit-span',span,1200)}</label><label>Слева${number('fit-left',columns[0].unit.x)}</label><label>Справа${number('fit-right',Math.max(0,span-last.x-last.w))}</label></div>
        <div class="fit-columns">${columns.map(({unit,width,locked},i)=>`<label>
            <input id="lock-${i}" type="checkbox" ${locked?'checked':''} aria-label="Закрепить ширину № ${i+1}">
            <span>${i+1} · ${types[unit.type][0]}</span>
            <input type="number" id="size-${i}" value="${width}" min="100" max="6000" required aria-label="Ширина № ${i+1}" ${locked?'':'disabled'}>
        </label>`).join('')}</div>
        <div class="k-grid"><label>Общая граница<select id="fit-level"><option value="0">Не менять</option>${[...levels].sort((a,b)=>a-b).map(n=>`<option value="${n}">${n} мм</option>`).join('')}</select></label>
        <label>Высота от пола${number('fit-to',0,0,6000)}</label></div>
        <p class="note">Верх и антресоли следуют за нижним рядом. Граница сдвигает стыкующиеся корпуса. Проёмы, коммуникации и остров остаются на месте.</p>
        <p role="status" id="fit-result"></p>
        <button data-action="fitWall" class="button">Применить к стене</button>
    </details>`
}

export function previewFit(p,wall,root,changed) {
    const get=id=>root.querySelector('#'+id)
    const columns=wallColumns(p,wall)
    const level=+get('fit-level').value
    if(changed===get('fit-level')) get('fit-to').value=level
    get('fit-to').disabled=!level
    const widths=columns.map(({width},i)=>{
        const field=get('size-'+i),lock=get('lock-'+i)
        if(changed===lock&&!lock.checked) field.value=width
        field.disabled=!lock.checked
        return lock.checked?field.valueAsNumber:0
    })
    const button=root.querySelector('[data-action=fitWall]'),result=get('fit-result')
    try {
        if(root.querySelector('input:invalid')) throw Error('Заполните размеры в миллиметрах в допустимых пределах.')
        const {segments,next}=fitWall(p,wall,{widths,level,moveTo:+get('fit-to').value,span:+get('fit-span').value,
            left:+get('fit-left').value,right:+get('fit-right').value})
        segments.forEach(({w},i)=>{if(!widths[i]) get('size-'+i).value=w})
        result.className='note'
        result.textContent='Итого по модулям · '+segments.reduce((n,s)=>n+s.w,0)+' мм'
        button.disabled=false
        return next
    } catch(error) {
        result.className='k-warning'
        result.textContent=error.message
        button.disabled=true
    }
}
