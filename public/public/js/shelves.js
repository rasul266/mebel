import {axes,types,thicknessKey,edgeNames,mountCounts,templates,panel,generate,mirror,bounds,conflict,fillOpening,repeat,gaps,cut,estimate} from './shelf-model.js'
import {paint} from './shelf-view.js'
import {newCorner,splitLegacyCorner,wingNames,jointNames,cornerPlan,wingData,estimateRuns,cornerWarning,shelfLevels,transferLevels} from './shelf-corner.js'
import {specialTemplates,portals,hexHeight,shaped} from './shelf-special.js'
import {bindStairs} from './stair-editor.js'
import {resizeStairs,stairSections} from './shelf-stairs.js'
import {transferLights} from './shelf-equipment.js'
import {bindEquipment,equipmentReport} from './equipment-editor.js'
import {outline,resizeContour} from './shelf-contour.js'
import {bindContourEditor,printContour} from './contour-editor.js'
import {bindProject,table,startProject} from './project.js'
import {openings,emptyModule,setKind,reflectModule,resizeModules,resizeStairModules,moduleRefs,mapRefs,kinds,finishes} from './shelf-openings.js'
import {bindOpenings} from './opening-editor.js'

const el=id=>document.getElementById(id)
const {settings,catalog}=window.shelfData
const canvas=el('preview')
const scheme=el('scheme').elements
const camera={zoom:1,yaw:.38,pitch:.23}
const roomCamera={zoom:1,yaw:Math.PI/4,pitch:.32}
const defaultRecipe=()=>({layout:'single',...templates.single,board:'oak',thickness:18,arm:260,back:false})
function firstWing() {
    const form=el('project-start')
    function syncFields() {
        for(const key of Object.values(axes)) {
            const field=form.elements[key]
            field.disabled=key===thicknessKey[form.elements.part.value]
            field.parentElement.hidden=field.disabled
        }
    }
    form.onchange=syncFields
    syncFields()
    return startProject(({part,width,height,depth,thickness})=>{
        const dimensions={width,height,depth,[thicknessKey[part]]:thickness}
        return {parts:[panel(part,0,0,0,+dimensions.width,+dimensions.height,+dimensions.depth,'oak',part==='shelf'?'bracket':'screw')]}
    })
}
function loadWing(data) {
    const {parts,recipe,modules=[],support}=data
    return {parts:parts??generate(recipe),modules,recipe,support}
}
let side='right'
let project={markup:settings?.markup??40,right:loadWing(settings??await firstWing())}
if(settings?.corner) {
    const {left,end,...options}=settings.corner
    if(end) project.end=loadWing(end)
    project.left=loadWing(left)
    project.corner=options
}
const active=()=>project[side]
const home=()=>project.end?{yaw:.18,pitch:.6,zoom:1}:project.corner?roomCamera:camera
const wingLabel=name=>project.end && name==='right'?'Центральная стена':wingNames[name]
const view={...home(),mode:'3d',sizes:true,lightsOn:true,selected:0,motion:new Map()}
let recipe=active().recipe??{...defaultRecipe(),board:active().parts[0].board,thickness:cut(active().parts[0]).thickness}
let manual=!active().recipe, tab=manual?'parts':'layout', target=manual?'one':'all', insertion=null
// The existing part, contour and opening editors work in the active elevation.
const config={
    get parts(){return active().parts},set parts(value){active().parts=value},
    get modules(){return active().modules},set modules(value){active().modules=value},
    get markup(){return project.markup},set markup(value){project.markup=value},
    toJSON(){
        const serialize=({parts,modules,recipe,support})=>({parts,modules,recipe,support})
        const data={markup:project.markup,...serialize(project.right)}
        if(project.corner) data.corner={...project.corner,left:serialize(project.left)}
        if(project.end) data.corner.end=serialize(project.end)
        return data
    }
}
let saved=settings?JSON.stringify(config):null, quote, invalid=false
const previous=[], future=[]
const current=()=>config.parts[view.selected]
const rubles=n=>n.toLocaleString('ru-RU')+' ₽'
const dimensions=p=>[p.width,p.height,p.depth].join(' × ')
const draw=()=>paint(canvas,config.parts,catalog,view)
const openingEditor=bindOpenings({config,view,catalog,change,selectTab,refresh,draw,divide})
const syncEquipment=bindEquipment({active,change,view,catalog,selectTab,draw})
const syncStairs=bindStairs({getRecipe:()=>recipe,apply:next=>applyScheme(next,false,false,true)})
const state=()=>structuredClone({project,side,recipe,manual,selected:view.selected})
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
    active().recipe=manual?undefined:recipe
    if(manual) active().draft=recipe
    remember(before)
    refresh()
}
function restore(from,to) {
    if(!from.length) return
    to.push(state())
    const snapshot=from.pop()
    const switched=side!==snapshot.side || !!project.corner!==!!snapshot.project.corner
    project=snapshot.project
    side=snapshot.side
    if(switched) {openingEditor.reset();Object.assign(view,home())}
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
    openingEditor.reflect()
    config.parts=mirror(config.parts)
    config.modules=config.modules.map(reflectModule)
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
    if(tab==='equipment') {syncEquipment(true);draw()}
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
    pressed('special-templates',layout)
    if(specialTemplates[layout]) el('special-group').open=true
    el('wing-layout').value=layout
    el('scheme-width').textContent=layout==='honey'?'Ширина соты':project.corner?'Длина':'Ширина'
    const portal=portals.includes(layout)
    const customStairs=layout==='stairs' && !!recipe.stairSections
    el('special-sill').previousElementSibling.textContent=layout==='desk'?'Высота стола, мм':'Низ ниши, мм'
    scheme.columns.previousElementSibling.textContent=portal?'Секции над нишей':'Секции'
    el('special-note').textContent=layout==='honey'?'Размеры заданы для одной соты. Общий габарит показан на модели.':
        customStairs?'Общая ширина и высота меняют пропорции всех секций. Для точных размеров используйте настройки секции выше.':
        ['stairs','attic'].includes(layout)?'Для изменения направления уклона отразите конструкцию кнопкой под моделью.':
        portal?'Высоты отсчитываются от низа корпуса. Учитывайте высоту основания при замере.':''
    for(const field of scheme) {
        if(field.name==='back') field.checked=recipe.back
        else if(field.name) field.value=recipe[field.name]??''
    }
    const floating=['single','wall','corner','floating'].includes(layout)
    for(const [name,visible] of Object.entries({
        rows:!customStairs && !['single','steps','box'].includes(layout),columns:['rack','steps','attic','screen','honey'].includes(layout)||portal || (layout==='stairs' && manual),
        arm:layout==='corner',back:!floating && !['screen','honey'].includes(layout),base:layout==='bookcase',
        low:layout==='attic' || (layout==='stairs' && !customStairs && recipe.columns>1),span:portal,sill:portal && layout!=='doorway',clear:portal,worktop:layout==='desk',space:layout==='honey',
    })) {
        scheme[name].disabled=!visible
        scheme[name].parentElement.hidden=!visible
    }
    const one=floating && recipe.rows===1
    scheme.height.disabled=one || layout==='honey'
    if(one) scheme.height.value=recipe.thickness
    if(layout==='bookcase' && recipe.base==null) scheme.base.value=Math.round((recipe.height-recipe.thickness)/3)-recipe.thickness
    scheme.rows.parentElement.querySelector('label').textContent=floating?'Полки по высоте':layout==='bookcase'?'Ярусы над дверцами':layout==='stairs'?'Проёмы высокой секции':'Ряды ячеек'
    el('scheme-error').textContent=''
}
function applyScheme(next,force=false,replace=false,sectionEdit=false) {
    if(next.layout!=='stairs' || replace) delete next.stairSections
    if(next.layout==='honey') next.height=hexHeight(next.width)
    for(const key of ['low','span','sill','clear','worktop','space']) if(!(key in (specialTemplates[next.layout]??{}))) delete next[key]
    if(next.layout!=='bookcase') delete next.base
    if(manual && !force) {
        recipe=next
        syncScheme()
        return
    }
    let parts,modules=[]
    try {
        if(next.stairSections && !sectionEdit) next=resizeStairs(recipe,next)
        parts=generate(next)
        if(!manual && !replace) {
            transferLights(config.parts,parts,next.layout==='stairs' && next.flipped)
            if(config.modules.length && next.layout==='stairs') {
                modules=resizeStairModules(config.parts,parts,config.modules,next.flipped)
            } else if(config.modules.length) {
                const cells=project.corner?openings(generate(recipe)):view.layout.cells
                const refs=new Set(openings(parts).map(c=>c.refs.join()))
                modules=specialTemplates[next.layout] && recipe.columns===next.columns && recipe.rows===next.rows &&
                    config.modules.every(m=>moduleRefs(m).every(r=>refs.has(r.join())))?config.modules:resizeModules(cells,parts,config.modules)
            }
            if(project.corner) transferLevels(config.parts,recipe,parts,next)
        }
    } catch(error) {
        if(sectionEdit) throw error
        el('scheme-error').textContent=error.message
        if(!manual) block(error.message)
        return
    }
    change(()=>{
        recipe=next
        if((replace || manual) && ['honey','floating'].includes(next.layout)) delete active().support
        config.parts=parts
        config.modules=modules
        view.hideFronts=false
        openingEditor.reset()
        if(next.layout==='bookcase' && (replace || manual)) {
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
        if(!project.corner && !sectionEdit) Object.assign(view,camera)
        syncScheme()
    },false)
}
function enterWing(name,focus=false) {
    side=name
    recipe=active().recipe??active().draft??{...defaultRecipe(),board:config.parts[0].board,thickness:cut(config.parts[0]).thickness}
    manual=!active().recipe
    view.selected=0
    view.motion.clear()
    view.hideFronts=false
    insertion=null
    target=manual?'one':'all'
    openingEditor.reset()
    if(focus) {
        tab='layout'
        view.mode='3d'
        Object.assign(view,home())
    }
    document.querySelector('.settings').scrollTop=0
    syncScheme()
}
function switchSide(name) {
    if(name===side) return
    enterWing(name)
    refresh()
}
choose('wing-switch',switchSide)
for(const [id,title] of Object.entries(jointNames)) el('joint').add(new Option(title,id))
for(const button of document.querySelectorAll('#templates button,#special-templates button')) {
    if(!button.dataset.value.startsWith('corner') && button.dataset.value!=='wrap') el('wing-layout').add(new Option(button.textContent.trim(),button.dataset.value))
}
function chooseTemplate(layout) {
    if(['corner','cornerRack','wrap'].includes(layout)) {
        change(()=>{
            Object.assign(project,newCorner(layout!=='corner',recipe.board,recipe.thickness,layout==='wrap'))
            enterWing('right',true)
        },false)
        return
    }
    const next={...recipe,layout,...(specialTemplates[layout]??templates[layout]),arm:260,back:false,flipped:false}
    if(project.corner && !specialTemplates[layout]) {
        const {width,depth,height}=bounds(config.parts)
        next.width=Math.min(width,10000)
        next.depth=Math.min(depth,10000)
        if(layout==='single') next.height=next.thickness
        else if(height>=300) next.height=Math.min(height,10000)
        if(layout==='bookcase') next.base=Math.round(next.height/3)
    }
    applyScheme(next,false,true)
    if(layout==='stairs' && !manual) el('edit-stairs').click()
}
choose('templates',chooseTemplate)
choose('special-templates',chooseTemplate)
el('wing-layout').onchange=e=>chooseTemplate(e.target.value)
el('add-wing').onclick=()=>change(()=>{
    const converted=splitLegacyCorner(active())
    if(converted) {
        Object.assign(project,converted)
        enterWing(converted.corner.joint,true)
        return
    }
    const {left,corner}=newCorner(false,current().board,cut(current()).thickness)
    if(config.modules.length) corner.gap=60
    project.left=left
    project.corner=corner
    enterWing('left',true)
},false)
el('drop-wing').onclick=()=>change(()=>{
    project={right:active(),markup:project.markup}
    enterWing('right',true)
},false)
function cornerNumber(id,action) {
    const field=el(id)
    field.onchange=()=>{
        if(field.reportValidity()) action(field.valueAsNumber)
    }
    field.onkeydown=e=>{if(e.key==='Enter') field.blur()}
}
el('joint').onchange=e=>change(()=>project.corner.joint=e.target.value,false)
el('room-walls').onchange=e=>change(()=>project.corner.walls=e.target.checked,false)
cornerNumber('joint-gap',value=>change(()=>project.corner.gap=value,false))
cornerNumber('wing-lift',value=>change(()=>project.corner[side+'Lift']=value,false))
cornerNumber('wing-length',value=>{
    const start=view.room.plan[side].start
    if(value<=start || value>start+10000) {
        el('scheme-error').textContent='Длина от угла должна быть от '+(start+1)+' до '+(start+10000)+' мм.'
        el('wing-length').value=view.room.plan[side].length
        return
    }
    scheme.width.value=value-start
    readScheme(false)
})
function syncRoom() {
    const room=view.room
    for(const id of ['corner-controls','wing-bar','drop-wing']) el(id).hidden=!room
    el('templates').hidden=!!room
    el('special-group').hidden=!!room
    const legacy=recipe.layout==='corner'
    el('add-wing').hidden=!!room || (legacy && !splitLegacyCorner(active()))
    el('add-wing').textContent=legacy?'Разделить настройки сторон':'+ Добавить левую сторону к проекту'
    el('layout-title').textContent=room?wingLabel(side):'Конструкция'
    el('target').lastElementChild.textContent=room?'Вся сторона':'Все детали'
    el('flip').title=room?'Отразить выбранную сторону':'Отразить слева направо'
    const levels=room && !manual?shelfLevels(config.parts,recipe):[]
    el('wing-levels').hidden=!levels.length
    if(!room) return
    const {plan,options,sides}=room
    pressed('wing-switch',side)
    el('wing-switch').lastElementChild.hidden=!project.end
    el('right-label').textContent=project.end?'Центр':'Правая сторона'
    el('joint').parentElement.hidden=!!project.end
    for(const id of Object.keys(sides)) {
        el(id+'-size').textContent=plan[id].length+' × '+sides[id].box.height+' мм'
    }
    el('joint').value=options.joint
    el('joint-gap').value=options.gap
    el('wing-lift').value=plan[side].lift
    el('room-walls').checked=options.walls
    el('wing-length').value=plan[side].length
    el('wing-length').disabled=manual || recipe.layout==='honey'
    el('wing-info').textContent='От угла '+plan[side].start+' мм + длина стороны '+sides[side].box.width+' мм. '+
        (manual?'Размеры деталей меняются во вкладке «Детали».':'При смене стыка длины деталей сохраняются.')
    el('joint-warning').textContent=cornerWarning(sides,plan)
    el('clear-joint').hidden=!el('joint-warning').textContent
    if(levels.length && tab==='layout') renderLevels(levels,plan[side].lift+sides[side].box.rise)
}

function renderLevels(levels,lift) {
    el('level-error').textContent=''
    el('level-list').replaceChildren(...levels.map(row=>{
        const label=document.createElement('label')
        label.className='pair custom'
        label.textContent=(recipe.columns>1?'Секция '+row.column+' · ':'')+'Полка №'+(row.level+1)
        const field=document.createElement('input')
        field.type='number'
        field.min=lift+row.min
        field.max=lift+row.max
        field.value=lift+row.y
        field.required=true
        field.onkeydown=e=>{if(e.key==='Enter') field.blur()}
        field.onchange=()=>{
            if(!field.validity.valid) {
                el('level-error').textContent='Допустимая высота от '+field.min+' до '+field.max+' мм.'
                field.value=lift+row.y
                return
            }
            change(()=>{
                config.parts[row.index].y=field.valueAsNumber-lift
                view.selected=row.index
                syncScheme()
            },false)
        }
        label.append(field)
        return label
    }))
}
el('reset-levels').onclick=()=>change(()=>{
    const defaults=generate(recipe)
    for(const row of shelfLevels(config.parts,recipe)) config.parts[row.index].y=defaults[row.index].y
    syncScheme()
},false)
el('clear-joint').onclick=()=>change(()=>{
    if(!project.end) project.corner.joint='clear'
    project.corner.gap=Math.max(60,project.corner.gap)
},false)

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
    selectTab(['equipment','materials'].includes(tab)?tab:'parts')
    if(tab==='equipment' && view.lightIndex===index) el('light-title').scrollIntoView({block:'nearest'})
}
el('part').onchange=e=>selectPart(Number(e.target.value))
el('prev').onclick=()=>selectPart(view.selected-1)
el('next').onclick=()=>selectPart(view.selected+1)
el('remove').onclick=()=>change(()=>{
    config.modules=config.modules.map(m=>mapRefs(m,refs=>refs.map(index=>index>view.selected?index-1:index)))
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
    return addParts(parts)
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
    return true
}
el('repeat').onsubmit=e=>{
    e.preventDefault()
    addParts(repeat(config.parts,view.selected,el('axis').value,el('gap').valueAsNumber,el('copies').valueAsNumber))
}
function placeOutside(p) {
    const box=bounds(config.parts)
    const axis={shelf:'y',side:'x',back:'z',hex:'x',slope:'y'}[p.type]
    p[axis]=box[axis]+box[axes[axis]]+(axis==='y'?250:0)
    addParts([p])
}
el('duplicate').onclick=()=>placeOutside(structuredClone(current()))
choose('add',type=>{
    const b=bounds(config.parts),t=cut(current()).thickness
    const sideOnly=current().type==='side'&&b.width===t
    const backOnly=current().type==='back'&&b.depth===t
    const width=sideOnly?templates.single.width:Math.min(10000,b.width)
    const depth=backOnly?templates.single.depth:Math.min(10000,b.depth)
    const height=Math.min(10000,Math.max(b.height,300))
    const part=panel(type,b.x,b.y,b.z,type==='side'?t:width,type==='shelf'?t:height,
        type==='back'?t:depth,current().board,type==='shelf'?'bracket':'screw')
    if(type==='shelf'&&(sideOnly||backOnly)) {
        if(sideOnly) part.x+=t
        if(backOnly) part.z+=t
        addParts([part])
    } else placeOutside(part)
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
        else if(invalid && !view.problem) block('')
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
    const bound=config.modules.some(m=>moduleRefs(m).some(refs=>refs.includes(view.selected)))
    el('remove').disabled=config.parts.length===1 || bound
    el('remove').title=bound?'Сначала уберите наполнение соседнего проёма.':''
    el('bound-note').hidden=!bound
    for(const key of Object.keys(axes)) el(key).value=p[key]
    for(const key of Object.values(axes)) {
        const thin=key===thicknessKey[p.type]
        el(key).hidden=thin
        el(key).disabled=shaped(p) && key!=='depth'
        el(key+'-t').hidden=!thin
        el(key+(thin?'-t':'')).value=p[key]
    }
    if(shaped(p)) el('gaps').hidden=true
    else syncGaps(p)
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
    el('finish').textContent=(catalog.boards[common('board')]?.name??'Разные декоры')+' · '+(target==='all'?(project.corner?'для выбранной стороны':'для всей конструкции'):types[current().type].toLowerCase())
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
    for(const id of ['parts','materials','layout','opening','equipment']) el(id).hidden=id!==tab
    el('apply').hidden=!manual
    syncStairs(manual)
    el('scheme-note').textContent=manual?'Построение по схеме заменит детали и наполнение проекта. Изменение можно отменить.':
        config.modules.length?'При изменении размеров наполнение сохранится. Выбор шаблона заменит конструкцию и наполнение.':
        'Схема меняется вместе с параметрами. Нажмите на деталь для точной настройки.'
    el('part-count').textContent=parts.length
    el('undo').disabled=!previous.length
    el('redo').disabled=!future.length
    const box=bounds(parts)
    el('flip').disabled=parts.some(p=>2*box.x+box.width-p.x-p.width>50000)
    const sides={right:wingData(project.right,project.corner?.rightLift)}
    if(project.corner) sides.left=wingData(project.left,project.corner.leftLift)
    if(project.end) sides.end=wingData(project.end,project.corner.endLift)
    const run=sides[side]
    view.run=run
    view.fittings=run.fittings
    view.layout=run.layout
    view.spec=run.spec
    view.collision=run.collision
    view.room=project.corner?{active:side,options:project.corner,sides,plan:cornerPlan(sides.left.box,sides.right.box,project.corner,sides.end?.box)}:null
    syncRoom()
    el('overall').textContent=dimensions(view.room?.plan.box??run.box)+' мм'
    syncEquipment()
    openingEditor.sync(tab==='opening')
    el('view-hint').textContent=insertion?'Нажмите в проёме, чтобы вставить '+(insertion==='side'?'стойку':'полку'):
        view.picking?'Отметьте проёмы для общей дверцы · Esc для отмены':
        view.insideGroup!=null?'Выберите проём за дверцами · повторный клик выдвигает ящик':
        view.layout.cells.length && ['3d','front'].includes(view.mode)?
        (tab==='opening'?'Ctrl + клик для выбора нескольких · повторный клик открывает дверцу':'Нажмите в проёме, чтобы добавить дверцы, ящики или декор'):
        view.mode==='3d'?'Тяните для вращения · нажмите для выбора детали':'Перетаскивайте детали · Shift отключает привязку'
    canvas.style.cursor=insertion?'crosshair':view.mode==='3d'?'grab':'move'
    view.editing=['equipment','parts'].includes(tab) || (tab==='materials' && target==='one')
    view.lighting=tab==='equipment'
    const input=estimateRuns(Object.values(sides),config.markup)
    quote=estimate(input.config,catalog,input.spec)
    view.problem=''
    if(sides.end && sides.right.box.width<sides.left.box.z+sides.left.box.depth+sides.end.box.z+sides.end.box.depth) view.problem='Увеличьте ширину центральной стороны. Боковые секции пересекаются.'
    for(const [name,{collision,layout,fittings}] of Object.entries(sides)) {
        const message=collision?'Детали №'+(collision[0]+1)+' и №'+(collision[1]+1)+' пересекаются.':layout.issues[0]?.message||fittings.error
        if(message) {
            view.problem=(project.corner?wingLabel(name)+' · ':'')+message
            break
        }
    }
    block(view.problem)
    if(view.room && !insertion && !view.picking) {
        if(['front','side'].includes(view.mode)) el('view-hint').textContent=wingLabel(side)+' · перетаскивайте детали для настройки'
        else if(view.mode==='top') el('view-hint').textContent='План угла · выберите деталь на любой стороне'
        else if(tab==='layout') el('view-hint').textContent='Выберите проём на любой стороне · тяните для вращения'
    }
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
el('fit').onclick=()=>{Object.assign(view,home());draw()}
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
    const hit=view.cornerHit?.(e.offsetX,e.offsetY)
    const cell=view.cornerHit?hit?.cell:view.openingHit(e.offsetX,e.offsetY)
    const index=view.cornerHit?hit?.index:cell?undefined:view.hit(e.offsetX,e.offsetY)
    if(insertion) {
        const {x,y}=view.plane(e.offsetX,e.offsetY)
        if(!el('fit-count').reportValidity()) return
        const parts=fillOpening(config.parts,insertion,x,y,cut(current()).thickness,current().board,el('fit-count').valueAsNumber)
        if(parts.length) addParts(parts)
        if(insertion) el('view-hint').textContent=el('action-error').textContent || 'Здесь нет свободного места. Выберите другой проём.'
        return
    }
    canvas.setPointerCapture(e.pointerId)
    drag={x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,index,cell,wing:hit?.side,multi:e.ctrlKey||e.metaKey||e.shiftKey,before:state()}
    if(!view.cornerHit && view.mode!=='3d' && index!=null) {
        view.fixed=bounds(config.parts)
        selectPart(index)
    }
}
canvas.onpointermove=e=>{
    if(!drag) {
        const hit=view.cornerHit?.(e.offsetX,e.offsetY)
        const i=view.cornerHit?(hit?.side===side?hit.cell?.i??null:null):view.openingHit(e.offsetX,e.offsetY)?.i??null
        canvas.style.cursor=insertion?'crosshair':i!=null?'pointer':view.mode==='3d'?'grab':'move'
        if(i!==view.hoverCell) {view.hoverCell=i;draw()}
        return
    }
    if(!canvas.hasPointerCapture(e.pointerId)) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved && Math.hypot(dx,dy)<4) return
    drag.moved=true
    if(view.mode==='3d') {
        view.yaw=clamp(drag.yaw-dx/200,view.room && !project.end ? .07 : -1.5,1.5)
        view.pitch=clamp(drag.pitch+dy/240,0,1.5)
        draw()
    } else if(!view.cornerHit && drag.index!=null) {
        const original=drag.before.project[side].parts[drag.index]
        const a=view.mode==='side'?'z':'x', b=view.mode==='top'?'z':'y'
        current()[a]=snap(a,original[a]+Math.round((a==='z'?-dx:dx)/view.scale),e.shiftKey)
        current()[b]=snap(b,original[b]+Math.round((b==='z'?dy:-dy)/view.scale),e.shiftKey)
        refresh()
    }
}
canvas.onpointerleave=()=>{if(view.hoverCell!=null) {view.hoverCell=null;draw()}}
canvas.onlostpointercapture=()=>{
    if(!drag) return
    const {index,moved,before,cell,multi,wing}=drag
    drag=null
    view.fixed=null
    if(!moved && wing && wing!==side) {
        if(view.picking) return
        switchSide(wing)
    }
    if(cell && !moved) openingEditor.hit(cell,multi)
    if(index!=null && !moved) selectPart(index)
    if(!view.cornerHit && index!=null && moved && view.mode!=='3d') {
        remember(before)
        manual=true
        active().recipe=undefined
        active().draft=recipe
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
    if(e.target!==canvas || !e.key.startsWith('Arrow') || (view.room && view.mode==='top')) return
    e.preventDefault()
    const dx=Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')
    const dy=Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown')
    if(view.mode==='3d') {
        view.yaw=clamp(view.yaw-dx*.1,view.room && !project.end ? .07 : -1.5,1.5)
        view.pitch=clamp(view.pitch+dy*.1,0,1.5)
        draw()
    } else {
        const key=dx?(view.mode==='side'?'z':'x'):(view.mode==='top'?'z':'y')
        change(()=>current()[key]=clamp(current()[key]+(dx||dy)*(key==='z'?-1:1)*(e.shiftKey?10:1),0,50000))
    }
})

function openingReport({layout,spec}) {
    const {cells,fitted}=layout
    if(!fitted.length) return ''
    const number=n=>fitted[n-1].members.map(c=>cells.indexOf(c)+1).sort((a,b)=>a-b).join(', ')
    const positions=[],faces=[]
    for(const {cell,m,depth,leaves,shelves,index,inset} of fitted) {
        const n=number(index+1)
        const backing=catalog.boards[m.back]?.name??'—'
        const title=inset?'Внутренние ящики · отступ '+inset+' мм':(m.extraRefs?'Общий фасад · ':'')+kinds[m.kind]
        positions.push([n,title,cell.x,cell.y,[cell.width,cell.height,depth].join(' × '),backing])
        for(const f of leaves) {
            const handle=catalog.handles[f.handle]?.name??(f.handle==='push'?'Нажатие':'Без ручки')
            faces.push([n,f.index+1,inset?'Внутренний ящик':kinds[f.swing],[f.width,f.height,f.depth].join(' × '),
                catalog.boards[f.board].name+' · '+finishes[f.finish],handle,m.gap])
        }
        if(shelves.length) positions.push([n,'Внутренние полки','—','—','Уровень снизу, мм — '+shelves.map(p=>p.y).join(' / '),'—'])
    }
    const cuts=spec.cuts.map(c=>[number(c.n),c.name,catalog.boards[c.board].name,
        [c.a,c.b,c.t].join(' × '),c.count,c.edge])
    const items=spec.items.map(({n,group,key,detail,quantity})=>{
        const item=catalog[group][key]
        return [number(n),item.name,detail||'—',quantity.toLocaleString('ru-RU',{maximumFractionDigits:6})+' '+(item.unit??'шт.')]
    })
    return '<h3>Наполнение проёмов</h3>'+
        table(['Проём','Тип','Слева','Снизу','Ш × В × Г, мм','Задняя стенка'],positions)+
        '<p class="note">Номера проёмов соответствуют списку в редакторе. Глубина указана за вычетом стенки и отступа внутренних ящиков от переднего края корпуса. Габариты корпуса не включают фасады, декор и ручки.</p>'+
        (faces.length?'<h3>Фасады и панели</h3>'+table(['Проём','№','Тип','Ш × В × Т, мм','Декор','Ручка','Зазор'],faces)+
            '<p class="note">Дверцы перечислены слева направо, ящики сверху вниз. Зазоры в мм. Фасады вынесены на 2 мм перед корпусом ящика или стеллажа. Размеры стекла и фрезеровки эскизные.</p>':'')+
        '<h3>Детали наполнения</h3>'+table(['Проём','Деталь','Материал','Д × Ш × Т, мм','Шт.','Кромка / шт.'],cuts)+
        '<h3>Комплектующие и обработка</h3>'+table(['Проём','Позиция','Размеры','Количество'],items)+
        '<p class="note">Перед изготовлением проверьте опоры, присадку, зазоры, направление открывания и подбор фурнитуры. На фигурных деталях проём рассчитан по заготовке.</p>'
}

function partReport(run) {
    const cuts=run.fittings.panels.map((p,i)=>{
        const {length,width,thickness,edge}=cut(p)
        let name=p.contour?'Фигурная полка':types[p.type]
        if(p.type==='hex') name='Сота · 6 шт. · запил 30°'
        if(p.type==='slope') {
            const angle=Math.atan2(p.rise,p.width)*180/Math.PI
            name='Скос '+angle.toFixed(2)+'° · подъём '+p.rise+' мм '+(p.descending?'влево':'вправо')
        }
        return [i+1,name,catalog.boards[p.board].name,[length,width,thickness].join(' × '),edgeNames[p.edge]+' · '+Number(edge.toFixed(1))]
    })
    const placement=run.fittings.panels.map((p,i)=>[i+1,p.x,p.y,p.z,p.mount==='none'?'—':catalog.items[p.mount].name+' × '+p.quantity])
    const contours=run.parts.map((p,i)=>p.contour?printContour(p,i):'').join('')
    const source=run.recipe
    let sections=''
    if(source?.layout==='stairs') {
        const list=[...stairSections(source)]
        if(source.flipped) list.reverse()
        sections='<h3>Секции под лестницей · слева направо</h3>'+table(['№','Ширина в свету, мм','Высота корпуса, мм','Внутренних полок','Просветы снизу вверх, мм'],
            list.map((s,i)=>[i+1,s.width,s.height,s.gaps.length-1,s.gaps.join(' / ')]))
    }
    return sections+table(['№','Деталь','ЛДСП','Д × Ш × Т, мм','Кромка, мм'],cuts)+
        '<p class="note">Один край — передний торец полки или стойки, верх панели. Три края — он же и два смежных. Габариты готовых деталей. Перед распилом учтите толщину кромки.</p>'+
        (run.parts.some(shaped)?'<p class="note">Для сот размер указан на одну планку по длинной стороне, кромка на шесть планок. Длина наклонной крышки указана по скату. Перед распилом проверьте углы и припуски на торцевание.</p>':'')+
        (contours?'<h3>Контуры полок · вид сверху</h3><p class="note">Размеры фигурных полок в таблице даны по заготовке. Координаты (X, Z) в мм от левого заднего угла до вершин до скругления. R — радиус в мм. Для одного края учтены передние участки и прилегающие дуги. Для трёх — весь контур, кроме прямых сторон у стены.</p>'+contours:'')+
        '<h3>Расположение и крепёж</h3>'+table(['№','Слева, мм','Снизу, мм','От стены, мм','Крепёж'],placement)+
        '<p class="note">Отступы до левой, нижней и задней граней детали от начала координат корпуса без основания. Проверьте опоры, допустимую нагрузку и крепление к стене перед монтажом.</p>'+equipmentReport(run.fittings,catalog)+openingReport(run)
}

function report(mode) {
    const details=mode==='details'
    el('report-title').textContent=details?'Деталировка полок':'Предварительная смета'
    el('subtitle').textContent=el('project-name').textContent+' · '+dimensions(view.room?.plan.box??view.run.box)+' мм'
    el('markup-label').hidden=details
    el('markup').value=config.markup
    if(details) {
        if(view.room) {
            const {sides,plan,options}=view.room
            el('report-body').innerHTML='<h3>'+(sides.end?'П-образный стеллаж': 'Угол 90° · '+jointNames[options.joint])+'</h3>'+
                '<p class="note">Зазор у стыка '+options.gap+' мм. Координаты деталей указаны относительно своей стороны при взгляде спереди. Высота отсчитывается от уровня установки стороны.</p>'+
                ['left','right','end'].filter(name=>sides[name]).map(name=>'<h3>'+wingLabel(name)+' · '+plan[name].length+' мм по стене</h3>'+
                    '<p>Начало от угла '+plan[name].start+' мм · подъём от пола '+plan[name].lift+' мм · корпус '+dimensions(sides[name].box)+' мм</p>'+
                    partReport(sides[name])).join('')
        } else el('report-body').innerHTML=partReport(view.run)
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
