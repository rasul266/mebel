<!doctype html>
<html lang="ru">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex, nofollow">
    <meta name="referrer" content="no-referrer">
    <title>@yield('title', 'Мебель · управление заказами')</title>
    <link rel="stylesheet" href="{{ asset('css/app.css') }}">
    @php($workspace = auth()->check() && !View::hasSection('portal'))
    @if($workspace)
        <link rel="stylesheet" href="{{ asset('css/workspace.css') }}">
    @endif
    @stack('head')
</head>
<body @class(['crm'=>$workspace])>
@if($workspace)
    @include('layouts.sidebar')
@else
<header class="topbar">
    <a class="brand" href="{{ route('orders.index') }}"><span class="mark">м</span> мебель<span class="brand-dot">.</span></a>
    @if (! View::hasSection('portal'))
        <span class="muted small">Управление мебельными заказами</span>
    @else
        <span class="muted small">Страница вашего заказа</span>
    @endif
</header>
@endif
<main class="@yield('width', 'container')">
    @if (session('status'))<div class="notice" role="status">{{ session('status') }}</div>@endif
    @if ($errors->any())
        <div class="notice error" role="alert">
            @foreach ($errors->all() as $error)<p>{{ $error }}</p>@endforeach
        </div>
    @endif
    @yield('content')
</main>
@unless($workspace)<footer class="footer">Каждый заказ под контролем</footer>@endunless
</body>
</html>
