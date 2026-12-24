<section id="sliding" hidden>
    <h2>Раздвижные двери</h2>
    <div class="pair">Створки
        <div class="switcher" id="leaf-count">
            @foreach(range(2, 6) as $count)
                <button data-value="{{ $count }}">{{ $count }}</button>
            @endforeach
        </div>
    </div>
    <div class="pair">Дорожки
        <div class="switcher" id="tracks"><button data-value="2">2</button><button data-value="3">3</button></div>
    </div>
    <div class="track-preview">
        <div class="pair"><b>Вид сверху</b><button class="auto" id="reverse">Поменять ряды</button></div>
        <svg id="track-plan" role="img" aria-label="Расположение створок на дорожках"></svg>
        <p id="opening-size" class="note"></p>
    </div>
    <label for="profile">Цвет рамки</label>
    <select id="profile">
        @foreach(config('wardrobe.profiles') as $id=>$item)
            <option value="{{ $id }}">{{ $item['name'] }}</option>
        @endforeach
    </select>
    <div id="leaf-picker" aria-label="Выберите створку слева направо"></div>
    <div class="pair"><strong id="leaf-title"></strong><button id="copy-leaf" class="auto">На все створки</button></div>
    <p id="leaf-size" class="note"></p>
    <div class="pair">Вставки
        <button id="equal-panels" type="button" class="auto">Поровну</button>
        <div class="switcher" id="panel-count">
            @foreach(range(1, 4) as $count)
                <button data-value="{{ $count }}">{{ $count }}</button>
            @endforeach
        </div>
    </div>
    <div id="panel-materials"></div>
    <p class="note">ЛДСП 10 мм, зеркало или стекло 4 мм. Общий декор меняется в «Материалах».</p>
    <p class="note" id="panel-guide">Высоты видимой части сверху вниз, мм. Пустые поля делят остаток поровну. При вводе последней высоты соседняя перейдёт в авто.</p>
    <hr>
    <h2>Система <small>мм</small></h2>
    <div class="sizes">
        <label>Глубина<input id="trackDepth" type="number" min="60" max="250" required></label>
        <label>Нахлёст<input id="overlap" type="number" min="10" max="60" required></label>
        <label>Вычет<input id="deduction" type="number" min="10" max="150" required></label>
    </div>
    <p class="note">Глубина под трек входит в корпус. Нахлёст равен ширине стойки. Вычет по высоте уменьшает створку относительно проёма. Уточните значения у поставщика.</p>
    <label class="pair">Доводчик на каждую створку<input id="soft" type="checkbox"></label>
</section>
