@extends('layouts.app')
@section('title', 'Заказы · Мебель')
@section('content')
    <div class="page-heading"><div><p class="eyebrow">РАБОЧЕЕ ПРОСТРАНСТВО</p><h1>Заказы</h1><p class="muted">От замера до монтажа — все этапы вашей компании.</p></div><a class="button" href="#new-order">+ Новый заказ</a></div>
    <div class="card list-card">
        <div class="section-title"><h2>В работе и завершённые</h2><span class="pill">{{ $orders->total() }} заказов</span></div>
        @forelse ($orders as $order)
            <a class="order-row" href="{{ route('orders.show', $order) }}">
                <span class="order-number">№ {{ $order->id }}</span>
                <span class="order-name"><strong>{{ $order->title }}</strong><small>{{ $order->client_name }}</small></span>
                <span class="pill">{{ $order->stage->label() }}</span>
                <span class="order-date">{{ $order->planned_ready_at?->format('d.m.Y') ?? 'Срок не назначен' }}</span>
                <span aria-hidden="true">↗</span>
            </a>
        @empty
            <div class="empty"><h3>Начнём с первого заказа</h3><p class="muted">Укажите клиента, изделие и текущий этап. Затем сможете отправить клиенту персональную ссылку.</p></div>
        @endforelse
        <div class="pagination">@if ($orders->previousPageUrl())<a href="{{ $orders->previousPageUrl() }}">← Назад</a>@endif <span class="muted">Страница {{ $orders->currentPage() }} из {{ $orders->lastPage() }}</span> @if ($orders->nextPageUrl())<a href="{{ $orders->nextPageUrl() }}">Далее →</a>@endif</div>
    </div>
    <section class="card new-order" id="new-order"><p class="eyebrow">НОВЫЙ ПРОЕКТ</p><h2>Добавить заказ</h2>
        <form method="post" action="{{ route('orders.store') }}">@csrf
            @include('orders.fields')
            <button class="button" type="submit">Создать заказ →</button>
        </form>
    </section>
@endsection
