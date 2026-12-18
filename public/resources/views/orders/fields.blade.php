<label for="title">Название заказа</label>
<input id="title" name="title" value="{{ old('title', $order->title ?? '') }}" maxlength="160" placeholder="Например, кухня с островом" required>
<label for="client_name">Клиент</label>
<input id="client_name" name="client_name" value="{{ old('client_name', $order->client_name ?? '') }}" maxlength="160" required>
<div class="field-grid">
    <div><label for="stage">Текущий этап</label>
        <select id="stage" name="stage">
            @foreach ($stages as $stage)
                <option value="{{ $stage->value }}" @selected(old('stage', isset($order) ? $order->stage->value : 'measurement') === $stage->value)>{{ $stage->label() }}</option>
            @endforeach
        </select>
    </div>
    <div><label for="planned_ready_at">Плановая готовность</label>
        <input id="planned_ready_at" name="planned_ready_at" type="date" value="{{ old('planned_ready_at', isset($order) ? $order->planned_ready_at?->format('Y-m-d') : '') }}">
    </div>
</div>
<label for="public_note">Сообщение клиенту</label>
<textarea id="public_note" name="public_note" rows="3" maxlength="2000" placeholder="Например, корпуса готовы. Ожидаем фасады.">{{ old('public_note', $order->public_note ?? '') }}</textarea>
<p class="hint">Этот текст появится на клиентской странице, когда вы создадите ссылку.</p>
