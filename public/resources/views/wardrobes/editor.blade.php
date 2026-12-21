@extends('layouts.app')
@section('title','Распашной шкаф · Конструктор')
@section('width','studio')
@push('head')
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="stylesheet" href="{{ asset('css/studio.css') }}">
@endpush
@section('content')
    <header class="studio-head">
        <div><small>Конструктор <span> / </span> Распашной шкаф</small><h1 id="project-name">{{ $record?->title ?? 'Новый шкаф' }}</h1></div>
        <div class="tools">
            <button type="button" class="outline" id="details">@include('layouts.icon',['icon'=>'list']) Деталировка</button>
            <button type="button" class="button" id="save">@include('layouts.icon',['icon'=>'save']) Сохранить</button>
        </div>
    </header>
    <div class="workbench">
        <section class="viewport" aria-label="Просмотр шкафа">
            <div class="view-tools">
                <div class="switcher" id="view">
                    <button data-value="3d" aria-pressed="true">@include('layouts.icon',['icon'=>'cube']) 3D</button>
                    <button data-value="front" aria-pressed="false">Спереди</button>
                </div>
                <button class="outline" id="dimensions" aria-pressed="true">@include('layouts.icon',['icon'=>'size']) Размеры</button>
            </div>
            <canvas id="preview" aria-label="Нажмите на дверцу или ящик для открытия. В виде спереди полки можно перетаскивать по высоте." tabindex="0"></canvas>
            <div class="motion">
                <button id="swing" class="outline">@include('layouts.icon',['icon'=>'cabinet']) <span>Открыть дверцы</span></button>
                <small id="view-hint">Нажмите на дверцу или ящик</small>
            </div>
            <div class="view-bottom">
                <div class="switcher" id="facades" aria-label="Показ фасадов">
                    <button data-value="none" aria-pressed="false">Каркас</button>
                    <button data-value="part" aria-pressed="true">Частично</button>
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
                @foreach(['shape'=>'Шкаф','materials'=>'Материалы','mirrors'=>'Зеркала','hardware'=>'Фурнитура'] as $tab=>$label)
                    <button data-value="{{ $tab }}" aria-pressed="{{ $loop->first?'true':'false' }}">{{ $label }}</button>
                @endforeach
            </div>
            <div class="settings">
                <section id="shape">
                    <h2>Габариты <small>мм</small></h2>
                    <div class="sizes">
                        @foreach(['width'=>'Ширина','height'=>'Высота','depth'=>'Глубина'] as $key=>$label)
                            <label>{{ $label }}<input type="number" id="{{ $key }}" min="{{ $key==='depth'?21:1 }}" required inputmode="numeric"></label>
                        @endforeach
                    </div>
                    <p class="field-error" id="size-error" role="alert"></p>
                    <small class="note">Глубина корпуса без фасадов и ХДФ</small>
                    <div class="pair">ЛДСП, мм <div class="switcher" id="thickness"><button data-value="16">16</button><button data-value="18">18</button></div></div>
                    <hr>
                    <div class="pair section-head"><h2>Секции</h2><button class="auto" id="equal">Поровну</button>
                        <div class="switcher stepper"><button id="remove-bay" aria-label="Убрать секцию">−</button><output id="count"></output><button id="add-bay" aria-label="Добавить секцию">+</button></div>
                    </div>
                    <div id="bays" aria-label="Секции слева направо"></div>
                    <div class="pair custom"><label for="opening">Проём, мм</label><button class="auto" id="auto-width">Авто</button><input id="opening" type="number" min="10" inputmode="numeric" required></div>
                    <small class="note" id="bay-note"></small>
                    @foreach (['upper', 'lower'] as $side)
                        <section id="{{ $side }}-panel" hidden>
                            <div class="pair"><strong>{{ $side === 'upper' ? 'Общий верх' : 'Общий низ' }}</strong><button class="auto" id="{{ $side }}-toggle" type="button">{{ $side === 'upper' ? 'Объединить сверху' : 'Объединить снизу' }}</button></div>
                            <div id="{{ $side }}-fields" hidden>
                                <div class="pair"><label for="{{ $side }}-span" id="{{ $side }}-start">Секции</label><select id="{{ $side }}-span"></select></div>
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
                                <div class="pair custom"><label for="{{ $side }}-level">{{ $side === 'upper' ? 'Чистая высота, мм' : 'Стык от пола, мм' }}</label><input id="{{ $side }}-level" type="number" step="1" inputmode="numeric" required></div>
                                <div class="pair custom"><label for="{{ $side }}-count" id="{{ $side }}-label">Полки</label><input id="{{ $side }}-count" type="number" step="1" inputmode="numeric" required></div>
                            </div>
                            <p class="note" id="{{ $side }}-note"></p>
                        </section>
                    @endforeach
                    <div class="pair"><strong>Фасады секции</strong><button class="auto" type="button" id="split-add">+ Разделить фасад</button></div>
                    <div id="split-fields"></div>
                    <p class="note" id="split-info"></p>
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
                    <div class="pair" id="drawer-placement" hidden>Ящики
                        <div class="switcher" id="drawer-mode"><button data-value="outer">Снаружи</button><button data-value="inner">За дверью</button></div>
                    </div>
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
                    <p class="note">Цвет на экране примерный. Сверьте его с образцом поставщика. Задняя стенка — белый ХДФ 3 мм. Кромка ПВХ 1 мм.</p>
                </section>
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
                <section id="hardware" hidden>
                    <h2>Фурнитура</h2>
                    @foreach(['hinge'=>'Петли','handle'=>'Ручки'] as $key=>$name)
                        <label for="{{ $key }}">{{ $name }}</label>
                        <select id="{{ $key }}">
                            @foreach(config('wardrobe.'.$key.'s') as $id=>$item)
                                <option value="{{ $id }}">{{ $item['name'] }} · {{ $item['price'] }} ₽</option>
                            @endforeach
                        </select>
                    @endforeach
                    <hr><h2>Комплектующие</h2><div id="parts-count"></div>
                    <small class="note">Количество петель ориентировочное. Уточните по массе фасада и паспорту фурнитуры.</small>
                </section>
                <p id="warning" role="status" hidden></p>
            </div>
            <div class="quote">
                <p id="geometry-error" class="field-error" role="alert"></p>
                <div class="pair"><span>Цена с наценкой</span><strong id="total"></strong></div>
                <div class="pair"><small>Тестовые цены</small><button id="estimate">Смета и наценка ↗</button></div>
            </div>
        </aside>
    </div>
    @include('layouts.project-dialogs',['defaultTitle'=>'Распашной шкаф'])
    <script>
        window.wardrobeData = {{ Illuminate\Support\Js::from(['settings'=>$settings,'catalog'=>config('wardrobe'),'store'=>route('wardrobes.store'),'update'=>$record?route('wardrobes.update',$record->id):null]) }};
    </script>
    <script type="module" src="{{ asset('js/studio.js') }}"></script>
@endsection
