@extends('layouts.app')
@php($product = $sliding ? 'Шкаф-купе' : 'Распашной шкаф')
@php($routes = $sliding ? 'sliding.' : 'wardrobes.')
@section('title', $product.' · Конструктор')
@section('width','studio')
@push('head')
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="stylesheet" href="{{ asset('css/studio.css') }}">
@endpush
@section('content')
    <header class="studio-head">
        <div><small>Конструктор <span> / </span> {{ $product }}</small><h1 id="project-name">{{ $record?->title ?? ($sliding ? 'Новый шкаф-купе' : 'Новый шкаф') }}</h1></div>
        <div class="tools">
            <button type="button" class="outline" id="details">@include('layouts.icon',['icon'=>'list']) Деталировка</button>
            <button type="button" class="button" id="save">@include('layouts.icon',['icon'=>'save']) Сохранить</button>
        </div>
    </header>
    @include('layouts.project-start',['shelf'=>false])
    <div class="workbench">
        <section class="viewport" aria-label="Просмотр шкафа">
            <div class="view-tools">
                <div class="switcher" id="view">
                    <button data-value="3d" aria-pressed="true">@include('layouts.icon',['icon'=>'cube']) 3D</button>
                    <button data-value="front" aria-pressed="false">Спереди</button>
                </div>
                <button class="outline" id="dimensions" aria-pressed="true">@include('layouts.icon',['icon'=>'size']) Размеры</button>
            </div>
            <canvas id="preview" aria-label="{{ $sliding ? 'Нажмите на створку для сдвига. В виде спереди перетаскивайте створки, в режиме каркаса — полки и блоки ящиков.' : 'Нажмите на дверцу или ящик для открытия. В виде спереди полки можно перетаскивать по высоте.' }}" tabindex="0"></canvas>
            <div class="motion">
                @if($sliding)
                    <select id="access-bay" aria-label="Секция для открывания"></select>
                @endif
                <button id="swing" class="outline">@include('layouts.icon',['icon'=>'cabinet']) <span>Открыть дверцы</span></button>
                <small id="view-hint">Нажмите на дверцу или ящик</small>
            </div>
            <div class="view-bottom">
                <div class="switcher" id="facades" aria-label="Показ фасадов">
                    <button data-value="none" aria-pressed="false">Каркас</button>
                    @unless($sliding)
                        <button data-value="part" aria-pressed="true">Частично</button>
                    @endunless
                    <button data-value="all" aria-pressed="false">Фасады</button>
                </div>
                <div class="switcher zoom">
                    <button id="minus" aria-label="Уменьшить">−</button>
                    <button id="fit" title="Вписать и вернуть ракурс" aria-label="Вписать и вернуть ракурс">@include('layouts.icon',['icon'=>'fit'])</button>
                    <button id="plus" aria-label="Увеличить">+</button>
                </div>
            </div>
        </section>
        <aside class="inspector">
            <div class="tabs" id="tabs">
                @foreach($sliding ? ['shape'=>'Шкаф','sliding'=>'Двери','materials'=>'Материалы','hardware'=>'Фурнитура'] : ['shape'=>'Шкаф','materials'=>'Материалы','mirrors'=>'Зеркала','hardware'=>'Фурнитура'] as $tab=>$label)
                    <button data-value="{{ $tab }}" aria-pressed="{{ $loop->first?'true':'false' }}">{{ $label }}</button>
                @endforeach
                <button data-value="lighting" aria-pressed="false">Свет</button>
            </div>
            <div class="settings">
                <div class="switcher wing-switch" id="wing" hidden aria-label="Редактируемое крыло">
                    <button data-value="left">Левое крыло</button>
                    <button data-value="right">Правое крыло</button>
                </div>
                <section id="shape">
                    <div class="switcher wing-switch" id="layout" aria-label="Форма шкафа">
                        <button data-value="straight">Прямой</button>
                        <button data-value="corner">Угловой 90°</button>
                    </div>
                    <small id="straight-note" class="note" hidden>В прямом варианте сохраняется левый корпус. Чтобы вернуть оба крыла до выхода из редактора, выберите «Угловой 90°».</small>
                    <div id="corner-options" hidden>
                        @unless($sliding)
                            <label>Конструкция угла
                                <select id="joint-type">
                                    <option value="blind">Глухой угол с планками</option>
                                    <option value="access">Полезный Г-образный угол</option>
                                    <option value="diagonal">Пятистенный · диагональный фасад</option>
                                    <option value="fold">Складные двери «гармошка»</option>
                                </select>
                            </label>
                        @endunless
                        <div class="corner-summary">
                            <svg id="corner-plan" role="img" aria-label="План сверху, выбранное крыло выделено"></svg>
                            <div><b>По стенам, мм</b><div id="wall-lengths"></div></div>
                        </div>
                        <div class="sizes">
                            <label><span id="gap-left-title">Отступ слева</span><input id="leftGap" type="number" min="0" required disabled></label>
                            <label><span id="gap-right-title">Отступ справа</span><input id="rightGap" type="number" min="0" required disabled></label>
                        </div>
                        <p class="note" id="blind-note">Отступы от линии соседнего корпуса в мм. Угол закрывают планки в цвет фасадов. За ними пустое пространство. К глубине каждого крыла с задней стенкой добавлено 3 мм.</p>
                        @unless($sliding)
                            <div id="joint-settings" hidden>
                                <p class="note" id="joint-description"></p>
                                <label id="joint-count">Дверей на диагонали
                                    <select id="joint-doors"><option value="1">Одна</option><option value="2">Две</option></select>
                                </label>
                                <label id="joint-direction"><span id="joint-direction-label">Сторона открывания</span>
                                    <select id="joint-side"><option value="left">Слева</option><option value="right">Справа</option></select>
                                </label>
                                <div class="sizes">
                                    <label>Высота, мм<input type="number" min="1" id="joint-height"></label>
                                    <label>Полок в углу<input type="number" min="0" max="12" required id="joint-shelves"></label>
                                </div>
                                <label>Верх полок от пола, мм<input type="text" id="joint-levels" autocomplete="off"></label>
                                <p class="note">Укажите высоты снизу вверх через пробел или оставьте поле пустым для равных проёмов. Высота по умолчанию равна высоте меньшего крыла.</p>
                                <label>Фасады угла
                                    <select id="joint-front">
                                        <option value="">Как у левого крыла</option>
                                        @foreach(config('wardrobe.boards') as $id=>$item)
                                            <option value="{{ $id }}">{{ $item['name'] }}</option>
                                        @endforeach
                                    </select>
                                </label>
                                <p class="note" id="joint-info"></p>
                                <button type="button" class="outline" id="joint-open">Открыть угол</button>
                            </div>
                        @endunless
                        <label>Длина вдоль выбранной стены, мм<input id="wall-length" type="number" min="1" required disabled></label>
                        <p class="note">Меняет ширину выбранного корпуса. Вид спереди показывает только это крыло.</p>
                    </div>
                    <div class="switcher wing-switch" id="installation" aria-label="Тип шкафа">
                        <button data-value="cabinet">Корпусный</button>
                        <button data-value="built-in">Встроенный</button>
                    </div>
                    <section id="niche" hidden aria-label="Состав встроенного шкафа">
                        <div class="pair"><strong>Детали корпуса</strong><button class="auto" id="toggle-panels"></button></div>
                        <div id="shell-panels">
                            @foreach(['left'=>'Левая боковина','right'=>'Правая боковина','top'=>'Крыша','bottom'=>'Дно','back'=>'Задняя стенка ХДФ 3 мм'] as $part=>$label)
                                <label><input type="checkbox" data-panel="{{ $part }}">{{ $label }}</label>
                            @endforeach
                        </div>
                        <details id="fit-editor">
                            <summary>Зазоры и доборы <small>мм</small></summary>
                            <p class="note">Зазор остаётся свободным. Ширина добора прибавляется к нему. Ноль убирает планку.</p>
                            <div class="fit-grid">
                                <span>Сторона</span><span>Зазор</span><span>Добор</span><span>Всего</span>
                                @foreach(['left'=>'Слева','right'=>'Справа','top'=>'Сверху','bottom'=>'Снизу','back'=>'Сзади'] as $side=>$label)
                                    <span>{{ $label }}</span>
                                    @foreach(['clearance'=>'Зазор','filler'=>'Добор'] as $type=>$name)
                                        @if($side==='back' && $type==='filler')
                                            <span>—</span>
                                        @else
                                            <input id="{{ $type }}-{{ $side }}" data-fit="{{ $type }}" data-side="{{ $side }}" type="number" step="1" min="0" max="10000" inputmode="numeric" placeholder="0" aria-label="{{ $name }} {{ mb_strtolower($label) }}, мм">
                                        @endif
                                    @endforeach
                                    <output id="offset-{{ $side }}"></output>
                                @endforeach
                            </div>
                            <div class="pair fit-actions"><button type="button" class="auto" id="fit-copy">Слева → справа</button><button type="button" class="auto" id="fit-reset">Сбросить</button></div>
                            <div id="fill-options" hidden>
                                <label for="fit-joint">Стык доборов</label>
                                <select id="fit-joint">
                                    <option value="vertical">Боковые на всю высоту</option>
                                    <option value="horizontal">Верх и низ на всю ширину</option>
                                </select>
                                <label for="fit-board">Декор доборов</label>
                                <select id="fit-board">
                                    <option value="">Как фасады</option>
                                    @foreach(config('wardrobe.boards') as $id=>$board)
                                        <option value="{{ $id }}">{{ $board['name'] }}</option>
                                    @endforeach
                                </select>
                                <p id="fit-cuts" class="note"></p>
                            </div>
                            <p class="note">Задний зазор добавляется к глубине с учётом ХДФ. Зазоры фасадов и вычеты фурнитуры считаются отдельно.</p>
                            @unless($sliding)
                                <details id="reveal-editor">
                                    <summary>Зазоры по краям фасадов</summary>
                                    <div class="fit-reveals">
                                        @foreach(['left'=>'Слева','right'=>'Справа','top'=>'Сверху','bottom'=>'Снизу'] as $side=>$label)
                                            <label>{{ $label }}<input id="reveal-{{ $side }}" data-fit="reveal" data-side="{{ $side }}" type="number" step="1" min="1" inputmode="numeric"></label>
                                        @endforeach
                                    </div>
                                    <p class="note">Пустое поле — авто. Отступ от края шкафа до фасада меняет наложение, ширина секций сохраняется. Между створками 2 мм.</p>
                                </details>
                            @endunless
                        </details>
                        <p id="fit-result" aria-live="polite"></p>
                        <p id="niche-opening" aria-live="polite"></p>
                        <p class="note" id="fit-support" hidden></p>
                        @unless($sliding)
                            <p id="post-note" class="note"></p>
                            <p id="gap-note" class="note"></p>
                        @endunless
                        <p id="niche-hint" class="note">Пунктиром показаны границы ниши.</p>
                        <p id="niche-corner" class="field-error" hidden>Со стороны угла нет боковины. Проверьте опору для наполнения и упор двери.</p>
                        <details id="niche-mount">
                            <summary>Замер и крепление</summary>
                            <p class="note">Замерьте нишу в нескольких точках. Введите наименьшую ширину и высоту до вычета зазоров и доборов. Глубину корпуса указывайте без ХДФ и заднего зазора.</p>
                            <p class="note" id="mount-note"></p>
                        </details>
                    </section>
                    <h2><span id="size-title">Габариты</span> <small>мм</small></h2>
                    <p class="note" id="niche-size-note" hidden>Ширина и высота ниши до вычетов, глубина корпуса.</p>
                    <div class="sizes">
                        @foreach(['width'=>'Ширина','height'=>'Высота','depth'=>'Глубина'] as $key=>$label)
                            <label>{{ $label }}<input type="number" id="{{ $key }}" min="{{ $key==='depth'?21:1 }}" required inputmode="numeric"></label>
                        @endforeach
                    </div>
                    <p class="field-error" id="size-error" role="alert"></p>
                    @if($sliding)
                        <small class="note" id="usable-depth"></small>
                    @else
                        <small class="note">Глубина корпуса без фасадов и ХДФ</small>
                    @endif
                    <div class="pair">ЛДСП, мм <div class="switcher" id="thickness"><button data-value="16">16</button><button data-value="18">18</button></div></div>
                    @include('wardrobes.ends')
                    <hr>
                    <div class="sizes" id="base-fields">
                        <label>Цоколь, мм<input id="plinth" min="0" type="number" required></label>
                        <label>Утопление, мм<input id="inset" min="0" type="number" required></label>
                    </div>
                    <p class="note" id="base-note">Высота 0 мм убирает цоколь. Утопление от переднего края корпуса.</p>
                    <div class="pair section-head"><h2>Секции</h2><button class="auto" id="equal">Поровну</button>
                        <div class="switcher stepper"><button id="remove-bay" aria-label="Убрать секцию">−</button><output id="count"></output><button id="add-bay" aria-label="Добавить секцию">+</button></div>
                    </div>
                    <div id="bays" aria-label="Секции слева направо"></div>
                    <div class="pair custom"><label for="opening">Проём, мм</label><button class="auto" id="auto-width">Авто</button><input id="opening" type="number" min="10" inputmode="numeric" required></div>
                    <small class="note" id="bay-note"></small>
                    @unless($sliding)
                        <label class="pair" for="paired">Две створки на секцию<input id="paired" type="checkbox" role="switch"></label>
                    @endunless
                    @foreach (['upper', 'lower'] as $side)
                        <section id="{{ $side }}-panel" hidden>
                            <div class="pair"><strong>{{ $side === 'upper' ? 'Общий верх' : 'Общий низ' }}</strong><button class="auto" id="{{ $side }}-toggle" type="button">{{ $side === 'upper' ? 'Объединить сверху' : 'Объединить снизу' }}</button></div>
                            <div id="{{ $side }}-fields" hidden>
                                <div class="pair"><label for="{{ $side }}-span" id="{{ $side }}-start">Секции</label><select id="{{ $side }}-span"></select></div>
                                @unless($sliding)
                                <div class="pair"><label for="{{ $side }}-type">{{ $side === 'upper' ? 'Антресоль' : 'Наполнение' }}</label><select id="{{ $side }}-type">
                                    @if ($side === 'lower')
                                        <option value="drawers">Общие ящики</option>
                                    @endif
                                    <option value="doors">Распашные двери</option>
                                    <option value="open">Открытая ниша</option>
                                </select></div>
                                <div class="pair" id="{{ $side }}-door-row">
                                    <label for="{{ $side }}-doors">Дверцы, шт.</label>
                                    <select id="{{ $side }}-doors">
                                        <option value="auto">По секциям</option>
                                        @for ($number = 1; $number <= 12; $number++)
                                            <option value="{{ $number }}">{{ $number }}</option>
                                        @endfor
                                        <option value="equal">2 поровну</option>
                                    </select>
                                </div>
                                <p class="note" id="{{ $side }}-door-info"></p>
                                @endunless
                                <div class="pair custom"><label for="{{ $side }}-level">{{ $side === 'upper' ? 'Чистая высота, мм' : 'Стык от пола, мм' }}</label><input id="{{ $side }}-level" type="number" step="1" inputmode="numeric" required></div>
                                <div class="pair custom"><label for="{{ $side }}-count" id="{{ $side }}-label">Полки</label><input id="{{ $side }}-count" type="number" step="1" inputmode="numeric" required></div>
                            </div>
                            <p class="note" id="{{ $side }}-note"></p>
                        </section>
                    @endforeach
                    @unless($sliding)
                    <div class="pair"><strong>Фасады секции</strong><button class="auto" type="button" id="split-add">+ Разделить фасад</button></div>
                    <div id="split-fields"></div>
                    <p class="note" id="split-info"></p>
                    @endunless
                    <div class="pair"><button id="shelf-toggle" type="button" aria-expanded="false" aria-controls="shelf-panel">Высоты полок @include('layouts.icon',['icon'=>'arrow'])</button>
                        <div class="switcher stepper"><button id="less" aria-label="Убрать полку">−</button><output id="shelves"></output><button id="more" aria-label="Добавить полку">+</button></div>
                    </div>
                    <section id="shelf-panel" hidden>
                        <div class="shelf-head">
                            <strong id="shelf-section"></strong>
                            <button type="button" class="auto" id="auto-shelves" aria-label="Авторасстановка полок">Авто</button>
                        </div>
                        <p class="note" id="shelf-guide">Размеры в мм. Укажите высоту до верха полки или чистый проём над ней.</p>
                        <div id="shelf-grid">
                            <div class="shelf-row shelf-titles"><span>Полка</span><span>От пола</span><span>Проём ↕</span></div>
                            <div id="shelf-rows"></div>
                            <p class="note" id="block-gaps" hidden></p>
                            <div class="shelf-row shelf-foot">
                                <label for="shelf-bottom">Под нижней полкой</label>
                                <input id="shelf-bottom" class="shelf-gap" type="number" step="1" min="0" required inputmode="numeric" aria-label="Чистый проём под нижней полкой, мм">
                            </div>
                        </div>
                        <p class="note" id="shelf-empty" hidden>Добавьте полку кнопкой «+».</p>
                    </section>
                    <div id="drawer-blocks" hidden>
                        <div class="pair"><strong>Блоки ящиков</strong><button class="auto" id="block-add">+ Добавить блок</button></div>
                        <div id="block-list"></div>
                        <button id="block-remove">Удалить выбранный блок</button>
                        <p id="block-note" class="note" role="status"></p>
                    </div>
                    <div class="pair">Выдвижные ящики
                        <div class="switcher stepper"><button id="fewer-drawers" aria-label="Убрать ящик">−</button><output id="drawers"></output><button id="more-drawers" aria-label="Добавить ящик">+</button></div>
                    </div>
                    @if($sliding)
                        <p id="drawer-access" class="note" role="status"></p>
                    @else
                    <div class="pair" id="drawer-placement" hidden>Ящики
                        <div class="switcher" id="drawer-mode"><button data-value="outer">Снаружи</button><button data-value="inner">За дверью</button></div>
                    </div>
                    @endif
                    <div class="pair custom" id="pitch-row" hidden><label for="pitch">Шаг ящиков, мм</label><input id="pitch" type="number" min="60" required inputmode="numeric"></div>
                    <section id="drawer-settings" hidden>
                        <div class="pair">Высоты фасадов, мм <button class="auto" id="drawer-reset">По шагу</button></div>
                        <div class="sizes" id="drawer-fields"></div>
                        <p class="note">Сверху вниз. Зазоры 2 мм добавляются автоматически.</p>
                        <div id="drawer-location">
                            <div class="pair custom"><label for="drawer-base">Низ блока, мм</label><button class="auto" id="drawer-floor">На дно</button><input id="drawer-base" type="number" inputmode="numeric" required></div>
                            <input type="range" id="drawer-slider" aria-label="Положение блока ящиков от пола">
                            <p class="note" id="drawer-info"></p>
                            <div id="drawer-gaps">
                                <div class="pair custom"><label for="gap-above">Над блоком, мм</label><input id="gap-above" type="number" min="0" required inputmode="numeric"></div>
                                <div class="pair custom"><label for="gap-below">Под блоком, мм</label><input id="gap-below" type="number" min="0" required inputmode="numeric"></div>
                                <p class="note">Чистые проёмы до соседних плит. При вводе или перетаскивании блока высоты полок фиксируются.</p>
                            </div>
                        </div>
                    </section>
                    <label class="pair" for="rail">Штанга для одежды <input type="checkbox" id="rail" role="switch"></label>
                    <div id="rail-row" hidden>
                        <div class="pair custom"><label for="rail-height">Ось от пола, мм</label><button class="auto" id="auto-rail">Авто</button><input id="rail-height" type="number" min="1" required inputmode="numeric"></div>
                        <input type="range" id="rod-slider" aria-label="Высота штанги от пола">
                    </div>
                    <div class="bay-actions"><button class="outline" id="one-door"></button><button class="outline" id="one-drawer" hidden></button></div>
                </section>
                <section id="materials" hidden>
                    <details class="decor-options">
                        <summary>Боковины, наполнение и цоколь</summary>
                        @foreach(['leftBoard'=>'Левая боковина','rightBoard'=>'Правая боковина','interior'=>'Наполнение','plinthBoard'=>'Цоколь'] as $key=>$name)
                            <label for="{{ $key }}">{{ $name }}</label>
                            <select id="{{ $key }}"><option value="">Как корпус</option></select>
                        @endforeach
                        <p class="note">{{ $sliding ? 'Отдельные вставки выбирайте во вкладке «Двери», фасады ящиков — в «Фурнитуре».' : 'Декор отдельной двери или ящика можно выбрать в разделе «Фурнитура».' }}</p>
                    </details>
                    <div class="palette-tools">
                        <div id="palette-target">
                            @foreach(['body'=>'Корпус','front'=>'Фасады'] as $key=>$name)
                                <button data-value="{{ $key }}" aria-label="Материал · {{ $name }}"><i></i><span>{{ $name }}<strong></strong></span></button>
                            @endforeach
                        </div>
                        <input type="search" id="palette-search" placeholder="Поиск по названию декора" aria-label="Поиск по названию декора">
                        <div id="palette-groups">
                            @foreach(config('wardrobe.board_groups') as $key=>$name)
                                <button data-value="{{ $key }}" aria-pressed="false">{{ $name }}</button>
                            @endforeach
                        </div>
                        <div class="palette-status"><span id="palette-count" role="status"></span><button id="palette-reset">Сбросить</button></div>
                    </div>
                    <div class="swatches" id="palette">
                        @foreach(config('wardrobe.boards') as $id=>$item)
                            <button data-value="{{ $id }}" data-group="{{ $item['group'] }}">
                                <i class="{{ isset($item['wood'])?'wood':'' }}" style="background-color:{{ $item['color'] }}"></i>{{ $item['name'] }}
                            </button>
                        @endforeach
                    </div>
                    <p class="note">Цвет на экране примерный. Сверьте его с образцом поставщика. <span id="back-note">Задняя стенка — белый ХДФ 3 мм.</span> Кромка ПВХ 1 мм.</p>
                </section>
                @if($sliding)
                    @include('wardrobes.sliding')
                @else
                <section id="mirrors" hidden>
                    <h2>Зеркала на дверях <small id="mirror-count"></small></h2>
                    <div class="mirror-actions">
                        <button class="outline" id="mirror-all">На все двери</button>
                        <button id="mirror-clear">Снять все</button>
                    </div>
                    <p class="note">Выберите дверь слева направо</p>
                    <div id="mirror-doors" aria-label="Двери слева направо"></div>
                    <label class="pair" for="mirror-enabled"><strong id="mirror-label"></strong><input type="checkbox" id="mirror-enabled" role="switch"></label>
                    <p class="note" id="mirror-door-size"></p>
                    <div id="mirror-options" hidden>
                        <div class="pair"><strong>Размер, мм</strong><button class="auto" id="mirror-full">Весь фасад</button></div>
                        <div class="sizes">
                            <label>Ширина<input id="mirror-width" aria-label="Ширина зеркала, мм" type="number" min="1" required inputmode="numeric"></label>
                            <label>Высота<input id="mirror-height" aria-label="Высота зеркала, мм" type="number" min="1" required inputmode="numeric"></label>
                        </div>
                        <div class="pair"><strong>Отступы, мм</strong><button class="auto" id="mirror-center">По центру</button></div>
                        <div class="sizes">
                            <label>Слева<input id="mirror-left" aria-label="Отступ зеркала слева, мм" type="number" min="0" required inputmode="numeric"></label>
                            <label>Сверху<input id="mirror-top" aria-label="Отступ зеркала сверху, мм" type="number" min="0" required inputmode="numeric"></label>
                        </div>
                        <p class="note" id="mirror-margins"></p>
                        <button class="outline" id="mirror-copy">Повторить на всех дверях</button>
                        <p class="note" id="mirror-copy-note" role="status"></p>
                    </div>
                    <hr>
                    <p class="note">Накладное зеркало 4 мм поверх ЛДСП. Размер двери учитывает расположение ящиков.</p>
                </section>
                @endif
                <section id="hardware" hidden>
                    <h2>Фурнитура</h2>
                    @foreach($sliding ? ['handle'=>'Ручки ящиков'] : ['hinge'=>'Петли','handle'=>'Ручки по умолчанию'] as $key=>$name)
                        <label for="{{ $key }}">{{ $name }}</label>
                        <select id="{{ $key }}">
                            @foreach(config('wardrobe.'.$key.'s') as $id=>$item)
                                <option value="{{ $id }}">{{ $item['name'] }} · {{ $item['price'] }} ₽</option>
                            @endforeach
                        </select>
                    @endforeach
                    <hr>
                    <div id="face-editor">
                        <h2>Отдельный фасад</h2>
                        <label for="face-id">{{ $sliding ? 'Внутренний ящик' : 'Дверь или ящик' }}</label>
                        <select id="face-id"></select>
                        <div class="pair"><span class="note" id="face-size"></span><button class="auto" type="button" id="face-open">Открыть</button></div>
                        @unless($sliding)
                        <div id="opening-row">
                            <label for="face-opening">Открывание</label>
                            <select id="face-opening">
                                <option value="">Автоматически</option>
                                <option value="left">Петли слева</option>
                                <option value="right">Петли справа</option>
                                <option value="down">Откидной вниз</option>
                            </select>
                            <p id="hinge-note" class="note" aria-live="polite"></p>
                        </div>
                        @endunless
                        <label for="face-board">Декор фасада</label>
                        <select id="face-board"><option value="">Общий декор</option></select>
                        <label for="face-kind">Ручка</label>
                        <select id="face-kind">
                            <option value="bar">Скоба</option><option value="profile">Рейлинг</option>
                            <option value="knob">Кнопка</option><option value="none">Без ручки</option>
                            <option value="push">Push-to-open</option>
                        </select>
                        <div id="pull-options">
                            <label for="face-finish">Цвет ручки</label>
                            <select id="face-finish">
                                <option value="">По умолчанию</option><option value="black">Чёрный</option>
                                <option value="brass">Латунь</option><option value="steel">Сталь</option>
                            </select>
                            <div id="bar-options">
                                <label for="face-axis">Направление</label>
                                <select id="face-axis"><option value="">Автоматически</option><option value="vertical">Вертикально</option><option value="horizontal">Горизонтально</option></select>
                                <div class="pair custom"><label for="face-length">Длина, мм</label><input id="face-length" type="number" min="1"></div>
                            </div>
                            <div class="pair"><strong>Центр ручки, мм</strong><button class="auto" id="pull-auto">Авто</button></div>
                            <div class="sizes">
                                <label>От левого края<input id="face-x" type="number" min="0"></label>
                                <label>От верха<input id="face-y" type="number" min="0"></label>
                            </div>
                            <p class="note" id="pull-note"></p>
                        </div>
                        <button class="outline" type="button" id="face-reset">Сбросить настройки фасада</button>
                    </div>
                    <hr><h2 id="hardware-title">Комплектующие</h2><div id="parts-count"></div>
                    <small class="note">{{ $sliding ? 'По комплекту роликов и стопору на створку. Сверьте нагрузку с паспортом системы.' : 'Количество петель ориентировочное. Уточните по массе фасада и паспорту фурнитуры.' }}</small>
                </section>
                @include('wardrobes.lighting')
                <p id="warning" role="status" hidden></p>
            </div>
            <div class="quote">
                <p id="geometry-error" class="field-error" role="alert"></p>
                @if($sliding)
                    <button id="access-warning" type="button" hidden></button>
                @endif
                <div class="pair"><span id="price-title">Цена с наценкой</span><strong id="total"></strong></div>
                <div class="pair"><small>Тестовые цены</small><button id="estimate">Смета и наценка ↗</button></div>
            </div>
        </aside>
    </div>
    @include('layouts.project-dialogs',['defaultTitle'=>$product])
    <script>
        window.wardrobeData = {{ Illuminate\Support\Js::from(['sliding'=>$sliding,'settings'=>$settings,'catalog'=>config('wardrobe'),'store'=>route($routes.'store'),'update'=>$record?route($routes.'update',$record->id):null]) }};
    </script>
    <script type="module" src="{{ asset('js/studio.js') }}"></script>
@endsection
