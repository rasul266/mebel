<?php

namespace App\Http\Requests;

use App\Enums\OrderStage;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class OrderRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:160'],
            'client_name' => ['required', 'string', 'max:160'],
            'stage' => ['required', Rule::enum(OrderStage::class)],
            'planned_ready_at' => ['nullable', 'date_format:Y-m-d'],
            'public_note' => ['nullable', 'string', 'max:2000'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => 'Заполните поле «:attribute».',
            'max' => 'Поле «:attribute» не должно превышать :max символов.',
            'stage.enum' => 'Выберите этап из списка.',
            'planned_ready_at.date_format' => 'Укажите дату в формате ГГГГ-ММ-ДД.',
        ];
    }

    public function attributes(): array
    {
        return ['title' => 'Название заказа', 'client_name' => 'Клиент', 'stage' => 'Этап', 'public_note' => 'Сообщение клиенту'];
    }
}
