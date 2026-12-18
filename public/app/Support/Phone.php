<?php

namespace App\Support;

use InvalidArgumentException;

final class Phone
{
    public static function normalize(string $value): string
    {
        $value = trim($value);
        if (! preg_match('/^\+?[0-9()\s-]+$/', $value)) {
            throw new InvalidArgumentException('Укажите телефон с кодом страны.');
        }

        $digits = preg_replace('/\D/', '', $value);

        // Accept common Russian input, store every number in international format.
        if (strlen($digits) === 11 && $digits[0] === '8' && ! str_starts_with($value, '+')) {
            $digits = '7'.substr($digits, 1);
        }

        if (! preg_match('/^[1-9][0-9]{7,14}$/', $digits)
            || (! str_starts_with($value, '+') && ! preg_match('/^7[0-9]{10}$/', $digits))) {
            throw new InvalidArgumentException('Укажите телефон с кодом страны, например +7 900 123-45-67.');
        }

        return '+'.$digits;
    }
}
