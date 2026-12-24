<?php

namespace App\Support;

use InvalidArgumentException;

final class ShelfEquipment
{
    public static function rise(array $wing): int
    {
        return ($wing['support']['kind'] ?? 'none') === 'none' ? 0 : $wing['support']['height'];
    }

    public static function validate(array $parts, ?array $support, int $lift): void
    {
        $rise = self::rise(['support' => $support]);
        $notch = ($support['notchH'] ?? 0) - $lift - $rise;
        $depth = $support['notchD'] ?? 0;
        if ((bool) $depth !== (bool) ($support['notchH'] ?? 0)) {
            throw new InvalidArgumentException('Задайте высоту и глубину выреза.');
        }
        foreach ($parts as $p) {
            $type = $p['type'];
            $w = $p['width'];
            $h = $p['height'];
            $hex = $type === 'hex';
            $slope = $type === 'slope';
            if (($hex && ($w < 120 || $h !== (int) round($w * sqrt(3) / 2) || $rise)) ||
                ($slope && $h !== $p['rise'] + (int) ceil($p['gauge'] * hypot($w, $p['rise']) / $w)) ||
                (! $slope && (isset($p['rise']) || isset($p['descending']))) ||
                (! $hex && ! $slope && isset($p['gauge']))) {
                throw new InvalidArgumentException('Проверьте размеры и тип фигурной детали.');
            }
            $dh = $notch - $p['y'];
            $dz = $depth - $p['z'];
            if ($dh > 0 && $dz > 0 && ($hex || $slope || isset($p['contour']) || ($dh >= $h && $dz >= $p['depth']))) {
                throw new InvalidArgumentException('Проверьте размер выреза под плинтус.');
            }
            if (isset($p['light'])) {
                $led = $p['light'];
                $length = $type === 'side' ? $h : $w;
                if ($type === 'side' && $dz > $p['depth'] - $led['offset'] - 6 && $dh < $h) {
                    $length -= max(0, $dh);
                }
                $available = $p['depth'] - ($dh >= $h ? max(0, $dz) : 0);
                if (! in_array($type, ['side', 'shelf'], true) || $available < $led['offset'] + 6 || $length - 2 * $led['trim'] < 20) {
                    throw new InvalidArgumentException('Профиль подсветки не помещается на детали.');
                }
            }
        }
        if (! $rise) {
            return;
        }
        $bottom = min(array_column($parts, 'y'));
        $floor = array_filter($parts, fn (array $p) => $p['y'] === $bottom);
        $rear = min(array_column($parts, 'z'));
        $front = max(array_map(fn (array $p) => $p['z'] + $p['depth'], $floor)) - $support['inset'];
        $bands = array_filter($floor, fn (array $p) => $p['type'] !== 'back');
        usort($bands, fn (array $a, array $b) => $a['x'] <=> $b['x']);
        $widths = [];
        foreach ($bands as $p) {
            if (! isset($start) || $p['x'] > $start + $widths[$start]) {
                $start = $p['x'];
                $widths[$start] = 0;
            }
            $widths[$start] = max($widths[$start], $p['x'] + $p['width'] - $start);
        }
        $width = ($widths ? min($widths) : 0) - 2 * $support['margin'];
        $stop = $notch + $rise > 0 ? $depth : 0;
        if ($support['kind'] === 'plinth') {
            $t = collect($parts)->firstWhere('type', 'shelf')['height'] ?? 18;
            $fits = $width > 2 * $t && $front - max($stop, $rear) > 2 * $t;
        } else {
            $fits = $width >= $support['pairs'] * $support['size'] && $front - max($stop, $rear + $support['inset']) >= 2 * $support['size'];
        }
        if (! $fits) {
            throw new InvalidArgumentException('Основание не помещается под корпусом.');
        }
    }

    // Test the separating axes of the two convex front outlines after the bounding box test.
    public static function frontsOverlap(array $a, array $b): bool
    {
        if (! isset($a['gauge']) && ! isset($b['gauge'])) {
            return true;
        }
        $first = self::polygon($a);
        $second = self::polygon($b);
        foreach ([$first, $second] as $polygon) {
            foreach ($polygon as $i => [$x,$y]) {
                [$u,$v] = $polygon[($i + 1) % count($polygon)];
                $project = fn (array $p) => $p[0] * ($v - $y) - $p[1] * ($u - $x);
                $one = array_map($project, $first);
                $two = array_map($project, $second);
                if (max($one) <= min($two) || max($two) <= min($one)) {
                    return false;
                }
            }
        }

        return true;
    }

    private static function polygon(array $p): array
    {
        $w = $p['width'];
        $h = $p['height'];
        $rise = $p['rise'] ?? 0;
        $a = ($p['descending'] ?? false) ? $rise : 0;
        $b = $rise - $a;
        $points = ($p['type'] ?? null) === 'hex'
            ? [[0, $h / 2], [$w / 4, 0], [3 * $w / 4, 0], [$w, $h / 2], [3 * $w / 4, $h], [$w / 4, $h]]
            : [[0, $a], [$w, $b], [$w, $b + $h - $rise], [0, $a + $h - $rise]];

        return array_map(fn (array $point) => [$point[0] + $p['x'], $point[1] + $p['y']], $points);
    }
}
