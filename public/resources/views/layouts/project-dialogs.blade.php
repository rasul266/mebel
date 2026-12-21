<div id="toast" role="status" hidden></div>
<dialog id="save-dialog">
    <form id="project-form">
        <div class="dialog-title"><h2>Сохранить проект</h2><button class="close" type="button" aria-label="Закрыть">@include('layouts.icon',['icon'=>'close'])</button></div>
        <label for="title">Название проекта</label>
        <input id="title" maxlength="120" required value="{{ $record?->title ?? $defaultTitle }}">
        <label for="order">Заказ</label>
        <select id="order">
            <option value="">Без привязки к заказу</option>
            @foreach($orders as $order)
                <option value="{{ $order->id }}" @selected($orderId===$order->id)>№ {{ $order->id }} · {{ $order->title }}</option>
            @endforeach
        </select>
        <p class="note">Проект виден только в CRM. Клиенту он не отправляется.</p>
        <p id="save-error" role="alert"></p>
        <div class="tools"><button class="button" type="submit">Сохранить</button><button id="copy" type="submit" class="outline" hidden>Создать копию</button></div>
    </form>
</dialog>
<dialog id="report">
    <div class="dialog-title"><h2 id="report-title"></h2><button class="close" aria-label="Закрыть">@include('layouts.icon',['icon'=>'close'])</button></div>
    <p id="subtitle"></p>
    <div id="report-body"></div>
    <div class="tools">
        <label id="markup-label" for="markup">Наценка, % <input type="number" min="0" max="300" required id="markup"><span class="field-error" id="markup-error"></span></label>
        <button id="print" class="outline">@include('layouts.icon',['icon'=>'print']) Печать / PDF</button>
    </div>
</dialog>
