import {table} from './project.js'
import {cabinetBounds,fitSides} from './sliding-model.js'

const el=id=>document.getElementById(id)
const fieldNames=['overlap','deduction','trackDepth']
const sideNames={left:'Слева',right:'Справа',top:'Сверху',bottom:'Снизу',back:'Сзади'}

export function normalizeSliding(config) {
    const s=config.sliding
    for(const field of [...fieldNames,'tracks']) s[field]=Number(s[field])
    for(const key of ['soft','reverse']) s[key]=Boolean(Number(s[key]))
    s.heights=s.leaves.map((list,i)=>list.map((_,j)=>s.heights?.[i]?.[j]==null?null:Number(s.heights[i][j])))
}

function gapNote({gaps:g}) {
    return 'Зазоры фасадов, мм — слева '+g.left+', справа '+g.right+', сверху '+g.top+', снизу '+g.bottom+', между фасадами 2.'
}

function postNote(b) {
    const side=!b.left && !b.right?'С каждой стороны по две стойки':!b.left?'Слева две стойки':!b.right?'Справа две стойки':''
    return side?side+' глубиной 100 мм. Петли крепятся к передней стойке. Ширина секций сохраняется.':''
}

function supportNote(b) {
    const f=b.fit,notes=[]
    if(f.bottom) notes.push('Нужна опорная площадка на отметке '+f.bottom+' мм от пола.'+(f.filler.bottom?' Нижний добор не несёт нагрузку.':''))
    if(f.top && !b.top) notes.push('Без крыши предусмотрите закладную на '+f.top+' мм ниже потолка.')
    const sides=['left','right'].filter(k=>!b[k] && f[k]).map(k=>sideNames[k].toLowerCase())
    if(sides.length) notes.push('Без боковины '+sides.join(' и ')+' закрепите опоры по краю проёма. Добор служит только для отделки.')
    if(f.clearance.back && !b.back) notes.push('Проверьте крепление наполнения с учётом отступа от задней стены.')
    if(f.strips.some(s=>s.size<18)) notes.push('Для узких планок уточните возможность распила и кромления.')
    return notes.join(' ')
}

function mountNotes(model) {
    const b=model.bounds
    const notes=[]
    if(model.sliding) {
        notes.push('Верхний трек — '+(b.top?'под крышу':b.fit.top?'к верхней закладной':'к потолку или закладной')+', нижний — '+(b.bottom?'на дно.':b.fit.bottom?'на опорную площадку.':'на чистовой пол.'))
        if(!b.bottom && model.hardware.slides) notes.push('У блоков на основании своя нижняя полка. Проверьте ход ящиков над нижним треком.')
        if(!b.left || !b.right) notes.push('Со стороны без боковины предусмотрите опоры для полок, штанг и проставок ящиков, проверьте примыкание дверей к стене.')
    } else {
        if(model.posts.length) notes.push('Выставьте стойки по вертикали и закрепите их к основанию. Проверьте плинтус, ход ручек у стены и необходимость ограничителя открывания. На эскизе двери открываются на 90° без учёта выступов стен.')
        if(model.posts.some(p=>p.inserts.length)) notes.push('Между стойками предусмотрены вставки под направляющие или штангу. Верх от пола, мм — '+model.posts.flatMap(p=>p.inserts.map(i=>(p.side==='left'?'слева ':'справа ')+(model.h-i.top))).join(', ')+'.')
        if(!b.bottom) notes.push('Выставьте перегородки по '+(b.fit.bottom?'опорной площадке.':'чистовому полу.')+' Откидным дверям нужна нижняя опора.')
        notes.push('Положение петель на эскизе ориентировочное. Перед сверлением уточните наложение, присадку и число петель по карте фурнитуры и массе фасада. Оба типа петель оценены по выбранной цене.')
    }
    if(b.fit.active || !b.back || !b.top || !b.bottom || !b.left || !b.right) notes.push('Проверьте жёсткость и крепление к основанию. Опоры по месту, анкеры, закладные и крепёж доборов в смету не включены.')
    if(model.hardware.angle) notes.push('В смете по два уголка на торец плиты, примыкающий к нише.')
    return notes.join(' ')
}

function fitReport({w,h,bounds}) {
    const f=bounds.fit
    if(!f.active) return ''
    const rows=[...fitSides,'back'].map(side=>[sideNames[side],f.clearance[side],f.filler[side]??'—',f[side]??f.clearance.back])
    return '<h3>Монтаж в нише '+w+' × '+h+' мм</h3>'+
        table(['Сторона','Свободно, мм','Добор, мм','Отступ, мм'],rows)+
        '<p class="note">После вычетов '+f.width+' × '+f.height+' мм. Высоты отсчитываются от пола помещения. '+
        (f.strips.length?(f.vertical?'Боковые доборы на всю высоту.':'Горизонтальные доборы на всю ширину.')+' Размеры чистовые, без припуска на подгонку. Кромка по периметру. ':'')+
        supportNote(bounds)+'</p>'
}

export function builtInReport(model) {
    const labels={left:'левая боковина',right:'правая боковина',top:'крыша',bottom:'дно',back:'задняя стенка'}
    const list=Object.keys(labels).filter(key=>model.bounds[key]).map(key=>labels[key])
    const title=model.sliding?'Встроенный шкаф-купе':'Встроенный распашной шкаф'
    return '<h3>'+title+'</h3><p class="note">'+(list.length?'В составе корпуса — '+list.join(', ')+'.':'Без наружных плит корпуса.')+
        ' Глубина по месту '+model.bounds.depth+' мм'+(model.sliding?'. Проём под двери ':' без фасадов и ручек. Внутренний габарит ')+model.bounds.width+' × '+model.bounds.height+' мм. '+
        (model.sliding?'':postNote(model.bounds)+' '+gapNote(model.bounds))+'</p>'+fitReport(model)+'<p class="note">'+mountNotes(model)+'</p>'
}

export function bindShell({active,choose,pressed,refresh,view,sliding}) {
    const storedPanels=new WeakMap()
    const checks=Array.from(el('shell-panels').querySelectorAll('input'))
    function updateShell() {
        view.motion.clear()
        view.facades='none'
        refresh()
    }
    choose('installation',value=>{
        const config=active()
        if((value==='built-in')===!!config.builtIn) return
        if(value==='built-in') {
            const previous=storedPanels.get(config)
            config.builtIn=previous?.panels??{left:false,right:false,top:false,bottom:false,back:false}
            if(previous?.mounting) config.mounting=previous.mounting
        } else {
            storedPanels.set(config,{panels:config.builtIn,mounting:config.mounting})
            delete config.builtIn
            delete config.mounting
        }
        updateShell()
    })
    for(const input of checks) input.onchange=()=>{
        active().builtIn[input.dataset.panel]=input.checked
        updateShell()
    }
    el('toggle-panels').onclick=()=>{
        const include=!checks.every(input=>input.checked)
        for(const input of checks) active().builtIn[input.dataset.panel]=include
        updateShell()
    }
    const inputs=Array.from(el('fit-editor').querySelectorAll('[data-fit]'))
    function updateFit() {
        if(active().mounting && !Object.keys(active().mounting).length) delete active().mounting
        view.motion.clear()
        refresh()
    }
    for(const input of inputs) input.oninput=()=>{
        const {fit,side}=input.dataset
        const options=active().mounting??={}
        const values=options[fit]??={}
        if(!input.value && !input.validity.badInput) {
            delete values[side]
            if(!Object.keys(values).length) delete options[fit]
        } else values[side]=input.validity.badInput?NaN:Number(input.value)
        updateFit()
    }
    for(const key of ['joint','board']) el('fit-'+key).onchange=e=>{
        const options=active().mounting??={}
        if(e.target.value) options[key]=e.target.value
        else delete options[key]
        updateFit()
    }
    el('fit-copy').onclick=()=>{
        const options=active().mounting??={}
        for(const key of ['clearance','filler']) {
            const values=options[key]??={}
            values.right=values.left??0
        }
        updateFit()
    }
    el('fit-reset').onclick=()=>{
        delete active().mounting
        updateFit()
    }
    function renderFit(config,bounds,valid) {
        const f=bounds.fit
        el('size-title').textContent=config.builtIn?'Ниша и глубина':'Габариты'
        el('niche-size-note').hidden=!config.builtIn
        if(!config.builtIn) return
        for(const input of inputs) {
            const {fit,side}=input.dataset
            if(fit==='reveal') {
                input.max=config.thickness-1
                input.placeholder=bounds.defaultGaps[side]
                if(input!==document.activeElement) input.value=config.mounting?.reveal?.[side]??''
                continue
            }
            if(input!==document.activeElement) input.value=f[fit][side]||''
            const total=f[side]??f.clearance.back
            el('offset-'+side).textContent=Number.isInteger(total)&&total>=0?total:'—'
        }
        el('fill-options').hidden=!f.strips.length
        el('fit-board').value=config.mounting?.board??''
        el('fit-joint').value=f.vertical?'vertical':'horizontal'
        el('fit-cuts').textContent=valid?f.strips.map(s=>sideNames[s.side]+' — '+s.length+' × '+s.size+' мм').join('\n'):''
        el('fit-result').hidden=!f.active || !valid
        el('fit-result').textContent='После вычетов '+f.width+' × '+f.height+' мм · глубина по месту '+bounds.depth+' мм'
        const note=valid?supportNote(bounds):''
        el('fit-support').hidden=!note
        el('fit-support').textContent=note
    }
    function renderShell(model,valid) {
        const config=active(), builtIn=config.builtIn
        const bounds=cabinetBounds(config)
        pressed('installation',builtIn?'built-in':'cabinet')
        el('niche').hidden=!builtIn
        renderFit(config,bounds,valid)
        for(const input of checks) input.checked=!!bounds[input.dataset.panel]
        el('toggle-panels').textContent=checks.every(input=>input.checked)?'Убрать все':'Включить все'
        el('base-fields').hidden=el('plinth').disabled=!bounds.bottom
        el('inset').disabled=!bounds.plinth
        el('base-note').textContent=bounds.bottom?'Высота 0 мм убирает цоколь. Утопление от переднего края корпуса.':'Без дна цоколь отключён.'+(sliding?(bounds.fit.bottom?' Нижний трек на опорной площадке.':' Нижний трек на полу.'):'')
        el('back-note').hidden=!bounds.back
        for(const [id,enabled] of [['leftBoard',bounds.left],['rightBoard',bounds.right],['plinthBoard',bounds.plinth]]) {
            el(id).hidden=el(id).labels[0].hidden=!enabled
        }
        el('niche-opening').textContent=valid?(sliding?'Проём под двери ':'Внутренний габарит ')+bounds.width+' × '+bounds.height+' мм':'Проверьте размеры проёма'
        if(!sliding) {
            el('post-note').textContent=postNote(bounds)
            el('post-note').hidden=!el('post-note').textContent
            el('gap-note').textContent=valid?gapNote(bounds):''
            el('niche-corner').textContent='У угла нет боковины. Предусмотрите крепление стоек к жёсткой опоре.'
        }
        el('niche-hint').hidden=!bounds.fit.active && !!(bounds.left && bounds.right && bounds.top && bounds.bottom)
        const cornerSide=view.wing==='left'?bounds.right:bounds.left
        el('niche-corner').hidden=el('wing').hidden || !!cornerSide
        el('mount-note').textContent=valid && builtIn?mountNotes(model):''
    }
    return renderShell
}

export function bindSliding({catalog,active,choose,pressed,refresh,view}) {
    let index=0
    const system=()=>active().sliding
    const panels=()=>system().leaves[index]
    const change=()=>{
        view.motion.clear()
        view.facades='all'
        refresh()
    }
    const removed=new WeakMap()
    choose('leaf-count',value=>{
        const s=system(),count=Number(value)
        if(!removed.has(s)) removed.set(s,[])
        const stash=removed.get(s)
        while(s.leaves.length>count) stash.push([s.leaves.pop(),s.heights.pop()])
        while(s.leaves.length<count) {
            const [materials,heights]=stash.pop()??[['front'],[null]]
            s.leaves.push(materials)
            s.heights.push(heights)
        }
        if(count<s.tracks) {
            s.tracks=count
            if(s.trackDepth===140) s.trackDepth=100
        }
        change()
    })
    choose('tracks',value=>{
        const s=system()
        const standard=s.trackDepth===(s.tracks===2?100:140)
        s.tracks=Number(value)
        s.trackDepth=standard?(s.tracks===2?100:140):Math.max(s.trackDepth,s.tracks*30)
        change()
    })
    choose('leaf-picker',value=>{
        index=Number(value)
        change()
        el('leaf-picker').children[index].focus({preventScroll:true})
    })
    choose('panel-count',value=>{
        const list=panels()
        while(list.length<Number(value)) list.push(list.at(-1))
        list.length=Number(value)
        const heights=system().heights[index]
        while(heights.length<list.length) heights.push(null)
        heights.length=list.length
        if(!heights.includes(null)) heights[list.length-1]=null
        change()
    })
    el('reverse').onclick=()=>{
        system().reverse=!system().reverse
        change()
    }
    el('soft').onchange=e=>{
        system().soft=e.target.checked
        change()
    }
    el('profile').onchange=e=>{
        system().profile=e.target.value
        change()
    }
    el('copy-leaf').onclick=()=>{
        system().leaves=system().leaves.map(()=>[...panels()])
        system().heights=system().heights.map(()=>[...system().heights[index]])
        change()
    }
    el('equal-panels').onclick=()=>{
        system().heights[index].fill(null)
        change()
    }
    for(const field of fieldNames) el(field).oninput=e=>{
        system()[field]=e.target.valueAsNumber
        change()
    }
    el('panel-materials').onchange=e=>{
        if(e.target.tagName!=='SELECT') return
        panels()[Number(e.target.dataset.row)]=e.target.value
        change()
    }
    el('panel-materials').oninput=e=>{
        if(e.target.tagName!=='INPUT') return
        const row=Number(e.target.dataset.row)
        const heights=system().heights[index]
        heights[row]=e.target.value===''?null:e.target.valueAsNumber
        if(!heights.includes(null)) heights[row?row-1:1]=null
        change()
    }
    const choices={front:'Общий декор',mirror:'Зеркало 4 мм',glass:'Матовое стекло 4 мм'}
    const options=Object.entries(choices).concat(Object.entries(catalog.boards).map(([id,b])=>[id,b.name]))
    function render(model,selected,valid) {
        const s=system()
        index=Math.min(index,s.leaves.length-1)
        pressed('leaf-count',s.leaves.length)
        pressed('tracks',s.tracks)
        pressed('panel-count',panels().length)
        el('tracks').lastElementChild.disabled=s.leaves.length<3
        el('profile').value=s.profile
        el('soft').checked=s.soft
        el('trackDepth').min=s.tracks*30
        for(const field of fieldNames) if(el(field)!==document.activeElement) el(field).value=Number.isFinite(s[field])?s[field]:''
        const sample=key=>key==='mirror'?'linear-gradient(120deg,#9bb4bf 25%,#edf6fa 42%,#9fb5bd 64%)':
            key==='glass'?'#d9e5e2':catalog.boards[key==='front'?active().front:key].color
        el('leaf-picker').innerHTML=s.leaves.map((list,i)=>
            '<button data-value="'+i+'" aria-label="Створка '+(i+1)+'"><span style="background:'+catalog.profiles[s.profile].color+'">'+
            list.map((key,j)=>'<i style="background:'+sample(key)+';flex:'+(valid?model.sliding.doors[i].panels[j].height:1)+'"></i>').join('')+'</span>№ '+(i+1)+'</button>').join('')
        pressed('leaf-picker',index)
        el('leaf-title').textContent='Створка '+(index+1)
        const fields=el('panel-materials')
        el('panel-guide').hidden=el('equal-panels').hidden=panels().length===1
        if(fields.children.length!==panels().length) {
            fields.replaceChildren(...panels().map((_,i)=>{
                const row=document.createElement('div')
                const select=document.createElement('select')
                select.setAttribute('aria-label','Вставка '+(i+1)+' сверху')
                select.dataset.row=i
                for(const [key,name] of options) select.add(new Option(name,key))
                const input=document.createElement('input')
                input.type='number'
                input.min=1
                input.dataset.row=i
                input.hidden=panels().length===1
                input.setAttribute('aria-label','Высота вставки '+(i+1)+' сверху, мм')
                row.append(select,input)
                return row
            }))
        }
        panels().forEach((key,i)=>{
            const [select,input]=fields.children[i].children
            select.value=key
            if(document.activeElement!==input) input.value=s.heights[index][i]??''
            input.placeholder=valid?model.sliding.doors[index].panels[i].height:'Авто'
        })
        if(!valid) {
            for(const id of ['leaf-size','usable-depth','opening-size','drawer-access']) el(id).textContent=''
            return
        }
        const {doors,width,height,trackDepth,usable}=model.sliding
        const door=doors[index]
        el('usable-depth').textContent='Трек '+trackDepth+' мм входит в глубину. '+(model.bounds.back?'С ХДФ '+(model.d+model.bounds.back)+' мм. ':'Без задней стенки. ')+'Для наполнения '+usable+' мм, глубина полок '+(usable-20)+' мм.'
        el('opening-size').textContent='Проём '+width+' × '+height+' мм · передний ряд внизу'
        el('leaf-size').textContent=door.width+' × '+door.height+' мм · дорожка '+(door.lane+1)+' от фасада'
        const access=el('access-bay')
        if(access.options.length!==model.bays.length) access.replaceChildren(...model.bays.map((b,i)=>new Option('Секция '+(i+1),i)))
        access.value=selected
        const bay=model.bays[selected]
        const warning=drawerWarning(bay,selected)
        el('drawer-access').textContent=warning||(bay.drawers.length?'За дверями. Проём для ящика '+(bay.access.to-bay.access.from)+' мм, фасад '+bay.drawers[0].frontWidth+' мм.':'')
        el('drawer-access').classList.toggle('field-error',!!warning)
    }
    function plan(system) {
        if(!system||el('sliding').hidden) return
        const svg=el('track-plan')
        const bottom=system.lanes.length*22
        svg.setAttribute('viewBox','0 0 280 '+bottom)
        svg.innerHTML=system.doors.map(d=>{
            const x=(d.x+(view.motion.get(d.key)?.value??0))*280/system.width
            const width=d.width*280/system.width
            const y=bottom-22*(d.lane+1)
            return '<rect x="'+x+'" y="'+(y+2)+'" width="'+width+'" height="18" rx="3" fill="'+(d.index===index?'#166651':'#a9c5b9')+'"/>'+
                '<text x="'+(x+width/2)+'" y="'+(y+15)+'" text-anchor="middle" fill="'+(d.index===index?'white':'#163b30')+'">'+(d.index+1)+'</text>'
        }).join('')
    }
    return {render,plan}
}

export function drawerWarning(bay,i) {
    return bay.drawers.length && bay.access.blocked?
        'Секция '+(i+1)+'. Створки перекрывают фасад ящика на '+bay.access.blocked+' мм. Измените ширину секций или схему дверей.':''
}

export function slidingReport(model,config,catalog) {
    const {doors,width,height,usable,overlap,deduction,lanes,trackDepth}=model.sliding
    const rows=doors.map(d=>[d.index+1,d.lane+1,d.width+' × '+d.height,'2 × '+d.height,'2 × '+d.inner,d.panels.length>1?(d.panels.length-1)+' × '+d.inner:'—'])
    const panels=doors.flatMap(d=>d.panels.map((p,j)=>[d.index+1,j+1,
        p.material==='mirror'?'Зеркало с плёнкой 4 мм':p.material==='glass'?'Матовое стекло 4 мм':'ЛДСП 10 мм · '+catalog.boards[p.material].name,
        p.width+' × '+p.height]))
    return '<h3>Раздвижные двери</h3><p class="note">'+catalog.profiles[config.sliding.profile].name+
        '. Проём '+width+' × '+height+' мм. Верхний и нижний треки по '+width+' мм, дорожек '+lanes.length+
        ' (от фасада). Глубина системы '+trackDepth+' мм, наполнения '+usable+' мм. Нахлёст '+overlap+' мм, вычет по высоте '+deduction+' мм.</p>'+
        table(['№','Ряд','Ш × В, мм','Стойки','Поперечины','Разделители'],rows)+
        '<h3>Вставки сверху вниз</h3>'+table(['Створка','№','Материал','Видимая часть, мм'],panels)+
        '<p class="note">Рамка сверху и снизу по 22 мм, разделители 14 мм. Размеры вставок и смета по видимой площади. Перед раскроем учтите пазы, уплотнители и припуски по чертежу выбранной системы.</p>'
}
