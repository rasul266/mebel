<details id="ends">
    <summary>Боковые секции <small id="end-total"></small></summary>
    <p class="note" id="end-note"></p>
    <div id="end-side" class="switcher wing-switch" aria-label="Сторона шкафа">
        <button data-value="left">Слева</button>
        <button data-value="right">Справа</button>
    </div>
    <label class="pair"><span id="end-title">Открытая секция</span><input id="end-enabled" type="checkbox" role="switch"></label>
    <button class="auto" id="end-copy">Скопировать с другой стороны</button>
    <div id="end-edit" hidden>
        <div class="sizes">
            <label>Ширина<input data-end="width" type="number" min="100" max="2000" required></label>
            <label>Глубина<input data-end="depth" type="number" min="80"></label>
            <label>Высота<input data-end="height" type="number" min="80"></label>
        </div>
        <small class="note">Размеры в мм. Для автоматического расчёта оставьте глубину или высоту пустой. Глубина от заднего края корпуса.</small>
        <div class="sizes end-two">
            <label>Подъём от пола<input data-end="lift" type="number" min="0" required></label>
            <label>Число полок<input data-end="count" type="number" min="0" max="24" required></label>
        </div>
        <label>Форма полок, дна и крыши
            <select data-end="shape">
                <option value="straight">Прямоугольник</option>
                <option value="radius">Скруглённый угол</option>
                <option value="arc">Четверть круга · макс. радиус</option>
                <option value="bevel">Скос по двум размерам</option>
            </select>
        </label>
        <div class="sizes end-two">
            <label>Радиус<input data-end="radius" type="number" min="1"></label>
            <label>По ширине<input data-end="cutWidth" type="number" min="1"></label>
            <label>По глубине<input data-end="cutDepth" type="number" min="1"></label>
        </div>
        <div id="end-preview">
            <svg id="end-plan" role="img" aria-label="Полка сверху, передний край снизу"></svg>
            <div><strong>Вид сверху</strong><small class="note" id="end-info"></small></div>
        </div>
        <div class="pair"><strong>Верх от пола, мм</strong><button class="auto" id="end-even">Выровнять</button></div>
        <div id="end-levels" class="sizes"></div>
        <p id="end-gaps" class="note"></p>
        <details>
            <summary>Конструкция и крепёж</summary>
            <div class="end-checks">
                @foreach(['bottom'=>'Дно','top'=>'Крыша','outer'=>'Внешняя стойка','inner'=>'Своя стойка у шкафа'] as $key=>$name)
                    <label><input type="checkbox" data-end="{{ $key }}">{{ $name }}</label>
                @endforeach
            </div>
            <p class="note" id="end-support"></p>
            <label>Задняя стенка
                <select data-end="back">
                    <option value="none">Без задника</option>
                    <option value="board">ЛДСП в цвет секции</option>
                    <option value="hdf">Белая ХДФ 3 мм</option>
                </select>
            </label>
            <label>Крепление полок<select data-end="mount"></select></label>
            <p class="note" id="end-mount"></p>
            <label>Декор секции<select data-end="board"><option value="">Как корпус</option></select></label>
            <label>Кромка<select data-end="edge"><option value="exposed">По открытым торцам</option><option value="all">По периметру</option></select></label>
        </details>
        <label class="pair">Подсветка под полками<input id="end-led" type="checkbox" role="switch"></label>
        <div id="end-light" hidden>
            <label>Полки снизу вверх<select data-led="level"></select></label>
            <div class="sizes end-two">
                <label>Свет<select data-led="tone"></select></label>
                <label>Профиль<select data-led="profile"><option value="ledSurface">Накладной</option><option value="ledInset">Врезной</option></select></label>
                <label>От фасада<input type="number" data-led="offset" min="6" required></label>
                <label>От концов<input type="number" data-led="trim" min="0" required></label>
                <label>Мощность, Вт/м<select data-led="watts"><option>4.8</option><option>9.6</option><option>14.4</option></select></label>
                <label>Провод, м<input type="number" data-led="wire" min="0" max="100" required></label>
            </div>
            <label>Управление<select data-led="control"></select></label>
            <small class="note" id="end-power"></small>
        </div>
        <div class="field-error" id="end-error" role="alert"></div>
        <p class="note" id="end-advice"></p>
    </div>
</details>
