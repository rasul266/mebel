import {newEnd,endNames,endMounts} from './wardrobe-ends.js'
import {lightControls,lightTones} from './wardrobe-light.js'
import {cabinetBounds} from './sliding-model.js'
import {table} from './project.js'

const el=id=>document.getElementById('end-'+id)
const root=()=>document.getElementById('ends')
const sides=Object.keys(endNames)
const opposite=side=>side==='left'?'right':'left'
const field=key=>root().querySelector('[data-end="'+key+'"]')
const led=key=>root().querySelector('[data-led="'+key+'"]')
const mounts={
    bracket:'Два кронштейна на деталь. Проверьте стену и вылет опоры.',
    hidden:'Два скрытых держателя на деталь. Уточните толщину плиты и глубину сверления.',
    screw:'Два крепления к стойке и два ко второй стойке или к заднику из ЛДСП.',
    pin:'Зазор 1 мм с каждой стороны. Дно и крыша закреплены на конфирматах.'
}

export function moveEnd(from,to,side) {
    const end=from.ends?.[side]
    if(!end) return
    to.ends??={}
    to.ends[side]=end
    delete from.ends[side]
    if(!Object.keys(from.ends).length) delete from.ends
}

export function bindEnds({active,project,view,catalog,choose,pressed,refresh}) {
    let side='left'
    const parked=new WeakMap()
    const current=()=>active().ends?.[side]
    const inputs=[...root().querySelectorAll('[data-end],[data-led]')]
    for(const [input,options] of [[field('mount'),endMounts],[led('tone'),lightTones],[led('control'),lightControls]]) {
        for(const [key,name] of Object.entries(options)) if(key!=='open') input.add(new Option(name,key))
    }
    for(const [key,b] of Object.entries(catalog.boards)) field('board').add(new Option(b.name,key))
    function focusSide(){
        if(!project.corner && view.mode==='3d') view.yaw=side==='left'?-.5:.5
    }
    choose('end-side',value=>{side=value;focusSide();refresh()})
    function enable(s) {
        const c=active()
        if(s) {
            c.ends??={}
            c.ends[side]=s
            focusSide()
        } else {
            if(!parked.has(c)) parked.set(c,{})
            moveEnd(c,parked.get(c),side)
        }
        refresh()
    }
    el('enabled').onchange=e=>{
        const c=active(),end=newEnd()
        end.radius=Math.min(end.radius,Math.max(80,c.depth-20))
        end.lift=cabinetBounds(c).fit.bottom
        enable(e.target.checked?parked.get(c)?.ends?.[side]??end:null)
    }
    el('copy').onclick=()=>enable(structuredClone(active().ends[opposite(side)]))
    el('even').onclick=()=>{delete current().levels;refresh()}
    el('led').onchange=e=>{
        if(e.target.checked) current().light={tone:'ledWarm',profile:'ledSurface',offset:40,trim:20,level:0,control:'manual',wire:3,watts:9.6}
        else delete current().light
        refresh()
    }
    let autoLevels=[]
    el('levels').oninput=e=>{
        const s=current()
        s.levels??=[...autoLevels]
        s.levels[Number(e.target.dataset.index)]=e.target.valueAsNumber
        refresh()
    }
    for(const input of inputs) input.oninput=()=>{
        const s=current(),key=input.dataset.end??input.dataset.led
        const data=input.dataset.led?s.light:s
        if(['height','depth','board'].includes(key)&&!input.value&&!input.validity.badInput) delete data[key]
        else data[key]=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:
            ['watts','level'].includes(key)?Number(input.value):input.value
        if(key==='count') {
            delete s.levels
            if(s.light&&s.light.level>s.count) s.light.level=0
        }
        if(key==='shape') {
            for(const k of ['radius','cutWidth','cutDepth']) delete s[k]
            if(s.shape==='radius') s.radius=Math.min(110,s.width-40,active().depth-40)
            if(s.shape==='bevel') {
                s.cutWidth=Math.min(150,Math.floor(s.width/2))
                s.cutDepth=Math.min(200,Math.floor(active().depth/2))
            }
        }
        if(key==='mount'&&s.mount==='pin') s.outer=s.top=s.bottom=true
        if(key==='mount'&&s.mount==='screw'&&!s.outer&&s.back!=='board') s.back='board'
        refresh()
    }
    return (model,error)=>{
        const c=active(),corner=!!project.corner
        if(corner) side=view.wing
        const s=current(),end=error?null:model.ends[side]
        const count=Object.keys(c.ends??{}).length
        el('total').textContent=count?error?'Проверить':model.totalWidth+' мм всего':'Добавить'
        el('note').textContent=(corner?'На внешнем торце крыла. ':'')+'Ширина добавляется к основному шкафу. Дверной проём не меняется.'+(count?' В виде «Спереди» полки можно перетаскивать.':'')
        el('side').hidden=corner
        pressed('end-side',side)
        for(const [i,b] of Array.from(el('side').children).entries()) b.textContent=endNames[sides[i]]+(c.ends?.[sides[i]]?' ✓':'')
        el('title').textContent='Открытая секция '+endNames[side].toLowerCase()
        el('enabled').checked=!!s
        el('copy').hidden=corner||!!s||!c.ends?.[opposite(side)]
        el('edit').hidden=!s
        if(!s) return
        const bounds=cabinetBounds(c),automatic=!bounds[side]||!!bounds.fit[side]
        const n=Number.isInteger(s.count)&&s.count>=0&&s.count<=24?s.count:0
        field('inner').disabled=automatic
        el('support').textContent=automatic?'Из-за зазора, добора или отсутствия боковины добавлена своя стойка.':s.inner?'У секции отдельная стойка.':'Общая опора — боковина шкафа.'
        el('mount').textContent=mounts[s.mount]
        el('advice').textContent=end?.warnings.join(' ')??''
        field('depth').placeholder=Math.max(80,c.depth-20)
        field('height').placeholder=Math.max(0,c.height-bounds.fit.top-s.lift)
        for(const key of ['radius','cutWidth','cutDepth']) field(key).parentElement.hidden=s.shape!==(key==='radius'?'radius':'bevel')
        el('led').checked=!!s.light
        el('light').hidden=!s.light
        if(led('level').options.length!==n+1) led('level').replaceChildren(new Option('Все полки','0'),...Array.from({length:n},(_,i)=>new Option('Полка '+(i+1),i+1)))
        for(const input of inputs) {
            if(input.dataset.led&&!s.light) continue
            const v=input.dataset.led?s.light[input.dataset.led]:s[input.dataset.end]
            if(input.type==='checkbox') input.checked=input.disabled||v
            else if(input!==document.activeElement) input.value=Number.isNaN(v)?'':v??''
        }
        if(end) autoLevels=end.levels
        const rows=el('levels')
        if(rows.children.length!==n) rows.innerHTML=Array.from({length:n},(_,i)=>'<label>№ '+(i+1)+'<input type="number" min="1" required data-index="'+i+'"></label>').join('')
        for(const input of rows.querySelectorAll('input')) {
            const value=(s.levels??end?.levels)?.[input.dataset.index]
            input.disabled=!end&&!s.levels
            if(input!==document.activeElement) input.value=Number.isFinite(value)?value:''
        }
        el('even').disabled=!s.levels
        el('error').textContent=error
        el('preview').hidden=!end
        el('gaps').textContent=end?'Просветы снизу вверх — '+end.gaps.join(' / ')+' мм.'+(s.levels?' Отметки закреплены.':' Равные интервалы.'):''
        el('power').textContent=end?.lighting?'Лента '+end.lighting.length+' мм · '+end.lighting.watts.toFixed(1)+' Вт. Питание учтено во вкладке «Свет».':''
        if(!end) return
        const b=end.boards.find(b=>b.index===0)??end.boards[0]
        el('plan').setAttribute('viewBox','-10 -10 '+(b.width+20)+' '+(end.run+20))
        const run=end.lighting?.fixtures[0]
        const strip=run?'<path d="M'+(run.x-b.x)+' '+(end.run-s.light.offset)+'h'+run.length+'" stroke="#d88b29" stroke-width="3" vector-effect="non-scaling-stroke"/>':''
        el('plan').innerHTML='<path d="'+b.plan.path+'" fill="#e1efe8" stroke="#226b57" stroke-width="1.5" vector-effect="non-scaling-stroke"/>'+strip
        el('info').textContent=b.plan.description+' · '+b.width+' × '+end.run+' мм. Передний край внизу.'
    }
}

export function endsReport(m,c) {
    return Object.values(m.ends).map(e=>{
        const s=c.ends[e.side]
        return '<h3>Боковая секция · '+e.title+' · '+[e.width,e.height,e.depth].join(' × ')+' мм</h3>'+
            '<p class="note">Основной шкаф '+m.w+' мм. Низ от пола '+e.lift+' мм. Отступ спереди '+(m.d-e.depth)+' мм. '+
            (e.inner?'Своя стойка. ':'Общая боковина. ')+(s.outer?'Наружная стойка. ':'')+
            (e.back?'Задник '+e.back+' мм. ':'Без задника. ')+endMounts[s.mount]+'. '+mounts[s.mount]+
            (s.edge==='all'?' Кромка по периметру.':' Кромка по открытым торцам.')+' Площадь по прямоугольным заготовкам. Обработка угла со стороны фасада '+e.title.toLowerCase()+'.</p>'+
            table(['Деталь','Верх от пола, мм','Заготовка, мм','Контур'],e.boards.map(b=>[b.name,b.level,b.width+' × '+e.run,b.plan.description]))+
            '<p class="note">Просветы снизу вверх, мм — '+e.gaps.join(' / ')+'. '+e.warnings.join(' ')+'</p>'
    }).join('')
}
