import {table} from './project.js'
import {newLight,lightTypes,lightControls,lightTones,externalLight,depthLight,numberedLight,lightLevels} from './wardrobe-light.js'

const el=id=>document.getElementById('light-'+id)
const icons={
    top:'M5 6H19M8 9L6 13M12 9V14M16 9L18 13',
    shelves:'M5 5H19M5 12H19M5 19H19M8 8H16M8 15H16',
    vertical:'M5 4V20M19 4V20M8 7V17M16 7V17',
    spots:'M3 5H21M6 6V8M18 6V8M6 11L3 17H9ZM18 11L15 17H21Z',
    rod:'M3 6H21M12 6V10L4 16V18H20V16L12 10',
    drawers:'M4 4H20V19H4ZM4 11H20M10 7.5H14M10 15H14',
    plinth:'M4 5V15H20V5M7 16V19H17V16M4 22H20',
    crown:'M4 19V12H20V19M12 8V3M7 9L4 5M17 9L20 5'
}
const num=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3})
const power=plan=>num(Math.round(plan.watts*100)/100)+' Вт'
const supply=p=>'Питание 24 В · '+p.supplies+' × '+p.rating+' Вт с запасом 20%'
const summary=p=>[p.length?num(p.length/1000)+' м ленты':'',p.spots?p.spots+' шт.':'',power(p)].filter(Boolean).join(' · ')
const fields=['target','level','side','count','control','profile','watts','trim','offset','exit','wire','brightness']
const numeric=new Set(['level','count','watts','trim','offset','wire','brightness'])
export function normalizeLights(config) {
    for(const z of config.lighting??[]) for(const key of numeric) z[key]=Number(z[key])
}

export function bindLights({active,model,view,refresh,draw,choose,pressed,showDoors,test}) {
    const indices=new WeakMap()
    const index=()=>indices.get(active())??0
    const zone=()=>active().lighting?.[index()]
    const presets=el('presets')
    const list=el('list')
    const controls=el('control')
    for(const [id,title] of Object.entries(lightControls)) controls.add(new Option(title,id))
    presets.innerHTML=Object.entries(lightTypes).map(([id,title])=>
        '<button data-type="'+id+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'+title+'</button>').join('')
    view.lightMode='on'
    view.evening=false
    function preview() {
        pressed('light-mode',view.lightMode)
        el('mode-hint').textContent=view.lightMode==='auto'?'Датчики открывания реагируют на двери и ящики. Остальные зоны показаны включёнными.':'Режим просмотра не меняет состав и стоимость.'
        el('evening').checked=view.evening
        document.querySelector('.viewport').classList.toggle('evening',view.evening)
    }
    choose('light-mode',mode=>{
        view.lightMode=mode
        if(mode==='auto') showDoors('all')
        preview()
        draw()
    })
    el('evening').onchange=e=>{view.evening=e.target.checked;preview();draw()}
    el('solo').onchange=()=>{
        if(el('solo').checked) view.lightMode='on'
        preview()
        render()
        draw()
    }
    const options=(key,values,value)=>{
        const field=el(key)
        field.replaceChildren(...values.map(([id,text])=>new Option(text,id)))
        field.value=String(value)
    }
    const available=(type,p)=>p.targets.filter(target=>lightLevels(target,type)>0)
    function render() {
        const m=model(),p=m.lighting
        const has=p.zones.length>0
        const z=zone()
        const open=has && z
        const showPresets=!open
        el('solo-row').hidden=!open || p.zones.length<2
        if(el('solo-row').hidden) el('solo').checked=false
        view.lightSolo=el('solo').checked?z:null
        el('more').hidden=!has
        el('more').textContent=showPresets?'К настройкам':'+ Добавить зону'
        el('more').disabled=has && p.zones.length>=32
        el('empty').hidden=has||p.ends.length>0
        el('ends').hidden=!p.ends.length
        el('summary').hidden=!has&&!p.ends.length
        el('totals').textContent=summary(p)
        el('supply').textContent=p.supplies?supply(p):'Проверьте выбранные зоны'
        list.innerHTML=p.zones.map(({zone:z,error},i)=>
            '<button data-zone="'+i+'" aria-pressed="'+(i===index())+'"><i data-value="'+z.tone+'"></i>'+ (i+1)+' · '+lightTypes[z.type]+
            (error?' ⚠':'')+'</button>').join('')
        presets.hidden=!showPresets
        for(const button of presets.children) {
            const type=button.dataset.type
            const missing=type==='plinth'?(!m.plinth||m.inset<12):type==='crown'?(!m.bounds.top || m.builtIn && m.bounds.fit.top<20):!available(type,p).length
            button.disabled=!!missing
            button.title=missing?({rod:'Добавьте штангу',shelves:'Добавьте полки',drawers:'Добавьте ящики',plinth:'Нужен цоколь с утоплением от 12 мм',crown:'Нужна крыша и свободное место над ней'}[type]??'Нет подходящего места'):''
        }
        el('edit').hidden=!open
        if(!open) return
        const plan=p.zones[index()]
        const {type}=z
        const targets=available(type,p)
        const choices=externalLight(type)?[['all','Весь шкаф']]:[['all','Все подходящие отделения'],...targets.map(t=>[t.key,t.title])]
        if(!choices.some(([key])=>key===z.target)) choices.push([z.target,'Место недоступно'])
        options('target',choices,z.target)
        el('target').disabled=externalLight(type)
        el('name').textContent=lightTypes[type]+' · '+(index()+1)
        el('number').hidden=!numberedLight(type)
        if(numberedLight(type)) {
            const max=Math.max(0,...targets.filter(t=>z.target==='all'||z.target===t.key).map(t=>lightLevels(t,type)))
            const name=type==='drawers'?'Ящик ':'Полка '
            const levels=Array.from({length:max},(_,i)=>[i+1,name+(i+1)])
            if(z.level>max) levels.push([z.level,name+z.level+' · недоступно'])
            options('level',[[0,type==='drawers'?'Все ящики':'Все полки'],...levels],z.level)
        }
        el('vertical').hidden=type!=='vertical'
        el('spot-count').hidden=type!=='spots'
        el('strip').hidden=type==='spots'
        el('depth').hidden=!depthLight(type)
        el('offset').min=type==='spots'?30:6
        el('profile').disabled=['rod','drawers'].includes(type)
        el('exit').options[1].textContent=type==='vertical'?'Сверху':type==='spots'?'По центру светильника':'Слева'
        el('exit').options[2].textContent=type==='vertical'?'Снизу':'Справа'
        el('exit').options[2].disabled=type==='spots'
        el('position').textContent=type==='spots'?'По 3 Вт, равномерно по ширине.':type==='vertical'?'Отрезки между полками и блоками ящиков.':type==='shelves'?'От переднего торца каждой полки, включая полки стыков.':type==='rod'?'По центру глубины наполнения.':type==='drawers'?'Внутри ящика у передней стенки. Откройте ящик для просмотра.':type==='plinth'?'Под дном перед цоколем.':type==='crown'?'С верхней стороны крыши.':'От переднего края отделения.'
        if(m.sliding && depthLight(type) && type!=='crown') el('position').textContent+=' Зона трека '+m.sliding.trackDepth+' мм исключена.'
        for(const key of fields) if(key!=='target'&&key!=='level' && document.activeElement!==el(key)) el(key).value=z[key]
        pressed('light-tones',z.tone)
        el('percent').textContent=z.brightness+'%'
        el('test').hidden=type!=='drawers' && z.control!=='open'
        el('test').disabled=!!plan.error
        el('test').textContent=type==='drawers'?'Показать ящик':'Проверить открывание'
        el('error').textContent=plan.error??''
        el('info').textContent=plan.error?'':(type==='spots'?plan.fixtures.length+' шт.':plan.fixtures.length+' отр. · '+num(plan.length/1000)+' м')+' · '+power(plan)
        el('advice').textContent=plan.warnings.join(' ')
    }
    function select(i) {
        indices.set(active(),i)
        render()
        draw()
    }
    el('more').onclick=()=>select(zone()?-1:0)
    list.onclick=e=>{
        const item=e.target.closest('button')
        if(item) select(Number(item.dataset.zone))
    }
    presets.onclick=e=>{
        const button=e.target.closest('button')
        if(!button || button.disabled) return
        const type=button.dataset.type
        const zones=active().lighting??=[]
        if(zones.length>=32) return
        const z=newLight(type)
        const m=model()
        const used=zones.filter(o=>o.type===type)
        if(used.length) {
            const free=available(type,m.lighting).find(t=>!used.some(o=>o.target===t.key||o.target==='all'))
            if(free && !externalLight(type)) z.target=free.key
            else if(depthLight(type)) z.offset=Math.max(...used.map(o=>o.offset))+60
        }
        indices.set(active(),zones.length)
        zones.push(z)
        view.lightMode='on'
        preview()
        showDoors('none')
        refresh()
    }
    el('remove').onclick=()=>{
        const zones=active().lighting
        zones.splice(index(),1)
        indices.set(active(),Math.max(0,index()-1))
        if(!zones.length) delete active().lighting
        refresh()
    }
    choose('light-tones',tone=>{zone().tone=tone;refresh()})
    for(const key of fields) el(key).oninput=e=>{
        const input=e.target,z=zone()
        z[key]=numeric.has(key)?(input.value===''?NaN:Number(input.value)):input.value
        if(key==='target') z.level=0
        refresh()
    }
    el('test').onclick=()=>{
        const p=model().lighting,fixture=p.zones[index()].fixtures[0]
        if(!fixture) return
        view.lightMode='auto'
        preview()
        showDoors('all')
        test(fixture,p.targets.find(t=>t.key===fixture.key))
    }
    return {render,leave(){
        if(view.lightSolo) {
            el('solo').checked=false
            view.lightSolo=null
            draw()
        }
    },enter(){
        const bad=model().lighting.zones.findIndex(p=>p.error)
        if(bad>=0) indices.set(active(),bad)
        preview()
        render()
        showDoors(view.lightMode==='auto'?'all':'none')
    }}
}

export function lightReport(model) {
    const p=model.lighting
    if(!p.zones.length&&!p.ends.length) return ''
    let html='<h3>Освещение · '+summary(p)+'</h3><p class="note">'+supply(p)+'. Ориентировочный расчёт при полной яркости. Проверьте совместимость и распределение нагрузки по паспортам оборудования.</p>'
    for(const [i,plan] of [...p.zones,...p.ends].entries()) {
        const {zone:z}=plan
        const style=z.type==='spots'?'Накладные по 3 Вт':(z.profile==='ledInset'?'Врезной профиль':'Накладной профиль')+' · '+num(z.watts)+' Вт/м · от концов '+z.trim+' мм'
        const exit=z.exit==='none'?'Без сверления':'Вывод Ø8 мм '+(z.type==='spots'?'по центру':z.type==='vertical'?(z.exit==='start'?'сверху':'снизу'):(z.exit==='start'?'слева':'справа'))
        html+='<h3>'+(i+1)+' · '+(p.ends.includes(plan)?'Боковая секция · ':'')+lightTypes[z.type]+' · '+lightTones[z.tone]+'</h3><p class="note">'+style+' · '+power(plan)+' · '+lightControls[z.control]+'. '+exit+'. Провод '+z.wire+' м.</p>'
        html+=table(['Участок','Длина, мм','Слева','От пола','В глубину'],plan.fixtures.map(f=>[f.title,f.spot?'Точка':f.length,num(f.x+(model.ends.left?.width??0)),num(model.h-f.y),num(f.z)]))
        if(plan.warnings.length) html+='<p class="note">'+plan.warnings.join(' ')+'</p>'
    }
    return html+'<p class="note">Координаты в мм от левого края всего изделия с боковыми секциями, пола и передней кромки корпуса с учётом зоны треков. Для линий указано начало слева или сверху, для точек — центр. Эскиз для согласования. Перед обработкой уточните сечения профилей, места вывода и кратность реза ленты.</p>'
}
