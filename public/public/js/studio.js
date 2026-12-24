import {bindJoint,moduleReport} from './wardrobe-joint-editor.js'
import {bindEnds,endsReport,moveEnd} from './wardrobe-end-editor.js'
import {bindLights,normalizeLights,lightReport} from './wardrobe-light-editor.js'
import {bindProject,table,startProject} from './project.js'
import {defaults,emptyCabinet,buildModel,suggestSplit,estimate,sectionDefaults,setOpening,insertShelf,shelfRanges,shelfForGap,mirrorForDoor,drawerHeights,drawerSpan,blockMovement} from './wardrobe-model.js'
import {paint,paintCorner} from './wardrobe-view.js'
import {cornerAssembly,wingNames} from './wardrobe-corner.js'
import {cabinetBounds,slidingDefaults,travelRange} from './sliding-model.js'
import {bindShell,bindSliding,normalizeSliding,drawerWarning,builtInReport,slidingReport} from './sliding-editor.js'

const byId=id=>document.getElementById(id)
const {catalog,settings,sliding}=window.wardrobeData
const doorTab=sliding?'sliding':'mirrors'
const initial=sliding?slidingDefaults:defaults
function normalizeWing(config) {
    normalizeLights(config)
    if(config.mounting) {
        config.mounting={...config.mounting}
        for(const key of ['clearance','filler','reveal']) {
            const values=config.mounting[key]
            if(values) config.mounting[key]=Object.fromEntries(Object.entries(values).map(([k,v])=>[k,Number(v)]))
        }
    }
    if(config.builtIn) for(const key of Object.keys(config.builtIn)) config.builtIn[key]=Boolean(Number(config.builtIn[key]))
    if(sliding) normalizeSliding(config)
    for(const key of ['width','height','depth','thickness','markup']) config[key]=Number(config[key])
    config.sections=config.sections.map(sectionDefaults)
    config.plinth=Number(config.plinth??80)
    config.inset=Number(config.inset??Math.min(35,config.depth-config.thickness))
    config.faces={...config.faces}
    return config
}
const project=settings?normalizeWing(settings):await startProject(values=>{
    const cabinet=normalizeWing(emptyCabinet(initial,values))
    buildModel(cabinet)
    return cabinet
})
let config=project,assembly,parkedCorner
if(project.corner) {
    normalizeWing(project.corner.right)
    for(const key of ['leftGap','rightGap']) project.corner[key]=Number(project.corner[key])
}
const canvas=byId('preview')
const showAllDoors=sliding || config.sections.length===1 || config.sections.some(s=>s.upper || s.lower || s.doorSplits.length || s.mirror || s.extraBlocks.length || s.drawerBase || (s.innerDrawers && s.drawers))
const defaultYaw=()=>project.corner?0:project.ends?.left&&!project.ends?.right?-.42:.32
const view={wing:'left',mode:'3d',facades:project.corner || showAllDoors?'all':'part',sizes:true,zoom:1,yaw:defaultYaw(),pitch:project.corner?.28:.16, motion:new Map(), hits:[]}
const rubles=n=>n.toLocaleString('ru-RU')+' ₽'
const num=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:3})
let selected=0,model,quote,dirty=false
let saved=settings?JSON.stringify(config):null
const controls=['width','height','depth','markup','handle','plinth','inset']
if(!sliding) controls.push('hinge')
const jointEditor=sliding?null:bindJoint(project,view,refresh,openCorner)
const renderShell=bindShell({active:()=>config,choose,pressed,refresh,view,sliding})
const renderEnds=bindEnds({active:()=>config,project,view,catalog,choose,pressed,refresh})
const sliderEditor=sliding?bindSliding({catalog,active:()=>config,choose,pressed,refresh,view}):null
const lights=bindLights({active:()=>config,model:()=>model,view,refresh,draw,choose,pressed,showDoors,test:previewLight})
const invalidFields = () => ['width','height','depth','opening','pitch','rail-height','plinth','inset','leftGap','rightGap','wall-length']
    .map(byId).filter(input=>!input.disabled && !input.validity.valid)
function invalidState(message) {
    const invalid=invalidFields()
    byId('size-error').textContent=invalid.map(input=>input.labels[0].textContent.trim()+' — целое число от '+input.min+'.').join(' ')
    const invalidShape=!!message || invalid.length>0
    const badMirror=mirrorTargets().findIndex(b=>b.mirror && !b.mirror.fits)
    const badPull=model.faces.find(f=>!f.layout.fits)
    const badMount=model.faces.find(f=>f.mountError)
    const badLight=model.lighting.zones.findIndex(p=>p.error)
    const blocked=invalidShape || badMirror>=0 || !!badPull || !!badMount || badLight>=0
    byId('geometry-error').textContent=invalidShape?(message||byId('size-error').textContent)+' На экране последний верный эскиз.':
        badMount?badMount.label+'. '+badMount.mountError+' Проверьте раздел «Фурнитура».':
        badPull?badPull.label+'. Ручка выходит за края. Проверьте раздел «Фурнитура».':
        badLight>=0?'Свет · зона '+(badLight+1)+'. '+model.lighting.zones[badLight].error:
        badMirror>=0?'Дверь '+(badMirror+1)+'. Проверьте размер и отступы во вкладке «Зеркала». Зеркало не помещается на фасаде.':''
    for (const id of ['save','details','estimate']) byId(id).disabled=blocked
    if(sliding && blocked) byId('access-warning').hidden=true
    byId('tabs').querySelectorAll('button').forEach(button=>button.disabled=invalidShape)
    byId('total').textContent=blocked?'—':rubles(quote.total)
    for(const group of ['wing','layout']) for(const b of byId(group).children) b.disabled=blocked
    if(blocked) dirty=true
}
for(const field of controls) {
    const input=byId(field)
    input.value=config[field]
    input.oninput=()=>{
        if(field==='markup') {
            byId('markup-error').textContent=input.validity.valid?'':' Введите от 0 до 300%'
            byId('print').disabled=!input.validity.valid
        } else if (!input.validity.valid) invalidState()
        if(!input.validity.valid) return
        config[field]=input.type==='number'?input.valueAsNumber:input.value
        if(field==='markup' && project.corner) project.markup=project.corner.right.markup=config.markup
        if(field==='handle') showDoors(sliding?'none':'all')
        if(sliding && field!=='markup') view.motion.clear()
        refresh()
        if(field==='markup') report('estimate')
    }
}
byId('report').onclose=()=>{
    byId('markup').value=config.markup
    byId('markup-error').textContent=''
    byId('print').disabled=false
}

function pressed(group,value) {
    byId(group).querySelectorAll('button').forEach(button=>{
        button.setAttribute('aria-pressed',String(button.dataset.value===String(value)))
    })
}

function choose(id,action) {
    byId(id).onclick=e=>{
        const button=e.target.closest('button')
        if(!button || button.disabled) return
        pressed(id,button.dataset.value)
        action(button.dataset.value)
    }
}

function selectTab(tab) {
    if(tab!=='lighting') lights.leave()
    for(const id of ['shape','hardware','materials','lighting',doorTab]) byId(id).hidden=tab!==id
    document.querySelector('.settings').scrollTop=0
    if(tab===doorTab) showDoors('all')
    if(tab==='lighting') lights.enter()
    if(tab==='hardware') {
        const bad=model.faces.find(f=>f.mountError)??model.faces.find(f=>!f.layout.fits)
        const face=bad??(sliding?model.bays[selected].drawers[0]??model.faces[0]:model.bays[selected].doors[0])
        if(face) faceId=face.id
        renderFace()
        showDoors(face?.inner?'none':'all')
    }
    if(tab==='materials') previewMaterial()
}
choose('tabs',selectTab)
choose('thickness',value=>{
    if(sliding) view.motion.clear()
    config.thickness=Number(value)
    refresh()
})

let materialTarget='body', materialGroup=''
const search=byId('palette-search')
const normalize=text=>text.toLowerCase().replaceAll('ё','е').trim()
function filterMaterials() {
    const words=normalize(search.value).split(/\s+/)
    let count=0
    for(const button of byId('palette').children) {
        const name=normalize(catalog.boards[button.dataset.value].name)
        button.hidden=!!(materialGroup && button.dataset.group!==materialGroup) || !words.every(word=>name.includes(word))
        if(!button.hidden) count++
    }
    pressed('palette-groups',materialGroup)
    byId('palette-count').textContent=count?'Декоров — '+count:'Ничего не найдено'
    byId('palette-reset').hidden=!search.value && !materialGroup
    document.querySelector('.settings').scrollTop=0
}
function previewMaterial() {
    for(const button of byId('palette-target').children) {
        const board=catalog.boards[config[button.dataset.value]]
        const sample=button.querySelector('i')
        sample.style.backgroundColor=board.color
        sample.classList.toggle('wood',!!board.wood)
        button.querySelector('strong').textContent=board.name
    }
    pressed('palette-target',materialTarget)
    pressed('palette',config[materialTarget])
    showDoors(materialTarget==='front'?'all':'none')
}
choose('palette-target',key=>{
    materialTarget=key
    previewMaterial()
})
choose('palette',id=>{
    config[materialTarget]=id
    previewMaterial()
    refresh()
})
choose('palette-groups',group=>{
    materialGroup=materialGroup===group?'':group
    filterMaterials()
})
search.oninput=filterMaterials
byId('palette-reset').onclick=()=>{
    search.value=''
    materialGroup=''
    filterMaterials()
}
filterMaterials()

function showDoors(mode) {
    view.facades=mode
    view.motion.clear()
    pressed('facades',mode)
    updateMotionControls()
    draw()
}
choose('facades',showDoors)
choose('view',mode=>{
    view.mode=mode
    if(mode==='front') {
        const fronts=!byId(doorTab).hidden || (!byId('materials').hidden && materialTarget==='front')
        showDoors(sliding?view.facades:fronts?'all':'none')
    } else draw()
})
byId('dimensions').onclick=()=>{
    view.sizes=!view.sizes
    byId('dimensions').setAttribute('aria-pressed',String(view.sizes))
    draw()
}

const section=()=>config.sections[selected]
const pullNames={bar:'Скоба',profile:'Рейлинг',knob:'Кнопка',none:'Без ручки',push:'Push-to-open'}
const openingNames={left:'Петли слева',right:'Петли справа',down:'Вниз',drawer:'Выдвижной'}
let faceId=''
for(const key of ['leftBoard','rightBoard','interior','plinthBoard','face-board']) {
    const field=byId(key)
    for(const [id,b] of Object.entries(catalog.boards)) field.add(new Option(b.name,id))
    if(key==='face-board') continue
    field.value=config[key]??''
    field.onchange=()=>{
        if(field.value) config[key]=field.value
        else delete config[key]
        if(key==='leftBoard'||key==='rightBoard') {
            view.mode='3d'
            pressed('view','3d')
            view.yaw=key==='leftBoard'?-.5:.5
        }
        view.facades='none'
        refresh()
    }
}
if(!sliding) byId('paired').onchange=e=>{
    section().paired=e.target.checked
    view.motion.clear()
    view.facades='all'
    refresh()
}
const faceFields=['opening','board','kind','finish','axis','length','x','y'].filter(key=>!sliding||key!=='opening')
function renderFace() {
    const face=model.faces.find(f=>f.id===faceId)??model.faces[0]
    byId('face-editor').hidden=!face
    if(!face) return
    faceId=face.id
    const list=byId('face-id')
    list.replaceChildren(...model.faces.map(f=>new Option(f.label,f.id)))
    list.value=faceId
    const opts=config.faces[faceId]??{},p=face.layout
    byId('face-size').textContent=(face.frontWidth??face.doorWidth)+' × '+face.height+' мм · '+openingNames[p.opening]
    if(!sliding) {
        byId('opening-row').hidden=face.frontWidth!=null
        const note=byId('hinge-note')
        note.hidden=!face.support
        note.classList.toggle('invalid',!!face.mountError || face.hingeOffsets?.length===0)
        note.textContent=mountLabel(face)
        for(const option of byId('face-opening').options) {
            option.disabled=!!option.value && face.support?.[option.value]===false
        }
        if(face.mount) {
            note.textContent+='.'
            if(!face.support.down) note.textContent+=' Без дна открывание вниз недоступно.'
            if(face.wallHinge && p.visible) note.textContent+=' Если стена выступает за фасад, проверьте ход ручки и угол открывания.'
        }
    }
    byId('pull-options').hidden=!p.visible
    byId('bar-options').hidden=p.kind==='knob'
    for(const key of faceFields) {
        const field=byId('face-'+key)
        if(field!==document.activeElement) field.value=opts[key]??(key==='kind'?'bar':'')
        if(field.type==='number') field.placeholder=String(p[key])
    }
    const note=byId('pull-note')
    note.classList.toggle('invalid',!p.fits)
    note.textContent=p.fits?'Пустое поле — авто. Отступы до центра ручки при виде спереди.':'Ручка выходит за края. Уменьшите длину или измените отступы.'
}
function mountLabel(f) {
    if(f.mountError || !f.mount) return f.mountError??''
    if(!f.hinges) return f.mount+' · откидной комплект'
    const layout=f.hingeOffsets.length?'Оси петель от верха фасада по эскизу, мм — '+f.hingeOffsets.join(' / '):'Не удалось разместить все петли. Проверьте высоту двери, полки и ящики'
    return f.mount+' · '+f.hinges+' шт. · наложение '+f.overlay+' мм. '+layout
}
byId('face-open').onclick=()=>{
    const face=model.faces.find(f=>f.id===faceId)
    if(face) movePart(face.motionKey)
}
byId('face-id').onchange=e=>{
    faceId=e.target.value
    renderFace()
    showDoors(model.faces.find(f=>f.id===faceId).inner?'none':'all')
}
function editFace(fn) {
    const opts=config.faces[faceId]??={}
    fn(opts)
    if(!Object.keys(opts).length) delete config.faces[faceId]
    view.motion.clear()
    refresh()
}
for(const key of faceFields) {
    const field=byId('face-'+key)
    field.oninput=()=>editFace(opts=>{
        if(field.value==='') delete opts[key]
        else opts[key]=field.type==='number'?field.valueAsNumber:field.value
    })
}
byId('pull-auto').onclick=()=>editFace(opts=>{delete opts.x;delete opts.y})
byId('face-reset').onclick=()=>editFace(opts=>{for(const key in opts) delete opts[key]})
let selectedLeaf=0,mirrorSide=null
function mirrorTargets(source=model) {
    const upper=source.bays.flatMap((b,i)=>b.doors.map((d,j)=>({
        i,j,side:null,mirror:d.mirror,doorHeight:d.height,doorWidth:d.doorWidth,hingeLeft:d.hingeLeft
    })))
    const lower=source.shared.flatMap(g=>g.doors.map((d,j)=>({
        i:g.start,j,side:g.upper?'upper':'lower',mirror:d.mirror,doorHeight:d.height,doorWidth:d.doorWidth,hingeLeft:d.hingeLeft
    })))
    return [...upper,...lower]
}
function setMirror(value,i=selected,j=selectedLeaf,side=mirrorSide) {
    const b=config.sections[i]
    if(side) {
        b[side].mirrors??=[]
        b[side].mirrors[j]=value
    } else if(j) b.extraMirrors[j-1]=value
    else b.mirror=value
}
const activeMirror=()=>mirrorSide?section()[mirrorSide].mirrors[selectedLeaf]:selectedLeaf?section().extraMirrors[selectedLeaf-1]:section().mirror
const fullMirror=()=>({width:null,height:null,left:null,top:null})
function updateMirrors() {
    view.facades='all'
    view.motion.clear()
    refresh()
}
const mirrorKeys=['width','height','left','top']
if(!sliding) bindMirrors()
function bindMirrors() {
    byId('mirror-doors').onclick=e=>{
        const button=e.target.closest('button')
        if(!button) return
        const index=Number(button.dataset.value)
        const target=mirrorTargets()[index]
        selected=target.i
        selectedLeaf=target.j
        mirrorSide=target.side
        view.activeShelf=null
        updateMirrors()
        byId('mirror-doors').children[index].focus({preventScroll:true})
    }
    byId('mirror-enabled').onchange=e=>{
        setMirror(e.target.checked?fullMirror():null)
        updateMirrors()
    }
    byId('mirror-all').onclick=()=>{
        for(const {i,j,mirror,side} of mirrorTargets()) if(!mirror) setMirror(fullMirror(),i,j,side)
        updateMirrors()
    }
    byId('mirror-clear').onclick=()=>{
        for(const b of config.sections) { b.mirror=null; b.extraMirrors=[]; if(b.lower) delete b.lower.mirrors; if(b.upper) delete b.upper.mirrors }
        updateMirrors()
    }
    byId('mirror-full').onclick=()=>{
        setMirror(fullMirror())
        updateMirrors()
    }
    byId('mirror-center').onclick=()=>{
        activeMirror().left=activeMirror().top=null
        updateMirrors()
    }
    byId('mirror-copy').onclick=()=>{
        const settings=activeMirror()
        for(const {i,j,side} of mirrorTargets()) setMirror({...settings},i,j,side)
        updateMirrors()
        byId('mirror-copy-note').textContent='Настройки применены ко всем дверям.'
    }
    for(const key of mirrorKeys) {
        const input=byId('mirror-'+key)
        input.oninput=()=>{
            activeMirror()[key]=Number.isFinite(input.valueAsNumber)?input.valueAsNumber:-1
            updateMirrors()
        }
    }
}
function renderMirrors() {
    const bays=mirrorTargets()
    if(mirrorSide && section()[mirrorSide]?.type!=='doors') mirrorSide=null
    const targetCount=bays.filter(b=>b.i===selected && b.side===mirrorSide).length
    selectedLeaf=Math.min(selectedLeaf,targetCount-1)
    const index=bays.findIndex(b=>b.i===selected && b.j===selectedLeaf && b.side===mirrorSide)
    const {mirror,doorWidth,doorHeight}=bays[index]
    const count=bays.filter(b=>b.mirror).length
    byId('mirror-count').textContent=count+' из '+bays.length
    byId('mirror-all').disabled=count===bays.length
    byId('mirror-clear').disabled=!count
    byId('mirror-doors').innerHTML=bays.map((bay,i)=>{
        const m=bay.mirror
        const glass=m?.fits?'<rect x="'+(3+24*m.left/bay.doorWidth)+'" y="'+(2+46*m.top/bay.doorHeight)+'" width="'+24*m.width/bay.doorWidth+'" height="'+46*m.height/bay.doorHeight+'" fill="#afd2df" stroke="#487986"/>':''
        return '<button data-value="'+i+'" aria-pressed="'+(i===index)+'" aria-label="Дверь '+(i+1)+'" class="'+(m&&!m.fits?'invalid':'')+'">'+
            '<svg viewBox="0 0 30 50" aria-hidden="true"><rect x="3" y="2" width="24" height="46" fill="#ede7de" stroke="#88867f"/>'+glass+
            '<path d="M'+(bay.hingeLeft?24:6)+' 22v7" stroke="#28493d" stroke-width="2"/></svg>№ '+(i+1)+'</button>'
    }).join('')
    byId('mirror-label').textContent='Зеркало на двери '+(index+1)+(mirrorSide==='upper'?' · антресоль':mirrorSide?' · общий низ':' · секция '+(selected+1))
    byId('mirror-door-size').textContent='Фасад '+doorWidth+' × '+doorHeight+' мм'
    byId('mirror-enabled').checked=!!mirror
    byId('mirror-options').hidden=!mirror
    if(!mirror) return
    const m=activeMirror()
    byId('mirror-full').setAttribute('aria-pressed',String(m.width==null && m.height==null && m.top==null && m.left==null))
    byId('mirror-center').setAttribute('aria-pressed',String(m.left==null && m.top==null))
    for(const key of mirrorKeys) {
        const field=byId('mirror-'+key)
        const size=key==='width'||key==='left'?doorWidth:doorHeight
        field.max=size-(key==='left'?mirror.width:key==='top'?mirror.height:0)
        if(document.activeElement!==field) field.value=mirror[key]<0?'':mirror[key]
    }
    byId('mirror-margins').textContent=mirror.fits?'Справа '+(doorWidth-mirror.left-mirror.width)+' мм · снизу '+(doorHeight-mirror.top-mirror.height)+' мм':''
    const bad=bays.findIndex(b=>!mirrorForDoor(m,b.doorWidth,b.doorHeight).fits)
    byId('mirror-copy').hidden=bays.length===1
    byId('mirror-copy').disabled=bad>=0
    byId('mirror-copy-note').textContent=mirror.fits && bad>=0?'Для двери '+(bad+1)+' нужны меньшие размеры или отступы.':''
}
const removed=[]
function resizeSections(delta) {
    const list=config.sections
    if(delta<0 && joined(list.length-1)) return
    if(delta<0) removed.push(list.pop())
    else list.push(removed.pop()||sectionDefaults({shelves:0,rail:false,innerDrawers:!!sliding}))
    if(list.every(b=>b.width!=null)) list.at(-1).width=null
    selected=Math.min(selected,list.length-1)
    view.activeShelf=null
    if(list.length===1 && view.facades==='part') view.facades='all'
    view.motion.clear()
    refresh()
}
byId('remove-bay').onclick=()=>resizeSections(-1)
byId('add-bay').onclick=()=>resizeSections(1)
byId('bays').onclick=e=>{
    const button=e.target.closest('button')
    if(!button) return
    selected=Number(button.dataset.value)
    view.activeShelf=null
    showDoors(!sliding && (section().doorSplits.length || joined(selected))?'all':'none')
    refresh()
    byId('bays').children[selected].focus({preventScroll:true})
    if(!byId('shelf-panel').hidden) revealShelves()
}
function changeBay(callback, editedShelf) {
    callback(section())
    view.facades='none'
    view.motion.clear()
    refresh(editedShelf)
}
function openShelfPanel() {
    if(byId('shape').hidden) {
        pressed('tabs','shape')
        selectTab('shape')
    }
    byId('shelf-toggle').setAttribute('aria-expanded','true')
    byId('shelf-panel').hidden=false
    view.mode='front'
    view.sizes=true
    byId('dimensions').setAttribute('aria-pressed','true')
    pressed('view','front')
    showDoors('none')
}

function revealShelves() {
    const container=document.querySelector('.settings')
    const bounds=container.getBoundingClientRect()
    const panel=byId('shelf-panel').getBoundingClientRect()
    const row=shelfRows.children[view.activeShelf]
    const target=panel.height<=bounds.height-16 ? panel : (row??byId('shelf-toggle')).getBoundingClientRect()
    if(target.bottom>bounds.bottom-8) container.scrollTop+=target.bottom-bounds.bottom+8
    else if(target.top<bounds.top+8) container.scrollTop+=target.top-bounds.top-8
}

byId('shelf-toggle').onclick=()=>{
    if (byId('shelf-panel').hidden) {
        openShelfPanel()
        revealShelves()
    } else {
        byId('shelf-panel').hidden=true
        byId('shelf-toggle').setAttribute('aria-expanded','false')
        view.activeShelf=null
        draw()
    }
}
byId('auto-shelves').onclick=()=>{
    view.activeShelf=null
    changeBay(b=>b.shelfHeights=null)
}

function setShelfHeight(index, value) {
    view.activeShelf=index
    changeBay(b=>{
        b.shelfHeights ??= [...model.bays[selected].heights]
        b.shelfHeights[index]=value
    }, {section:selected, index})
}

function removeShelf(index) {
    view.activeShelf=null
    changeBay(b=>{
        if(index!=null && !b.shelfHeights) b.shelfHeights=[...model.bays[selected].heights]
        b.shelfHeights?.splice(index??b.shelves-1,1)
        if(--b.shelves===0) b.shelfHeights=null
    })
}
byId('less').onclick=()=>removeShelf(null)
byId('more').onclick=()=>changeBay(b=>{
    if(b.shelfHeights) {
        const heights=insertShelf(model.bays[selected],model.h,model.t)
        if(!heights) return
        b.shelfHeights=heights
    }
    b.shelves++
    view.activeShelf=null
})

const shelfRows=byId('shelf-rows')
const shelfGrid=byId('shelf-grid')
function renderShelfFields(valid) {
    const b=section()
    const bay=model.bays[selected]
    const heights=b.shelfHeights??(valid?bay.heights:[])
    byId('shelf-section').textContent='Секция '+(selected+1)
    byId('block-gaps').hidden=!valid || !bay.block
    if(valid && bay.block) byId('block-gaps').textContent=bay.blocks.map(g=>'Блок '+(g.id+1)+' · сверху '+g.above+' мм · снизу '+g.below+' мм').join(' / ')
    byId('auto-shelves').setAttribute('aria-pressed',String(b.shelfHeights==null))
    byId('shelf-grid').hidden=byId('shelf-guide').hidden=!heights.length
    byId('shelf-empty').hidden=!!heights.length
    byId('shelf-empty').textContent=b.shelves?'Сначала исправьте размеры секции.':b.doorSplits.length?'Полки на стыках задаются в разделе «Фасады секции». Для обычной полки нажмите «+».':'Добавьте полку кнопкой «+».'
    // Keep the focused input in the DOM while the preview is redrawn.
    if(shelfRows.children.length!==heights.length) {
        shelfRows.innerHTML=heights.map((_,i)=>
            '<div class="shelf-row"><label for="shelf-'+i+'">№ '+(i+1)+'</label>'+
            '<input type="number" step="1" min="1" required inputmode="numeric" id="shelf-'+i+'" data-index="'+i+'" aria-label="Полка '+(i+1)+', высота от пола, мм">'+
            '<input type="number" step="1" min="0" required inputmode="numeric" class="shelf-gap" data-index="'+i+'" aria-label="Чистый проём над полкой '+(i+1)+', мм">'+
            '<button type="button" class="remove-shelf" data-index="'+i+'" aria-label="Удалить полку '+(i+1)+'">×</button></div>'
        ).join('')
    }
    heights.forEach((value,i)=>{
        const row=shelfRows.children[i]
        row.classList.toggle('selected',view.activeShelf===i)
        const input=row.querySelector('input')
        if(input.valueAsNumber!==value && (input!==document.activeElement || value!==0)) input.value=value
    })
    byId('shelf-bottom').dataset.index=heights.length-1
    shelfGrid.querySelectorAll('.shelf-gap').forEach((input,i)=>{
        input.disabled=!valid || !heights.length
        if(input.disabled) input.value=''
        else if(input.valueAsNumber!==bay.gaps[i]) input.value=bay.gaps[i]
    })
}

let originalHeights
shelfGrid.addEventListener('focusin',e=>{
    if(!e.target.matches('input')) return
    view.activeShelf=Number(e.target.dataset.index)
    if(e.target.matches('.shelf-gap')) {
        originalHeights=section().shelfHeights?.slice()??null
        view.activeGap=e.target===byId('shelf-bottom') ? section().shelves : view.activeShelf
    }
    openShelfPanel()
    for (const [i,row] of [...shelfRows.children].entries()) row.classList.toggle('selected',i===view.activeShelf)
})
shelfGrid.oninput=e=>{
    const field=e.target
    if(!field.matches('input')) return
    if(!field.matches('.shelf-gap')) return setShelfHeight(Number(field.dataset.index),field.valueAsNumber||0)
    try {
        const {index,height}=shelfForGap(model.bays[selected],model.h,model.t,view.activeGap,field.valueAsNumber)
        field.removeAttribute('aria-invalid')
        setShelfHeight(index,height)
    } catch (error) {
        if(!(error instanceof RangeError)) throw error
        field.setAttribute('aria-invalid','true')
        invalidState(error.message)
    }
}
shelfGrid.onkeydown=e=>{
    if(!e.target.matches('.shelf-gap')) return
    if(e.key==='Escape') {
        e.target.setAttribute('aria-invalid','true')
        e.target.blur()
    } else if(e.key==='Enter' && !e.target.hasAttribute('aria-invalid')) e.target.blur()
}
shelfGrid.addEventListener('focusout',e=>{
    if(!e.target.matches('.shelf-gap')) return
    view.activeGap=null
    // Discard incomplete input, including any valid leading digits previewed while typing.
    if(e.target.hasAttribute('aria-invalid')) {
        e.target.removeAttribute('aria-invalid')
        changeBay(b=>b.shelfHeights=originalHeights)
    } else draw()
})
shelfRows.onclick=e=>{
    if(e.target.matches('button')) removeShelf(Number(e.target.dataset.index))
}
const blockSelection=new WeakMap()
const blockIndex=()=>blockSelection.get(section())??0
const currentBlock=()=>section().extraBlocks[blockIndex()-1]??section()
const changeBlock=fn=>changeBay(()=>fn(currentBlock()))
const activeGroup=()=>model.bays[selected].blocks.find(g=>g.id===blockIndex())
function setBlockBase(base) {
    if(base===activeGroup().base) return
    const bay=model.bays[selected]
    changeBay(b=>{
        if(b.shelves) b.shelfHeights??=[...bay.heights]
        if(b.rail) b.railHeight??=model.h-bay.rodY
        currentBlock().drawerBase=base===model.h-bay.floor?null:base
    })
}
for(const side of ['above','below']) {
    const field=byId('gap-'+side)
    let original
    field.onfocus=()=>{
        const {shelfHeights,railHeight}=section()
        original={shelfHeights,railHeight,base:currentBlock().drawerBase}
        view.mode='front'
        pressed('view','front')
        showDoors('none')
    }
    field.oninput=()=>{
        try {
            const movement=blockMovement(model.bays[selected],activeGroup(),model.h,model.t)
            const base=movement.forGap(side,field.valueAsNumber)
            field.removeAttribute('aria-invalid')
            if(base===activeGroup().base) refresh()
            else setBlockBase(base)
        } catch(error) {
            if(!(error instanceof RangeError)) throw error
            field.setAttribute('aria-invalid','true')
            invalidState(error.message)
        }
    }
    field.onkeydown=e=>{
        if(e.key==='Escape') {
            field.setAttribute('aria-invalid','true')
            field.blur()
        } else if(e.key==='Enter' && !field.hasAttribute('aria-invalid')) field.blur()
    }
    field.onblur=()=>{
        if(!field.hasAttribute('aria-invalid')) return
        field.removeAttribute('aria-invalid')
        changeBay(b=>{
            b.shelfHeights=original.shelfHeights
            b.railHeight=original.railHeight
            currentBlock().drawerBase=original.base
        })
    }
}
const drawerKey=()=> 'box'+selected+'-'+(model.bays[selected]?.blocks.find(g=>g.id===blockIndex())?.first??0)
byId('block-list').onclick=e=>{
    const button=e.target.closest('button')
    if(!button) return
    blockSelection.set(section(),Number(button.dataset.value))
    showDoors('none')
    refresh()
}
byId('block-remove').onclick=()=>changeBay(b=>{
    if(blockIndex()) b.extraBlocks.splice(blockIndex()-1,1)
    else Object.assign(b,b.extraBlocks.shift())
    blockSelection.set(b,0)
})
byId('block-add').onclick=()=>{
    const b=section(),bay=model.bays[selected]
    const occupied=bay.barriers.map(g=>[g.top,g.bottom])
    if(b.shelfHeights) occupied.push(...bay.positions.map(y=>[y,y+model.t]))
    if(bay.rodY) occupied.push([bay.rodY-13,bay.rodY+13])
    let start=bay.ceiling,best=null
    for(const [a,end] of [...occupied.sort(([x],[y])=>x-y),[bay.floor,bay.floor]]) {
        const space=a-start-2*model.t
        if(!best || space>best.space) best={space,start}
        start=end
    }
    if(best.space<60) {
        byId('block-note').textContent='Освободите место для блока или включите авторасстановку полок.'
        return
    }
    const drawers=best.space>=120?2:1
    const pitch=Math.min(180,Math.floor(best.space/drawers))
    const drawerBase=model.h-best.start-2*model.t-Math.floor((best.space+pitch*drawers)/2)
    b.extraBlocks.push({innerDrawers:currentBlock().innerDrawers,drawers,pitch,drawerBase,drawerHeights:null})
    blockSelection.set(b,b.extraBlocks.length)
    view.mode='front'
    pressed('view','front')
    showDoors('none')
    refresh()
}
byId('fewer-drawers').onclick=()=>changeBlock(b=>{
    b.drawerHeights?.pop()
    if(--b.drawers===0) b.drawerHeights=b.drawerBase=null
})
byId('more-drawers').onclick=()=>changeBlock(b=>{
    b.drawerHeights?.push(b.pitch-4)
    b.drawers++
})
const drawerFields=byId('drawer-fields')
drawerFields.oninput=e=>changeBlock(b=>{
    b.drawerHeights??=drawerHeights(b)
    b.drawerHeights[Number(e.target.dataset.index)]=e.target.valueAsNumber||0
})
byId('drawer-reset').onclick=()=>changeBlock(b=>b.drawerHeights=null)
byId('drawer-floor').onclick=()=>changeBlock(b=>b.drawerBase=null)
for(const id of ['drawer-base','drawer-slider']) byId(id).oninput=e=>changeBlock(b=>{
    b.drawerBase=e.target.valueAsNumber===0 && sectionFloor()===0?null:e.target.valueAsNumber
})
function renderDrawers(b,active,valid) {
    byId('drawer-settings').hidden=!b.drawers
    byId('drawer-location').hidden=!b.drawers
    byId('drawer-reset').setAttribute('aria-pressed',String(!b.drawerHeights))
    const fronts=drawerHeights(b)
    if(drawerFields.children.length!==b.drawers) drawerFields.innerHTML=fronts.map((_,j)=>
        '<label>№ '+(j+1)+'<input type="number" min="56" required inputmode="numeric" data-index="'+j+'" aria-label="Высота фасада ящика '+(j+1)+', мм"></label>').join('')
    fronts.forEach((value,j)=>{
        const field=drawerFields.children[j].querySelector('input')
        if(document.activeElement!==field) field.value=value
    })
    const base=byId('drawer-base'),slider=byId('drawer-slider')
    const min=sectionFloor()
    byId('drawer-floor').textContent=active?.hasBase?'На дно':min?'На основание':'На пол'
    const max=Math.max(min,sectionCeiling()-drawerSpan(b)-2*config.thickness)
    base.min=slider.min=min
    base.max=slider.max=max
    slider.value=b.drawerBase??min
    if(document.activeElement!==base) base.value=b.drawerBase??min
    for(const side of ['above','below']) {
        const field=byId('gap-'+side)
        field.disabled=!valid || !b.drawers
        if(document.activeElement!==field) field.value=field.disabled?'':activeGroup()[side]
    }
    byId('drawer-info').textContent='От пола до низа блока, '+min+'–'+max+' мм.'+
        (valid && b.drawers?' Верх блока — '+(model.h-active.blocks.find(g=>g.id===blockIndex()).top)+' мм. '+(active.hasBase?'От дна секции до блока — '+((b.drawerBase??min)-min)+' мм.':'Под ящиками своя полка '+config.thickness+' мм.'):'')
}
if(!sliding) choose('drawer-mode',mode=>{
    currentBlock().innerDrawers=mode==='inner'
    showDoors('all')
    refresh()
})
byId('rail').onchange=e=>changeBay(b=>b.rail=e.target.checked)
byId('auto-width').onclick=()=>changeBay(b=>b.width=null)
byId('auto-rail').onclick=()=>changeBay(b=>b.railHeight=null)
byId('equal').onclick=()=>changeBay(()=>config.sections.forEach(b=>b.width=null))
for(const id of ['opening','pitch','rail-height','rod-slider']) {
    const input=byId(id)
    input.oninput=()=>{
        if(!input.validity.valid) return invalidState()
        const value=input.valueAsNumber
        changeBay(b=>{
            if(id==='opening') setOpening(config.sections,selected,value)
            else if(id==='pitch') { currentBlock().pitch=value; currentBlock().drawerHeights=null }
            else b.railHeight=value
        })
    }
}

const splitFields=byId('split-fields')
function updateSplits() {
    view.motion.clear()
    if(view.facades==='part') view.facades='all'
    refresh()
}
if(!sliding) bindSplits()
function bindSplits() {
    byId('split-add').onclick=()=>{
        const level=suggestSplit(model.bays[selected],model.h)
        if(level==null) return
        if(view.mode==='3d') view.facades='all'
        section().doorSplits.push(level)
        updateSplits()
        const field=splitFields.lastElementChild.querySelector('input')
        field.focus()
        field.select()
    }
    splitFields.oninput=e=>{
        section().doorSplits[Number(e.target.dataset.split)]=e.target.valueAsNumber
        updateSplits()
    }
    splitFields.onclick=e=>{
        const button=e.target.closest('button')
        if(!button) return
        section().doorSplits.splice(Number(button.dataset.split),1)
        updateSplits()
    }
}
function renderSplits(bay,valid) {
    const levels=section().doorSplits
    if(splitFields.children.length!==levels.length) {
        splitFields.innerHTML=levels.map((_,j)=>
            '<div class="pair custom"><label for="split-'+j+'">Стык '+(j+1)+' от пола, мм</label>'+
            '<button type="button" class="auto" aria-label="Убрать стык '+(j+1)+'" data-split="'+j+'">Убрать</button>'+
            '<input type="number" inputmode="numeric" id="split-'+j+'" data-split="'+j+'" required></div>').join('')
    }
    levels.forEach((value,j)=>{
        const field=byId('split-'+j)
        if(field!==document.activeElement) field.value=Number.isFinite(value)?value:''
    })
    byId('split-add').disabled=!valid || suggestSplit(bay,model.h)==null
    byId('split-info').textContent=(levels.length?'Стык по центру полки, зазор 2 мм. '+(valid?'Верх полок на стыках от пола — '+bay.dividers.map(d=>model.h-d.top).join(' / ')+' мм. ':''):'')+
        (valid?'Высота дверец сверху вниз — '+bay.doors.map(d=>d.height).join(' / ')+' мм.':'')
}

const sharedNames={drawers:'Общие ящики',open:'Открытая ниша'}
function sharedStart(index,side) {
    return config.sections.findIndex((b,i)=>b[side] && i<=index && index<i+b[side].span)
}
function joined(index) {
    return sharedStart(index,'upper')>=0 || sharedStart(index,'lower')>=0
}
function sectionFloor() {
    const group=config.sections[sharedStart(selected,'lower')]?.lower
    return group?group.level+config.thickness/2:cabinetBounds(config).floor
}
function sectionCeiling() {
    const group=config.sections[sharedStart(selected,'upper')]?.upper
    return config.height-cabinetBounds(config).ceiling-(group?group.level+config.thickness:0)
}
function changeShared() {
    view.motion.clear()
    if(sliding) view.facades='none'
    else if(view.mode==='3d') view.facades='all'
    view.activeShelf=null
    refresh()
}
for(const side of ['upper','lower']) {
    const start=()=>sharedStart(selected,side)
    const group=()=>config.sections[start()][side]
    byId(side+'-toggle').onclick=()=>{
        if(start()>=0) config.sections[start()][side]=null
        else {
            const first=selected+1<config.sections.length && sharedStart(selected+1,side)<0?selected:selected-1
            config.sections[first][side]=sliding?{span:2,type:'open',level:Math.min(400,Math.round(config.height/4)),count:0}:side==='upper'
                ?{span:2,type:'doors',doorCount:'auto',level:Math.min(400,Math.round(config.height/4)),count:0}
                :{span:2,type:'drawers',doorCount:'auto',level:Math.min(600,Math.round(config.height/3)),count:2}
        }
        changeShared()
    }
    if(!sliding) byId(side+'-type').onchange=e=>{
        const g=group()
        g.type=e.target.value
        if(side==='lower') g.count=g.type==='drawers'?2:1
        changeShared()
    }
    byId(side+'-span').onchange=e=>{
        const first=start()
        group().span=Number(e.target.value)
        selected=first
        changeShared()
    }
    for(const key of ['level','count']) byId(side+'-'+key).oninput=e=>{
        group()[key]=e.target.valueAsNumber
        changeShared()
    }
    if(!sliding) byId(side+'-doors').onchange=e=>{
        const choice=e.target.value
        if(choice==='equal') delete group().doorCount
        else group().doorCount=choice==='auto'?choice:Number(choice)
        view.facades='all'
        changeShared()
    }
}
function renderShared(side,valid) {
    const fieldById=id=>byId(side+'-'+id)
    const list=config.sections,start=sharedStart(selected,side)
    const group=list[start]?.[side]
    const upper=side==='upper'
    const canJoin=[selected-1,selected+1].some(i=>list[i] && sharedStart(i,side)<0)
    fieldById('panel').hidden=list.length<2
    fieldById('fields').hidden=!group
    const toggle=fieldById('toggle'),note=fieldById('note')
    toggle.textContent=group?'Разъединить':upper?'Объединить сверху':'Объединить снизу'
    toggle.disabled=!group && !canJoin
    note.textContent=canJoin?(upper?'Антресоль без вертикальных перегородок.':'Объедините соседние секции под одной полкой.'):'Соседние секции уже объединены.'
    if(!group) return
    const span=fieldById('span')
    span.replaceChildren()
    for(let i=start+1;i<list.length && !list[i][side];i++) span.add(new Option((start+1)+'–'+(i+1),i-start+1))
    span.value=group.span
    const drawers=group.type==='drawers'
    if(!sliding) fieldById('type').value=group.type
    fieldById('label').textContent=drawers?'Ящики, шт.':'Полки, шт.'
    const count=fieldById('count')
    count.min=drawers?1:0
    count.max=drawers?12:8
    for(const key of ['level','count']) {
        const field=fieldById(key)
        if(field!==document.activeElement) field.value=Number.isFinite(group[key])?group[key]:''
    }
    const g=valid?model.bays[selected][side]:null
    note.textContent=(g?'Общий проём '+g.width+' × '+g.clear+' мм. Стык от пола '+g.level+' мм. ':'')+
        (upper?'Высота от верха полки до '+(cabinetBounds(config).top?'низа крышки.':'верхней границы проёма.'):'Стык по центру общей полки.')
    if(sliding) return
    const info=fieldById('door-info')
    fieldById('door-row').hidden=info.hidden=group.type!=='doors'
    fieldById('doors').value=group.doorCount??'equal'
    if(g && g.doors.length) {
        const widths=g.doors.map(d=>d.doorWidth)
        const hint=group.doorCount==null?'Две равные дверцы.':
            widths.length===group.span?'Стыки совпадают с фасадами '+(upper?'снизу.':'сверху.'):
            widths.length>group.span?'Стыки по границам секций и внутри них.':
            widths.length===1?'Одна дверца на весь проём.':'Стыки по границам групп секций.'
        info.textContent=hint+' Ширина слева направо — '+widths.join(' / ')+' мм.'
    } else info.textContent=''
}
function renderBays(valid) {
    const list=config.sections
    const current=section()
    const active=model.bays[selected]
    const buttons=byId('bays')
    const offset=buttons.scrollLeft
    buttons.innerHTML=list.map((s,i)=>{
        const bay=valid?model.bays[i]:null
        const y=value=>2+value/model.h*48
        const shelves=bay && [...bay.positions,...bay.dividers.map(d=>d.top)].map(pos=>'<path d="M4 '+y(pos)+'h26"/>').join('') || ''
        const rail=bay?.rodY?'<path stroke-dasharray="3 1" stroke-width="2" d="M4 '+y(bay.rodY)+'h26"/>':''
        const drawers=bay?.drawers.map(r=>'<rect x="4" y="'+y(r.y)+'" width="26" height="'+r.height/model.h*48+'" fill="#c6e0d1"/>').join('') || ''
        return '<button data-value="'+i+'" aria-pressed="'+(i===selected)+'" aria-label="Секция '+(i+1)+'"><svg viewBox="0 0 34 52" stroke="currentColor" stroke-width="1.5" fill="none" aria-hidden="true"><rect x="4" y="2" width="26" height="48" rx="1"/>'+shelves+rail+drawers+'</svg>Секция '+(i+1)+'<b>'+(s.width??bay?.width??'—')+(s.width?' •':'')+'</b></button>'
    }).join('')
    buttons.scrollLeft=offset
    byId('count').value=list.length
    if(!sliding) byId('paired').checked=current.paired
    renderShared('upper',valid)
    renderShared('lower',valid)
    byId('remove-bay').disabled=list.length===1 || joined(list.length-1)
    byId('remove-bay').title=joined(list.length-1)?'Сначала разъедините общие отделения последней секции.':''
    byId('add-bay').disabled=list.length>=12
    byId('opening').disabled=list.length===1
    byId('auto-width').disabled=list.length===1
    byId('auto-width').setAttribute('aria-pressed',String(current.width==null))
    byId('auto-rail').setAttribute('aria-pressed',String(current.railHeight==null))
    byId('opening').value=current.width??active?.width??10
    byId('rail').checked=current.rail
    byId('shelves').value=current.shelves
    byId('less').disabled=current.shelves===0
    byId('more').disabled=current.shelves===8 || !!(current.shelfHeights && (!valid || !insertShelf(active,model.h,model.t)))
    if(!sliding) renderSplits(active,valid)
    renderShelfFields(valid)
    const group=currentBlock()
    const many=current.extraBlocks.length>0
    byId('drawer-blocks').hidden=!current.drawers
    byId('block-add').disabled=!valid
    byId('block-remove').hidden=!many
    byId('block-note').textContent=many?'Размеры и количество относятся к выбранному блоку.':''
    byId('block-list').innerHTML=[current,...current.extraBlocks].map((g,j)=>
        '<button data-value="'+j+'" aria-pressed="'+(j===blockIndex())+'">Блок '+(j+1)+'<small>'+(g.innerDrawers?'За дверью':'Снаружи')+' · '+g.drawers+' шт. · '+(g.drawerBase??sectionFloor())+' мм</small></button>').join('')
    byId('drawers').value=group.drawers
    if(!sliding) {
        byId('drawer-placement').hidden=!current.drawers
        pressed('drawer-mode',group.innerDrawers?'inner':'outer')
    }
    byId('fewer-drawers').disabled=group.drawers<=(many?1:0)
    byId('more-drawers').disabled=group.drawers>=12
    byId('pitch-row').hidden=byId('pitch').disabled=!current.drawers
    byId('pitch').value=group.pitch
    renderDrawers(group,active,valid)
    byId('rail-row').hidden=byId('rail-height').disabled=!current.rail
    const slider=byId('rod-slider')
    slider.min=sectionFloor()+13+(current.drawers && !active?.block?drawerSpan(current)+config.thickness:0)
    slider.max=sectionCeiling()-13
    byId('rail-height').value=slider.value=current.railHeight??(active?.rodY?model.h-active.rodY:slider.max)
    const lastAuto=list.length>1 && current.width==null && list.filter(s=>s.width==null).length===1
    byId('bay-note').textContent=list.length===1?'Ширина внутри корпуса.':lastAuto?
        'При вводе остаток перейдёт в секцию '+(selected?selected:2)+'.':
        current.width==null?'Введите ширину между стенками, чтобы закрепить её.':
        '• Ширина закреплена. Нажмите «Авто», чтобы снять фиксацию.'
}

function setupLayout() {
    jointEditor?.setup()
    const corner=project.corner
    byId('wing').hidden=byId('corner-options').hidden=!corner
    byId('hardware-title').textContent=corner?'Комплектующие · '+wingNames[view.wing]:'Комплектующие'
    byId('price-title').textContent=corner?'Весь шкаф с наценкой':'Цена с наценкой'
    byId('straight-note').hidden=!!corner || !parkedCorner
    pressed('layout',corner?'corner':'straight')
    pressed('wing',view.wing)
    for(const key of ['leftGap','rightGap','wall-length']) {
        const input=byId(key)
        input.disabled=!corner
        if(key!=='wall-length') input.value=corner?.[key]??''
    }
}

function switchWing(side) {
    view.wing=side
    config=side==='left'?project:project.corner.right
    selected=selectedLeaf=0
    faceId=''
    mirrorSide=view.activeShelf=view.activeGap=null
    removed.length=0
    view.motion.clear()
    if(config.sections.length===1 && view.facades==='part') view.facades='all'
    for(const key of [...controls,'leftBoard','rightBoard','interior','plinthBoard']) byId(key).value=config[key]??''
    setupLayout()
    refresh()
    if(!byId('materials').hidden) previewMaterial()
}

choose('wing',switchWing)
choose('layout',layout=>{
    if((layout==='corner')===!!project.corner) return
    if(layout==='corner') {
        project.corner=parkedCorner??{leftGap:80,rightGap:80,right:structuredClone(project)}
        delete project.corner.right.ends
        moveEnd(project,project.corner.right,'right')
        project.corner.right.markup=project.markup
    } else {
        parkedCorner=project.corner
        moveEnd(project.corner.right,project,'right')
        delete project.corner
    }
    Object.assign(view,{mode:'3d',facades:'all',yaw:defaultYaw(),pitch:project.corner?.28:.16,zoom:1})
    pressed('view','3d')
    const right=project.corner?.right
    if(right?.ends?.right) {
        try {
            buildModel(right)
        } catch(e) {
            if(!(e instanceof RangeError)) throw e
            switchWing('right')
            return
        }
    }
    switchWing('left')
})
function wallOffset() {
    const other=view.wing==='left'?project.corner.right:project
    const depth=cabinetBounds(other).depth
    return (project.corner.module?Math.max(other.depth+3,depth):depth)+(view.wing==='left'?project.corner.leftGap:project.corner.rightGap)+(config.ends?.[view.wing]?.width??0)
}
for(const key of ['leftGap','rightGap','wall-length']) {
    const input=byId(key)
    input.oninput=()=>{
        if(!input.validity.valid) return invalidState()
        if(sliding) view.motion.clear()
        if(key==='wall-length') {
            config.width=input.valueAsNumber-wallOffset()
            byId('width').value=config.width
        } else project.corner[key]=input.valueAsNumber
        refresh()
    }
}
function renderCorner() {
    const {leftWall,rightWall,left,right,leftGap,rightGap}=assembly
    const input=byId('wall-length')
    input.min=wallOffset()+1
    if(document.activeElement!==input) input.value=config.width+wallOffset()
    byId('wall-lengths').textContent='Слева '+leftWall+' · Справа '+rightWall
    const svg=byId('corner-plan')
    svg.setAttribute('viewBox','0 0 '+leftWall+' '+rightWall)
    const rect=(side,x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+(view.wing===side?'#19725b':'#abc5bc')+'"/>'
    const leftDepth=rightWall-right.model.totalWidth-rightGap,rightDepth=leftWall-left.model.totalWidth-leftGap
    const a=left.model.bounds.fit,b=right.model.bounds.fit
    const l=left.model.ends.left,r=right.model.ends.right
    svg.innerHTML=rect('left',a.left+(l?.width??0),a.clearance.back,a.width,leftDepth-a.clearance.back)+
        rect('right',leftWall-rightDepth,leftDepth+rightGap+b.left,rightDepth-b.clearance.back,b.width)
    if(l) svg.innerHTML+=rect('left',0,a.clearance.back,l.width,l.depth)
    if(r) svg.innerHTML+=rect('right',leftWall-b.clearance.back-r.depth,rightWall-r.width,r.depth,r.width)
    if(!assembly.module) svg.innerHTML+=
        '<path fill="none" stroke="#ad8046" stroke-width="3" vector-effect="non-scaling-stroke" d="M'+left.model.totalWidth+' '+leftDepth+'h'+leftGap+'v'+rightGap+'"/>'
    jointEditor?.render(assembly,svg)
}

function refresh(editedShelf) {
    let error=''
    try {
        if(project.corner) {
            assembly=cornerAssembly(project,catalog,view.wing,editedShelf)
            model=assembly[view.wing].model
            quote={...assembly[view.wing].quote,total:assembly.total}
        } else {
            assembly=null
            model=buildModel(config,editedShelf)
            quote=estimate(model,config,catalog)
        }
    } catch (e) {
        if(!(e instanceof RangeError)) throw e
        error=e.message
        if(!model) {
            model=buildModel(initial)
            quote=estimate(model,initial,catalog)
        }
    }
    dirty=JSON.stringify(project)!==saved
    pressed('thickness',config.thickness)
    pressed('facades',view.facades)
    if(!sliding) document.querySelector('#facades [data-value="part"]').hidden=config.sections.length===1
    renderBays(!error)
    renderShell(model,!error)
    renderEnds(model,error)
    sliderEditor?.render(model,selected,!error)
    if(!error) {
        lights.render()
        if(!sliding) renderMirrors()
        renderFace()
    }
    if(!error && assembly) renderCorner()
    invalidState(error)
    updateMotionControls()
    if(error) return
    if(sliding && !byId('save').disabled) showAccessWarning()
    const issues=[]
    if(assembly) {
        issues.push('Открывайте крылья по очереди. Проверьте ход дверей и ящиков у стыка с учётом ручек.')
        if(assembly.module) {
            const m=assembly.module
            issues.push('Угловой модуль рассчитан отдельно. Проверьте опоры полок, петли и зазоры у торцов.')
            if(m.widths.some(w=>w>650 || w<220)) issues.push('Проверьте нестандартную ширину угловых фасадов.')
            if(m.fold && m.widths[Number(!m.reverse)]>m.widths[Number(m.reverse)]) issues.push('Свободная створка шире несущей. Проверьте траекторию или измените сторону складывания.')
        } else if(!assembly.left.model.bounds.right || !assembly.right.model.bounds.left) issues.push(sliding?'У глухого угла снята боковина. Предусмотрите отдельную опору для наполнения и упор для двери. Угловая планка закрывает только фасад.':'У глухого угла закрепите монтажные стойки на жёстком основании. Фасадная планка не служит опорой для петель.')
        if(Math.min(assembly.leftGap,assembly.rightGap)<60) issues.push('Малый отступ у угла. Возможна коллизия фасадов.')
    }
    const allIssues=assembly?['left','right'].flatMap(side=>wingWarnings(assembly[side].model,assembly[side].config).map(note=>wingNames[side]+'. '+note)):wingWarnings(model,config)
    issues.push(...allIssues)
    byId('warning').textContent=issues.join(' ')
    byId('warning').hidden=!issues.length
    byId('parts-count').innerHTML=quote.lines.slice(quote.hardwareStart).map(row=>'<div class="pair"><span>'+row.name+'</span><b>'+num(row.quantity)+' '+row.unit+'</b></div>').join('')
    draw()
}
function showAccessWarning() {
    const button=byId('access-warning')
    button.hidden=true
    for(const side of assembly?['left','right']:['left']) {
        const bays=assembly?assembly[side].model.bays:model.bays
        const index=bays.findIndex(b=>b.drawers.length && b.access.blocked)
        if(index<0) continue
        button.textContent=(assembly?wingNames[side]+' · ':'')+'Секция '+(index+1)+' · ящик перекрыт на '+bays[index].access.blocked+' мм ↗'
        button.hidden=false
        button.onclick=()=>{
            if(view.wing!==side) switchWing(side)
            selected=index
            pressed('tabs','shape')
            selectTab('shape')
            view.mode='front'
            pressed('view','front')
            refresh()
            slideTo(model.bays[index].access.offsets)
            byId('drawer-access').scrollIntoView({block:'center'})
        }
        break
    }
}
function wingWarnings(model,config) {
    const issues=[]
    const conflict=model.faces.find(f=>f.hingeOffsets?.length===0)
    if(conflict) issues.push(conflict.label+'. Недостаточно места для эскизной расстановки петель. Проверьте полки и ящики.')
    if(model.hardware.drops) issues.push('Откидные фасады. Проверьте свободный ход и подбор ограничителей по массе фасада.')
    if(model.hardware.push) issues.push(sliding?'Для Push-to-open проверьте совместимость направляющих.':'Для Push-to-open проверьте совместимость петель и направляющих.')
    for(const g of model.shared) {
        const name=g.upper?'Антресоль':'Общий низ'
        if(!config.builtIn && g.doors.filter(d=>d.layout.opening!=='down').length>2) issues.push(name+' без перегородок. Для средних дверей предусмотрите опоры петель или специальную фурнитуру. В смете учтены только обычные петли.')
        if(g.doors.some(d=>d.doorWidth>650 || d.doorWidth<280)) issues.push(name+'. Проверьте ширину дверей и допустимую нагрузку на петли.')
        if(g.width>900) issues.push('Общий пролёт '+g.width+' мм. Проверьте прогиб полки и опору под перегородками.'+(g.drawers.length?' Уточните допустимую ширину и нагрузку направляющих.':''))
    }
    if(model.sliding) {
        if(model.sliding.doors.some(d=>d.width<400||d.width>1100)) issues.push('Проверьте ширину и массу створок по паспорту роликов.')
        model.bays.forEach((bay,i)=>{
            const warning=drawerWarning(bay,i)
            if(warning) issues.push(warning)
        })
    } else if(model.bays.some(b=>b.innerDrawers)) issues.push('Внутренние ящики утоплены на 40 мм. Проверьте зазор под петли и ручки по выбранной фурнитуре.')
    if(mirrorTargets(model).some(b=>b.mirror)) issues.push('Проверьте крепление зеркал, отверстия под ручки и подбор петель с учётом массы зеркал.')
    model.bays.forEach((bay,i)=>{
        for(const leaf of bay.doors) if(leaf.height<200) issues.push('Секция '+(i+1)+'. Высота дверцы всего '+leaf.height+' мм. Проверьте место для петель.')
        if(bay.doors[0] && (bay.doors[0].doorWidth>650 || bay.doors[0].doorWidth<280)) issues.push('Секция '+(i+1)+'. Проверьте нестандартную ширину фасада '+bay.doors[0].doorWidth+' мм.')
    })
    if((model.sliding?.usable??config.depth)<520 && model.hardware.rail) issues.push('Проверьте, поместятся ли плечики при такой глубине.')
    if(model.bays.some(b=>b.rodY && Math.min(b.floor,...b.positions.filter(y=>y>b.rodY),...b.barriers.filter(g=>g.top>b.rodY).map(g=>g.top))-b.rodY<850)) issues.push('Под штангой менее 850 мм. Проверьте высоту одежды.')
    return issues
}

function draw(){
    view.selected=selected
    view.selectedBlock=blockIndex()
    const front=view.mode==='front'
    canvas.classList.toggle('front-view',front)
    byId('view-hint').textContent=front && config.ends?'Тяните боковые полки вверх или вниз':front && view.facades!=='all'?'Тяните полку, блок ящиков или нажмите ↕':
        sliding?(view.facades==='none'?'Каркас без дверей':front?'Перетащите створку':'Нажмите на створку для сдвига'):'Нажмите на дверцу или ящик'
    sliderEditor?.plan(model.sliding)
    if(assembly && !front) paintCorner(canvas,assembly,catalog,view)
    else paint(canvas,model,config,catalog,view)
}
new ResizeObserver(draw).observe(canvas)
byId('fit').onclick=()=>{Object.assign(view,{yaw:defaultYaw(),pitch:assembly?.28:.16,zoom:1});draw()}
byId('plus').onclick=()=>{view.zoom=Math.min(1.6,view.zoom+.1);draw()}
byId('minus').onclick=()=>{view.zoom=Math.max(.6,view.zoom-.1);draw()}

const isOpen=key=>view.motion.get(key)?.target===1
const allOpen=(bays=model.units)=>bays.every(b=>b.doors.every(d=>isOpen(d.key)))
function openCorner(open,key=null) {
    view.mode='3d'
    view.facades='all'
    pressed('view','3d')
    pressed('facades','all')
    const keys=assembly?.module?.paired?['corner','corner-right']:['corner']
    for(const id of view.motion.keys()) if(!keys.includes(id)) view.motion.delete(id)
    const time=performance.now()-(matchMedia('(prefers-reduced-motion: reduce)').matches?420:0)
    for(const id of key?[key]:keys) {
        const value=view.motion.get(id)?.value??0
        view.motion.set(id,{value,start:value,target:open?1:0,time})
    }
    updateMotionControls()
    if(!frame) frame=requestAnimationFrame(animate)
}
function updateMotionControls() {
    if(!sliding) byId('joint-open').textContent=isOpen('corner')||isOpen('corner-right')?'Закрыть угол':'Открыть угол'
    const bay=model.bays[selected]
    const face=model.faces.find(f=>f.id===faceId)
    byId('face-open').textContent=face && isOpen(face.motionKey)?'Закрыть':'Открыть'
    byId('one-drawer').hidden=!section().drawers
    byId('one-drawer').textContent=isOpen(drawerKey())?'Задвинуть ящик':'Выдвинуть ящик'
    if(sliding) {
        const moved=model.sliding.doors.some(d=>view.motion.get(d.key)?.target)
        const label=moved?'Закрыть двери':'Открыть секцию'
        byId('swing').querySelector('span').textContent=byId('one-door').textContent=label
        const invalid=byId('save').disabled
        for(const id of ['swing','access-bay','one-door']) byId(id).disabled=invalid
        byId('one-drawer').disabled=invalid||!!bay?.access.blocked
        const blocked=face && model.bays.find(b=>b.drawers.includes(face))?.access.blocked
        byId('face-open').disabled=invalid||!!blocked
        if(blocked) byId('face-open').textContent='Перекрыт'
    } else {
        byId('swing').querySelector('span').textContent=(allOpen()?'Закрыть':'Открыть')+(assembly?' дверцы крыла':' дверцы')
        byId('one-door').textContent=(bay && allOpen([bay])?'Закрыть':'Открыть')+(bay?.doors.length>1?' дверцы секции':' дверь')
    }
}
let frame
function animate(now) {
    let moving=false
    for(const item of view.motion.values()) {
        const progress=Math.min(1,Math.max(0,(now-item.time)/420))
        item.value=item.start+(item.target-item.start)*progress*progress*(3-2*progress)
        moving ||= progress<1
    }
    draw()
    frame=moving?requestAnimationFrame(animate):null
}
function slideTo(offsets,drawerKey=null) {
    view.facades='all'
    pressed('facades','all')
    const now=performance.now()
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:420
    function schedule(key,target,time) {
        const value=view.motion.get(key)?.value??0
        view.motion.set(key,{start:value,value,target,time:duration?time:now-420})
        return value===target?time:time+duration
    }
    let start=now,end=now
    for(const f of model.faces) {
        if(f.motionKey!==drawerKey) start=Math.max(start,schedule(f.motionKey,0,now))
    }
    for(const d of model.sliding.doors) end=Math.max(end,schedule(d.key,offsets[d.index],start))
    if(drawerKey) schedule(drawerKey,1,end)
    updateMotionControls()
    if(!frame) frame=requestAnimationFrame(animate)
}
function previewLight(fixture,target) {
    view.mode='3d'
    pressed('view','3d')
    if(fixture.drawer) {
        view.pitch=Math.max(.4,view.pitch)
        if(!project.corner) view.yaw=.22
        if(sliding && target.unit.access?.blocked) {
            byId('light-error').textContent='Створки перекрывают этот ящик. Проверьте доступ во вкладке «Двери».'
            return
        }
        movePart(fixture.drawer,true)
    } else if(sliding) {
        const bay=model.bays[target?.unit.start??target?.index??0]
        slideTo(bay.access.offsets)
    } else {
        const doors=target?.unit.doors??model.units.flatMap(u=>u.doors)
        for(const leaf of doors) movePart(leaf.key,true)
    }
}
function revealSection() {
    const moved=model.sliding.doors.some(d=>view.motion.get(d.key)?.target)
    slideTo(moved?model.sliding.doors.map(()=>0):model.bays[selected].access.offsets)
}
if(sliding) byId('access-bay').onchange=e=>{
    selected=Number(e.target.value)
    refresh()
    slideTo(model.bays[selected].access.offsets)
}
function movePart(key,open=!isOpen(key)) {
    if(key==='corner'||key==='corner-right') return openCorner(open,key)
    view.motion.delete('corner')
    view.motion.delete('corner-right')
    if(sliding) {
        if(byId('save').disabled) return
        const offsets=model.sliding.doors.map(d=>view.motion.get(d.key)?.value??0)
        if(key.startsWith('slide')) {
            const i=Number(key.slice(5))
            const [lo,hi]=travelRange(model.sliding,i,offsets)
            const home=Math.max(lo,Math.min(hi,0))
            offsets[i]=Math.abs(offsets[i]-home)>1?home:hi-offsets[i]>offsets[i]-lo?hi:lo
            slideTo(offsets)
            return
        }
        const index=Number(key.slice(3).split('-')[0])
        const bay=model.bays[index]
        if(!bay || bay.access.blocked) return
        selected=index
        view.mode='3d'
        pressed('view','3d')
        refresh()
        slideTo(bay.access.offsets,open?key:null)
        return
    }
    view.mode='3d'
    pressed('view','3d')
    const door=key.startsWith('door')
    const index=Number(key.slice(door?4:3).split('-')[0])
    const bay=model.units[index]
    const drawer=door?null:bay.drawers[Number(key.split('-')[1])]
    if(door || (drawer.inner && open)){
        view.facades='all'
        pressed('facades','all')
    }
    const now=performance.now()
    const schedule=(part,target,time=now)=>{
        const value=view.motion.get(part)?.value||0
        view.motion.set(part,{start:value,value,target,time})
        return value===target ? now : time+420
    }
    let start=now
    if(drawer?.inner && open) for(const key of drawer.doorKeys) start=Math.max(start,schedule(key,1))
    if(door && !open) {
        bay.drawers.forEach((r,j)=>{
            if(r.doorKeys?.includes(key)) start=Math.max(start,schedule('box'+index+'-'+j,0))
        })
    }
    schedule(key,open?1:0,start)
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) {
        for(const item of view.motion.values()) item.time=now-420
    }
    updateMotionControls()
    if(!frame) frame=requestAnimationFrame(animate)
}
byId('swing').onclick=()=>{
    if(sliding) return revealSection()
    const open=!allOpen()
    model.units.flatMap(b=>b.doors).forEach(d=>movePart(d.key,open))
}
byId('one-door').onclick=() => {
    if(sliding) return revealSection()
    const bay=model.bays[selected]
    const open=!allOpen([bay])
    bay.doors.forEach(d=>movePart(d.key,open))
}
byId('one-drawer').onclick=()=>movePart(drawerKey())
let drag
function gapAt(e) {
    if(view.mode!=='front'||byId('save').disabled) return
    return view.gapHits.find(hit=>Math.abs(e.offsetX-hit.x)<=hit.width/2 && Math.abs(e.offsetY-hit.y)<=10)
}
function shelfAt(e) {
    if(view.mode!=='front'||byId('save').disabled) return
    return view.shelfHits.filter(hit=>e.offsetX>=hit.left && e.offsetX<=hit.right && Math.abs(e.offsetY-hit.y)<=11)
        .sort((a,b)=>Math.abs(e.offsetY-a.y)-Math.abs(e.offsetY-b.y))[0]
}
function blockAt(e) {
    if(view.mode!=='front'||byId('save').disabled) return
    return view.blockHits.find(hit=>e.offsetX>=hit.left && e.offsetX<=hit.right && e.offsetY>=hit.top && e.offsetY<=hit.bottom)
}
function selectBlock(bay,id) {
    selected=bay
    blockSelection.set(section(),id)
    view.activeShelf=null
    if(byId('shape').hidden) {
        pressed('tabs','shape')
        selectTab('shape')
    }
    refresh()
    const container=document.querySelector('.settings')
    const panel=byId('drawer-location')
    const delta=panel.getBoundingClientRect().bottom-container.getBoundingClientRect().bottom
    if(delta>0 || panel.getBoundingClientRect().top<container.getBoundingClientRect().top) container.scrollTop+=delta+8
}
function hitAt(e) {
    return view.hits.findLast(({polygon})=>{
        const path=new Path2D()
        for(const [x,y] of polygon) path.lineTo(x,y)
        return canvas.getContext('2d').isPointInPath(path,e.offsetX*canvas.width/canvas.clientWidth,e.offsetY*canvas.height/canvas.clientHeight)
    })
}
canvas.onpointerdown=e=>{
    if(!e.isPrimary) return
    const gap=gapAt(e)
    if(gap) {
        e.preventDefault()
        if(gap.side) {
            selectBlock(selected,gap.id)
            const field=byId('gap-'+gap.side)
            field.focus()
            field.select()
            return
        }
        const input=shelfGrid.querySelectorAll('.shelf-gap')[gap.index]
        openShelfPanel()
        input.focus()
        input.select()
        return
    }
    canvas.setPointerCapture(e.pointerId)
    if(sliding && view.mode==='front' && view.facades==='all' && !byId('save').disabled) {
        const hit=hitAt(e)
        if(hit?.key.startsWith('slide')) {
            const offsets=model.sliding.doors.map(d=>view.motion.get(d.key)?.value??0)
            const range=travelRange(model.sliding,hit.index,offsets)
            drag={slide:hit,offsets,range,x:e.clientX}
            return
        }
    }
    const block=blockAt(e)
    if(block) {
        selectBlock(block.bay,block.id)
        const group=activeGroup()
        drag={block,y:e.clientY,base:group.base,movement:blockMovement(model.bays[selected],group,model.h,model.t)}
        canvas.classList.add('dragging')
        return
    }
    const shelf=shelfAt(e)
    drag={x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,shelf}
    if(shelf?.end) {
        const end=model.ends[shelf.end],i=shelf.index
        drag.height=end.levels[i]
        drag.ranges=[[drag.height-end.gaps[i]+20,drag.height+end.gaps[i+1]-20]]
        canvas.classList.add('dragging')
        if(byId('shape').hidden) {
            pressed('tabs','shape')
            selectTab('shape')
        }
        byId('ends').open=true
        byId('end-side').querySelector('[data-value="'+shelf.end+'"]').click()
        byId('end-levels').children[i].scrollIntoView({block:'nearest'})
        return
    }
    if(shelf) {
        selected=shelf.bay
        view.activeShelf=shelf.index
        const bay=model.bays[selected]
        drag.height=bay.heights[shelf.index]
        drag.ranges=shelfRanges(bay,model.h,model.t,shelf.index)
        canvas.classList.add('dragging')
        openShelfPanel()
        refresh()
        revealShelves()
    }
}
function rotate(yaw,pitch) {
    const limit=assembly?Math.PI/4-.12:1.22
    view.yaw=Math.max(-limit,Math.min(limit,yaw))
    view.pitch=Math.max(0,Math.min(.7,pitch))
    draw()
}
canvas.onpointermove=e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId)) {
        canvas.style.cursor=gapAt(e)?'pointer':blockAt(e)||shelfAt(e)?'ns-resize':''
        return
    }
    if(drag.slide) {
        const delta=e.clientX-drag.x
        if(!drag.moved && Math.abs(delta)<4) return
        drag.moved=true
        const [lo,hi]=drag.range
        view.motion.clear()
        for(const d of model.sliding.doors) {
            const start=drag.offsets[d.index]
            const value=d.index===drag.slide.index?Math.max(lo,Math.min(hi,Math.round(start+delta/drag.slide.scale))):start
            view.motion.set(d.key,{start:value,value,target:value,time:0})
        }
        updateMotionControls()
        draw()
        return
    }
    if(drag.block) {
        const target=Math.round(drag.base+(drag.y-e.clientY)/drag.block.scale)
        setBlockBase(drag.movement.clamp(target))
        return
    }
    if(drag.shelf) {
        const target=Math.round(drag.height+(drag.y-e.clientY)/drag.shelf.scale)
        const values=drag.ranges.map(([lo,hi])=>Math.min(hi,Math.max(lo,target)))
        const next=values.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target))[0]
        const {end,index}=drag.shelf
        if(end) {
            const levels=model.ends[end].levels
            if(next!==levels[index]) {
                config.ends[end].levels=levels.with(index,next)
                refresh()
            }
        } else if(next!==model.bays[selected].heights[index]) setShelfHeight(index,next)
        return
    }
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5) drag.moved=true
    if(drag.moved && view.mode==='3d') rotate(drag.yaw+(drag.x-e.clientX)/180,drag.pitch+(e.clientY-drag.y)/250)
}
canvas.onpointerup=e=>{
    if(!drag || drag.moved || drag.shelf || drag.block) return
    const hit=hitAt(e)
    if(hit?.side && hit.side!==view.wing) {
        if(byId('save').disabled) return
        switchWing(hit.side)
    }
    if(hit) movePart(hit.key)
}
canvas.onlostpointercapture=()=>{
    drag=null
    canvas.classList.remove('dragging')
}
canvas.onkeydown=e=>{
    if(view.mode!=='3d'||!e.key.startsWith('Arrow')) return
    e.preventDefault()
    rotate(view.yaw+({ArrowLeft:-.1,ArrowRight:.1}[e.key]||0),view.pitch+({ArrowUp:.1,ArrowDown:-.1}[e.key]||0))
}

function report(type) {
    const details=type==='details'
    byId('report-title').textContent=details?'Деталировка шкафа':'Предварительная смета'
    byId('subtitle').textContent=byId('project-name').textContent+' · '+[model.totalWidth,model.h,model.d].join(' × ')+' мм · ЛДСП '+model.t+' мм'
    byId('markup-label').hidden=details
    const dimensions=m=>[m.totalWidth,m.h,m.d].join(' × ')+' мм · ЛДСП '+m.t+' мм'
    let content
    if(assembly) {
        const {leftWall,rightWall,leftGap,rightGap,cost,total}=assembly
        byId('subtitle').textContent=byId('project-name').textContent+' · 90° · По стенам '+leftWall+' × '+rightWall+' мм'
        content=assembly.module?moduleReport(assembly.module,project,catalog,details,rubles,num):'<p class="note">Отступы слева и справа '+leftGap+' / '+rightGap+' мм. Глухой угол. Левая планка перекрывает торец правой при наличии обеих.</p>'
        for(const side of ['left','right']) {
            const wing=assembly[side]
            content+='<h3>'+wingNames[side]+' · '+dimensions(wing.model)+'</h3>'+wingReport(details,wing.model,wing.config,wing.quote)
        }
        if(!details) content+='<div class="pair">Весь шкаф <b>'+rubles(cost)+'</b></div><div class="pair">Итого с наценкой '+project.markup+'% <b>'+rubles(total)+'</b></div>'
    } else content=wingReport(details,model,config,quote)
    byId('report-body').innerHTML=content+'<p class="note">'+byId('warning').textContent+'</p>'
    if(!byId('report').open) byId('report').showModal()
}
function wingReport(details,model,config,quote) {
    const materials={body:catalog.boards[config.body].name,front:catalog.boards[config.front].name,back:'ХДФ 3 мм'}
    const rods=model.bays.map((b,i)=>'Секция '+(i+1)+' · проём '+b.width+' мм'+
        (b.rodY?' · штанга '+b.rodLength+' мм, ось от пола '+(model.h-b.rodY)+' мм':'')+
        (b.doorSplits.length?' · стыки от пола '+[...b.doorSplits].sort((a,b)=>b-a).join(' / ')+' мм':'')+
        (b.doors.length?' · высоты дверей сверху вниз, в паре слева направо '+b.doors.map(d=>d.height).join(' / ')+' мм':'')+
        (b.drawers.length?' · ящиков '+b.drawers.length+
        b.blocks.map(g=>'<br>Блок '+(g.id+1)+(g.inner?' за дверью':' снаружи')+' · направляющие '+b.drawers[g.first].length+' мм · высоты фасадов сверху вниз '+g.fronts.join(' / ')+' мм'+
        ' · низ блока от пола '+g.base+' мм'+
        (g.raised?' · проёмы над и под блоком '+g.above+' / '+g.below+' мм':'')).join(''):''))
    for(const g of model.shared) rods.push((g.upper?'Антресоль секций ':'Общий низ секций ')+(g.start+1)+'–'+(g.last+1)+' · '+(g.doors.length?'дверей '+g.doors.length+' · ширина слева направо '+g.doors.map(d=>d.doorWidth).join(' / ')+' мм':sharedNames[g.type])+
        ' · проём '+g.width+' × '+g.clear+' мм · стык от пола '+g.level+' мм'+
        (g.positions.length?' · верх полок от пола '+g.positions.map(y=>model.h-y).join(' / ')+' мм':'')+
        (g.drawers.length?' · ящиков '+g.count+' · направляющие '+g.drawers[0].length+' мм':''))
    const shelfList=model.bays.flatMap((b,i)=>{
        const positions=[...b.positions,...b.dividers.map(d=>d.top)].sort((a,b)=>a-b)
        if(!positions.length) return []
        const heights=positions.map(y=>(model.h-y)+(b.dividers.some(d=>d.top===y)?' (стык)':''))
        const gaps=positions.map((y,j)=>y-Math.max(j?positions[j-1]+model.t:b.ceiling,...b.blocks.filter(g=>g.bottom<=y).map(g=>g.bottom)))
        const start=positions.at(-1)+model.t
        gaps.push(Math.min(b.floor,...b.blocks.filter(g=>g.top>=start).map(g=>g.top))-start)
        return [[i+1,heights.join(' / '),gaps.join(' / ')]]
    })
    const mirrors=mirrorTargets(model).flatMap(({mirror:m},i)=>m?.fits?[[i+1,m.width+' × '+m.height,m.left,m.top]]:[])
    const glass=mirrors.length?'<h3>Накладные зеркала 4 мм</h3>'+
        table(['Дверь','Ш × В, мм','Слева, мм','Сверху, мм'],mirrors)+
        '<p class="note">Сначала двери секций слева направо и сверху вниз, затем двери общего низа и антресолей. Отступы от краёв фасада при виде спереди.</p>':''
    const levels=shelfList.length?
        '<h3>Расположение полок</h3>'+table(['Секция','Верх от пола, мм','Проёмы, мм'],shelfList)+
        '<p class="note">Значения идут сверху вниз. Проёмы измерены между плитами без учёта штанги.</p>':''
    const fronts=table(['Фасад','Ш × В, мм','Декор','Открывание','Ручка · центр от левого края / сверху, мм'],model.faces.map(f=>{
        const p=f.layout
        const handle=p.visible?pullNames[p.kind]+' '+p.length+' мм · '+catalog.handles[p.finish].name.split(' · ').at(-1)+
            (p.kind==='knob'?'':p.vertical?' · верт.':' · гор.')+' · '+p.x+' / '+p.y:pullNames[p.kind]
        const hinges=f.mount?mountLabel(f):f.hingeOffsets?.length?'Оси петель от верха, мм — '+f.hingeOffsets.join(' / '):''
        return [f.label,(f.frontWidth??f.doorWidth)+' × '+f.height,catalog.boards[f.decor].name,openingNames[p.opening]+(hinges?' · '+hinges:''),handle]
    }))
    const result=details?
        table(['Деталь','Материал','Размер, мм','Кол-во','Кромка / шт.'],model.parts.map(p=>[p.name,p.decor?catalog.boards[p.decor].name:materials[p.material],p.length+' × '+p.width,p.count,p.edge?p.edge+' мм':'—']))+
        '<p class="note">'+rods.join('<br>')+'</p><p class="note">'+(model.plinth?'Цоколь '+model.plinth+' мм, утопление '+model.inset+' мм.':'Без цоколя.')+
        (model.bounds.back?' Накладная задняя стенка.':' Без задней стенки.')+' У внутренних полок зазоры по 1 мм с боков, отступ спереди 20 мм. Кромка по передней стороне корпуса.'+
        (model.faces.length?((config.builtIn&&!model.sliding?'':' Зазоры фасадов 2 мм.')+' Кромка по периметру фасадов.'):'')+(model.hardware.slides?' Кромка по верхним торцам стенок ящиков. Боковой зазор направляющих 13 мм. Дно ящиков из ХДФ накладное.':'')+'</p><p class="note">Эскизные габариты готовых деталей. Перед распилом проверьте конструкцию и вычтите толщину кромки по своей технологии.</p>':
        table(['Позиция','Количество','Цена','Сумма'],quote.lines.map(r=>[r.name,num(r.quantity)+' '+r.unit,rubles(r.price),rubles(r.sum)]))+
        '<div class="pair">Материалы и фурнитура <b>'+rubles(quote.cost)+'</b></div>'+(assembly?'':'<div class="pair">С наценкой '+config.markup+'% <b>'+rubles(quote.total)+'</b></div>')+'<p class="note">Тестовые цены по площади деталей без отходов, работы, доставки и монтажа. Для ЛДСП 18 мм добавлено 12% к цене 16 мм.</p>'
    const hardware=model.faces.length?'<h3>Фасады и ручки</h3>'+fronts+'<p class="note">Указан центр ручки. Разметку отверстий уточните по чертежу производителя.</p>':''
    const installation=config.builtIn?builtInReport(model):''
    if(!details) return installation+result+(model.sliding?'<p class="note">Вставки рассчитаны по видимой площади. Для ЛДСП 10 мм взята цена декора 16 мм. Цены профилей указаны за погонный метр, треков — за метр комплекта из двух направляющих.</p>':'')
    return installation+result+endsReport(model,config)+(model.sliding?slidingReport(model,config,catalog):'')+hardware+glass+levels+lightReport(model)
}
bindProject(window.wardrobeData,project,()=>dirty,()=>{saved=JSON.stringify(project);dirty=false},report)
setupLayout()
pressed('facades',view.facades)
refresh()
