@extends('layouts.app')
@section('title', 'Ваш заказ · '.$order->company->name)
@section('portal', 'true')
@section('width', 'portal-container')
@section('content')
    <p class="eyebrow">{{ $order->company->name }}</p>
    <h1>Ваша мебель<br>становится ближе.</h1>
    <p class="lead muted">{{ $order->title }} · заказ № {{ $order->id }}</p>
    <section class="card">
        <div class="section-title"><div><p class="eyebrow">ТЕКУЩИЙ ЭТАП</p><h2>{{ $order->stage->label() }}</h2></div><span class="status-dot"></span></div>
        <ol class="timeline">
            @php($current = array_search($order->stage, $stages, true))
            @foreach ($stages as $index => $stage)
                <li class="{{ $index < $current || $order->stage === \App\Enums\OrderStage::Completed ? 'done' : ($index === $current ? 'active' : '') }}">
                    <span class="step-number">{{ $index < $current || $order->stage === \App\Enums\OrderStage::Completed ? '✓' : $index + 1 }}</span>
                    <span>{{ $stage->label() }}</span>
                    @if ($index === $current)<small>Сейчас</small>@endif
                </li>
            @endforeach
        </ol>
        @if ($order->planned_ready_at)<div class="ready-date"><span class="muted">Плановая готовность</span><strong>{{ $order->planned_ready_at->format('d.m.Y') }}</strong></div>@endif
    </section>
    @if ($order->public_note)<section class="card message-card"><p class="eyebrow">СООБЩЕНИЕ МАСТЕРСКОЙ</p><p class="public-note">{{ $order->public_note }}</p></section>@endif
    <p class="small muted">Обновлено {{ $order->updated_at->timezone('Europe/Moscow')->format('d.m.Y в H:i') }} МСК</p>
@endsection
