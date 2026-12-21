<?php

namespace App\Support;

use InvalidArgumentException;

final class ShelfOpening
{
    /** @param  list<array>  $parts
     * @param  list<array>  $modules
     */
    public static function validate(array $parts, array $modules): void
    {
        $occupied = [];
        foreach ($modules as $i => $module) {
            try {
                $cell = self::resolve($parts, $module['refs']);
                foreach ($occupied as $other) {
                    if (self::intersects($cell, $other)) {
                        throw new InvalidArgumentException('Проём уже занят.');
                    }
                }
                self::validateFronts($cell, $module);
                $occupied[] = $cell;
            } catch (InvalidArgumentException $exception) {
                throw new InvalidArgumentException('Наполнение №'.($i + 1).'. '.$exception->getMessage());
            }
        }
    }

    private static function intersects(array $a, array $b): bool
    {
        return $a['x'] < $b['x'] + $b['width'] && $b['x'] < $a['x'] + $a['width']
            && $a['y'] < $b['y'] + $b['height'] && $b['y'] < $a['y'] + $a['height'];
    }

    /** @return array{x:int,y:int,width:int,height:int,depth:int} */
    private static function resolve(array $parts, array $refs): array
    {
        $walls = [];
        foreach ($refs as $i => $ref) {
            if ($ref !== -1 && (! isset($parts[$ref]) || $parts[$ref]['type'] !== ($i < 2 ? 'side' : 'shelf'))) {
                throw new InvalidArgumentException('Проверьте границы проёма.');
            }
            $walls[] = $parts[$ref] ?? null;
        }
        [$left, $right, $bottom, $top] = $walls;
        if (! ($left && $right) && ! ($bottom && $top)) {
            throw new InvalidArgumentException('Нужны две противоположные границы проёма.');
        }
        $x = $left ? $left['x'] + $left['width'] : max($bottom['x'], $top['x']);
        $y = $bottom ? $bottom['y'] + $bottom['height'] : max($left['y'], $right['y']);
        $end = $right['x'] ?? min($bottom['x'] + $bottom['width'], $top['x'] + $top['width']);
        $high = $top['y'] ?? min($left['y'] + $left['height'], $right['y'] + $right['height']);
        $width = $end - $x;
        $height = $high - $y;
        if (min($width, $height) < 1 || max($width, $height) > 10000) {
            throw new InvalidArgumentException('Проверьте размеры проёма.');
        }
        $z = $front = 0;
        foreach (array_filter($walls) as $p) {
            if (($p['type'] === 'side' && ($p['y'] > $y || $p['y'] + $p['height'] < $high))
                || ($p['type'] === 'shelf' && ($p['x'] > $x || $p['x'] + $p['width'] < $end))) {
                throw new InvalidArgumentException('Границы проёма не совпадают.');
            }
            $z = max($z, $p['z']);
            $front = max($front, $p['z'] + $p['depth']);
        }
        $cell = compact('x', 'y', 'width', 'height');
        foreach ($parts as $part) {
            if (! self::intersects($cell, $part)) {
                continue;
            }
            if ($part['type'] !== 'back') {
                throw new InvalidArgumentException('Деталь пересекает проём.');
            }
            $z = max($z, $part['z'] + $part['depth']);
        }

        return $cell + ['depth' => $front - $z];
    }

    private static function validateFronts(array $cell, array $module): void
    {
        $t = $module['thickness'];
        $inside = $module['inside'];
        $gap = $module['gap'];
        $depth = $cell['depth'] - ($module['back'] === 'none' ? 0 : $t);
        $w = $cell['width'];
        $h = $cell['height'];
        $kind = $module['kind'];
        $drawers = $kind === 'drawers';
        $fronts = $module['fronts'] ?? [];
        $count = count($fronts);
        $expected = match ($kind) {
            'open' => 0,
            'pair' => 2,
            'drawers' => max(1, $count),
            default => 1,
        };
        if ($count !== $expected || ($kind === 'open' && ! $inside && $module['back'] === 'none')) {
            throw new InvalidArgumentException('Проверьте наполнение и количество фасадов.');
        }
        if ($depth < 1 || ($inside && ($drawers || $depth <= 20 || $h < ($t + 1) * $inside + 1 || $w <= 2))) {
            throw new InvalidArgumentException('Недостаточно места для стенки или внутренних полок.');
        }
        if ($drawers && ($depth < 155 || $w < 2 * $t + 66)) {
            throw new InvalidArgumentException('Для ящиков недостаточно места.');
        }
        $remaining = $h - $gap;
        $auto = 0;
        foreach ($fronts as $index => $front) {
            $width = $kind === 'pair' ? intdiv($w - 3 * $gap + $index, 2) : $w - 2 * $gap;
            $pitch = $front['pitch'];
            if (($drawers && $front['finish'] === 'glass') || (! $drawers && $pitch) || ($kind === 'decor' && $front['handle'] !== 'none')) {
                throw new InvalidArgumentException('Несовместимые настройки фасада.');
            }
            $min = in_array($front['finish'], ['glass', 'milled'], true) ? 100 : 60;
            if ($width < $min || (! $drawers && $h - 2 * $gap < $min)) {
                throw new InvalidArgumentException('Фасад слишком мал для выбранной отделки.');
            }
            if ($drawers) {
                if ($pitch === 0) {
                    $auto++;
                } else {
                    $remaining -= $pitch + $gap;
                }
            }
        }
        if ($drawers && ((! $auto && $remaining !== 0) || $remaining < $auto * (80 + $gap))) {
            throw new InvalidArgumentException('Проверьте высоты фасадов ящиков.');
        }
        foreach ($fronts as $front) {
            if (! $drawers) {
                break;
            }
            $height = $front['pitch'] ?: intdiv($remaining, $auto) - $gap;
            if (! $front['pitch']) {
                $remaining -= $height + $gap;
                $auto--;
            }
            if ($height < ($front['finish'] === 'milled' ? 100 : 80)) {
                throw new InvalidArgumentException('Увеличьте высоту фасада ящика.');
            }
        }
    }
}
