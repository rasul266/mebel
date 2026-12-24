@extends('layouts.app')
@section('title','Кухни · Конструктор')
@section('width','studio kitchens')
@push('head')
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <link rel="stylesheet" href="{{ asset('css/studio.css') }}">
    <link rel="stylesheet" href="{{ asset('css/kitchens.css') }}">
@endpush
@section('content')
    <header class="studio-head">
        <div><small>Конструктор <span> / </span> Кухни</small><h1 id="project-name">{{ $record?->title ?? 'Новая кухня' }}</h1></div>
        <div class="tools">
            <button class="outline" id="details">@include('layouts.icon',['icon'=>'list']) Деталировка</button>
            <button class="button" id="save">@include('layouts.icon',['icon'=>'save']) Сохранить</button>
        </div>
    </header>
    <div class="workbench">
        <section class="viewport" aria-label="Проект кухни">
            <div class="view-tools">
                <div class="switcher" id="view">
                    <button data-mode="3d">3D</button><button data-mode="room">Интерьер</button><button data-mode="plan">План</button><button data-mode="front">Фасад</button>
                </div>
                <div class="switcher">
                    <button id="inside" title="Показать наполнение">@include('layouts.icon',['icon'=>'layers']) Внутри</button>
                    <button id="dimensions" aria-label="Размеры" title="Размеры">@include('layouts.icon',['icon'=>'size'])</button>
                    <button id="picture" aria-label="Скачать вид PNG" title="Скачать вид PNG">@include('layouts.icon',['icon'=>'save'])</button>
                </div>
            </div>
            <div class="canvas-wrap">
                <canvas id="scene" aria-label="Кухня. Для выбора объекта нажмите на него или используйте список модулей"></canvas>
                <button class="outline" id="pair-back" data-action="back" hidden>← Вернуться</button>
                <button class="outline" id="focus-unit" hidden>Крупно</button>
                <div class="switcher" id="layers" hidden>
                    <button data-layer="all">Всё</button><button data-layer="lower">Низ</button><button data-layer="upper">Верх</button>
                </div>
            </div>
            <div class="view-bottom">
                <div class="switcher">
                    <button id="undo" aria-label="Отменить" title="Отменить (Ctrl+Z)">↶</button>
                    <button id="redo" aria-label="Повторить" title="Повторить (Ctrl+Y)">↷</button>
                </div>
                <div class="k-motion">
                    <button class="outline" id="swing">Открыть все</button>
                    <small id="hint"></small>
                </div>
                <div class="switcher zoom">
                    <button id="less" aria-label="Отдалить">−</button>
                    <button id="fit" aria-label="Вписать">@include('layouts.icon',['icon'=>'fit'])</button>
                    <button id="more" aria-label="Приблизить">+</button>
                </div>
            </div>
            <div id="runs"></div>
        </section>
        <aside class="inspector">
            <div class="tabs">
                @foreach(['room'=>'Планировка','units'=>'Модули','finish'=>'Отделка','cornice'=>'Карниз','check'=>'Проверка'] as $key=>$name)
                    <button data-tab="{{ $key }}">{{ $name }}</button>
                @endforeach
            </div>
            <div id="panel" class="settings"></div>
            <div class="quote">
                <div class="pair"><button id="status"></button><strong id="total"></strong></div>
                <div class="pair"><small>Предварительно · тестовые цены</small><button id="estimate">Смета ↗</button></div>
            </div>
        </aside>
    </div>
    @include('layouts.project-dialogs',['defaultTitle'=>'Кухня'])
    <script>
        window.kitchenData = {{ Illuminate\Support\Js::from(['settings'=>$settings,'catalog'=>array_replace_recursive(config('wardrobe'),config('kitchen')),'store'=>route('kitchens.store'),'update'=>$record?route('kitchens.update',$record->id):null]) }};
    </script>
    <script type="module" src="{{ asset('js/kitchens.js') }}"></script>
@endsection
