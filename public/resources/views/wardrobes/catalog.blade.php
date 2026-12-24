@extends('layouts.app')
@section('title','Каталог · Конструктор')
@section('content')
    <div class="page-heading"><div><p class="eyebrow">КОНСТРУКТОР</p><h1>Каталог</h1><p class="muted">Тестовые цены для предварительной сметы. Выбирайте отделку и фурнитуру в проекте.</p></div><a class="button" href="{{ route('wardrobes.create') }}">+ Новый шкаф</a></div>
    <div class="catalog">
        @foreach(['boards'=>'ЛДСП для корпуса и фасадов','hinges'=>'Петли с планкой','handles'=>'Ручки','profiles'=>'Рамки дверей купе','items'=>'Материалы и комплектующие'] as $group=>$title)
            <section class="card"><h2>{{ $title }}</h2>
                @foreach(config('wardrobe.'.$group) as $item)
                    <div>@isset($item['color'])<i class="swatch" style="background-color:{{ $item['color'] }}"></i>@endisset{{ $item['name'] }} <strong>{{ $item['price'] }} ₽ / {{ $item['unit'] ?? ($group==='boards'?'м²':'шт.') }}</strong></div>
                @endforeach
            </section>
        @endforeach
    </div>
@endsection
