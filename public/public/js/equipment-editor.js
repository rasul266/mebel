import {defaultSupport,defaultLight,supportNames,canLight} from './shelf-equipment.js'
import {table} from './project.js'

const el=id=>document.getElementById(id)
export function bindEquipment({active,change,view,catalog,selectTab,draw}) {
    let choice,targets=[],draft=defaultLight()
    const options=(field,values)=>field.replaceChildren(...Object.entries(values).map(([id,name])=>new Option(name,id)))
    options(el('support-kind'),supportNames)
    options(el('support-board'),Object.fromEntries(Object.entries(catalog.boards).map(([id,b])=>[id,b.name])))
    const updateSupport=values=>change(()=>active().support={...defaultSupport(),...active().support,...values},false)
    function bind(prefix,defaults,apply) {
        for(const key of Object.keys(defaults)) {
            const field=el(prefix+key)
            field.onkeydown=e=>{if(e.key==='Enter') field.blur()}
            field.onchange=()=>{
                if(!field.reportValidity()) {sync();return}
                apply({[key]:field.type==='number'?field.valueAsNumber:field.value})
            }
        }
    }
    bind('support-',defaultSupport(),updateSupport)
    el('skirting').onchange=e=>updateSupport(e.target.checked?{notchH:80,notchD:20}:{notchH:0,notchD:0})
    el('edit-support').onclick=()=>selectTab('equipment')
    el('edit-light').onclick=()=>{
        selectTab('equipment')
        el('light-title').scrollIntoView({block:'start'})
    }
    el('toggle-light').onclick=e=>{
        view.lightsOn=!view.lightsOn
        e.currentTarget.setAttribute('aria-pressed',String(view.lightsOn))
        draw()
    }
    const picker=el('lighting-part')
    picker.onchange=()=>{
        choice=targets[picker.selectedIndex].part
        const index=active().parts.indexOf(choice)
        if(index!==-1) view.selected=index
        sync()
        draw()
    }
    function applyLight(items,on=true) {
        change(()=>{
            for(const p of items) {
                if(on) p.light={...draft}
                else delete p.light
            }
        },false)
    }
    bind('light-',draft,values=>{
        draft={...draft,...values}
        applyLight([choice])
    })
    el('light-enabled').onchange=e=>applyLight([choice],e.target.checked)
    for(const [id,type] of [['shelves','shelf'],['sides','side']]) {
        el('light-'+id).onclick=()=>applyLight(targets.filter(t=>t.type===type).map(t=>t.part))
    }
    el('light-reset').onclick=()=>applyLight([...active().parts,...active().modules],false)

    function sync(preferSelection=false) {
        const {support:s,rise,lights,operations,error}=view.fittings
        const {parts,modules}=active()
        for(const [key,value] of Object.entries(s)) el('support-'+key).value=value
        el('support-options').hidden=!rise
        for(const id of ['size','pairs']) el('support-'+id).parentElement.hidden=s.kind==='plinth'
        el('support-board').parentElement.hidden=!['plinth','footWood'].includes(s.kind)
        el('support-note').textContent=rise?'К высоте корпуса добавлено '+rise+' мм. Общая высота '+view.run.box.height+' мм.':'Высота основания прибавляется к корпусу.'
        el('skirting').checked=!!s.notchH
        el('skirting-fields').hidden=!s.notchH
        el('skirting-note').textContent=!s.notchH?'':operations.length?'Затронутые детали · '+operations.map(p=>typeof p.index==='number'?'№'+p.index:p.index).join(', '):'Плинтус не задевает корпус.'
        targets=[]
        parts.forEach((part,i)=>{
            if(canLight(part)) targets.push({part,type:part.type,name:'№'+(i+1)+(part.type==='side'?' · Стойка · слева '+part.x:' · Полка · снизу '+part.y)+' мм'})
        })
        modules.forEach(part=>{
            const unit=view.layout.fitted.find(u=>u.m===part)
            if(unit?.shelves.length) targets.push({part,type:'shelf',name:'Проём '+(view.layout.cells.indexOf(unit.cell)+1)+' · внутренние полки ('+part.inside+')'})
        })
        if(preferSelection || !targets.some(t=>t.part===choice)) choice=targets.find(t=>t.part===parts[view.selected])?.part??targets[0]?.part
        view.lightIndex=parts.indexOf(choice)
        picker.replaceChildren(...targets.map(({part,name},i)=>new Option((part.light?'● ':'')+name,i,false,part===choice)))
        el('light-options').hidden=picker.hidden=!choice
        if(choice) {
            if(choice.light) draft={...choice.light}
            el('light-enabled').checked=!!choice.light
            const vertical=choice.type==='side'
            options(el('light-cable'),{none:'Без отверстия',start:vertical?'Снизу':'Слева',end:vertical?'Сверху':'Справа'})
            for(const [key,value] of Object.entries(draft)) el('light-'+key).value=value
        }
        el('light-shelves').disabled=!targets.some(t=>t.type==='shelf')
        el('light-sides').disabled=!targets.some(t=>t.type==='side')
        el('light-reset').hidden=![...parts,...modules].some(p=>p.light)
        el('toggle-light').hidden=!(view.room?Object.values(view.room.sides).some(r=>r.fittings.lights.length):lights.length)
        el('light-note').textContent=!choice?'Для подсветки нужна горизонтальная полка или вертикальная стойка.':
            lights.length?'Отрезков · '+lights.length+'  /  Лента и профиль по '+lights.reduce((sum,l)=>sum+l.length,0)+' мм':'Изменение параметров включает подсветку на выбранной детали.'
        el('equipment-error').textContent=error
    }
    return sync
}

export function equipmentReport({support:s,lights,cuts,operations,items,positions,rise},catalog) {
    let html=''
    if(rise) {
        const quantity=items.filter(i=>i.key===s.kind).reduce((a,b)=>a+b.quantity,0)
        html+='<h3>'+supportNames[s.kind]+'</h3><p>Высота '+rise+' мм · отступ спереди '+s.inset+' мм · по бокам '+s.margin+' мм'+
            (quantity?' · '+quantity+' шт. по '+s.size+' мм'+(s.kind==='footWood'?' · '+catalog.boards[s.board].name:''):'')+'</p>'
        html+=table(['Элемент основания','Слева, мм','От стены, мм'],positions.map(p=>[p.name,p.x,p.z]))
        if(cuts.length) html+=table(['Деталь','Материал','Д × Ш × Т, мм','Шт.','Кромка / шт.'],cuts.map(c=>[c.name,catalog.boards[c.board].name,[c.a,c.b,c.t].join(' × '),c.count,c.edge]))+
            '<p>Крепёж · '+items.filter(i=>i.key==='screw').reduce((n,i)=>n+i.quantity,0)+' шт.</p>'
    }
    if(s.notchH) html+='<h3>Плинтус · '+s.notchH+' × '+s.notchD+' мм</h3>'+(operations.length?
        table(['Деталь','Высота выреза, мм','Глубина, мм'],operations.map(p=>[p.index,p.height,p.depth]))+
        '<p class="note">Вырез снизу у стены. Укороченные заготовки уже приведены в чистовой размер.</p>':'<p>Корпус выше плинтуса или отодвинут от стены.</p>')
    if(lights.length) html+='<h3>Подсветка · '+lights.reduce((n,l)=>n+l.length,0)+' мм</h3>'+
        table(['Деталь','Лента','Профиль','Длина','От фасада','Начало','Вывод Ø8'],lights.map(l=>[
            l.index,catalog.items[l.tone].name,catalog.items[l.profile].name,l.length,l.offset,l.start,
            l.cable==='none'?'—':l.vertical?(l.cable==='start'?'Снизу':'Сверху'):(l.cable==='start'?'Слева':'Справа')]))+
        '<p class="note">Размеры в мм. Начало от левого края полки или низа стойки. Для врезного профиля учтён паз по длине отрезка. Блок питания и проводку подберите отдельно.</p>'
    return html
}
