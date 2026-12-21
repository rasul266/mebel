<dialog id="contour" aria-labelledby="contour-title">
    <div class="dialog-title">
        <h2 id="contour-title">Форма и радиусы</h2>
        <button class="close" aria-label="Закрыть без изменений">@include('layouts.icon',['icon'=>'close'])</button>
    </div>
    <div class="contour-grid">
        <div>
            <div class="contour-bar">
                <strong id="blank-size"></strong>
                <div class="switcher">
                    <button id="point-undo" title="Отменить" aria-label="Отменить изменение контура">@include('layouts.icon',['icon'=>'reset'])</button>
                    <button id="draw-outline">Нарисовать</button>
                </div>
            </div>
            <svg id="plan" viewBox="0 0 640 410" aria-label="Вид сверху. Перетаскивайте пронумерованные вершины контура."></svg>
            <div class="contour-bar" id="plan-stats"></div>
            <p class="note" id="plan-hint"></p>
        </div>
        <div class="contour-fields">
            <div id="shape-presets">
                @foreach([
                    'rectangle'=>['Прямая','M2 3h26v16H2Z'],
                    'rounded'=>['Спереди','M2 3h26v6a10 10 0 0 1-10 10h-6A10 10 0 0 1 2 9Z'],
                    'radius'=>['Радиус','M3 3h24A16 16 0 0 1 11 19H3Z'],
                    'capsule'=>['Капсула','M10 3h10a8 8 0 0 1 0 16H10a8 8 0 0 1 0-16Z'],
                    'circle'=>['Круг','M15 2a9 9 0 1 1 0 18a9 9 0 1 1 0-18Z'],
                    'triangle'=>['Треугольник','M2 3h26L2 19Z'],
                    'trapezoid'=>['Трапеция','M2 3h26l-5 16H7Z'],
                    'corner'=>['Г-образная','M2 3h26v7H11v9H2Z'],
                    'notch'=>['С вырезом','M2 3h10v7h6V3h10v16H2Z']
                ] as $key=>[$name,$path])
                    <button data-shape="{{ $key }}"><svg aria-hidden="true" viewBox="0 0 30 22"><path d="{{ $path }}"/></svg>{{ $name }}</button>
                @endforeach
            </div>
            <div id="circle-row" class="pair custom" hidden>
                <label for="circle-diameter">Диаметр круга, мм</label>
                <input id="circle-diameter" type="number" min="1" max="10000" required>
            </div>
            <div class="pair"><strong>Вершины</strong><small>мм</small></div>
            <div id="vertices" aria-label="Углы полки"></div>
            <div id="point-fields">
                <div class="sizes">
                    <label>Слева, X<input id="point-x" type="number" min="0" required></label>
                    <label>От стены, Z<input id="point-z" type="number" min="0" required></label>
                    <label>Радиус, R<input id="point-r" type="number" min="0" max="10000" step="0.1" required></label>
                </div>
                <input id="radius-range" type="range" min="0" step="0.1" aria-label="Радиус скругления выбранного угла">
                <div class="contour-bar"><span class="note" id="radius-limit"></span><button class="auto" id="radius-all">R всем углам</button></div>
                <div class="bay-actions"><button class="outline" id="point-add">+ После точки</button><button class="outline" id="point-remove">Удалить точку</button></div>
            </div>
        </div>
    </div>
    <p class="field-error" id="contour-error" role="alert"></p>
    <div class="contour-actions">
        <label id="same-label"><input id="same-size" type="checkbox"> <span></span></label>
        <button class="outline" id="contour-cancel">Отмена</button>
        <button class="button" id="contour-apply">Применить</button>
    </div>
</dialog>
