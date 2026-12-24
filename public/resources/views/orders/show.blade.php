@extends('layouts.app')
@section('title', $order->title.' · Мебель')
@section('content')
    <a class="back" href="{{ route('orders.index') }}">← Все заказы</a>
    <div class="page-heading"><div><p class="eyebrow">ЗАКАЗ № {{ $order->id }}</p><h1>{{ $order->title }}</h1><p class="muted">{{ $order->client_name }}</p></div><span class="pill">{{ $order->stage->label() }}</span></div>
    <section class="card linked-projects">
        <div class="section-title"><h2>Проекты</h2><a href="{{ route('kitchens.create', ['order'=>$order->id]) }}">+ Кухня</a><a href="{{ route('wardrobes.create', ['order'=>$order->id]) }}">+ Распашной шкаф</a><a href="{{ route('sliding.create', ['order'=>$order->id]) }}">+ Шкаф-купе</a><a href="{{ route('shelves.create', ['order'=>$order->id]) }}">+ Полки</a></div>
        @foreach($projects as $project)
            @php($shelves = $project->kind === 'shelves')
            <a class="order-row" href="{{ route(match($project->kind) {'kitchen'=>'kitchens.edit','shelves'=>'shelves.edit','sliding'=>'sliding.edit',default=>'wardrobes.edit'},$project->id) }}">@include('layouts.icon',['icon'=>$shelves ? 'layers' : 'cabinet']) {{ $project->title }} ↗</a>
        @endforeach
    </section>
    <div class="detail-grid">
        <section class="card"><h2>Информация о заказе</h2>
            <form method="post" action="{{ route('orders.update', $order) }}">@csrf @method('PATCH')
                @include('orders.fields')
                <button class="button" type="submit">Сохранить изменения</button>
            </form>
        </section>
        <aside class="card share-card"><p class="eyebrow">СВЯЗЬ С КЛИЕНТОМ</p><h2>Страница заказа</h2><p class="muted">Клиент увидит название компании, заказ, текущий этап, плановую готовность и ваше сообщение.</p>
            @if (session('portal_url'))
                <div class="notice"><label for="portal_url">Ссылка для клиента</label><input id="portal_url" value="{{ session('portal_url') }}" readonly aria-describedby="share-help"><p id="share-help" class="small">Скопируйте ссылку сейчас. В следующий раз можно выпустить новую.</p><a href="{{ session('portal_url') }}" target="_blank" rel="noopener noreferrer">Открыть страницу ↗</a></div>
            @endif
            <div class="access-state"><span class="status-dot"></span>{{ $order->portal_token_hash ? 'Доступ по ссылке включён' : 'Доступ по ссылке выключен' }}</div>
            <form method="post" action="{{ route('orders.share', $order) }}">@csrf<button class="button full" type="submit">{{ $order->portal_token_hash ? 'Выпустить новую ссылку' : 'Создать ссылку' }}</button></form>
            @if ($order->portal_token_hash)
                <p class="hint">При выпуске новой ссылки предыдущая перестанет открываться.</p>
                <form method="post" action="{{ route('orders.unshare', $order) }}">@csrf @method('DELETE')<button class="quiet danger" type="submit">Отключить доступ по ссылке</button></form>
            @endif
            <p class="small muted">Просматривать страницу сможет каждый, кому передали ссылку.</p>
        </aside>
    </div>
@endsection
