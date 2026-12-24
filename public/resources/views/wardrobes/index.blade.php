@extends('layouts.app')
@section('title','Мои проекты · Конструктор')
@section('content')
    <div class="page-heading"><div><p class="eyebrow">КОНСТРУКТОР</p><h1>Мои проекты</h1></div><div class="project-links"><a class="button" href="{{ route('kitchens.create') }}">+ Кухня</a><a class="button" href="{{ route('wardrobes.create') }}">+ Распашной шкаф</a><a class="button" href="{{ route('sliding.create') }}">+ Шкаф-купе</a><a class="button" href="{{ route('shelves.create') }}">+ Полки</a></div></div>
    <section class="card">
        @forelse($projects as $project)
            @php
                $settings = json_decode($project->settings);
                $kitchen = ($settings->kind ?? null) === 'kitchen';
                $shelves = ($settings->kind ?? null) === 'shelves';
                $sliding = ($settings->kind ?? null) === 'sliding';
                $width = fn ($wing) => $wing->width + ($wing->ends->left->width ?? 0) + ($wing->ends->right->width ?? 0);
                $left = $settings->corner->left ?? null;
                $end = $settings->corner->end ?? null;
                $filled = collect([$settings, $left, $end])->sum(fn ($side) => collect($side->modules ?? [])
                    ->flatMap(fn ($module) => [$module->refs, ...($module->extraRefs ?? [])])->unique()->count());
                $description = $kitchen ? 'Кухня · Объектов — '.count($settings->units) : ($shelves
                    ? ($end ? 'П-образные полки' : ($left ? 'Угловые полки' : 'Полки')).' · Деталей — '.(count($settings->parts) + count($left->parts ?? []) + count($end->parts ?? []))
                    : 'Секций — '.count($settings->sections));
                if (! $shelves && isset($settings->corner->right)) {
                    $right = $settings->corner->right;
                    $description = 'Угловой шкаф · Правое крыло '.$width($right).' × '.$right->height.' × '.$right->depth.' мм · Секций — '.(count($settings->sections) + count($right->sections));
                }
                $ends = count((array) ($settings->ends ?? [])) + count((array) ($settings->corner->right->ends ?? []));
                if ($ends) {
                    $description .= ' · Боковых секций — '.$ends;
                }
                $builtIn = isset($settings->builtIn) || isset($settings->corner->right->builtIn);
                if ($sliding) {
                    $description = ($builtIn ? 'Встроенный шкаф-купе' : 'Шкаф-купе').' · Створок — '.(count($settings->sliding->leaves) + count($settings->corner->right->sliding->leaves ?? [])).' · '.$description;
                } elseif ($builtIn && ! $shelves) {
                    $description = 'Встроенный распашной шкаф · '.$description;
                }
            @endphp
            <a class="order-row" href="{{ route(match($settings->kind ?? null) {'kitchen'=>'kitchens.edit','shelves'=>'shelves.edit','sliding'=>'sliding.edit',default=>'wardrobes.edit'},$project->id) }}">
                @include('layouts.icon',['icon'=>$shelves ? 'layers' : 'cabinet'])
                <span class="order-name"><strong>{{ $project->title }}</strong><small>@if(!$shelves && isset($settings->corner->right))Левое крыло @endif{{ $width($settings) }} × {{ $settings->height }} × {{ $settings->depth }} мм · {{ $description }}@if($filled) · Заполнено проёмов — {{ $filled }}@endif</small></span>
                @if($project->order_id)<span class="pill">Заказ № {{ $project->order_id }}</span>@endif
                <span class="order-date">{{ date('d.m.Y H:i',strtotime($project->updated_at)) }}</span> ↗
            </a>
        @empty
            <div class="empty"><h2>Пока нет сохранённых проектов</h2>Откройте конструктор, задайте размеры и нажмите «Сохранить».</div>
        @endforelse
        @if($projects->hasPages())
            <div class="pagination">@if ($projects->previousPageUrl())<a href="{{ $projects->previousPageUrl() }}">← Назад</a>@endif Страница {{ $projects->currentPage() }} из {{ $projects->lastPage() }} @if ($projects->nextPageUrl())<a href="{{ $projects->nextPageUrl() }}">Далее →</a>@endif</div>
        @endif
    </section>
@endsection
