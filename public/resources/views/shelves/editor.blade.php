@extends('layouts.app')
@section('title','Полки · Конструктор')
@section('width','studio shelves')
@push('head')
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="stylesheet" href="{{ asset('css/studio.css') }}">
    <link rel="stylesheet" href="{{ asset('css/shelves.css') }}">
@endpush
@section('content')
    <header class="studio-head">
        <div><small>Конструктор <span> / </span> Полки</small><h1 id="project-name">{{ $record?->title ?? 'Новые полки' }}</h1></div>
        <div class="tools">
            <button class="outline" id="details">@include('layouts.icon',['icon'=>'list']) Деталировка</button>
            <button class="button" id="save">@include('layouts.icon',['icon'=>'save']) Сохранить</button>
        </div>
    </header>
    @include('layouts.project-start',['shelf'=>true])
    <div class="workbench">
        <section class="viewport" aria-label="Просмотр полок">
            <div class="view-tools">
                <div class="switcher" id="view">
                    @foreach(['3d'=>'3D','front'=>'Спереди','top'=>'Сверху','side'=>'Сбоку'] as $mode=>$label)
                        <button data-value="{{ $mode }}" aria-pressed="{{ $loop->first?'true':'false' }}">{{ $label }}</button>
                    @endforeach
                </div>
                <button class="outline" id="dimensions" aria-pressed="true" aria-label="Размеры">@include('layouts.icon',['icon'=>'size']) <span>Размеры</span></button>
                <button class="outline" id="toggle-light" aria-pressed="true" hidden>Свет</button>
            </div>
            <canvas id="preview" aria-label="Выберите проём для наполнения или деталь для редактирования. В 3D перетаскивание вращает проект, на чертеже перемещает деталь." tabindex="0"></canvas>
            <div class="motion">
                <button class="outline" id="select-opening">+ В проём</button>
                <button class="outline" id="show-fronts" hidden>Скрыть фасады</button>
                <button class="outline" id="open-all" hidden>Открыть все</button>
                <small id="view-hint"></small>
            </div>
            <div class="view-bottom">
                <div class="switcher">
                    <button id="undo" aria-label="Отменить" title="Отменить">@include('layouts.icon',['icon'=>'reset'])</button>
                    <button id="redo" aria-label="Повторить" title="Повторить">@include('layouts.icon',['icon'=>'reset'])</button>
                    <button id="flip" aria-label="Отразить слева направо" title="Отразить слева направо"><svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20" stroke-dasharray="3 2"/><path d="M9 5v14H2zM15 5v14h7z"/></svg></button>
                </div>
                <strong id="overall"></strong>
                <div class="switcher zoom">
                    <button id="minus" aria-label="Уменьшить">−</button>
                    <button id="fit" aria-label="Вписать и вернуть ракурс">@include('layouts.icon',['icon'=>'fit'])</button>
                    <button id="plus" aria-label="Увеличить">+</button>
                </div>
            </div>
        </section>
        <aside class="inspector">
            <div id="wing-bar" hidden>
                <div id="wing-switch">
                    <button data-value="left">Левая сторона<small id="left-size"></small></button>
                    <button data-value="right"><span id="right-label">Правая сторона</span><small id="right-size"></small></button>
                    <button data-value="end" hidden>Правая стена<small id="end-size"></small></button>
                </div>
                <p id="joint-warning" class="note" role="status"></p>
                <button id="clear-joint" class="auto" hidden>Оставить место для фасадов</button>
            </div>
            <div class="tabs" id="tabs">
                <button data-value="layout">Схема</button>
                <button data-value="opening">Проём</button>
                <button data-value="parts">Детали <span id="part-count"></span></button>
                <button data-value="materials">Материалы</button>
                <button data-value="equipment">Оснащение</button>
            </div>
            <div class="settings">
                <section id="layout">
                    <h2 id="layout-title">Конструкция</h2>
                    <button class="outline full" id="edit-stairs" hidden>Настроить секции под лестницей ↓</button>
                    <div id="templates">
                        @foreach([
                            'single'=>['Одна полка','M3 13h30'],
                            'wall'=>['Настенные','M3 4h30M3 13h30M3 22h30'],
                            'box'=>['Короб','M3 5h30v16H3z'],
                            'rack'=>['Стеллаж','M4 2h28v22H4zM13 2v22M23 2v22M4 13h28'],
                            'steps'=>['Лесенка','M3 23v-7h10V9h10V2h10v21zM13 16v7M23 9v14M13 16h20M23 9h10'],
                            'zigzag'=>['Зигзаг','M5 2h26v7H5v7h26v7H5'],
                            'corner'=>['Угловые','M3 3h30v7H12v13H3z'],
                            'cornerRack'=>['Угловой стеллаж','M2 5l13-3 19 4v17l-19-4-13 3zM15 2v17M2 11l13-3 19 4M2 17l13-3 19 4'],
                            'offset'=>['Смещение','M3 2h30v22H3zM3 13h30M13 2v11M23 13v11'],
                            'bookcase'=>['Книжный','M7 2h22v22H7zM7 7h22M7 12h22M7 17h22M18 17v7M15 20v1M21 20v1'],
                        ] as $key=>[$name,$path])
                            <button data-value="{{ $key }}"><svg aria-hidden="true" viewBox="0 0 36 26"><path d="{{ $path }}"/></svg>{{ $name }}</button>
                        @endforeach
                    </div>
                    <details id="special-group">
                        <summary>Нестандартные стеллажи</summary>
                        <div id="special-templates">
                            @foreach([
                                'stairs'=>['Под лестницу','M3 23V16H11V12H19V7H26V3H33V23ZM11 16V23M19 12V23M26 7V23'],
                                'attic'=>['Мансарда','M3 23V13L33 2V23ZM13 10V23M23 6V23M3 18H33'],
                                'tv'=>['Вокруг ТВ','M2 3H34V23H2ZM9 3V23M27 3V23M9 8H27M9 18H27'],
                                'window'=>['Вокруг окна','M2 2H34V24H2ZM10 2V24M26 2V24M10 6H26M10 20H26M18 6V20'],
                                'doorway'=>['Вокруг двери','M2 23V2H34V23H25V7H11V23ZM2 7H34M2 15H11M25 15H34'],
                                'desk'=>['Со столом','M2 23V2H34V23H27V7H9V23ZM9 16H27M2 10H9M27 10H34'],
                                'screen'=>['Перегородка','M2 3H34V23H2ZM2 10H34M2 17H34M11 3V10M23 10V17M15 17V23'],
                                'honey'=>['Соты','M2 8L6 2H14L18 8L14 14H6ZM18 8H26L30 14L26 20H18L14 14'],
                                'floating'=>['Парящие','M3 5H33M3 13H33M3 21H33M5 5V7M5 13V15M5 21V23'],
                                'wrap'=>['На три стены','M2 23V3H34V23H27V10H9V23Z'],
                            ] as $key=>[$name,$path])
                                <button data-value="{{ $key }}"><svg aria-hidden="true" viewBox="0 0 36 26"><path d="{{ $path }}"/></svg>{{ $name }}</button>
                            @endforeach
                        </div>
                    </details>
                    <div class="equipment-actions">
                        <button class="outline" id="edit-support">Цоколь и ножки</button>
                        <button class="outline" id="edit-light">Подсветка</button>
                    </div>
                    <button class="outline full" id="add-wing">+ Добавить левую сторону к проекту</button>
                    <div id="corner-controls" hidden>
                        <label for="wing-layout">Конструкция стороны</label>
                        <select id="wing-layout"></select>
                        <div class="sizes">
                            <label>От пола, мм<input id="wing-lift" type="number" min="0" max="10000" required></label>
                            <label>По стене, мм<input id="wing-length" type="number" min="1" max="30000" required></label>
                        </div>
                        <p class="note" id="wing-info"></p>
                        <div class="pair"><label for="joint">Стык в углу</label><select id="joint"></select></div>
                        <div class="pair custom"><label for="joint-gap">Зазор у стыка, мм</label><input id="joint-gap" type="number" min="0" max="3000" required></div>
                        <label class="pair">Показать стены в 3D<input id="room-walls" type="checkbox"></label>
                    </div>
                    <button class="outline full contour-open" id="layout-contour"><svg viewBox="0 0 24 24" class="icon" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 20V4h18v5a11 11 0 0 1-11 11z"/></svg> Форма и радиусы полки</button>
                    <section id="stair-editor" hidden>
                        <div class="pair custom">
                            <label for="stair-columns"><strong>Секции под лестницей</strong></label>
                            <input id="stair-columns" type="number" min="1" max="10" required>
                        </div>
                        <p class="note">Выберите секцию на схеме. Нумерация слева направо.</p>
                        <div id="stair-map" aria-label="Выбор секции"></div>
                        <div class="pair"><strong id="stair-title"></strong><small>мм</small></div>
                        <div class="sizes">
                            <label>Ширина<input id="stair-width" type="number" min="1" max="10000" required></label>
                            <label>Высота<input id="stair-height" type="number" min="1" max="10000" required></label>
                            <label>Полок<input id="stair-count" type="number" min="0" max="12" required></label>
                        </div>
                        <p class="note">Ширина между стойками. Высота с дном и крышкой, без основания. Количество внутренних полок.</p>
                        <div class="pair"><strong>Просветы снизу вверх</strong><small>мм</small></div>
                        <label class="pair" id="stair-lock-label">Сохранять высоту секции<input id="stair-lock" type="checkbox" checked></label>
                        <p id="stair-hint" class="note"></p>
                        <div id="stair-gaps"></div>
                        <p id="stair-error" class="field-error" role="alert"></p>
                        <button class="outline full" id="stair-even">Распределить полки поровну</button>
                        <p class="note" id="stair-summary"></p>
                        <button id="stair-auto" class="outline full" hidden>Вернуть автоматическую разбивку</button>
                    </section>
                    <form id="scheme">
                        <div class="pair"><strong>Габариты, мм</strong><select name="thickness" aria-label="Толщина плит"><option value="16">16 мм</option><option value="18" selected>18 мм</option></select></div>
                        <div class="sizes">
                            @foreach(['width'=>'Ширина','height'=>'Высота','depth'=>'Глубина'] as $key=>$name)
                                <label><span id="scheme-{{ $key }}">{{ $name }}</span><input type="number" name="{{ $key }}" min="1" max="10000" required></label>
                            @endforeach
                        </div>
                        <div class="pair custom"><label for="base">Нижний проём, мм</label><input id="base" name="base" type="number" min="64" max="9999" required></div>
                        @foreach(['low'=>'Низкая сторона','span'=>'Ширина ниши','sill'=>'Низ ниши','clear'=>'Высота ниши','worktop'=>'Глубина стола','space'=>'Зазор между сотами'] as $key=>$name)
                            <div class="pair custom" hidden><label for="special-{{ $key }}">{{ $name }}, мм</label><input id="special-{{ $key }}" name="{{ $key }}" type="number" min="{{ $key==='space'?0:1 }}" max="10000" required></div>
                        @endforeach
                        <p id="special-note" class="note"></p>
                        @foreach(['rows'=>'Ярусы','columns'=>'Секции','arm'=>'Ширина крыла, мм'] as $key=>$name)
                            <div class="pair custom"><label for="{{ $key }}">{{ $name }}</label><input id="{{ $key }}" name="{{ $key }}" type="number" required min="1" max="{{ $key==='arm'?9999:10 }}"></div>
                        @endforeach
                        <label class="pair">Задняя стенка из ЛДСП<input type="checkbox" name="back"></label>
                        <p id="scheme-error" class="field-error" role="alert"></p>
                        <p class="note" id="scheme-note"></p>
                        <button id="apply" class="button full">Построить заново</button>
                    </form>
                    <details id="wing-levels" hidden>
                        <summary>Высоты отдельных полок</summary>
                        <p class="note">Расстояние от пола до нижней грани, мм. Нумерация снизу вверх, секции слева направо при виде спереди.</p>
                        <div id="level-list"></div>
                        <p class="field-error" id="level-error" role="alert"></p>
                        <button class="outline full" id="reset-levels">Распределить равномерно</button>
                    </details>
                    <button class="outline full" id="edit-parts">Настроить детали →</button>
                    <button class="outline full" id="drop-wing" hidden>Оставить только выбранную сторону</button>
                </section>
                @include('shelves.opening')
                @include('shelves.equipment')
                <section id="parts" hidden>
                    <h2>Выбранная деталь <small>мм</small></h2>
                    <div class="part-nav">
                        <button class="outline" id="prev" aria-label="Предыдущая деталь">‹</button>
                        <select id="part" aria-label="Выбрать деталь"></select>
                        <button class="outline" id="next" aria-label="Следующая деталь">›</button>
                    </div>
                    <button class="outline full contour-open" id="part-contour">Форма и радиусы полки</button>
                    <div id="part-fields">
                        <div class="sizes">
                            @foreach(['width'=>'Ширина','height'=>'Высота','depth'=>'Глубина'] as $key=>$name)
                                <label>{{ $name }}<input id="{{ $key }}" type="number" min="1" max="10000" required><select id="{{ $key }}-t" aria-label="Толщина, мм" hidden><option>16</option><option>18</option></select></label>
                            @endforeach
                        </div>
                        <div class="sizes">
                            @foreach(['x'=>'Слева','y'=>'Снизу','z'=>'От стены'] as $key=>$name)
                                <label>{{ $name }}<input id="{{ $key }}" type="number" min="0" max="50000" required></label>
                            @endforeach
                        </div>
                    </div>
                    <p class="field-error" id="resize-error" role="alert"></p>
                    <div class="sizes" id="gaps">
                        <label><span></span><input id="before" type="number" min="0" required></label>
                        <label><span></span><input id="after" type="number" min="0" required></label>
                    </div>
                    <div class="bay-actions"><button class="outline" id="duplicate">Копировать</button><button class="outline" id="remove">Удалить</button></div>
                    <p class="note" id="bound-note" hidden>Чтобы удалить деталь, сначала уберите наполнение опирающихся на неё проёмов.</p>
                    <details>
                        <summary>Повторить с интервалом</summary>
                        <form id="repeat">
                            <div class="sizes">
                                <label>Куда<select id="axis"><option value="y">Вверх</option><option value="x">Вправо</option><option value="z">Вперёд</option></select></label>
                                <label>Просвет<input type="number" id="gap" value="300" required min="0" max="10000"></label>
                                <label>Копий<input type="number" id="copies" value="2" required min="1" max="159"></label>
                            </div>
                            <button class="outline full">Добавить копии</button>
                        </form>
                    </details>
                    <hr>
                    <h2>Добавить деталь</h2>
                    <div class="bay-actions" id="add">
                        <button class="outline" data-value="shelf">+ Полка</button>
                        <button class="outline" data-value="side">+ Стойка</button>
                        <button class="outline" data-value="back">+ Панель</button>
                    </div>
                    <div class="pair custom"><label for="fit-count">Вписать в проём, шт.</label><input id="fit-count" type="number" value="1" min="1" max="40" required></div>
                    <p class="note">Выберите инструмент и нажмите в проёме на чертеже. Несколько деталей встанут с равными просветами.</p>
                    <div class="bay-actions" id="insert">
                        <button class="outline" data-value="shelf">Вписать полку</button>
                        <button class="outline" data-value="side">Вписать стойку</button>
                    </div>
                    <p class="field-error" role="alert" id="action-error"></p>
                </section>
                <section id="materials" hidden>
                    <h2>Декор ЛДСП</h2>
                    <div class="switcher" id="target"><button data-value="one">Деталь</button><button data-value="all">Все детали</button></div>
                    <p id="finish" class="note"></p>
                    <label for="edge">Кромка ПВХ 1 мм</label>
                    <select id="edge"></select>
                    <p class="note" id="edge-note" hidden>Для фигурной полки «Один край» включает передние участки и прилегающие дуги. «Три края» — весь контур, кроме прямых сторон у стены.</p>
                    <div class="pair"><strong>Крепления</strong><span>шт. на деталь</span></div>
                    <div class="mount-choice">
                        <select id="mount" aria-label="Крепление">
                            <option value="none">Без креплений</option>
                            @foreach(['pin','screw','bracket','hidden'] as $key)
                                <option value="{{ $key }}">{{ config('wardrobe.items.'.$key.'.name') }}</option>
                            @endforeach
                        </select>
                        <input id="quantity" type="number" aria-label="Количество креплений" min="1" max="100" required>
                    </div>
                    <input type="search" id="palette-search" placeholder="Поиск декора" aria-label="Поиск декора">
                    <div class="swatches" id="palette">
                        @foreach(config('wardrobe.boards') as $id=>$item)
                            <button data-value="{{ $id }}"><i class="{{ isset($item['wood'])?'wood':'' }}" style="background-color:{{ $item['color'] }}"></i>{{ $item['name'] }}</button>
                        @endforeach
                    </div>
                    <p class="note" id="palette-empty" hidden>Декор не найден</p>
                </section>
            </div>
            <div class="quote">
                <p id="geometry-error" class="field-error" role="alert"></p>
                <div class="pair"><span>Цена с наценкой</span><strong id="total"></strong></div>
                <div class="pair"><small>Тестовые цены</small><button id="estimate">Смета и наценка ↗</button></div>
            </div>
        </aside>
    </div>
    @include('layouts.project-dialogs',['defaultTitle'=>'Полки'])
    @include('shelves.contour')
    <script>
        window.shelfData = {{ Illuminate\Support\Js::from(['settings'=>$settings,'catalog'=>config('wardrobe'),'store'=>route('shelves.store'),'update'=>$record?route('shelves.update',$record->id):null]) }};
    </script>
    <script type="module" src="{{ asset('js/shelves.js') }}"></script>
@endsection
