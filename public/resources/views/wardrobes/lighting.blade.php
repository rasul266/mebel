<section id="lighting" hidden>
    <div class="pair light-head">
        <h2>Освещение</h2>
        <label>Вечер <input type="checkbox" role="switch" id="light-evening"></label>
    </div>
    <div class="switcher wing-switch" id="light-mode" aria-label="Предпросмотр освещения">
        <button data-value="on">Вкл</button><button data-value="off">Выкл</button><button data-value="auto">Авто</button>
    </div>
    <p class="note" id="light-mode-hint"></p>
    <p class="note" id="light-ends" hidden>Подсветка боковых секций включена в итог. Настройки находятся в разделе «Шкаф» → «Боковые секции».</p>
    <div id="light-summary" hidden>
        <strong id="light-totals"></strong>
        <span id="light-supply"></span>
    </div>
    <div class="pair"><strong>Зоны света</strong><button class="auto" id="light-more">+ Добавить зону</button></div>
    <div id="light-list"></div>
    <label class="pair" id="light-solo-row" hidden>Показать только выбранную зону<input id="light-solo" type="checkbox" role="switch"></label>
    <div id="light-presets" aria-label="Добавить освещение"></div>
    <p id="light-empty" class="note">Выберите место для первой зоны. Можно сочетать несколько вариантов освещения.</p>
    <div id="light-edit" hidden>
        <div class="pair">
            <strong id="light-name"></strong>
            <button type="button" class="auto" id="light-remove">Удалить зону</button>
        </div>
        <label for="light-target">Где установить</label>
        <select id="light-target"></select>
        <div id="light-number">
            <label for="light-level">Порядок сверху вниз</label>
            <select id="light-level"></select>
        </div>
        <div id="light-vertical">
            <label for="light-side">Сторона</label>
            <select id="light-side"><option value="both">С обеих сторон</option><option value="left">Слева</option><option value="right">Справа</option></select>
        </div>
        <label class="pair custom" id="light-spot-count">На отделение, шт.<input id="light-count" type="number" min="1" max="6" required></label>
        <p id="light-error" class="field-error" role="alert"></p>
        <div id="light-tones" class="switcher" aria-label="Цвет света">
            <button data-value="ledWarm"><i></i>3000 К</button>
            <button data-value="ledNeutral"><i></i>4000 К</button>
            <button data-value="ledCool"><i></i>6000 К</button>
        </div>
        <label class="pair" for="light-brightness">Яркость на эскизе <output id="light-percent"></output></label>
        <input type="range" id="light-brightness" min="5" max="100" step="5">
        <label for="light-control">Управление зоной</label>
        <select id="light-control"></select>
        <button class="outline" type="button" id="light-test">Проверить открывание</button>
        <details id="light-technical">
            <summary>Профиль, отступы и питание</summary>
            <div id="light-strip">
                <label for="light-profile">Профиль с рассеивателем</label>
                <select id="light-profile"><option value="ledSurface">Накладной</option><option value="ledInset">Врезной с пазом</option></select>
                <label for="light-watts">Мощность ленты</label>
                <select id="light-watts"><option value="4.8">4,8 Вт/м</option><option value="9.6">9,6 Вт/м</option><option value="14.4">14,4 Вт/м</option></select>
                <label class="pair custom">От концов, мм<input type="number" min="0" max="4990" id="light-trim" required></label>
            </div>
            <label class="pair custom" id="light-depth">От переднего края, мм<input type="number" id="light-offset" min="6" required></label>
            <p class="note" id="light-position"></p>
            <label for="light-exit">Вывод провода Ø8 мм</label>
            <select id="light-exit"><option value="none">Без сверления</option><option value="start">В начале линии</option><option value="end">В конце линии</option></select>
            <label class="pair custom">Провод на зону, м<input type="number" min="0" max="100" id="light-wire" required></label>
            <p class="note">Питание 24 В. Расчёт с запасом 20% при полной яркости. Перед заказом сверьте совместимость, схему питания и размеры по паспорту оборудования.</p>
        </details>
        <p id="light-info" class="note" aria-live="polite"></p>
        <p id="light-advice" class="note"></p>
    </div>
</section>
