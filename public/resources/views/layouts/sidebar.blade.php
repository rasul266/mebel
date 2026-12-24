<div class="mobile-bar"><button type="button" aria-label="Меню" aria-controls="sidebar" aria-expanded="false" id="nav-toggle">@include('layouts.icon',['icon'=>'menu'])</button>мебель<span>.</span></div>
<button class="nav-screen" aria-label="Закрыть меню" type="button"></button>
<aside id="sidebar">
    <a class="brand" href="{{ route('orders.index') }}"><span class="mark">м</span>мебель<span class="brand-dot">.</span></a>
    <nav aria-label="Главное меню">
        <a @class(['active'=>request()->routeIs('orders.*')]) href="{{ route('orders.index') }}">@include('layouts.icon',['icon'=>'orders'])Заказы</a>
        <details open>
            <summary @class(['current'=>request()->routeIs('wardrobes.*','shelves.*','sliding.*','kitchens.*')])>@include('layouts.icon',['icon'=>'cube'])Конструктор @include('layouts.icon',['icon'=>'arrow'])</summary>
            @foreach(['kitchens.create'=>'Кухни','wardrobes.create'=>'Распашной шкаф','sliding.create'=>'Шкаф-купе','shelves.create'=>'Полки','wardrobes.index'=>'Мои проекты','wardrobes.catalog'=>'Каталог'] as $key=>$label)
                <a @class(['active'=>request()->routeIs($key, str_replace('.create','.edit',$key))]) href="{{ route($key) }}">{{ $label }}</a>
            @endforeach
        </details>
    </nav>
    <div class="account">
        <span>{{ mb_strtoupper(mb_substr(auth()->user()->name,0,1)) }}</span>
        <div><strong>{{ auth()->user()->company->name }}</strong><small>{{ auth()->user()->name }}</small></div>
        <form method="post" action="{{ route('logout') }}">@csrf<button aria-label="Выйти" title="Выйти" type="submit">@include('layouts.icon',['icon'=>'out'])</button></form>
    </div>
</aside>
<script>
    const navButton = document.querySelector('#nav-toggle');
    function showNavigation(open) {
        document.body.classList.toggle('nav-open', open);
        navButton.setAttribute('aria-expanded', String(open));
    }
    navButton.onclick = () => showNavigation(!document.body.classList.contains('nav-open'));
    document.querySelector('.nav-screen').onclick = () => showNavigation(false);
    document.addEventListener('keydown', e => { if (e.key === 'Escape') showNavigation(false); });
</script>
