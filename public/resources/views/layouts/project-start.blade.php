@unless($record)
    <div class="project-start">
        <form id="project-start" autocomplete="off">
            <div class="start-heading">
                @include('layouts.icon',['icon'=>'size'])
                <h2>{{ $shelf ? 'Первая деталь' : 'Размеры корпуса' }}</h2>
            </div>
            @if($shelf)
                <p>Выберите деталь и укажите её размеры в миллиметрах.</p>
                <div class="start-types" role="group" aria-label="Первая деталь">
                    @foreach(['shelf'=>'Полка','side'=>'Стойка','back'=>'Панель'] as $type=>$label)
                        <label><input type="radio" name="part" value="{{ $type }}" @checked($loop->first)><span>{{ $label }}</span></label>
                    @endforeach
                </div>
            @else
                <p>Укажите размеры в миллиметрах. Полки, штанги и ящики можно добавить после создания корпуса.</p>
            @endif
            <div class="start-fields">
                @foreach(['width'=>'Ширина','height'=>'Высота','depth'=>'Глубина'] as $key=>$label)
                    <label @if($shelf && $key==='height') hidden @endif>{{ $label }}
                        <input type="number" name="{{ $key }}" inputmode="numeric" min="{{ !$shelf && $key==='depth' ? 21 : 1 }}" @if($shelf) max="10000" @disabled($key==='height') @endif required>
                    </label>
                @endforeach
                <label>ЛДСП, мм
                    <select name="thickness">
                        <option value="16">16</option>
                        <option value="18" @selected($shelf)>18</option>
                    </select>
                </label>
                @unless($shelf)
                    <label>Секции<input type="number" name="bays" min="1" max="12" value="1" inputmode="numeric" required></label>
                    @if($sliding)
                        <label>Створки<input type="number" name="leaves" min="2" max="6" value="2" inputmode="numeric" required></label>
                    @endif
                @endunless
            </div>
            <div class="field-error" role="alert"></div>
            <button type="submit" class="button">{{ $shelf ? 'Добавить деталь' : 'Создать корпус' }}</button>
        </form>
    </div>
@endunless
