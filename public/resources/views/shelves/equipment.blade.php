<section id="equipment" hidden>
    <h2>Основание <small>мм</small></h2>
    <select id="support-kind" aria-label="Тип основания"></select>
    <div id="support-options">
        @foreach(['height'=>['Высота',20,500],'inset'=>['Отступ спереди',0,1000],'margin'=>['Отступ с боков',0,1000],'size'=>['Ширина опоры',10,120],'pairs'=>['Пар опор на секцию',2,8]] as $key=>[$title,$min,$max])
            <label class="pair custom">{{ $title }}<input id="support-{{ $key }}" type="number" min="{{ $min }}" max="{{ $max }}" required></label>
        @endforeach
        <label class="pair">Декор<select id="support-board"></select></label>
    </div>
    <p class="note" id="support-note"></p>
    <label class="pair">Вырез под плинтус<input type="checkbox" id="skirting"></label>
    <div id="skirting-fields" class="sizes">
        <label>Высота от пола<input id="support-notchH" type="number" min="1" max="1000" required></label>
        <label>От стены<input id="support-notchD" type="number" min="1" max="1000" required></label>
    </div>
    <p class="note" id="skirting-note"></p>
    <h2 id="light-title">Подсветка <small>LED</small></h2>
    <p class="note">Выберите полку или стойку на модели либо в списке. В угловом стеллаже настройки относятся к выбранной стороне.</p>
    <select id="lighting-part" aria-label="Деталь для подсветки"></select>
    <div id="light-options">
        <label class="pair">Включить на детали<input type="checkbox" id="light-enabled"></label>
        <label class="pair">Свет<select id="light-tone"><option value="ledWarm">Тёплый · 3000 К</option><option value="ledNeutral">Нейтральный · 4000 К</option><option value="ledCool">Холодный · 6000 К</option></select></label>
        <label class="pair">Профиль<select id="light-profile"><option value="ledInset">Врезной</option><option value="ledSurface">Накладной</option></select></label>
        <label class="pair custom">От фасада, мм<input type="number" id="light-offset" min="6" max="9994" required></label>
        <label class="pair custom">От концов, мм<input type="number" id="light-trim" min="0" max="4990" required></label>
        <label class="pair">Вывод Ø8 мм<select id="light-cable"></select></label>
        <div class="equipment-actions">
            <button class="outline" id="light-shelves">На все полки</button>
            <button class="outline" id="light-sides">На все стойки</button>
        </div>
    </div>
    <p class="note" id="light-note" role="status"></p>
    <button class="outline full" id="light-reset">Убрать всю подсветку</button>
    <p class="field-error" id="equipment-error" role="alert"></p>
</section>
