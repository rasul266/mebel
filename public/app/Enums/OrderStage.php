<?php

namespace App\Enums;

enum OrderStage: string
{
    case Measurement = 'measurement';
    case Design = 'design';
    case Materials = 'materials';
    case Production = 'production';
    case Packing = 'packing';
    case Installation = 'installation';
    case Completed = 'completed';

    public function label(): string
    {
        return match ($this) {
            self::Measurement => 'Замер',
            self::Design => 'Согласование проекта',
            self::Materials => 'Закупка материалов',
            self::Production => 'Изготовление мебели',
            self::Packing => 'Комплектация и проверка',
            self::Installation => 'Монтаж',
            self::Completed => 'Заказ завершён',
        };
    }
}
