@extends('layouts.app')
@section('title', 'Вход · Мебель')
@section('width', 'login-layout')
@section('content')
    <section class="login-story">
        <p class="eyebrow">ВАША МЕБЕЛЬНАЯ МАСТЕРСКАЯ</p>
        <h1>От первого замера<br>до последнего фасада.</h1>
        <p class="lead">Заказы, этапы производства и информация для клиента — в одном рабочем пространстве.</p>
        <div class="sample"><span class="status-dot"></span><div><strong>Кухня с островом</strong><p>Изготовление мебели</p></div><span class="pill">В работе</span></div>
        <p class="small muted">Войдите в рабочее пространство своей компании.</p>
    </section>
    <section class="card login-card">
        <p class="eyebrow">ДОБРО ПОЖАЛОВАТЬ</p><h2>Вход в компанию</h2>
        <p class="muted">Используйте телефон и пароль своей учётной записи.</p>
        <form method="post" action="{{ route('login.store') }}">
            @csrf
            <label for="phone">Телефон</label>
            <input id="phone" name="phone" type="tel" autocomplete="username" value="{{ old('phone') }}" placeholder="+7 900 123-45-67" required maxlength="64" autofocus>
            <label for="password">Пароль</label>
            <input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256">
            <button type="submit" class="button full">Войти в рабочее пространство <span aria-hidden="true">→</span></button>
        </form>
        <p class="small muted">Компания определяется по вашему номеру телефона.</p>
    </section>
@endsection
