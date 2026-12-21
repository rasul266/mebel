import {axes,types,thicknessKey,edgeNames,mountCounts,templates,panel,generate,mirror,bounds,conflict,fillOpening,repeat,gaps,cut,estimate} from './shelf-model.js'
import {paint} from './shelf-view.js'
import {outline,resizeContour} from './shelf-contour.js'
import {bindContourEditor,printContour} from './contour-editor.js'
import {bindProject,table} from './project.js'
import {buildOpenings,openings,emptyModule,setKind,reflectModule,specification,kinds,finishes} from './shelf-openings.js'
import {bindOpenings} from './opening-editor.js'

const el=id=>document.getElementById(id)
const {settings,catalog}=window.shelfData
const canvas=el('preview')
const scheme=el('scheme').elements
const camera={zoom:1,yaw:.38,pitch:.23}
const view={...camera,mode:'3d',sizes:true,selected:0,motion:new Map()}
let recipe=settings?.recipe??{layout:'offset',...templates.offset,board:'oak',thickness:18,arm:260,back:false}
const config={markup:settings?.markup??40,parts:settings?.parts??generate(recipe),modules:settings?.modules??[]}
let manual=!!settings && !settings.recipe, tab=manual?'parts':'layout', target=manual?'one':'all', insertion=null
if(!manual) config.recipe=recipe
let saved=JSON.stringify(config), quote, invalid=false
const previous=[], future=[]
const current=()=>config.parts[view.selected]
const rubles=n=>n.toLocaleString('ru-RU')+' ₽'
const dimensions=p=>[p.width,p.height,p.depth].join(' × ')
const draw=()=>paint(canvas,config.parts,catalog,view)
const openingEditor=bindOpenings({config,view,catalog,change,selectTab,refresh,draw,divide})
const state=()=>structuredClone({config,recipe,manual,selected:view.selected})
function remember(before) {
    previous.push(before)
    if(previous.length>80) previous.shift()
    future.length=0
}
function change(action,custom=true) {
    const before=state()
    if(action()===false) return
    view.motion.clear()
    if(custom) manual=true
    if(manual) delete config.recipe
    else config.recipe=recipe
    remember(before)
    refresh()
}
function restore(from,to) {
    if(!from.length) return
    to.push(state())
    const snapshot=from.pop()
    delete config.recipe
    Object.assign(config,snapshot.config)
    recipe=snapshot.recipe
    manual=snapshot.manual
    view.selected=snapshot.selected
    view.motion.clear()
    view.hideFronts=false
    insertion=null
    syncScheme()
    refresh()
}
el('undo').onclick=()=>restore(previous,future)
el('redo').onclick=()=>restore(future,previous)
el('flip').onclick=()=>change(()=>{
    config.parts=mirror(config.parts)
    config.modules=config.modules.map(reflectModule)
    openingEditor.reset()
    if(!manual) recipe.flipped=!recipe.flipped
},false)

function pressed(group,value) {
    for(const button of el(group).querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.value===value))
}
function choose(group,callback) {
    el(group).onclick=e=>{
        const button=e.target.closest('button')
        if(button && !button.disabled) callback(button.dataset.value)
    }
}
function selectTab(name) {
    if(name==='opening' && !['3d','front'].includes(view.mode)) view.mode='front'
    el('resize-error').textContent=''
    if(tab==='layout' && el('scheme-error').textContent) syncScheme()
    if(name==='parts') target='one'
    tab=name
    insertion=null
    document.querySelector('.settings').scrollTop=0
    refresh()
}
choose('tabs',selectTab)
el('edit-parts').onclick=()=>selectTab('parts')

const sameBlank=(p,q)=>p.type==='shelf' && p.width===q.width && p.depth===q.depth
const openContour=bindContourEditor((part,points,width,depth,all)=>{
    const index=config.parts.indexOf(part)
    const selected=all?config.parts.filter(p=>sameBlank(p,part)):[part]
    if(width===part.width && depth===part.depth && selected.every(p=>{
        if(!points || !p.contour) return !points && !p.contour
        return p.contour.length===points.length && p.contour.every(({x,z,r},i)=>x===points[i].x && z===points[i].z && r===points[i].r)
    })) return
    change(()=>{
        for(const p of selected) {
            p.width=width
            p.depth=depth
            if(points) p.contour=structuredClone(points)
            else delete p.contour
        }
        view.selected=index
        view.mode='3d'
        view.pitch=Math.max(.56,view.pitch)
        insertion=null
        target='one'
        tab='parts'
        document.querySelector('.settings').scrollTop=0
    })
})
for(const id of ['part-contour','layout-contour']) el(id).onclick=()=>{
    const p=current().type==='shelf'?current():config.parts.find(p=>p.type==='shelf')
    if(p) {
        el('resize-error').textContent=''
        openContour(p,config.parts.indexOf(p),config.parts.filter(q=>sameBlank(p,q)).length)
    }
}

function syncScheme() {
    const {layout}=recipe
    pressed('templates',layout)
    for(const field of scheme) {
        if(field.name==='back') field.checked=recipe.back
        else if(field.name) field.value=recipe[field.name]
    }
    const floating=['single','wall','corner'].includes(layout)
    for(const [name,visible] of Object.entries({
        rows:!['single','steps','box'].includes(layout),columns:['rack','steps'].includes(layout),
        arm:layout==='corner',back:!floating,
    })) {
        scheme[name].disabled=!visible
        scheme[name].parentElement.hidden=!visible
    }
    const one=floating && recipe.rows===1
    scheme.height.disabled=one
    if(one) scheme.height.value=recipe.thickness
    scheme.rows.parentElement.querySelector('label').textContent=floating?'Полки по высоте':layout==='bookcase'?'Ярусы над дверцами':'Ряды ячеек'
    el('scheme-error').textContent=''
}
function applyScheme(next,force=false) {
    if(manual && !force) {
        recipe=next
        syncScheme()
        return
    }
    let parts
    try {
        parts=generate(next)
    } catch(error) {
        el('scheme-error').textContent=error.message
        if(!manual) block(error.message)
        return
    }
    change(()=>{
        recipe=next
        config.parts=parts
        config.modules=[]
        view.hideFronts=false
        openingEditor.reset()
        if(next.layout==='bookcase') {
            const cell=openings(parts).at(-1)
            const m=emptyModule(cell.refs)
            m.thickness=next.thickness
            m.body=next.board
            m.inside=cell.depth>20?1:0
            setKind(m,'pair')
            config.modules.push(m)
        }
        manual=false
        view.selected=0
        Object.assign(view,camera)
        syncScheme()
    },false)
}
choose('templates',layout=>{
    applyScheme({...recipe,layout,...templates[layout],arm:260,back:false,flipped:false})
})
function readScheme(force) {
    if(!el('scheme').checkValidity()) {
        const message='Введите целые размеры и количество в допустимых пределах.'
        el('scheme-error').textContent=message
        if(!manual) block(message)
        return
    }
    const next={...recipe}
    for(const field of scheme) {
        if(!field.name || field.disabled) continue
        next[field.name]=field.type==='checkbox'?field.checked:Number(field.value)
    }
    applyScheme(next,force)
}
el('scheme').onchange=()=>readScheme(false)
el('scheme').onsubmit=e=>{e.preventDefault();readScheme(true)}

function selectPart(index) {
    view.selected=index
    target='one'
    selectTab(tab==='materials'?'materials':'parts')
}
el('part').onchange=e=>selectPart(Number(e.target.value))
el('prev').onclick=()=>selectPart(view.selected-1)
el('next').onclick=()=>selectPart(view.selected+1)
el('remove').onclick=()=>change(()=>{
    for(const m of config.modules) m.refs=m.refs.map(index=>index>view.selected?index-1:index)
    config.parts.splice(view.selected,1)
    view.selected=Math.min(view.selected,config.parts.length-1)
})
function divide(cell,type,count) {
    const base=config.parts[cell.refs.find(i=>i>=0)]
    const t=cut(base).thickness
    const vertical=type==='side'
    const span=vertical?cell.width:cell.height
    const free=span-t*count
    if(free<count+1 || cell.depth>10000) {
        el('module-error').textContent='Для такого количества деталей не хватает места.'
        return
    }
    const parts=Array.from({length:count},(_,i)=>{
        const offset=t*i+Math.round((i+1)*free/(count+1))
        return panel(type,cell.x+(vertical?offset:0),cell.y+(vertical?0:offset),cell.z,
            vertical?t:cell.width,vertical?cell.height:t,cell.depth,base.board,vertical?'screw':'pin')
    })
    addParts(parts)
}
function addParts(parts) {
    const error=el(tab==='opening'?'module-error':'action-error')
    if(config.parts.length+parts.length>160) {
        error.textContent='В одном проекте может быть до 160 деталей.'
        return
    }
    if(parts.some(p=>Object.keys(axes).some(k=>p[k]<0 || p[k]>50000))) {
        error.textContent='Отступ от начала координат должен быть от 0 до 50 000 мм.'
        return
    }
    const collision=conflict([...config.parts,...parts])
    if(collision) {
        error.textContent='Пересечение с деталью №'+(collision[0]+1)+'. Измените интервал или положение.'
        return
    }
    change(()=>{
        insertion=null
        target='one'
        view.selected=config.parts.length
        config.parts.push(...parts)
    })
}
el('repeat').onsubmit=e=>{
    e.preventDefault()
    addParts(repeat(config.parts,view.selected,el('axis').value,el('gap').valueAsNumber,el('copies').valueAsNumber))
}
function placeOutside(p) {
    const box=bounds(config.parts)
    const axis={shelf:'y',side:'x',back:'z'}[p.type]
    p[axis]=box[axis]+box[axes[axis]]+(axis==='y'?250:0)
    addParts([p])
}
el('duplicate').onclick=()=>placeOutside(structuredClone(current()))
choose('add',type=>{
    const b=bounds(config.parts),t=cut(current()).thickness
    const width=Math.min(10000,b.width), height=Math.min(10000,b.height), depth=Math.min(10000,b.depth)
    placeOutside(panel(type,b.x,b.y,b.z,type==='side'?t:width,type==='shelf'?t:Math.max(height,300),
        type==='back'?t:depth,current().board,type==='shelf'?'bracket':'screw'))
})
choose('insert',type=>{
    if(!el('fit-count').reportValidity()) return
    insertion=insertion===type?null:type
    view.mode='front'
    refresh()
    if(matchMedia('(max-width:760px)').matches) canvas.scrollIntoView({block:'center'})
})
function editNumber(field,callback) {
    field.oninput=()=>{
        el('resize-error').textContent=''
        if(!field.validity.valid) block('Проверьте значение. Допустимы целые числа от '+field.min+' до '+field.max+'.')
        else if(invalid && !view.collision) block('')
    }
    field.onchange=()=>{
        if(field.validity.valid) change(()=>callback(field.valueAsNumber))
        else refresh()
    }
    field.onblur=()=>{if(!field.validity.valid) refresh()}
    field.onkeydown=e=>{if(e.key==='Enter') field.blur()}
}
for(const key of [...Object.keys(axes),...Object.values(axes)]) {
    editNumber(el(key),value=>{
        const p=current()
        if(p.contour && (key==='width' || key==='depth')) {
            const w=key==='width'?value:p.width,d=key==='depth'?value:p.depth
            const resized=resizeContour(p.contour,p.width,p.depth,w,d)
            const shape=outline(resized,w,d)
            if(shape.error) {
                el(key).value=p[key]
                el('resize-error').textContent='Размер оставлен прежним. '+shape.error
                return false
            }
            p.contour=resized
        }
        p[key]=value
    })
    if(el(key+'-t')) el(key+'-t').onchange=e=>change(()=>current()[key]=Number(e.target.value))
}
for(const side of ['before','after']) {
    editNumber(el(side),value=>{
        const distance=gaps(config.parts,current())
        current()[distance.axis]+=(value-distance[side])*(side==='before'?1:-1)
    })
}
function syncGaps(p) {
    const distance=gaps(config.parts,p), axis=distance.axis
    el('gaps').hidden=!!view.collision || !isFinite(Math.min(distance.before,distance.after))
    for(const side of ['before','after']) {
        const field=el(side),before=side==='before'
        field.parentElement.hidden=!isFinite(distance[side])
        if(field.parentElement.hidden) continue
        field.previousElementSibling.textContent='Просвет '+(axis==='x'?(before?'слева':'справа'):(before?'снизу':'сверху'))
        field.value=distance[side]
        field.max=Math.min(distance.before+distance.after,distance[side]+(before?50000-p[axis]:p[axis]))
    }
}
function syncParts() {
    const p=current()
    el('part-contour').hidden=p.type!=='shelf'
    el('part-contour').textContent=p.contour?'Форма и радиусы · углов '+p.contour.length:'Форма и радиусы полки'
    el('layout-contour').hidden=!config.parts.some(q=>q.type==='shelf')
    el('part').replaceChildren(...config.parts.map((part,i)=>new Option('№'+(i+1)+' · '+types[part.type]+' '+cut(part).length+' мм',i)))
    el('part').value=view.selected
    el('prev').disabled=view.selected===0
    el('next').disabled=view.selected===config.parts.length-1
    const bound=config.modules.some(m=>m.refs.includes(view.selected))
    el('remove').disabled=config.parts.length===1 || bound
    el('remove').title=bound?'Сначала уберите наполнение соседнего проёма.':''
    el('bound-note').hidden=!bound
    for(const key of Object.keys(axes)) el(key).value=p[key]
    for(const key of Object.values(axes)) {
        const thin=key===thicknessKey[p.type]
        el(key).hidden=thin
        el(key+'-t').hidden=!thin
        el(key+(thin?'-t':'')).value=p[key]
    }
    syncGaps(p)
    pressed('insert',insertion)
    el('action-error').textContent=''
}
function targets() {return target==='all'?config.parts:[current()]}
function common(key) {return targets().every(p=>p[key]===current()[key])?current()[key]:''}
choose('target',value=>{target=value;refresh()})
choose('palette',board=>change(()=>{
    for(const p of targets()) p.board=board
    if(target==='all') recipe.board=board
},target!=='all'))
el('palette-search').oninput=e=>{
    const query=e.target.value.toLowerCase().trim().replaceAll('ё','е')
    for(const button of el('palette').children) button.hidden=!button.textContent.toLowerCase().replaceAll('ё','е').includes(query)
    el('palette-empty').hidden=!!el('palette').querySelector('button:not([hidden])')
}
for(const [key,name] of Object.entries(edgeNames)) el('edge').add(new Option(name,key))
for(const key of ['edge','mount']) {
    el(key).add(new Option('Разные',''),0)
    el(key).options[0].disabled=true
    el(key).onchange=e=>change(()=>{
        for(const p of targets()) {
            p[key]=e.target.value
            if(key==='mount') p.quantity=mountCounts[p.mount]
        }
    })
}
editNumber(el('quantity'),value=>{for(const p of targets()) p.quantity=value})
function syncMaterials() {
    el('edge-note').hidden=!targets().some(p=>p.contour)
    pressed('target',target)
    pressed('palette',common('board'))
    el('target').firstElementChild.textContent='Деталь №'+(view.selected+1)
    el('finish').textContent=(catalog.boards[common('board')]?.name??'Разные декоры')+' · '+(target==='all'?'для всей конструкции':types[current().type].toLowerCase())
    el('edge').value=common('edge')
    el('mount').value=common('mount')
    el('quantity').disabled=!common('mount') || common('mount')==='none'
    el('quantity').value=el('quantity').disabled?'':common('quantity')
    el('quantity').placeholder='—'
}

function block(message) {
    invalid=!!message
    el('geometry-error').textContent=message
    for(const id of ['details','estimate','save']) el(id).disabled=invalid
    el('total').textContent=invalid?'—':rubles(quote.total)
}
function refresh() {
    const {parts}=config
    el('resize-error').textContent=''
    pressed('tabs',tab)
    pressed('view',view.mode)
    for(const id of ['parts','materials','layout','opening']) el(id).hidden=id!==tab
    el('apply').hidden=!manual
    el('scheme-note').textContent=manual?'Построение по схеме заменит детали и наполнение проекта. Изменение можно отменить.':
        'Схема меняется вместе с параметрами. Нажмите на деталь для точной настройки.'
    el('part-count').textContent=parts.length
    el('undo').disabled=!previous.length
    el('redo').disabled=!future.length
    const box=bounds(parts)
    el('flip').disabled=parts.some(p=>2*box.x+box.width-p.x-p.width>50000)
    el('overall').textContent=dimensions(box)+' мм'
    view.layout=buildOpenings(parts,config.modules)
    view.spec=specification(view.layout.fitted)
    openingEditor.sync(tab==='opening')
    el('view-hint').textContent=insertion?'Нажмите в проёме, чтобы вставить '+(insertion==='side'?'стойку':'полку'):
        view.layout.cells.length && ['3d','front'].includes(view.mode)?
        (tab==='opening'?'Выберите проём · ещё раз по фасаду, чтобы открыть':'Нажмите в проёме, чтобы добавить дверцы, ящики или декор'):
        view.mode==='3d'?'Тяните для вращения · нажмите для выбора детали':'Перетаскивайте детали · Shift отключает привязку'
    canvas.style.cursor=insertion?'crosshair':view.mode==='3d'?'grab':'move'
    view.editing=tab==='parts' || (tab==='materials' && target==='one')
    view.collision=conflict(parts)
    quote=estimate(config,catalog,view.spec)
    block(view.collision?'Детали №'+(view.collision[0]+1)+' и №'+(view.collision[1]+1)+' пересекаются.':view.layout.issues[0]?.message??'')
    syncParts()
    syncMaterials()
    draw()
}

choose('view',mode=>{view.mode=mode;insertion=null;view.motion.clear();refresh()})
el('dimensions').onclick=e=>{
    view.sizes=!view.sizes
    e.currentTarget.setAttribute('aria-pressed',String(view.sizes))
    draw()
}
el('fit').onclick=()=>{Object.assign(view,camera);draw()}
el('minus').onclick=()=>{view.zoom=Math.max(.4,view.zoom/1.2);draw()}
el('plus').onclick=()=>{view.zoom=Math.min(5,view.zoom*1.2);draw()}
new ResizeObserver(draw).observe(canvas)
let drag=null
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value))
function snap(axis,value,disabled) {
    const size=axes[axis]
    let best=value,limit=disabled?0:Math.min(25,7/view.scale)
    for(const p of config.parts) if(p!==current()) {
        for(const edge of [p[axis],p[axis]+p[size]]) for(const shift of [0,current()[size]]) {
            const delta=Math.abs(edge-shift-value)
            if(delta<limit) {best=edge-shift;limit=delta}
        }
    }
    return clamp(best,0,50000)
}
canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return
    const cell=view.openingHit(e.offsetX,e.offsetY)
    const index=cell?undefined:view.hit(e.offsetX,e.offsetY)
    if(insertion) {
        const {x,y}=view.plane(e.offsetX,e.offsetY)
        if(!el('fit-count').reportValidity()) return
        const parts=fillOpening(config.parts,insertion,x,y,cut(current()).thickness,current().board,el('fit-count').valueAsNumber)
        if(parts.length) addParts(parts)
        if(insertion) el('view-hint').textContent=el('action-error').textContent || 'Здесь нет свободного места. Выберите другой проём.'
        return
    }
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,index,cell,before:state()}
    if(view.mode!=='3d' && index!=null) {
        view.fixed=bounds(config.parts)
        selectPart(index)
    }
}
canvas.onpointermove=e=>{
    if(!drag) {
        const i=view.openingHit(e.offsetX,e.offsetY)?.i??null
        canvas.style.cursor=insertion?'crosshair':i!=null?'pointer':view.mode==='3d'?'grab':'move'
        if(i!==view.hoverCell) {view.hoverCell=i;draw()}
        return
    }
    if(!canvas.hasPointerCapture(e.pointerId)) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved && Math.hypot(dx,dy)<4) return
    drag.moved=true
    if(view.mode==='3d') {
        view.yaw=clamp(drag.yaw-dx/200,-1.5,1.5)
        view.pitch=clamp(drag.pitch+dy/240,0,1.5)
        draw()
    } else if(drag.index!=null) {
        const original=drag.before.config.parts[drag.index]
        const a=view.mode==='side'?'z':'x', b=view.mode==='top'?'z':'y'
        current()[a]=snap(a,original[a]+Math.round((a==='z'?-dx:dx)/view.scale),e.shiftKey)
        current()[b]=snap(b,original[b]+Math.round((b==='z'?dy:-dy)/view.scale),e.shiftKey)
        refresh()
    }
}
canvas.onpointerleave=()=>{if(view.hoverCell!=null) {view.hoverCell=null;draw()}}
canvas.onlostpointercapture=()=>{
    if(!drag) return
    const {index,moved,before,cell}=drag
    drag=null
    view.fixed=null
    if(cell && !moved) openingEditor.hit(cell)
    if(index!=null && !moved) selectPart(index)
    if(index!=null && moved && view.mode!=='3d') {
        remember(before)
        manual=true
        delete config.recipe
        refresh()
    }
}
document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')) return
    if(e.key==='Escape' && insertion) {insertion=null;refresh()}
    if(e.target.matches('input,select')) return
    if((e.ctrlKey || e.metaKey) && e.code==='KeyZ') {
        e.preventDefault()
        el(e.shiftKey?'redo':'undo').click()
    }
    if(e.target!==canvas || !e.key.startsWith('Arrow')) return
    e.preventDefault()
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
    const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
    if(view.mode==='3d') {
        view.yaw=clamp(view.yaw-dx*.1,-1.5,1.5)
        view.pitch=clamp(view.pitch+dy*.1,0,1.5)
        draw()
    } else {
        const key=dx?(view.mode==='side'?'z':'x'):(view.mode==='top'?'z':'y')
        change(()=>current()[key]=clamp(current()[key]+(dx||dy)*(key==='z'?-1:1)*(e.shiftKey?10:1),0,50000))
    }
})

function report(mode) {
    const details=mode==='details'
    el('report-title').textContent=details?'Деталировка полок':'Предварительная смета'
    el('subtitle').textContent=el('project-name').textContent+' · '+dimensions(bounds(config.parts))+' мм'
    el('markup-label').hidden=details
    el('markup').value=config.markup
    if(details) {
        const cuts=config.parts.map((p,i)=>{
            const {length,width,thickness,edge}=cut(p)
            return [i+1,p.contour?'Фигурная полка':types[p.type],catalog.boards[p.board].name,[length,width,thickness].join(' × '),edgeNames[p.edge]+' · '+Number(edge.toFixed(1))]
        })
        const placement=config.parts.map((p,i)=>[i+1,p.x,p.y,p.z,p.mount==='none'?'—':catalog.items[p.mount].name+' × '+p.quantity])
        const contours=config.parts.map((p,i)=>p.contour?printContour(p,i):'').join('')
        el('report-body').innerHTML=table(['№','Деталь','ЛДСП','Д × Ш × Т, мм','Кромка, мм'],cuts)+
            '<p class="note">Один край — передний торец полки или стойки, верх панели. Три края — он же и два смежных. Габариты готовых деталей. Перед распилом учтите толщину кромки.</p>'+
            (contours?'<h3>Контуры полок · вид сверху</h3><p class="note">Размеры фигурных полок в таблице даны по заготовке. Координаты (X, Z) в мм от левого заднего угла до вершин до скругления. R — радиус в мм. Для одного края учтены передние участки и прилегающие дуги. Для трёх — весь контур, кроме прямых сторон у стены.</p>'+contours:'')+
            '<h3>Расположение и крепёж</h3>'+table(['№','Слева, мм','Снизу, мм','От стены, мм','Крепёж'],placement)+
            '<p class="note">Отступы до левой, нижней и задней граней детали от общего начала координат. Проверьте опоры, допустимую нагрузку и крепление к стене перед монтажом.</p>'
    } else {
        el('report-body').innerHTML=table(['Позиция','Количество','Цена','Сумма'],quote.lines.map(r=>
            [r.name,r.quantity.toLocaleString('ru-RU',{maximumFractionDigits:6})+' '+r.unit,rubles(r.price),rubles(r.sum)]))+
            '<div class="pair">Материалы и фурнитура <b>'+rubles(quote.cost)+'</b></div><div class="pair">С наценкой '+config.markup+'% <b>'+rubles(quote.total)+'</b></div>'+
            '<p class="note">Тестовые цены по площади деталей с учётом вырезов и скруглений, без отходов, работы, доставки и монтажа. Для ЛДСП 18 мм добавлено 12% к цене 16 мм.</p>'
    }
    if(!el('report').open) el('report').showModal()
}
el('markup').oninput=e=>{
    const valid=e.target.validity.valid
    el('markup-error').textContent=valid?'':'Введите целое число от 0 до 300%'
    el('print').disabled=!valid
    if(!valid) return
    change(()=>config.markup=e.target.valueAsNumber,false)
    report('estimate')
}
el('report').onclose=()=>{
    el('print').disabled=false
    el('markup-error').textContent=''
}
bindProject(window.shelfData,config,()=>invalid || JSON.stringify(config)!==saved,()=>saved=JSON.stringify(config),report)
syncScheme()
refresh()
