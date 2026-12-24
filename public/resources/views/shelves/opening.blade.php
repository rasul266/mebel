<section id="opening" hidden>
    <h2>Наполнение проёма</h2>
    <div id="opening-issues"></div>
    <p id="no-openings" class="note">Выберите схему с проёмами или добавьте ещё одну полку или стойку.</p>
    <button class="outline full" id="group-start">Выбрать несколько проёмов</button>
    <div id="group-picker" hidden>
        <div class="pair"><strong>Общие дверцы</strong><button class="auto" id="group-cancel">Отмена</button></div>
        <p class="note">Отметьте соседние проёмы на модели или по номерам. Повторное нажатие снимает выделение.</p>
        <div id="group-cells" aria-label="Номера проёмов"></div>
        <p id="group-summary" role="status"></p>
        <p class="field-error" id="group-error" role="alert"></p>
        <div class="bay-actions">
            <button class="button" id="group-single">Одна дверца</button>
            <button class="button" id="group-pair">Две дверцы</button>
        </div>
        <p class="note">Полки, стойки и задние стенки останутся на месте. Направление открывания и отделку можно выбрать после установки.</p>
    </div>
    <div id="opening-tools">
        <select id="opening-select" aria-label="Выбрать проём"></select>
        <div id="group-info" hidden>
            <strong id="group-size"></strong>
            <div id="group-layers">
                <button id="edit-doors">Общие дверцы</button>
                <button id="edit-inside">За дверцами</button>
            </div>
            <div id="inside-picker" hidden>
                <span>Выберите проём на модели или по номеру</span>
                <div id="inside-cells"></div>
            </div>
            <button id="group-remove" class="auto">Снять общие дверцы</button>
        </div>
        <p id="opening-position" class="note"></p>
        <div id="fill-kinds">
            @foreach([
                'open'=>['Открытый','M3 3h22v18H3z'],
                'doors'=>['Дверцы','M3 3h22v18H3zM14 3v18M11 10v4M17 10v4'],
                'drawers'=>['Ящики','M3 3h22v18H3zM3 12h22M11 7h6M11 16h6'],
                'decor'=>['Декор','M3 3h22v18H3zM7 3v18M12 3v18M17 3v18M22 3v18']
            ] as $key=>[$name,$path])
                <button data-fill="{{ $key }}"><svg viewBox="0 0 28 24" aria-hidden="true"><path d="{{ $path }}"/></svg><span>{{ $name }}</span></button>
            @endforeach
        </div>
        <div id="fill-door">
            <label for="module-kind">Открывание</label>
            <select id="module-kind">
                <option value="left">Одна · петли слева</option>
                <option value="right">Одна · петли справа</option>
                <option value="pair">Две распашные</option>
                <option value="up">Вверх · с подъёмниками</option>
            </select>
        </div>
        <div class="pair custom" id="fill-drawer">
            <label for="drawer-count">Ящики, шт.</label><input id="drawer-count" type="number" min="1" max="10" required>
        </div>
        <p class="note" id="opening-note"></p>
        <div id="fill-faces">
            <div class="pair"><strong id="leaf-caption">Фасад</strong><button class="auto" id="move-leaf">Открыть</button></div>
            <div id="leaf-buttons"></div>
            <div class="pair custom" id="pitch-choice">
                <label for="leaf-pitch">Высота, мм</label><button class="auto" id="auto-pitch">Авто</button>
                <input id="leaf-pitch" type="number" min="80" max="10000" required>
            </div>
            <p class="note" id="leaf-size"></p>
            <label for="leaf-finish">Отделка</label>
            <select id="leaf-finish"></select>
            <div class="pair custom" id="spacing-choice"><label for="module-spacing">Шаг реек, мм</label><input id="module-spacing" type="number" min="20" max="100" required></div>
            <label for="leaf-board">Декор фасада или рамки</label>
            <div class="board-select"><i class="swatch"></i><select id="leaf-board"></select></div>
            <div id="handle-choice">
                <label for="leaf-handle">Ручка</label>
                <select id="leaf-handle">
                    @foreach(config('wardrobe.handles') as $id=>$item)
                        <option value="{{ $id }}">{{ $item['name'] }}</option>
                    @endforeach
                    <option value="push">Открывание нажатием</option>
                    <option value="none">Без ручки</option>
                </select>
            </div>
            <button class="auto" id="match-fronts">Такая отделка и ручка на все фасады проёма</button>
            <div id="hinge-choice">
                <label for="module-hinge">Петли</label>
                <select id="module-hinge">
                    @foreach(config('wardrobe.hinges') as $id=>$item)
                        <option value="{{ $id }}">{{ $item['name'] }}</option>
                    @endforeach
                </select>
            </div>
            <div class="pair custom"><label for="module-gap">Зазор, мм</label><input id="module-gap" type="number" min="1" max="15" required></div>
        </div>
        <div id="back-choice">
            <label for="module-back">Задняя стенка в проёме</label>
            <div class="board-select"><i class="swatch"></i><select id="module-back"><option value="none">Без дополнительной стенки</option></select></div>
        </div>
        <div class="pair custom" id="inner-choice"><label for="module-inside">Внутренние полки, шт.</label><input id="module-inside" type="number" min="0" max="12" required></div>
        <div id="body-choice">
            <label for="module-body">Декор внутренних деталей</label>
            <div class="board-select"><i class="swatch"></i><select id="module-body"></select></div>
        </div>
        <div class="pair custom" id="thick-choice"><label for="module-thickness">Толщина плит, мм</label><select id="module-thickness"><option>16</option><option>18</option></select></div>
        <div id="split-opening">
            <hr>
            <div class="pair custom"><label for="divider-count">Разделить проём, шт.</label><input id="divider-count" type="number" value="1" min="1" max="40" required></div>
            <div class="bay-actions"><button class="outline" id="divide-shelf">+ Полка</button><button class="outline" id="divide-side">+ Стойка</button></div>
            <p class="note">Каждую новую ячейку можно заполнить отдельно.</p>
        </div>
        <div id="module-actions">
            <hr>
            <div id="copy-choice">
                <label for="module-to">Повторить в свободном проёме</label>
                <div class="board-select"><select id="module-to"></select><button class="outline" id="module-copy">Копировать</button></div>
            </div>
            <button class="outline full" id="remove-module">Убрать наполнение</button>
        </div>
        <p class="field-error" id="module-error" role="alert"></p>
    </div>
</section>
