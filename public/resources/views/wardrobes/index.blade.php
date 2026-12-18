@extends('layouts.app')
@section('title','Мои проекты · Конструктор')
@section('content')
    <div class="page-heading"><div><p class="eyebrow">КОНСТРУКТОР</p><h1>Мои проекты</h1></div><a class="button" href="{{ route('wardrobes.create') }}">+ Новый шкаф</a></div>
    <section class="card">
        @forelse($projects as $project)
            @php($settings=json_decode($project->settings))
            <a class="order-row" href="{{ route('wardrobes.edit',$project->id) }}">
                @include('layouts.icon',['icon'=>'cabinet'])
                <span class="order-name"><strong>{{ $project->title }}</strong><small>{{ $settings->width }} × {{ $settings->height }} × {{ $settings->depth }} мм · Секций — {{ count($settings->sections) }}</small></span>
                @if($project->order_id)<span class="pill">Заказ № {{ $project->order_id }}</span>@endif
                <span class="order-date">{{ date('d.m.Y H:i',strtotime($project->updated_at)) }}</span> ↗
            </a>
        @empty
            <div class="empty"><h2>Пока нет сохранённых шкафов</h2>Откройте конструктор, задайте размеры и нажмите «Сохранить».</div>
        @endforelse
        @if($projects->hasPages())
            <div class="pagination">@if ($projects->previousPageUrl())<a href="{{ $projects->previousPageUrl() }}">← Назад</a>@endif Страница {{ $projects->currentPage() }} из {{ $projects->lastPage() }} @if ($projects->nextPageUrl())<a href="{{ $projects->nextPageUrl() }}">Далее →</a>@endif</div>
        @endif
    </section>
@endsection
