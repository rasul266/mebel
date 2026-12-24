import {roomFurniture,portals,taps,collections,arrangements,profiles as mills,finishes as applianceColors} from './kitchen-details.js'
import {bindProject,table} from './project.js'
import {walls,types,groups,layouts,group,project,unit,isPoint,place,layout,snap,length,clamp,gaps,check,customTypes,zones,sections,neighbor,swap,ovenLayout,ductWidth,ductDepth,ductHeight,hoodTilt,sinkSize,hobSize,fixture,rackHeight,fridgeSplit,splitPantry} from './kitchen-model.js'
import {fittingPanel,previewFit} from './kitchen-fitting.js'
import {build} from './kitchen-build.js'
import {paint} from './kitchen-view.js'
import {checkTravel,checkPairs,contactAt} from './kitchen-collisions.js'
import {animateFronts} from './kitchen-motion.js'
import {eligible,defaultCornice,profiles} from './kitchen-cornice.js'
import {assignFacade,faces,patterns,glassColors} from './kitchen-facades.js'

const $=id=>document.getElementById(id)
const data=window.kitchenData,catalog=data.catalog,p=data.settings??project()
p.prices??=[]
p.cornice??=defaultCornice()
const handles={none:'Без ручки',push:'Нажатием',...catalog.handles}
const inheritHandle={auto:'По умолчанию',...handles}
const tiers={lower:'Низ',upper:'Верх',tall:'Пеналы',loft:'Антресоли'}
const view={wall:0,mode:p.units.length?'3d':'plan',dim:true,inside:false,layer:'all',selected:-1}
const canvas=$('scene'),panel=$('panel')
const motion=animateFronts(view,draw)
let faceIndex=0,designing=false
const activeFronts=()=>view.focus?model.fronts[view.selected]:model.fronts.flatMap((leaves,i)=>view.mode==='front'&&p.units[i].wall!==view.wall?[]:leaves)
const past=[],future=[]
const snapshot=()=>JSON.stringify(p)
let saved=snapshot(),model,issues,tab='room',category=0,target='lower',drag,reportMode
const current=()=>p.units[view.selected]
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const num=n=>Number(n.toFixed(3)).toLocaleString('ru-RU')
const name=u=>types[u.type][0]
const list=(items,render)=>Object.entries(items).map(([key,value])=>render(key,value)).join('')
const pressed=on=>'aria-pressed="'+on+'"'
const label=(label,content)=>`<label>${label}${content}</label>`
const field=(key,title,min,max,obj=p)=>label(title,`<input type="number" data-key="${key}" data-scope="${obj===p?'project':'unit'}" min="${min}" max="${max}" value="${obj[key]??({recess:75,brightness:100,warmth:50,gloss:35,railHeight:18,ledPower:100,tileSize:145,tileFill:64,tileContrast:68,grout:3,sunPower:90,sunAngle:35,sunElevation:24,sunSoftness:24})[key]}" required>`)
const combo=(id,items,val)=>`<select id="${id}">${list(items,(k,v)=>`<option value="${k}" ${String(val)===k?'selected':''}>${v.name??v}</option>`)}</select>`
const toggle=(key,title,obj=p)=>`<label class="tick"><input type="checkbox" data-key="${key}" data-scope="${obj===p?'project':'unit'}" ${obj[key]?'checked':''}>${title}</label>`
const note=s=>`<p class="note">${s}</p>`
const grid=(...fields)=>`<div class="k-grid k-${fields.length}">${fields.join('')}</div>`
const btn=(action,title,cls='outline')=>`<button class="${cls}" data-action="${action}">${title}</button>`

function roomCamera() {
    const straight=p.units.length>0&&p.units.every(u=>u.wall===0||group(u)===4)
    return straight?{yaw:-.303,pitch:-.008,straight:true}:{yaw:-.813,pitch:.089,straight:false}
}
function reset() {
    Object.assign(view,{yaw:-.49,pitch:.35,dx:0,dy:0,zoom:1})
    if(view.mode==='room') Object.assign(view,roomCamera())
}
function recallScene() {
    view.motion.clear()
    if(p.camera) view.mode='room'
    reset()
    if(p.camera) {
        const {yaw,pitch,zoom,dx,dy}=p.camera
        Object.assign(view,{yaw:yaw/1000,pitch:pitch/1000,zoom:zoom/1000,
            dx:dx*canvas.clientWidth/1000,dy:dy*canvas.clientHeight/1000})
    }
    for(const [i,u] of p.units.entries())
        for(const n of u.startOpen??[]) view.motion.set(i+':'+n,{value:1,target:1})
    view.inside=view.focus=false
}
function rememberScene() {
    edit(()=>{
        const mm=n=>Math.round(n*1000)
        p.camera={yaw:mm(view.yaw%(2*Math.PI)),pitch:mm(view.pitch),zoom:mm(view.zoom),
            dx:clamp(mm(view.dx/Math.max(1,canvas.clientWidth)),-10000,10000),
            dy:clamp(mm(view.dy/Math.max(1,canvas.clientHeight)),-10000,10000)}
        for(const [i,u] of p.units.entries()) {
            const open=model.fronts[i].flatMap((leaf,n)=>motion.opened(leaf)?[n]:[])
            if(open.length) u.startOpen=open
            else delete u.startOpen
        }
    })
}
function draw() {paint(canvas,p,model,catalog,view)}
function refresh() {
    if(!current()||view.mode!=='3d') view.focus=false
    model=build(p,catalog)
    issues=[...check(p),...model.cornice.issues,...model.facadeIssues]
    view.conflicts=new Set(issues.flatMap(q=>[q.i,q.other]))
    $('total').textContent=money(model.total)
    const hits=pairReport?.hits??[]
    for(const hit of hits) for(const q of hit.pair) view.conflicts.add(q.i)
    $('status').textContent=hits.length?'Помехи · '+hits.length:issues.length?'Проверить · '+issues.length:'Без замечаний ✓'
    $('status').classList.toggle('warn',!!(issues.length||hits.length))
    $('undo').disabled=!past.length
    $('redo').disabled=!future.length
    $('hint').textContent=!p.units.length?'Выберите стену и добавьте первый модуль':view.mode==='plan'?'Тяните модули · Shift отключает привязку':view.inside?'Фасады скрыты':view.mode==='front'?'Нажмите на фасад для открытия':'Клик по фасаду · Тяните для вращения'
    const leaves=activeFronts()
    $('swing').hidden=view.mode==='plan'||view.inside||!leaves.length
    $('swing').textContent=leaves.every(motion.opened)?'Закрыть все':'Открыть все'
    $('focus-unit').hidden=!current()||view.mode!=='3d'
    $('focus-unit').textContent=view.focus?'Вся кухня':'Крупно'
    $('focus-unit').setAttribute('aria-pressed',!!view.focus)
    $('layers').hidden=view.mode!=='plan'
    $('inside').disabled=view.mode==='plan'
    $('inside').setAttribute('aria-pressed',view.inside)
    $('dimensions').disabled=view.mode==='room'
    $('dimensions').setAttribute('aria-pressed',view.dim)
    for(const k of ['mode','layer','tab']) for(const el of document.querySelectorAll(`[data-${k}]`))
        el.setAttribute('aria-pressed',el.dataset[k]===(k==='tab'?tab:view[k]))
    const row=(wall,upper)=>p.units.map((u,i)=>({u,i})).filter(({u})=>u.wall===wall&&group(u)<4&&(group(u)===1||group(u)===3&&u.y>=1200)===upper).sort((a,b)=>a.u.x-b.u.x)
    $('runs').innerHTML=`<div class="k-walls">${walls.map((letter,i)=>`<button data-wall="${i}" ${pressed(i===view.wall)}>${letter} <small>${length(p,i)}</small></button>`).join('')}</div>`+
        [true,false].map(upper=>`<div class="k-run"><small>${upper?'Верх':'Низ'}</small>${row(view.wall,upper).map(({u,i})=>`<button data-select="${i}" class="${view.conflicts.has(i)?'bad':''}" ${pressed(i===view.selected)}>${name(u)} <b>${u.w}</b></button>`).join('')}<button data-add="${upper?'upper':'base'}">＋</button></div>`).join('')
    draw()
    $('pair-back').hidden=!view.inspection
    if(view.inspection) {
        $('hint').textContent='Вращайте сцену · Колесо для масштаба'
        $('swing').hidden=true
        $('inside').disabled=$('dimensions').disabled=true
    }
    if(view.mode==='room'&&!view.pick) $('hint').textContent='WebGL 2 недоступен · показан вид 3D'
}
function render(scroll=false) {
    refresh()
    const pos=panel.scrollTop
    panel.innerHTML=({room:roomPanel,units:unitPanel,finish:finishPanel,cornice:cornicePanel,check:checkPanel})[tab]()
    const fit=$('wall-fit')
    if(fit) previewFit(p,view.wall,fit)
    panel.scrollTop=scroll?0:pos
    showMetrics()
}
function remember(before) {
    if(snapshot()===before) return
    past.push(before)
    if(past.length>80) past.shift()
    future.length=0
}
function edit(fn,scroll=false) {
    endInspection()
    pairReport=null
    const before=snapshot()
    const units=[...p.units]
    fn()
    if(units.some((u,i)=>u!==p.units[i])) view.motion.clear()
    remember(before)
    render(scroll)
}
function replaceProject(next) {
    for(const key of Object.keys(p)) delete p[key]
    Object.assign(p,next)
    p.cornice??=defaultCornice()
    view.selected=-1
}
function restore(from,to) {
    if(!from.length) return
    endInspection()
    pairReport=null
    to.push(snapshot())
    view.motion.clear()
    const oldCamera=JSON.stringify(p.camera)
    replaceProject(JSON.parse(from.pop()))
    if(oldCamera!==JSON.stringify(p.camera)) recallScene()
    render(true)
}
function select(i) {
    if(view.selected!==i) faceIndex=0
    view.selected=i
    const u=current()
    if(u) {
        view.wall=u.wall
        if(roomFurniture(u)) view.hideFurniture=false
        category=group(u)
        if(view.layer!=='all'&&category<2) view.layer=category?'upper':'lower'
        if(tab!=='cornice'||!eligible(u)) tab='units'
    }
}
function add(type,copy=false) {
    if(p.units.length>=120) return alert('Максимум 120 объектов в проекте.')
    edit(()=>{
        const u=copy?structuredClone(current()):unit(type,view.wall)
        if(!copy&&type==='pendant') u.y=p.height-u.h
        if(!copy&&type==='curtain') u.h=p.height-u.y-40
        if(!copy&&type==='pillar') u.h=p.height
        if(!copy&&type==='filler') u.z=564
        if(isPoint(u)) u.x=Math.round(length(p,u.wall)/2-u.w/2)
        else place(p,u)
        p.units.push(u)
        tab='units'
        select(p.units.length-1)
    },true)
}

const plans={line:'M8 8H54',left:'M8 32V8H54',right:'M8 8H54V32',u:'M8 32V8H54V32',parallel:'M8 8H54M8 32H54',island:'M8 8H54M21 27H41',bar:'M8 8H54M8 27H36',empty:'M31 12V28M23 20H39'}
function roomPanel() {
    return `<h2>Помещение <small>мм</small></h2>${grid(field('width','Ширина',1200,20000),field('depth','Глубина',1200,20000),field('height','Высота',1800,6000))}
    ${view.mode==='room'&&p.units.some(roomFurniture)?`<div class="k-actions">${btn('furniture',view.hideFurniture?'Вернуть обстановку':'Скрыть обстановку')}</div>`:''}
    ${p.units.length?fittingPanel(p,view.wall):`<div class="k-zone"><strong>Стена ${walls[view.wall]}</strong>
        ${note('Задайте размеры комнаты и выберите стену под планом.')}
        <div class="k-actions">${btn('firstUnit','＋ Добавить первый модуль','button')}</div></div>`}
    <div class="k-zone"><strong>Вид при открытии проекта</strong>
        ${note(p.camera?'Ракурс и открытые фасады запомнены. Чтобы сохранить их в проекте, нажмите «Сохранить».':'Поверните кухню в «Интерьере» и откройте нужные дверцы.')}
        <div class="k-actions">${view.mode==='room'&&!view.inside?btn('rememberScene',p.camera?'Обновить вид':'Запомнить вид'):'<button class="outline" data-mode="room">В интерьер</button>'}
        ${p.camera||p.units.some(u=>u.startOpen)?btn('recallScene','Показать')+btn('clearScene','Сбросить','link'):''}</div>
    </div>
    <hr><h2>Собрать по размерам</h2>
    <div class="k-plans">${list(layouts,(k,v)=>`<button data-plan="${k}"><svg viewBox="0 0 62 40"><rect x="1" y="1" width="60" height="38" rx="3"/><path d="${plans[k]}"/></svg>${v}</button>`)}</div>
    ${note('Схема заменит мебель. Окна, двери и коммуникации останутся. Отменить можно кнопкой ↶.')}
    <hr><h2>Стена ${walls[view.wall]} <small>${length(p,view.wall)} мм</small></h2>
    ${library(4)}${note('Выберите стену под чертежом. На плане можно перетаскивать любой объект.')}
    ${objectList(true)}`
}
function library(index) {
    return `<div class="k-lib">${list(types,(type,[title,g,w])=>g===index?`<button data-add="${type}"><span>＋ ${title}</span><small>${w}</small></button>`:'')}</div>`
}
function objectList(roomOnly=false) {
    return `<div class="k-list">${p.units.map((u,i)=>roomOnly&&group(u)!==4?'':`<button data-select="${i}" ${pressed(i===view.selected)}>${i+1} · ${name(u)} <small>${walls[u.wall]} · ${u.w} × ${u.h}</small></button>`).join('')}</div>`
}
function unitPanel() {
    const u=current()
    return (u?unitFields(u):'')+`<div class="k-title"><h2>Добавить на стену ${walls[view.wall]}</h2></div>
        <div class="k-categories">${groups.map((g,i)=>`<button data-group="${i}" ${pressed(i===category)}>${g}</button>`).join('')}</div>
        ${library(category)}${note('Модуль займёт первое свободное место. Для острова задайте отступ от стены или перетащите модуль на плане.')}
        <hr><h2>Все объекты <small>${p.units.length} / 120</small></h2>${objectList()}`
}
function zoneFields(u) {
    if(!customTypes.includes(u.type)) return ''
    if(!u.zones) return `<div class="k-actions">${btn('split','Разделить на секции')}</div>`
    const items=zones(u)
    return `<div class="k-zone"><strong>Секции снизу вверх</strong>
        ${items.map(({height,type,finish,shelves},i)=>`<div data-zone="${i}">
            ${grid(label('№ '+(i+1),combo('section-'+i,sections,type)),i===items.length-1?label('Остаток, мм',`<input value="${height}" disabled>`):label('Высота, мм',`<input type="number" min="80" max="6000" value="${height}" required data-zone-field="h">`))}
            ${grid(type==='open'?'':label('Фасад',combo('surface-'+i,{auto:'Как у модуля',...catalog.boards},finish)),type==='drawer'?'':label('Полок',`<input type="number" min="0" max="8" value="${shelves}" required data-zone-field="shelves">`))}
            ${items.length>2?`<button data-remove="${i}" class="danger">Убрать секцию</button>`:''}
        </div>`).join('')}
        <div class="k-actions">${items.length<10?btn('split','Разделить верх'):''}${btn('join','Один корпус','link')}</div>
    </div>`
}
function editableFronts(index=view.selected) {
    return model.fronts[index]?.filter(leaf=>leaf.style)??[]
}
function facadePanel() {
    const leaves=editableFronts()
    if(!leaves.length) return ''
    if(!leaves[faceIndex]) faceIndex=0
    const leaf=leaves[faceIndex],style=leaf.style
    const description=faces[style.kind]+' · '+patterns[style.pattern]
    if(!designing) return `<button class="k-design" data-action="design"><b>Фасады и узоры</b><span>${description} ↗</span></button>`
    const input=(key,title,min,max,fallback)=>label(title,`<input type="number" min="${min}" max="${max}" required data-design="${key}" value="${style[key]??fallback}">`)
    const pull=leaf.pull,glass=style.kind!=='solid'
    const step=['lines','fluted','grid','diamond'].includes(style.pattern)
    return `<div class="k-zone k-facades">
        <div class="k-title"><strong>Фасады и узоры</strong>${btn('design','Свернуть','link')}</div>
        <div class="k-actions">${leaves.map((l,i)=>`<button class="outline" data-face="${i}" ${pressed(i===faceIndex)}>№ ${l.number}</button>`).join('')}</div>
        ${note(`${num(leaf.width)} × ${num(leaf.height)} мм · ${leaves.length>1?'Слева направо, снизу вверх':'Фасад модуля'}`)}
        ${label('Тип фасада',combo('face-kind',faces,style.kind))}
        ${label('Ручка фасада',combo('face-handle',inheritHandle,style.handle??'auto'))}
        ${pull?`<div class="k-pull">
            ${grid(input('pullAngle','Угол, °',0,180,0),input('pullLength','Длина, мм',20,3000,Math.round(pull.length)),input('pullDepth','Вылет, мм',15,120,30))}
            ${grid(input('pullX','Центр слева',0,6000,Math.round(pull.x)),input('pullY','Центр снизу',0,6000,Math.round(pull.y)))}
            <div class="k-actions">${btn('horizontal','Горизонтально')}${btn('vertical','Вертикально')}${btn('autoPull','Авто','link')}</div>
            ${note('Центр в мм от краёв фасада. Угол от горизонтали. В смете используется базовая цена скобы 160 мм.')}
        </div>`:''}
        ${leaf.kind==='slide'?'':grid(leaf.kind==='swing'?label('Петли створки',combo('face-hinge',{auto:'Как у модуля',left:'Слева',right:'Справа'},style.hinge??'auto')):'',
            label('Свой угол, °',`<input type="number" min="15" max="110" data-design="angle" required value="${leaf.angle}">`))}
        ${style.angle||style.hinge&&style.hinge!=='auto'?btn('resetMotion','Вернуть открывание модуля','link'):''}
        ${label(style.kind==='solid'?'Материал':'Материал рамки',combo('face-finish',{auto:'Как у модуля или секции',...catalog.boards},style.finish))}
        <div class="k-patterns">${list(patterns,(id,title)=>`<button data-pattern="${id}" ${pressed(style.pattern===id)}><svg viewBox="0 0 34 44"><rect x="1" y="1" width="32" height="42" rx="2"/><path d="${({
            none:'',frame:'M6 6H28V38H6Z',double:'M5 5H29V39H5ZM9 9H25V35H9Z',fluted:'M8 5V39M14 5V39M20 5V39M26 5V39',
            lines:'M5 9H29M5 18H29M5 27H29M5 36H29',grid:'M12 5V39M22 5V39M5 16H29M5 28H29',diamond:'M17 4L30 22L17 40L4 22ZM4 5L30 39M30 5L4 39',arch:'M6 38V16A11 11 0 0 1 28 16V38Z'
        })[id]}"/></svg>${title}</button>`)}</div>
        ${grid(style.kind!=='solid'||style.pattern!=='none'?input('frame',style.kind==='solid'?'Отступ, мм':'Рамка, мм',10,200):'',step&&!(glass&&style.pattern==='grid'&&style.bars)?input('pitch','Шаг, мм',15,600):'')}
        ${!glass&&['frame','double'].includes(style.pattern)?`
            ${label('Профиль фрезеровки',combo('face-profile',mills,style.profile??'flat'))}
            ${style.profile&&style.profile!=='flat'?grid(input('millWidth','Ширина, мм',4,100,24),input('millDepth','Глубина, мм',1,14,7)):''}`:''}
        ${glass&&style.kind!=='mirror'?input('opacity','Плотность тонировки, %',5,100,Math.round(parseInt(glassColors[style.kind].slice(-2),16)/2.55)):''}
        ${glass&&style.pattern==='grid'?`<label class="tick"><input type="checkbox" data-design="bars" ${style.bars?'checked':''}>Объёмная раскладка</label>
            ${style.bars?grid(input('columns','Колонки',1,10,2),input('rows','Ряды',1,16,3),input('barWidth','Планка, мм',4,60,16)):''}`:''}
        ${model.facadeIssues.filter(q=>q.i===view.selected).map(q=>`<p class="k-warning">${q.message}</p>`).join('')}
        ${note('Изменения относятся к выбранному фасаду. При копировании стиля координаты ручек и настройки петель остаются индивидуальными.')}
        <div class="k-actions">${btn('applyUnit','На модуль')}${btn('applyGroup','На группу «'+groups[group(current())]+'»')}${btn('applyAll','На всю кухню')}</div>
        ${btn('resetFace','Сбросить выбранный фасад','link')}
    </div>`
}
function setFacade(change) {
    const leaf=editableFronts()[faceIndex]
    assignFacade(current(),leaf,change?{...leaf.style,...change}:null)
    view.inside=false
    view.motion.delete(leaf.key)
}
function applyDesign(scope) {
    const {hinge,angle,pullX,pullY,...style}=editableFronts()[faceIndex].style
    edit(()=>{
        p.units.forEach((unit,i)=>{
            if(scope==='unit'&&unit!==current()||scope==='group'&&group(unit)!==group(current())) return
            for(const leaf of editableFronts(i)) assignFacade(unit,leaf,{...style,hinge:leaf.style.hinge,angle:leaf.style.angle,pullX:leaf.style.pullX,pullY:leaf.style.pullY})
        })
        view.motion.clear()
        view.inside=false
    })
}
function frontControls(u) {
    const leaves=model.fronts[view.selected]
    if(!leaves.length) return ''
    const titles={slide:'Ящик',lift:'Вверх',drop:'Вниз',swing:'Дверца'}
    const hinge=u.type!=='corner'&&leaves.some(l=>l.kind==='swing')&&(u.count===1||u.zones||u.type==='fridge')
    return `<div class="k-leaves">
        <div class="k-actions">${leaves.map((leaf,i)=>`<button class="outline" data-leaf="${i}" ${pressed(motion.opened(leaf))}>${leaf.title??titles[leaf.kind]}${!leaf.title&&leaves.length>1?' '+(i+1):''} · ${motion.opened(leaf)?'Закрыть':'Открыть'}</button>`).join('')}</div>
        ${grid(hinge?label('Петли одиночных',combo('hinge',{left:'Слева',right:'Справа'},u.hinge??'left')):'',
            leaves.some(l=>l.kind!=='slide')?field('angle','Угол, °',15,110,{angle:u.angle??85}):'')}
    </div>`
}
function applianceFields(u) {
    const mm=(key,title,val,min,max)=>field(key,title,min,max,{[key]:u[key]??val})
    const choice=(key,title,values,defaultValue)=>label(title,combo(key,values,u[key]??defaultValue))
    const color=(key,title,value)=>label(title,combo(key,key==='finish'?{auto:'По умолчанию',...catalog.boards}:catalog.boards,u[key]??value))
    if(u.type==='dome') return `<div class="k-zone"><strong>Купол и короб</strong>
        ${toggle('crownArc','Арочный декор пояса в интерьере',u)}
        ${grid(choice('slope','Скаты',{straight:'Прямые',bell:'Колокол',bow:'Выпуклые'},'straight'),mm('hoodHeight','Пояс, мм',125,50,2000))}
        ${label('Цвет пояса',combo('accent',{auto:'Как купол',...catalog.boards},u.accent??'auto'))}
        ${grid(mm('ductWidth','Верх, ширина',ductWidth(u),40,3000),mm('ductDepth','Глубина',ductDepth(u),40,3000))}
        ${choice('ductMode','Короб',{auto:'До потолка',manual:'Своя высота',none:'Без короба'},u.ductHeight==null?'auto':u.ductHeight?'manual':'none')}
        ${u.ductHeight?mm('ductHeight','Высота короба',ductHeight(p,u),1,6000):''}
        ${note('Высота модуля включает пояс и скаты. Короб добавляет '+ductHeight(p,u)+' мм. Цену вытяжки можно указать в доплате.')}
    </div>`
    if(u.type==='door') return grid(color('accent','Рама','white'),color('finish','Полотно','oak'))
    if(u.type==='window') return grid(color('accent','Рама','white'),mm('transom','Фрамуга сверху, %',0,0,85),mm('blinds','Жалюзи, %',0,0,100))
    if(['chair','dining','pendant','curtain'].includes(u.type)) {
        const seat=u.type==='chair',lamp=u.type==='pendant',cloth=u.type==='curtain'
        const main=({chair:'cashmere',pendant:'oak',dining:'walnut',curtain:'cotton'})[u.type]
        let options
        if(cloth) options=grid(choice('drape','Полотна',{left:'Слева',right:'Справа',both:'С двух сторон'},'left'),mm('cover','Закрыто, %',45,5,100))+
            grid(mm('folds','Складок',8,2,24),mm('tie','Подхват, %',22,0,90),mm('density','Плотность, %',68,10,100))
        else if(lamp) options=grid(choice('shade','Плафон',{oval:'Овал',cone:'Конус',drum:'Цилиндр'},'oval'),mm('shadeHeight','Высота плафона',440,60,2000))+
            grid(toggle('weave','Плетение',{weave:u.weave!==false}),mm('lampPower','Свет, %',72,0,180))+
            note('Высота включает шнур. До потолка от низа подвеса '+(p.height-u.y)+' мм. Свет дают первые восемь включённых подвесов.')
        else options=grid(choice('legs','Ножки',{square:'Прямые',round:'Точёные'},'square'),seat?mm('seatHeight','Сиденье от низа',465,150,1100):mm('tableThickness','Толщина верха',40,12,150))
        return `<div class="k-zone">${grid(color('finish',seat?'Обивка':lamp?'Плафон':cloth?'Ткань':'Столешница',u.finish==='auto'?main:u.finish),cloth?'':color('accent',lamp?'Шнур':'Опоры','graphite'))}
            ${options}${note('Обстановка комнаты не входит в смету кухни. Детальный вид доступен в режиме «Интерьер».')}</div>`
    }
    if(u.type==='hood') return `<div class="k-zone">
        ${label('Портал вытяжки',combo('portal',portals,u.portal??'none'))}
        ${u.portal&&u.portal!=='none'?`
            ${grid(mm('portalHeight','Высота',300,20,2000),mm('portalRise','Подъём',150,1,1500),mm('portalSide','Стойка',65,5,2000))}
            ${grid(mm('portalDepth','Толщина',22,8,120),mm('portalInset','Утопление',0,0,1000))}
            ${note('От низа вытяжки вниз, мм. Нижняя кромка на высоте '+(u.y-(u.concealed?0:55)-(u.portalHeight??300))+' мм от пола.')}`:''}
        </div>${toggle('concealed','Встроенная вытяжка за фасадом',u)}
        ${u.concealed?grid(mm('hoodHeight','Высота вытяжки',155,50,2000),mm('hoodDepth','Глубина',u.d-38,60,3000)):''}`
    if(u.type==='upper'&&!u.zones&&u.shelves) return `${toggle('rack','Сушилка для посуды',u)}
        ${u.rack?grid(mm('rackHeight','2-й ярус от низа',rackHeight(p,u),50,5000),toggle('showDishes','Посуда',{showDishes:u.showDishes!==false})):''}`
    if(u.type==='fridge') return `${mm('splitHeight','Высота нижнего фасада',fridgeSplit(u),100,5900)}
        ${btn('pantry','Заменить на пенал с полками')}`
    if(u.type==='tall'&&u.zones?.length===2&&u.zones.every(z=>z.type==='door'))
        return btn('pantry','Встроить холодильник по границе дверей')
    if(['sink','hob','oven'].includes(u.type)) {
        const sink=u.type==='sink'
        const [width,depth]=sink?sinkSize(u):hobSize(u)
        const key=sink?'sink':'hob'
        const {z,cut,rim,tapZ}=fixture(u)
        return `<div class="k-zone"><strong>${sink?'Мойка':'Варочная панель'} · мм</strong>
            ${grid(field(key+'Width','Ширина',100,3000,{[key+'Width']:width}),field(key+'Depth','Глубина',100,2000,{[key+'Depth']:depth}))}
            ${grid(mm('shiftX','Сдвиг от центра',0,-3000,3000),mm('fromBack','От заднего края',z,0,3000))}
            ${grid(mm('rim','Борт под вырез',rim,0,100),note('Вырез '+num(cut.w)+' × '+num(cut.d)+' мм'))}
            ${sink?`${grid(label('Монтаж',combo('mount',{over:'Накладная',flush:'Вровень',under:'Под столешницу'},u.mount??'over')),mm('bowlDepth','Глубина чаши',190,60,600))}
                <strong>Смеситель</strong>
                ${label('Форма излива',combo('tapStyle',taps,u.tapStyle??'square'))}
                ${u.tapStyle&&u.tapStyle!=='square'?grid(mm('tapRadius','Радиус трубки, мм',11,6,20),mm('tapYaw','Поворот, °',0,-90,90)):''}
                ${grid(mm('tapShift','От центра чаши',0,-1500,1500),mm('tapBack','От заднего края',tapZ,0,3000))}
                ${grid(mm('tapHeight','Высота',300,100,800),mm('tapReach','Вылет излива',185,50,900))}`:`${toggle('gas','Газовая панель с решётками',u)}
                ${grid(label('Конфорки',combo('burners',{2:2,3:3,4:4,5:5},u.burners??4)),toggle('knobs','Регуляторы',u))}`}
            ${note('Минус сдвигает влево, плюс вправо. Для производства проверьте вырез по шаблону техники.')}
            ${btn('fitAppliance','Сбросить размеры и смещения','link')}</div>`
    }
    if(u.type==='incline') return `<div class="k-zone"><strong>Наклон и короб</strong>
        ${grid(field('tilt','Наклон от вертикали, °',0,65,{tilt:hoodTilt(u)}),label('Короб',combo('duct',{auto:'До потолка',manual:'Своя высота',none:'Без короба'},u.ductHeight==null?'auto':u.ductHeight?'manual':'none')))}
        ${u.ductHeight!==0?grid(field('ductWidth','Ширина',40,3000,{ductWidth:ductWidth(u)}),field('ductDepth','Глубина',40,3000,{ductDepth:ductDepth(u)}),u.ductHeight?field('ductHeight','Высота',1,6000,u):note('Высота '+ductHeight(p,u)+' мм')):''}
    </div>`
    if(u.type!=='tower') return ''
    const {base,oven,micro,ovenY,microY}=ovenLayout(u)
    return `<div class="k-zone">
        ${label('Встроенная техника',combo('stack',{oven:'Только духовка',above:'СВЧ над духовкой',below:'СВЧ под духовкой'},u.stack??'oven'))}
        ${grid(field('ovenBase','От низа корпуса',0,6000,{ovenBase:base}),field('ovenHeight','Духовка',300,1200,{ovenHeight:oven}),micro?field('microHeight','СВЧ',200,1000,{microHeight:micro}):'')}
        ${note('От пола до духовки '+(u.y+ovenY)+' мм'+(micro?' · до СВЧ '+(u.y+microY)+' мм':''))}
    </div>`
}
function unitFields(u) {
    const n=(key,title,min=0,max=6000)=>field(key,title,min,max,u)
    const type=u.type,g=group(u)
    const free=gaps(p,u).find(([a,b])=>a<=u.x&&u.x<b)
    const allowShelves=['base','tall','shelves','corner','upper','glass','loft','lift'].includes(type)
    const counts=['base','tall','upper','glass','loft','lift','drawers','hob','sink'].includes(type)
    const neighbors=g<3?[-1,1].map(dir=>neighbor(p,u,dir)?btn(dir<0?'left':'right',dir<0?'← Поменять слева':'Поменять справа →'):'').join(''):''
    return `<div class="k-title"><h2>№ ${view.selected+1} · ${name(u)}</h2>${btn('close','Закрыть','link')}</div>
        ${grid(label('Тип',combo('kind',Object.fromEntries(Object.entries(types).map(([k,a])=>[k,a[0]])),type)),label('Стена',combo('wall',walls,u.wall)))}
        ${frontControls(u)}
        ${applianceFields(u)}
        ${(type==='dining'||g===0&&u.top&&!['sink','hob','oven'].includes(type))?`
            ${label('Декор столешницы',combo('counter',arrangements,u.counter??'none'))}
            ${u.counter&&u.counter!=='none'?grid(field('decorX','Слева, %',0,100,{decorX:u.decorX??50}),field('decorZ','От стены, %',0,100,{decorZ:u.decorZ??34}),
                field('decorScale','Размер, %',25,150,{decorScale:u.decorScale??100}))+note('Только в интерьере. Не входит в смету и проверку столкновений.'):''}`:''}
        ${['hob','oven','tower','microwave'].includes(type)?label('Отделка техники',combo('applianceFinish',applianceColors,u.applianceFinish??'black')):''}
        ${['upper','glass','loft','tall','shelves'].includes(type)&&!u.rack?`
            ${label('Декор полок в интерьере',combo('display',collections,u.display??'none'))}
            ${u.display&&u.display!=='none'?grid(field('displayCount','Предметов в ряд',1,8,{displayCount:u.displayCount??3}),note('Для визуализации. В смету не входит.')):''}`:''}
        ${g===1&&type!=='incline'?grid(label('Свет под шкафом',combo('strip',{auto:'Как у кухни',on:'Включить',off:'Выключить'},u.strip==null?'auto':u.strip?'on':'off')),
            u.strip??(p.light&&type!=='loft')?field('stripBack','От фасада, мм',10,3000,{stripBack:u.stripBack??80}):''):''}
        ${['upper','glass','loft','tall'].includes(type)?label('Подсветка внутри',combo('insideLight',{auto:'Авто · у сушилки',on:'Включить',off:'Выключить'},u.insideLight==null?'auto':u.insideLight?'on':'off')):''}
        ${editableFronts().some(l=>l.handle==='edgeBrass'||l.handle.startsWith('rail'))?grid(field('railHeight','Высота профиля',10,70,{railHeight:u.railHeight??p.railHeight??18}),u.railHeight?btn('autoRail','Общая высота','link'):''):''}
        ${editableFronts().length?label('Ручки модуля',combo('unit-handle',inheritHandle,u.handle??'auto')):''}
        ${facadePanel()}
        ${eligible(u)?`<div class="k-actions">${btn('trim','Верхний карниз ↗')}</div>`:''}
        ${grid(n('w','Ширина',10),n('h','Высота',10),n('d','Глубина',10,3000))}
        ${grid(n('x','Слева',0,20000),n('y',g===0||g===2?'Цоколь':'От пола'),n('z','От стены',0,20000))}
        ${note('Все размеры в мм. Глубина включает фасад и свес. Высота корпуса без цоколя и столешницы.')}
        <div class="k-actions">${btn('place','В зазор')}${free&&free[1]-u.x>=10&&free[1]-u.x<=6000?btn('fill','До упора · '+(free[1]-u.x)):''}${btn('turn','Повернуть 90°')}</div>
        ${neighbors?'<div class="k-actions">'+neighbors+'</div>':''}
        ${type==='corner'?grid(n('blind','Глухая часть',0,2500),toggle('flip','Слева',u)):''}
        ${type==='door'?toggle('flip','Ручка слева',u):''}
        ${u.zones?'':grid(allowShelves?n('shelves','Полок',0,15):'',counts?n('count',['drawers','hob'].includes(type)?'Ящиков':'Створок',1,8):'')}
        ${!u.zones&&u.count===2&&['base','tall','upper','glass','loft','sink'].includes(type)?grid(
            field('firstWidth','Левая створка с зазором',50,5950,{firstWidth:u.firstWidth??Math.round(u.w/2)}),u.firstWidth?btn('equalDoors','Поровну','link'):note('Вторая створка займёт остаток')):''}
        ${zoneFields(u)}
        ${(g===0||g===2)&&u.y?`${grid(label('Цоколь',combo('unit-plinth',{auto:'Как у кухни',...catalog.boards},u.plinth??'auto')),field('recess','Отступ цоколя',0,2000,{recess:u.recess??p.recess??75}))}${u.recess!=null?btn('recess','Вернуть общий отступ','link'):''}`:''}
        ${g===0?toggle('top','Столешница',u):''}
        ${g<4?grid(type!=='top'?label(type==='incline'?'Цвет вытяжки':'Фасад',combo('finish',{auto:type==='incline'?'Чёрный':'Как у ряда',...catalog.boards},u.finish)):'',n('extra','Доплата, ₽',0,10000000)):''}
        ${issues.filter(q=>q.i===view.selected||q.other===view.selected).map(q=>`<div class="k-warning">${q.message}</div>`).join('')}
        <div class="k-actions">${btn('copy','Дублировать')}${btn('delete','Удалить','danger')}</div><hr>`
}
function cornicePanel() {
    const selected=current()&&eligible(current())?current():null
    const custom=!!selected?.cornice
    const c=custom?selected.cornice:p.cornice
    const number=(key,title,min,max)=>label(title,`<input type="number" data-trim="${key}" min="${min}" max="${max}" required value="${c[key]}">`)
    const flag=(key,title)=>`<label class="tick"><input type="checkbox" data-trim="${key}" ${c[key]?'checked':''}>${title}</label>`
    const options=p.units.flatMap((u,i)=>eligible(u)?[[i,`№ ${i+1} · ${walls[u.wall]} · ${name(u)} · ${u.w} мм`]]:[])
    const {runs,pieces,issues}=model.cornice
    return `<h2>Верхний карниз <small>мм</small></h2>
        <label>Область настройки<select id="trim-unit"><option value="-1">Вся кухня</option>${options.map(([i,title])=>`<option value="${i}" ${selected&&i===view.selected?'selected':''}>${title}</option>`).join('')}</select></label>
        ${selected?`<div class="k-actions">${btn(custom?'inherit':'override',custom?'Вернуть общие настройки':'Настроить отдельно для № '+(view.selected+1))}</div>`:''}
        ${selected&&!custom?note('Этот шкаф следует общим настройкам кухни.'):''}
        ${!selected||custom?`<div class="k-zone">
            ${flag('enabled',custom?'Карниз на этом шкафу':'Карнизы на верхних шкафах и пеналах')}
            ${c.enabled?`<div class="k-profiles">${list(profiles,(key,title)=>`<button data-profile="${key}" ${pressed(key===c.profile)}><svg viewBox="0 0 42 34"><path d="${({plain:'M8 3H28V31H8Z',step:'M8 3H34V17H26V31H8Z',classic:'M8 3H38V12H31V21H24V31H8Z'})[key]}"/></svg>${title}</button>`)}</div>
                ${label('Материал',combo('trim-finish',{auto:'Как у фасада',...catalog.boards},c.finish))}
                ${flag('ceiling','До потолка')}
                ${grid(c.ceiling?'':number('height','Высота',5,1500),number('offset','От верха шкафа',0,1000))}
                ${grid(number('thickness','Толщина',8,60),number('projection','Вылет вперёд',-250,400))}
                ${grid(number('left','Выпуск слева',-1500,1500),number('right','Выпуск справа',-1500,1500))}
                ${label('Боковые планки',combo('trim-ends',{auto:'По открытым торцам',both:'Оба торца',left:'Только слева',right:'Только справа',none:'Без боковых планок'},c.ends))}
                ${note('Вылет отсчитывается от фасада нижней ступени. Отрицательные значения утапливают карниз или укорачивают его с края.')}
                `:''}
        </div>`:''}
        ${note('Одинаковые соседние участки объединяются. Если сверху стоит антресоль, общий карниз перейдёт на неё.')}
        ${issues.map(q=>`<p class="k-warning">${q.message}</p>`).join('')}
        ${runs.length?`<hr><h2>Участки <small>длина × высота</small></h2>${runs.map(r=>`<div class="pair"><span>${walls[r.wall]} · № ${r.ids.map(n=>n+1).join(', ')}</span><strong>${r.w+r.c.left+r.c.right} × ${r.h} мм</strong></div>`).join('')}
        ${note('Всего планок — '+pieces.length+' · '+num(pieces.reduce((sum,row)=>sum+row.span,0)/1000)+' пог. м')}`:''}
        ${!options.length?note('Добавьте навесной шкаф или пенал во вкладке «Модули».'):''}`
}
const looks={
    'Ботаника':['forest','cotton','halifax','brass'],'Графит':['anthracite','oak','white','black'],
    'Песок':['cashmere','cream','walnut','push'],'Балтика':['blue','snow','ash','steel']
}
function finishPanel() {
    const surfaces={lower:'Низ и пеналы',upper:'Верх',body:'Корпус',worktop:'Столешница'}
    return `<h2>Сочетания</h2><div class="k-lib">${list(looks,(title,colors)=>`<button data-look="${title}">${title}<span>${colors.slice(0,3).map(k=>`<i style="background:${catalog.boards[k].color}"></i>`).join('')}</span></button>`)}</div>
        <hr><div class="k-lib">${list(surfaces,(key,text)=>`<button data-target="${key}" ${pressed(key===target)}>${text}<i style="background:${catalog.boards[p[key]].color}"></i></button>`)}</div>
        ${note(surfaces[target]+' · '+catalog.boards[p[target]].name)}
        <div class="k-colors">${list(catalog.boards,(k,v)=>`<button aria-label="${v.name}" title="${v.name}" data-color="${k}" ${pressed(k===p[target])} style="background-color:${v.color}"></button>`)}</div>
        <hr><h2>Ручки и открывание</h2>
        ${label('По умолчанию',combo('handle',handles,p.handle))}
        ${field('railHeight','Высота профиля по умолчанию, мм',10,70)}
        ${note('Торцевой профиль движется с дверью. Профиль на корпусе остаётся на месте и уменьшает высоту фасада.')}
        ${grid(...Object.entries(tiers).slice(0,2).map(([k,t])=>label(t,combo('handles-'+k,inheritHandle,p.handles?.[k]??'auto'))))}
        ${grid(...Object.entries(tiers).slice(2).map(([k,t])=>label(t,combo('handles-'+k,inheritHandle,p.handles?.[k]??'auto'))))}
        ${note('Настройка отдельной дверцы имеет приоритет над модулем, а модуля — над рядом.')}
        <hr><h2>Цоколь и фартук</h2>
        ${grid(label('Цоколь',combo('plinth',{auto:'Тёмный',...catalog.boards},p.plinth??'auto')),field('recess','Отступ, мм',0,2000))}
        ${grid(label('Фартук',combo('splashBoard',{auto:'Как корпус',...catalog.boards},p.splashBoard??'auto')),label('Мойка',combo('sinkColor',{auto:'Сталь',black:'Чёрная',white:'Белая',cashmere:'Бежевая',brass:'Латунь'},p.sinkColor??'auto')))}
        <div class="k-zone"><strong>Плитка на фартуке</strong>
        ${grid(label('Орнамент',combo('tileStyle',{none:'Без узора',mix:'Пэчворк',rose:'Розетки',diamond:'Ромбы',circles:'Кольца',cross:'Звёзды'},p.tileStyle??'none')),field('splash','Высота, мм',0,1500))}
        ${p.tileStyle&&p.tileStyle!=='none'?`
            ${grid(label('Цвет узора',combo('tileInk',catalog.boards,p.tileInk??'taupe')),field('tileSize','Плитка, мм',45,600),field('grout','Шов, мм',0,15))}
            ${grid(field('tileFill','С узором, %',0,100),field('tileContrast','Контраст, %',0,100))}
            ${note(p.splash?'В «Интерьере» узор накладывается на выбранную отделку. Стоимость считается по материалу фартука.':'Укажите высоту фартука больше нуля.')}`:''}</div>
        ${label('Смеситель',combo('tapColor',{black:'Чёрный',brass:'Латунный',steel:'Стальной'},p.tapColor??'black'))}
        <hr><h2>Интерьер</h2>
        ${grid(label('Стены',combo('wallFinish',{tile:'Мраморная плитка',paint:'Светлая краска',grey:'Серый бетон'},p.wallFinish??'tile')),label('Пол',combo('floorFinish',{oak:'Светлый дуб',walnut:'Орех',tile:'Плитка',marble:'Белый мрамор'},p.floorFinish??'oak')))}
        ${grid(field('brightness','Свет, %',35,160),field('warmth','Теплота, %',0,100),field('gloss','Блеск, %',0,100))}
        ${view.mode==='room'?'':'<button class="outline" data-mode="room">Показать интерьер</button>'}
        ${toggle('daylight','Боковой дневной свет')}
        <div class="k-zone"><strong>Отделка по стенам</strong>
        ${grid(...walls.slice(0,2).map((w,i)=>label('Стена '+w,combo('wallBoard'+i,{auto:'Общая',...catalog.boards},p['wallBoard'+i]??'auto'))))}
        ${grid(...walls.slice(2).map((w,i)=>label('Стена '+w,combo('wallBoard'+(i+2),{auto:'Общая',...catalog.boards},p['wallBoard'+(i+2)]??'auto'))))}</div>
        ${label('Потолок',combo('ceilingFinish',{auto:'Светлый',...catalog.boards},p.ceilingFinish??'auto'))}
        ${p.daylight?`<div class="k-zone">${toggle('sun','Солнце через окно')}
            ${p.sun?`${label('Окно на стене',combo('sunWall',{auto:'Первое окно',...Object.fromEntries(walls.map((s,i)=>[i,'Стена '+s]))},p.sunWall??'auto'))}
            ${grid(field('sunAngle','В сторону, °',-80,80),field('sunElevation','Над горизонтом, °',2,80))}
            ${grid(field('sunPower','Яркость, %',0,180),field('sunSoftness','Мягкость, %',0,100))}
            ${note('Свет идёт через первое окно на выбранной стене. Если окна нет, используется условный проём.')}`:''}</div>`:''}
        ${toggle('light','Подсветка под верхними шкафами')}
        ${grid(field('ledPower','Яркость лент, %',0,150),label('Свет лент',combo('ledTone',{warm:'Тёплый',neutral:'Нейтральный',cool:'Холодный'},p.ledTone??'warm')))}
        <hr><h2>Конструкция <small>мм</small></h2>
        ${grid(field('thickness','Корпус',12,30),field('gap','Зазор',1,8))}
        ${grid(field('slab','Столешница',12,100))}
        ${grid(field('rate','Столешница, ₽/м²',0,500000),field('labor','Работы, ₽',0,10000000))}
        ${note('Свой цвет для отдельной секции задаётся в модулях. Нулевой фартук отключает его.')}`
}
let pairReport=null,previousView=null,replayFrame
const partPosition=(q,t=1)=>num(Math.round((q.from+(q.value-q.from)*t)*q.range*10)/10)+(q.slide?' мм':'°')
function pairPanel() {
    const inspection=view.inspection
    const list=pairReport?.hits??[]
    const cards=list.map((hit,index)=>`<button class="k-pair" data-pair="${index}" ${pressed(hit===inspection?.hit)}>
        <small>${index+1} · ${hit.independent?'Разный ход':pairReport.live?'Текущее движение':'Одновременный старт'}</small>
        ${hit.pair.map((q,i)=>`<span><b>${i?'Б':'А'}</b>${q.label}<strong>${partPosition(q)}</strong></span>`).join('')}
    </button>`).join('')
    return `<h2>Совместное открывание</h2>
        ${inspection?`<div class="k-review">
            <div class="k-title"><strong id="pair-state"></strong><small>Пара ${list.indexOf(inspection.hit)+1} из ${list.length}</small></div>
            <p id="pair-location" aria-live="off"></p>
            <input id="pair-progress" type="range" min="0" max="100" step="1" value="${inspection.progress*100}" aria-label="Ход до столкновения">
            <div class="k-title"><small>Начало</small><small>Контакт</small></div>
            <div class="k-actions">${inspection.hit.pair.map((q,i)=>`<button class="outline" data-edit-part="${i}">${i?'Б':'А'} · № ${q.i+1} · ${q.part} ↗</button>`).join('')}</div>
            <div class="k-actions">${btn('replay','▶ Повтор')}${btn('contact','К контакту')}${btn('wide',inspection.wide?'Крупно':'Вся кухня')}</div>
            <div class="k-actions">${btn('back','Вернуться') }${pairReport.live?btn('continueMotion','Всё равно открыть','link'):''}</div>
            ${note('Красным показано пересечение. Нажмите А или Б для настройки модуля.')}
        </div>`:`${btn('pairs','Проверить все пары')}
            ${note('Сначала проверяется одновременный старт. Затем для остальных пар перебираются разные положения с шагом до 2° или 15 мм.')}`}
        <div class="k-pairs">${cards}</div>
        ${pairReport&&!cards?note('Помех между подвижными частями не найдено.'):''}`
}
function showMetrics() {
    const state=view.inspection
    if(!state||!$('pair-state')) return
    const {hit,region,progress}=state
    $('pair-state').textContent=region?'Зона контакта':'До контакта'
    const [x,y,z]=(region??hit.region).center.map(Math.round)
    $('pair-location').textContent='А · '+partPosition(hit.pair[0],progress)+'     Б · '+partPosition(hit.pair[1],progress)+
        (region?'\nОт пола '+y+' мм · X '+x+' · Z '+z+' мм':'\nПройдено до контакта · '+Math.round(progress*100)+' %')
}
function positionPair(progress) {
    const review=view.inspection
    review.progress=progress
    for(const q of review.hit.pair) {
        const value=q.from+(q.value-q.from)*progress
        view.motion.set(q.key,{value,target:value})
    }
    review.region=progress===1?review.hit.region:contactAt(p,model,review.hit.pair,progress)
    showMetrics()
    draw()
}
function replayPair() {
    cancelAnimationFrame(replayFrame)
    const start=performance.now()
    function advance(now) {
        const progress=clamp((now-start)/1800,0,1)
        $('pair-progress').value=Math.round(progress*100)
        positionPair(progress)
        if(progress<1) replayFrame=requestAnimationFrame(advance)
    }
    advance(start)
}
function fitPair() {
    reset()
    const [a,b]=view.inspection.hit.pair.map(q=>-p.units[q.i].wall*Math.PI/2)
    const x=Math.sin(a)+Math.sin(b),z=Math.cos(a)+Math.cos(b)
    view.pitch=.6
    view.yaw=Math.hypot(x,z)<.01?a-.95:Math.atan2(x,z)-.23
}
function inspect(index) {
    cancelAnimationFrame(replayFrame)
    const hit=pairReport.hits[index]
    if(!previousView) {
        const {selected,wall,mode,focus,inside,dim,yaw,pitch,zoom,dx,dy}=view
        previousView={selected,wall,mode,focus,inside,dim,yaw,pitch,zoom,dx,dy,tab,motion:new Map()}
        for(const [key,{value}] of view.motion) if(value) previousView.motion.set(key,{value,target:value})
    }
    tab='check'
    view.motion.clear()
    Object.assign(view,{inside:false,focus:false,mode:'3d',dim:false,selected:-1,inspection:{hit,wide:false}})
    fitPair()
    positionPair(1)
    render(true)
    if(matchMedia('(max-width:760px)').matches) canvas.scrollIntoView({block:'start'})
}
function endInspection() {
    if(!previousView) return
    cancelAnimationFrame(replayFrame)
    const {tab:oldTab,motion:before,...camera}=previousView
    view.motion.clear()
    for(const [key,m] of before) view.motion.set(key,m)
    Object.assign(view,camera,{inspection:null})
    tab=oldTab
    previousView=null
    if(pairReport?.live) pairReport=null
}
function checkTogether() {
    const hits=checkPairs(p,model,null,{independent:true})
    pairReport={hits}
    if(hits.length) inspect(0)
    else render()
}
function toggleChecked(leaves) {
    const target=leaves.every(motion.opened)?0:1
    const keys=new Set(leaves.map(l=>l.key)),plan=new Map()
    for(const leaf of model.fronts.flat()) {
        const item=view.motion.get(leaf.key)
        const from=item?.value??0,to=keys.has(leaf.key)?target:item?.target??0
        if(from||to) plan.set(leaf.key,[from,to])
    }
    const hits=[...plan.values()].some(([from,to])=>to>from)?checkPairs(p,model,plan):[]
    if(hits.length) {
        pairReport={hits,plan,live:true}
        inspect(0)
    } else motion.play(plan)
}
function checkPanel() {
    if(view.inspection) return pairPanel()
    return `<h2>Проверка проекта</h2>${issues.length?issues.map(q=>`<button class="k-warning" data-select="${q.i}">${q.message} ↗</button>`).join(''):note('Пересечений и выхода за габариты комнаты не найдено.')}
        ${note('Проверяются закрытые корпуса, проёмы, точки воды, розетки и положение вытяжки.')}
        <hr>${pairPanel()}
        <hr><h2>По одному</h2>${btn('travel','Проверить ход дверей и ящиков')}
        <div id="travel-result" role="status"></div>
        ${note('Каждая дверца проверяется отдельно до заданного угла. Шаг до 3° или 20 мм. Учитываются границы комнаты и другие закрытые модули. Монтажные зазоры проверьте отдельно.')}
        <hr><h2>Столешницы</h2>${model.tops.map(t=>`<div class="pair"><span>${walls[t.wall]} · ${t.w} × ${t.d} мм</span><strong>${num(t.w*t.d/1e6)} м²</strong></div>`).join('')}
        ${note('Смежные тумбы объединены по высоте и глубине. Стыки, вырезы и формат заготовки уточняются перед производством.')}
        <hr><h2>Состав проекта</h2><div class="pair">Модули и панели <strong>${p.units.filter(u=>group(u)<4).length}</strong></div>
        <div class="pair">Детали <strong>${model.parts.reduce((n,r)=>n+r.n,0)}</strong></div>
        <div class="pair">Кромка <strong>${num(model.parts.reduce((n,r)=>n+r.edge,0))} м</strong></div>
        <div class="pair">Себестоимость <strong>${money(model.net)}</strong></div>`
}

function changeMode(mode) {
    view.mode=mode
    if(mode==='room') view.inside=false
    reset()
    render()
}
function rotate(u) {
    const next=(u.wall+1)%4
    const x=u.z+Math.round((u.d-u.w)/2),z=length(p,u.wall)-u.x-Math.round((u.w+u.d)/2)
    u.x=clamp(x,0,length(p,next)-u.w)
    u.z=clamp(z,0,length(p,u.wall)-u.d)
    u.wall=view.wall=next
}
const actions={
    horizontal:()=>edit(()=>setFacade({pullAngle:0})),
    vertical:()=>edit(()=>setFacade({pullAngle:90})),
    autoPull:()=>edit(()=>setFacade({pullAngle:undefined,pullX:undefined,pullY:undefined,pullLength:undefined,pullDepth:undefined})),
    firstUnit:()=>{tab='units';render(true)},
    pairs:checkTogether,
    back:()=>{endInspection();render(true)},
    continueMotion:()=>{
        const {plan}=pairReport
        endInspection()
        motion.play(plan)
        render()
    },
    replay:replayPair,
    contact:()=>{cancelAnimationFrame(replayFrame);$('pair-progress').value=100;positionPair(1)},
    wide:()=>{view.inspection.wide=!view.inspection.wide;fitPair();render()},
    travel:()=>{
        const warnings=checkTravel(p,model)
        $('travel-result').innerHTML=warnings.length?warnings.map(q=>`<button class="k-warning" data-travel="${q.i}" data-part="${q.j}" data-step="${q.fraction}">${q.message} ↗</button>`).join(''):
            note('Проверено фасадов и ящиков — '+model.fronts.flat().length+'. Помех на проверенных позициях не найдено.')
    },
    furniture:()=>{view.hideFurniture=!view.hideFurniture;render()},
    rememberScene,
    recallScene:()=>{view.mode='room';recallScene();render()},
    clearScene:()=>edit(()=>{
        delete p.camera
        for(const u of p.units) delete u.startOpen
        recallScene()
    }),
    fitWall:()=>{
        const next=previewFit(p,view.wall,$('wall-fit'))
        if(next) {edit(()=>replaceProject(next),true);recallScene();render()}
    },
    pantry:()=>edit(()=>{
        const u=current()
        p.units[view.selected]=splitPantry(u,u.type==='tall')
        faceIndex=0
    }),
    autoRail:()=>edit(()=>delete current().railHeight),
    equalDoors:()=>edit(()=>delete current().firstWidth),
    resetMotion:()=>edit(()=>setFacade({angle:undefined,hinge:undefined})),
    fitAppliance:()=>edit(()=>{
        for(const key of ['sinkWidth','sinkDepth','hobWidth','hobDepth','shiftX','fromBack','rim','tapShift','tapBack','tapHeight','tapReach','tapYaw','tapRadius','bowlDepth']) delete current()[key]
    }),
    recess:()=>edit(()=>delete current().recess),
    design:()=>{
        designing=!designing
        if(designing) {
            view.inside=false
            view.motion.clear()
            if(view.mode==='plan') {view.mode='3d';reset()}
        }
        render()
    },
    applyUnit:()=>applyDesign('unit'),
    applyGroup:()=>applyDesign('group'),
    applyAll:()=>applyDesign('all'),
    resetFace:()=>edit(()=>setFacade(null)),
    trim:()=>{tab='cornice';render(true)},
    override:()=>edit(()=>current().cornice={...p.cornice,enabled:true}),
    inherit:()=>edit(()=>{delete current().cornice}),
    left:()=>edit(()=>swap(p,current(),-1)),
    right:()=>edit(()=>swap(p,current(),1)),
    split:()=>edit(()=>{
        const u=current(),height=zones(u).at(-1)?.height??u.h
        if(height<240) return alert('Для разделения нужно хотя бы 240 мм свободной высоты.')
        const zone={h:0,type:'door',finish:'auto',shelves:0}
        u.zones??=[{...zone,type:group(u)===1?'lift':'drawer'}]
        u.zones.at(-1).h=Math.floor(height/2)
        u.zones.push(zone)
    }),
    join:()=>edit(()=>{delete current().zones}),
    close:()=>{view.selected=-1;render(true)},
    copy:()=>add(current().type,true),
    delete:()=>edit(()=>{p.units.splice(view.selected,1);view.selected=-1},true),
    turn:()=>edit(()=>rotate(current())),
    place:()=>edit(()=>place(p,current())),
    fill:()=>edit(()=>{
        const u=current()
        u.w=gaps(p,u).find(([a,b])=>a<=u.x&&u.x<b)[1]-u.x
    }),
}
document.querySelector('.workbench').addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button) return
    const d=button.dataset
    if(d.pair!==undefined) {inspect(+d.pair);return}
    if(d.editPart!==undefined) {
        const {i,j}=view.inspection.hit.pair[+d.editPart]
        endInspection()
        tab='units'
        select(i)
        faceIndex=Math.max(0,editableFronts().indexOf(model.fronts[i][j]))
        render(true)
        return
    }
    if(view.inspection&&(d.mode||d.tab||d.wall||d.select||d.add)) endInspection()
    if(d.tab) {
        tab=d.tab
        if(tab!=='units') view.focus=false
        if(tab==='cornice') view.selected=-1
        render(true)
    }
    if(d.profile) edit(()=>(current()?.cornice??p.cornice).profile=d.profile)
    if(d.mode) changeMode(d.mode)
    if(d.layer) {view.layer=d.layer;refresh()}
    if(d.wall) {view.wall=+d.wall;view.selected=-1;render(true)}
    if(d.select) {tab='units';select(+d.select);render(true)}
    if(d.travel!==undefined) {
        select(+d.travel)
        Object.assign(view,{inside:false,focus:false,mode:'3d'})
        reset()
        view.motion.clear()
        const leaf=model.fronts[view.selected][+d.part]
        view.motion.set(leaf.key,{value:+d.step,target:+d.step})
        faceIndex=Math.max(0,editableFronts().indexOf(leaf))
        render(true)
        $('hint').textContent=button.textContent.replace(' ↗','')
    }
    if(d.action) actions[d.action]()
    if(d.face) {faceIndex=+d.face;render()}
    if(d.pattern) edit(()=>setFacade({pattern:d.pattern}))
    if(d.leaf) {
        if(view.mode==='plan') {view.mode='3d';reset()}
        view.inside=false
        toggleChecked([model.fronts[view.selected][+d.leaf]])
        render()
    }
    if(d.remove) edit(()=>{
        current().zones.splice(+d.remove,1)
        current().zones.at(-1).h=0
    })
    if(d.group) {category=+d.group;render()}
    if(d.add) add(d.add)
    if(d.plan) {
        try {
            const units=layout(p,d.plan)
            edit(()=>{
                p.units=units
                view.selected=-1
                view.wall=0
                view.mode=['parallel','empty','u'].includes(d.plan)?'plan':'3d'
                view.layer='all'
                view.inside=false
                reset()
                if(d.plan==='left') view.yaw=.49
            })
        } catch(error) {alert(error.message)}
    }
    if(d.target) {target=d.target;render()}
    if(d.color) edit(()=>p[target]=d.color)
    if(d.look) edit(()=>{[p.lower,p.upper,p.worktop,p.handle]=looks[d.look]})
})
panel.oninput=e=>{
    if(e.target.id==='pair-progress') {cancelAnimationFrame(replayFrame);positionPair(e.target.valueAsNumber/100);return}
    const fit=e.target.closest('#wall-fit')
    if(fit) previewFit(p,view.wall,fit,e.target)
}
panel.onchange=e=>{
    if(e.target.id==='pair-progress'||e.target.closest('#wall-fit')) return
    const el=e.target,{key,scope}=el.dataset,u=current()
    if(el.id==='trim-unit') {
        select(+el.value)
        render(true)
        return
    }
    if(!el.checkValidity()) {el.reportValidity();return}
    if(['count','hinge','flip'].includes(key??el.id)||el.closest('[data-zone]')) view.motion.clear()
    edit(()=>{
        const c=u?.cornice??p.cornice
        if(el.dataset.trim) c[el.dataset.trim]=el.type==='checkbox'?el.checked:el.valueAsNumber
        if(el.id==='trim-ends') c.ends=el.value
        if(el.id==='trim-finish') c.finish=el.value
        if(key) {
            const obj=scope==='unit'?u:p
            obj[key]=el.type==='checkbox'?el.checked:el.valueAsNumber
        }
        if(el.id==='kind') {
            const next=unit(el.value,u.wall,u.x,{z:u.z,w:u.w,finish:u.finish,extra:u.extra})
            if(group(next)===4&&group(u)!==4) {
                next.z=unit(el.value).z
                next.w=types[el.value][2]
            }
            if(group(next)===group(u)&&group(next)!==4&&!['microwave','incline','dome'].some(k=>[u.type,next.type].includes(k))) Object.assign(next,{d:u.d,y:u.y,h:u.h})
            p.units[view.selected]=next
            select(view.selected)
        }
        if(el.id==='wall') u.wall=view.wall=+el.value
        if(el.id==='finish') u.finish=el.value
        if(['tileStyle','tileInk','handle','ledTone','floorFinish','wallFinish','tapColor'].includes(el.id)) p[el.id]=el.value
        if(el.id==='sunWall') {
            if(el.value==='auto') delete p.sunWall
            else p.sunWall=+el.value
        }
        if(['wallBoard0','wallBoard1','wallBoard2','wallBoard3','ceilingFinish','plinth','splashBoard','sinkColor'].includes(el.id)) {
            if(el.value==='auto') delete p[el.id]
            else p[el.id]=el.value
        }
        if(el.id.startsWith('handles-')) (p.handles??={})[el.id.slice(8)]=el.value
        if(el.id==='unit-handle') u.handle=el.value
        if(el.id==='unit-plinth') u.plinth=el.value
        if(el.id==='face-hinge') setFacade({hinge:el.value})
        if(el.id==='mount') u.mount=el.value
        if(['strip','insideLight'].includes(el.id)) {
            if(el.value==='auto') delete u[el.id]
            else u[el.id]=el.value==='on'
        }
        if(el.id==='face-handle') setFacade({handle:el.value})
        if(el.id==='stack') {u.stack=el.value;view.motion.clear()}
        if(el.id==='accent') {
            if(el.value==='auto') delete u.accent
            else u.accent=el.value
        }
        if(el.id==='duct'||el.id==='ductMode') {
            if(el.value==='auto') delete u.ductHeight
            else u.ductHeight=el.value==='none'?0:Math.max(1,p.height-u.y-u.h)
        }
        if(el.id==='hinge') u.hinge=el.value
        if(el.id==='face-kind') setFacade({kind:el.value})
        if(el.id==='face-finish') setFacade({finish:el.value})
        if(el.id==='face-profile') setFacade({profile:el.value})
        if(['slope','legs','shade','drape','portal','display','counter','tapStyle','applianceFinish'].includes(el.id)) u[el.id]=el.value
        if(el.id==='burners') u.burners=+el.value
        if(el.dataset.design) setFacade({[el.dataset.design]:el.type==='checkbox'?el.checked:el.valueAsNumber})
        const row=el.closest('[data-zone]')
        if(row) {
            const zone=u.zones[row.dataset.zone]
            if(el.dataset.zoneField) zone[el.dataset.zoneField]=el.valueAsNumber
            if(el.id.startsWith('section-')) {
                zone.type=el.value
                if(el.value==='drawer') zone.shelves=0
            }
            if(el.id.startsWith('surface-')) zone.finish=el.value
        }
    })
}
$('undo').onclick=()=>restore(past,future)
$('swing').onclick=()=>{toggleChecked(activeFronts());render()}
$('redo').onclick=()=>restore(future,past)
$('fit').onclick=()=>{view.focus=false;if(view.inspection) fitPair();else reset();refresh()}
$('focus-unit').onclick=()=>{
    view.focus=!view.focus
    reset()
    if(view.focus) view.yaw=-.32-view.wall*Math.PI/2
    refresh()
}
function zoom(factor) {
    view.zoom=clamp(view.zoom*factor,.35,5)
    draw()
}
$('more').onclick=()=>zoom(1.2)
$('less').onclick=()=>zoom(1/1.2)
$('dimensions').onclick=()=>{view.dim=!view.dim;refresh()}
$('inside').onclick=()=>{view.inside=!view.inside;render()}
$('status').onclick=()=>{endInspection();tab='check';render(true)}
$('picture').onclick=()=>{
    const img=document.createElement('canvas')
    img.width=canvas.width
    img.height=canvas.height
    const ctx=img.getContext('2d')
    ctx.fillStyle='#f6f7f4'
    ctx.fillRect(0,0,img.width,img.height)
    ctx.drawImage(canvas,0,0)
    const a=document.createElement('a')
    a.href=img.toDataURL()
    a.download=$('project-name').textContent+'.png'
    a.click()
}
canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?.92:1.09)}
canvas.onpointerdown=e=>{
    if(drag||e.button>1) return
    const ctx=canvas.getContext('2d')
    const ratio=canvas.width/canvas.clientWidth
    const hit=view.pick?view.pick(e.offsetX,e.offsetY):view.hits.findLast(q=>ctx.isPointInPath(q.path,e.offsetX*ratio,e.offsetY*ratio))
    const id=hit?.hit
    drag={id,leaf:hit?.leaf,pointer:e.pointerId,x:e.clientX,y:e.clientY,yaw:view.yaw,pitch:view.pitch,dx:view.dx,dy:view.dy,
        obj:{...p.units[id]},before:snapshot(),pan:e.button===1||e.altKey}
    canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
    if(!drag||drag.pointer!==e.pointerId) return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved&&Math.hypot(dx,dy)<4) return
    view.dragging=true
    drag.moved=true
    if(!drag.pan&&view.mode==='plan'&&drag.id!==undefined) {
        const u=p.units[drag.id],{wall,x,z}=drag.obj
        select(drag.id)
        const [along,away]=[[dx,dy],[dy,-dx],[-dx,-dy],[-dy,dx]][wall]
        snap(p,u,x+along/view.scale,z+away/view.scale,e.shiftKey?0:8/view.scale)
        pairReport=null
        model=build(p,catalog)
    } else if(!drag.pan&&['3d','room'].includes(view.mode)) {
        view.yaw=drag.yaw+dx*.008
        view.pitch=clamp(drag.pitch+dy*.007,view.mode==='room'?-.35:.03,1.52)
    } else {
        view.dx=drag.dx+dx
        view.dy=drag.dy+dy
    }
    draw()
}
canvas.onlostpointercapture=e=>{
    if(!drag||e.pointerId!==drag.pointer) return
    if(view.inspection) {
        view.dragging=false
        drag=null
        draw()
        return
    }
    if(!drag.moved&&!drag.pan) {
        if(drag.leaf) tab='units'
        if(drag.id!==undefined||!view.focus) select(drag.id??-1)
        if(drag.leaf&&!view.inside) {
            if(drag.leaf.style) faceIndex=editableFronts().findIndex(l=>l.key===drag.leaf.key)
            toggleChecked([drag.leaf])
        }
    }
    remember(drag.before)
    view.dragging=false
    drag=null
    render(true)
}
window.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.target.matches('input:not(#pair-progress),select,textarea')||drag) return
    if(e.ctrlKey||e.metaKey) {
        const action={z:e.shiftKey?'redo':'undo',y:'redo',s:'save'}[e.key.toLowerCase()]
        if(action) {e.preventDefault();$(action)?.click()}
    } else if(current()&&e.key==='Delete') actions.delete()
    else if(e.key==='Escape') view.inspection?actions.back():actions.close()
})

function drawings() {
    const sheets=document.createElement('div')
    function sheet(title,mode,wall,layer='all') {
        const figure=document.createElement('figure'),caption=document.createElement('figcaption')
        const image=document.createElement('canvas')
        caption.textContent=title
        figure.append(caption,image)
        sheets.append(figure)
        const h=mode==='plan'?510:clamp(Math.round(740*p.height/length(p,wall))+82,320,560)
        paint(image,p,model,catalog,{...view,sheet:{w:820,h},mode,wall,layer,zoom:1,dx:0,dy:0,selected:-1,inside:false,dim:true})
    }
    sheet('План · нижний ряд и пеналы','plan',0,'lower')
    if(p.units.some(u=>group(u)===1)) sheet('План · верхний ряд и пеналы','plan',0,'upper')
    walls.forEach((name,wall)=>{
        if(p.units.some(u=>u.wall===wall)) sheet('Фасад · стена '+name,'front',wall)
    })
    return sheets
}

function report(mode) {
    reportMode=mode
    const details=mode==='details'
    $('report-title').textContent=details?'Деталировка кухни':'Предварительная смета'
    $('subtitle').textContent=[$('project-name').textContent,p.width+' × '+p.depth+' мм',issues.length?'Проверить — '+issues.length:''].filter(Boolean).join(' · ')
    $('markup-label').hidden=details
    $('markup').value=p.markup
    const columns=details?['№','Деталь','Материал','Д, мм','Ш, мм','Т, мм','Шт.','Кромка, м']:['Позиция','Кол-во','Цена','Сумма']
    const rows=details?model.parts.map(r=>[r.id,r.name,r.material,num(r.a),num(r.b),r.t,r.n,num(r.edge)]):
        model.rows.map(r=>[r.name,num(r.qty)+' '+r.unit,money(r.price),money(r.sum)])
    const schedule=p.units.map((u,i)=>[i+1,name(u),walls[u.wall],u.x,u.y,u.z,u.w+' × '+u.h+' × '+u.d])
    const placement=['№','Модуль','Стена','Слева','От пола','От стены','Ш × В × Г']
    const openings=['№','Вырез или точка','Слева от начала столешницы','От заднего края','Ширина','Глубина']
    const equipment=['№','Техника','Ширина','Высота','Глубина','От пола','Наклон']
    const fronts=['Модуль','Фасад','Тип','Ручка','Материал','Узор','Рамка / отступ, мм','Шаг, мм','Длина узора, м','Профиль / раскладка','Ручка · центр слева / снизу, угол, длина, вылет']
    const styles=model.fronts.flatMap((_,i)=>editableFronts(i).map(({style,number,color,decorLength,handle,pull})=>[
        i+1,number,faces[style.kind],pull?handles[handle].name.replace('160 мм',num(pull.length)+' мм'):handles[handle]?.name??handles[handle],catalog.boards[color].name,patterns[style.pattern],
        style.kind!=='solid'||style.pattern!=='none'?style.frame:'—',
        ['fluted','lines','grid','diamond'].includes(style.pattern)&&!(style.pattern==='grid'&&style.kind!=='solid'&&style.bars)?style.pitch:'—',num(decorLength/1000),
        style.kind==='solid'&&['frame','double'].includes(style.pattern)&&style.profile&&style.profile!=='flat'?mills[style.profile]+' · '+(style.millWidth??24)+' × '+(style.millDepth??7):
            style.kind!=='solid'&&style.pattern==='grid'&&style.bars?(style.columns??2)+' × '+(style.rows??3)+' · '+(style.barWidth??16)+' мм':'—',
        pull?num(pull.x)+' / '+num(pull.y)+' · '+(style.pullAngle??0)+'° · '+num(pull.length)+' × '+pull.depth:'—',
    ]))
    const summary=details?'<h3>Размещение, мм</h3>'+table(placement,schedule)+(model.cutouts.length?'<h3>Вырезы, мм</h3>'+table(openings,model.cutouts)+note('Отсчёт от начала каждой цельной столешницы. Размеры предварительные, сверьте с монтажными шаблонами.'):'')+(model.equipment.length?'<h3>Техника, мм</h3>'+table(equipment,model.equipment):'')+'<h3>Фасады</h3>'+table(fronts,styles)+'<h3>Заготовки</h3>':''
    const totals=details?'':`<div class="pair">Себестоимость <strong>${money(model.net)}</strong></div><div class="pair">Итого с наценкой ${p.markup}% <strong>${money(model.total)}</strong></div>`
    const display=details?rows:rows.map((row,i)=>{
        const {code,price}=model.rows[i]
        if(!code) return row
        const custom=p.prices.some(r=>r.code===code)
        const input=`<input type="number" min="0" max="10000000" required aria-label="Цена · ${row[0]}" data-price="${code}" class="${custom?'custom-price':''}" value="${price}">`
        return [row[0],row[1],input,row[3]]
    })
    const intro=details?'':note('Здесь можно изменить цены в рублях для этой кухни. Свои цены выделены зелёным. Столешницу и работы настраивайте в разделе «Отделка».')
    $('report-body').innerHTML=issues.map(q=>`<p class="k-warning">${q.message}</p>`).join('')+intro+summary+table(columns,display)+totals+
        note(details?'Предварительно. Перед раскроем проверьте стыки, припуски, кромку и вырезы под технику.':'Материалы и фурнитура по тестовым ценам. Техника, сантехника и работы учитываются только при вводе доплат или стоимости работ.')+
        '<button class="outline" id="csv">Скачать CSV</button>'+(!details&&p.prices.length?' <button class="outline" id="clear-prices">Вернуть цены каталога</button>':'')
    if(details&&p.units.length) $('report-body').append(drawings())
    if($('clear-prices')) $('clear-prices').onclick=()=>{
        edit(()=>p.prices=[])
        report(mode)
    }
    $('csv').onclick=()=>{
        const records=details?[columns,...rows,[],placement,...schedule,[],openings,...model.cutouts,[],equipment,...model.equipment,[],fronts,...styles]:[columns,...rows,['Итого с наценкой','','',model.total]]
        const csv=records.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n')
        const a=document.createElement('a')
        a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}))
        a.download=$('report-title').textContent+'.csv'
        a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    }
    if(!$('report').open) $('report').showModal()
}
$('report-body').onchange=e=>{
    const el=e.target,code=el.dataset.price
    if(!code||!el.reportValidity()) return
    edit(()=>{
        p.prices=p.prices.filter(r=>r.code!==code)
        p.prices.push({code,price:el.valueAsNumber})
    })
    report(reportMode)
}
$('markup').onchange=e=>{
    if(!e.target.reportValidity()) return
    edit(()=>p.markup=e.target.valueAsNumber)
    report(reportMode)
}
bindProject(data,p,()=>snapshot()!==saved,()=>{saved=snapshot()},report)
recallScene()
render()
new ResizeObserver(draw).observe(canvas)

