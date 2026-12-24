import {moduleNames} from './wardrobe-module.js'
import {table} from './project.js'

const el=id=>document.getElementById(id)
const field=key=>el('joint-'+key)

export function bindJoint(project,view,refresh,open) {
    let previous,blind
    function setup() {
        const c=project.corner
        if(!c) return
        const m=c.module
        field('type').value=m?.type??'blind'
        field('settings').hidden=!m
        el('blind-note').hidden=!!m
        el('gap-left-title').textContent=m?'Слева, мм':'Отступ слева'
        el('gap-right-title').textContent=m?'Справа, мм':'Отступ справа'
        for(const key of ['leftGap','rightGap']) el(key).value=c[key]
        if(!m) return
        for(const key of ['side','doors','height','shelves','front']) field(key).value=m[key]??''
        field('levels').value=m.levels?.join(' ')??''
        direction(m)
    }
    function direction(m) {
        field('count').hidden=m.type!=='diagonal'
        field('direction').hidden=m.type==='diagonal' && Number(m.doors)===2
        field('direction-label').textContent={access:'Сторона доступа',fold:'Сторона складывания',diagonal:'Сторона петель'}[m.type]
        field('description').textContent='Размеры от торцов крыльев до пересечения линий корпусов. '+{
            access:'Одна дверца и неподвижная панель. Г-образные полки доступны через дверцу.',
            fold:'Две створки соединены петлями. Угловой проём без стойки.',
            diagonal:'Двери соединяют торцы крыльев по диагонали. Полки пятиугольные.'
        }[m.type]
    }
    field('type').onchange=()=>{
        const c=project.corner,type=field('type').value
        if(type==='blind') {
            previous={leftGap:c.leftGap,rightGap:c.rightGap,module:c.module}
            delete c.module
            Object.assign(c,blind??{leftGap:80,rightGap:80})
        } else {
            if(!c.module) {
                blind={leftGap:c.leftGap,rightGap:c.rightGap}
                Object.assign(c,previous??{leftGap:c.leftGap>=240?c.leftGap:450,rightGap:c.rightGap>=240?c.rightGap:450,
                    module:{side:'left',doors:1,shelves:3}})
            }
            c.module.type=type
        }
        setup()
        view.motion.clear()
        open(false)
        refresh()
    }
    for(const key of ['doors','side','shelves','height','levels','front']) {
        const input=field(key)
        input.oninput=()=>{
            const m=project.corner.module
            if(key==='shelves') {
                delete m.levels
                field('levels').value=''
            }
            if(key==='levels') {
                if(input.value.trim()) m.levels=input.value.trim().split(/[\s,;]+/).map(Number)
                else delete m.levels
            } else if(!input.value && key!=='shelves' && !input.validity.badInput) delete m[key]
            else m[key]=['side','front'].includes(key)?input.value:Number(input.value||-1)
            direction(m)
            view.motion.clear()
            refresh()
        }
    }
    field('open').onclick=()=>open(!['corner','corner-right'].some(key=>view.motion.get(key)?.target===1))
    return {setup,render(assembly,svg){
        const m=assembly.module
        if(!m) return
        const x=assembly.left.model.totalWidth,y=assembly.rightWall-assembly.right.model.totalWidth-m.b
        const path='M0 0 L'+(m.diagonal?'':m.a+' 0 ')+m.a+' '+m.b
        svg.innerHTML+='<g transform="translate('+x+' '+y+')"><path fill="#e9d8bd" d="'+path+' H'+m.w+' V'+(-m.d)+' H0 Z"/>'+
            '<path fill="none" stroke="#99652d" stroke-width="3" vector-effect="non-scaling-stroke" d="'+path+'"/></g>'
        field('height').placeholder=Math.min(project.height,project.corner.right.height)
        field('levels').placeholder=m.levels.join(' ')||'Нет полок'
        field('info').textContent='Узел '+m.w+' × '+m.depth+' × '+m.h+' мм без ХДФ. Ширина фасадов '+m.widths.join(' / ')+' мм.'+
            (m.diagonal?' Угол к левому крылу '+m.angle.toFixed(1)+'°.':'')+' Корпус, цоколь и ручки по умолчанию от левого крыла.'
    }}
}

export function moduleReport(m,config,catalog,details,rubles,num) {
    const title='<h3>'+moduleNames[m.type]+' · '+m.w+' × '+m.depth+' × '+m.h+' мм</h3>'
    if(!details) return title+table(['Позиция','Количество','Цена','Сумма'],m.quote.lines.map(r=>
        [r.name,num(r.quantity)+' '+r.unit,rubles(r.price),rubles(r.sum)]))+
        '<div class="pair">Угловой модуль <b>'+rubles(m.quote.cost)+'</b></div>'
    const cut=m.diagonal?'Скос '+(m.contour[1][0]-m.t).toFixed(1)+' × '+(m.b-m.t-m.contour[0][1]).toFixed(1)+' мм, угол '+m.angle.toFixed(1)+'°':
        'Г-образный вырез '+(m.a-m.t)+' × '+(m.b-m.t)+' мм'
    return title+table(['Деталь','Материал','Заготовка, мм','Кол-во','Кромка / шт.'],m.parts.map(p=>[p.name,
        p.material==='back'?'ХДФ 3 мм':catalog.boards[p.decor||config[p.material]].name,p.length+' × '+p.width,p.count,p.edge+' мм']))+
        '<p class="note">'+cut+' на дне, крышке и полках со стороны фасадов. '+(m.levels.length?'Верх полок от пола '+m.levels.join(' / ')+' мм. ':'Без полок. ')+
        (m.paired?'Две распашные двери. ':(m.fold?'Складывание ':m.diagonal?'Петли ':'Доступ ')+(m.reverse?'справа. ':'слева. '))+
        'Расчёт по прямоугольным заготовкам. Уточните зазоры, присадку, опоры и размеры створок по выбранным петлям.</p>'
}
