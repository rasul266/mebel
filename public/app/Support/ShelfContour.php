<?php

namespace App\Support;

use InvalidArgumentException;

final class ShelfContour
{
    private const EPS = 1e-7;

    /** @return list<array{float,float}> */
    public static function mesh(array $part): array
    {
        $points = $part['contour'];
        if ($part['type'] !== 'shelf' || ! is_array($points) || ! array_is_list($points) || count($points) < 3 || count($points) > 32) {
            throw new InvalidArgumentException('Контур полки должен содержать от 3 до 32 вершин.');
        }

        $vertices = [];
        foreach ($points as $p) {
            if (! is_array($p) || count($p) !== 3 || ! is_int($p['x'] ?? null) || ! is_int($p['z'] ?? null)
                || (! is_int($p['r'] ?? null) && ! is_float($p['r'] ?? null))
                || $p['x'] < 0 || $p['z'] < 0 || $p['x'] > $part['width'] || $p['z'] > $part['depth']
                || $p['r'] < 0 || $p['r'] > 10000 || round($p['r'], 1) !== (float) $p['r']) {
                throw new InvalidArgumentException('Проверьте координаты вершин и радиусы скруглений.');
            }
            $vertices[] = [$p['x'], $p['z']];
        }
        self::validateSimple($vertices);

        $count = count($vertices);
        $corners = [];
        foreach ($vertices as $i => [$x, $z]) {
            [$ax, $az] = $vertices[($i + $count - 1) % $count];
            [$bx, $bz] = $vertices[($i + 1) % $count];
            $incoming = atan2($z - $az, $x - $ax);
            $outgoing = atan2($bz - $z, $bx - $x);
            $turn = atan2(sin($outgoing - $incoming), cos($outgoing - $incoming));
            $radius = $points[$i]['r'];
            $factor = abs(tan($turn / 2));
            if (M_PI - abs($turn) < self::EPS || ($radius > 0 && $factor < self::EPS)) {
                throw new InvalidArgumentException('Проверьте направление линии и радиус вершины '.($i + 1).'.');
            }
            $trim = $radius * $factor;
            $corners[] = compact('x', 'z', 'incoming', 'outgoing', 'turn', 'radius', 'trim');
        }

        $mesh = [];
        foreach ($corners as $i => $corner) {
            ['x' => $x, 'z' => $z, 'incoming' => $incoming, 'outgoing' => $outgoing, 'turn' => $turn, 'radius' => $r, 'trim' => $trim] = $corner;
            $next = $corners[($i + 1) % $count];
            if ($trim + $next['trim'] > hypot($next['x'] - $x, $next['z'] - $z) + self::EPS) {
                throw new InvalidArgumentException('Скругления не помещаются на стороне после вершины '.($i + 1).'.');
            }

            $sx = $x - $trim * cos($incoming);
            $sz = $z - $trim * sin($incoming);
            self::append($mesh, $sx, $sz);
            if ($r == 0) {
                continue;
            }

            $start = $incoming - ($turn <=> 0) * M_PI / 2;
            $cx = $sx - $r * cos($start);
            $cz = $sz - $r * sin($start);
            $steps = ceil(abs($turn) / min(M_PI / 36, 2 * acos(1 - .05 / max(1, $r))));
            for ($j = 1; $j < $steps; $j++) {
                $theta = $start + $turn * $j / $steps;
                self::append($mesh, $cx + $r * cos($theta), $cz + $r * sin($theta));
            }
            self::append($mesh, $x + $trim * cos($outgoing), $z + $trim * sin($outgoing));
        }
        if (self::distance($mesh[0], end($mesh)) < self::EPS) {
            array_pop($mesh);
        }
        self::validateSimple($mesh);

        return $mesh;
    }

    private static function append(array &$mesh, float $x, float $z): void
    {
        if (! $mesh || self::distance(end($mesh), [$x, $z]) > self::EPS) {
            $mesh[] = [$x, $z];
        }
    }

    private static function distance(array $a, array $b): float
    {
        return hypot($a[0] - $b[0], $a[1] - $b[1]);
    }

    private static function cross(array $a, array $b, array $c): float
    {
        return ($b[0] - $a[0]) * ($c[1] - $a[1]) - ($b[1] - $a[1]) * ($c[0] - $a[0]);
    }

    private static function side(array $a, array $b, array $c): int
    {
        $value = self::cross($a, $b, $c);

        return abs($value) < self::EPS ? 0 : $value <=> 0;
    }

    private static function validateSimple(array $points): void
    {
        $count = count($points);
        $lines = [];
        $area = 0;
        foreach ($points as $i => $a) {
            $b = $points[($i + 1) % $count];
            if (self::distance($a, $b) < self::EPS) {
                throw new InvalidArgumentException('Уберите совпадающие вершины.');
            }
            $area += $a[0] * $b[1] - $b[0] * $a[1];
            $lines[] = [min($a[0], $b[0]), max($a[0], $b[0]), $a, $b, $i];
        }
        if (abs($area) < self::EPS) {
            throw new InvalidArgumentException('Контур не имеет площади.');
        }
        sort($lines);
        foreach ($lines as $i => [, $right, $a, $b, $index]) {
            for ($j = $i + 1; $j < $count && $lines[$j][0] <= $right + self::EPS; $j++) {
                [, , $c, $d, $other] = $lines[$j];
                if (in_array(abs($index - $other), [1, $count - 1], true)
                    || max($a[1], $b[1]) < min($c[1], $d[1]) - self::EPS
                    || max($c[1], $d[1]) < min($a[1], $b[1]) - self::EPS) {
                    continue;
                }
                if (self::side($a, $b, $c) * self::side($a, $b, $d) <= 0
                    && self::side($c, $d, $a) * self::side($c, $d, $b) <= 0) {
                    throw new InvalidArgumentException('Контур пересекает сам себя.');
                }
            }
        }
    }

    private static function lines(array $part, ?array $mesh): array
    {
        $mesh ??= [[0, 0], [$part['width'], 0], [$part['width'], $part['depth']], [0, $part['depth']]];
        $lines = [];
        foreach ($mesh as $i => [$x, $z]) {
            [$u, $v] = $mesh[($i + 1) % count($mesh)];
            if (abs($z - $v) > self::EPS) {
                $lines[] = [[$x + $part['x'], $z + $part['z']], [$u + $part['x'], $v + $part['z']]];
            }
        }

        return $lines;
    }

    /** @return list<float> */
    private static function spans(array $lines, float $z): array
    {
        $xs = [];
        foreach ($lines as [[$x1, $z1], [$x2, $z2]]) {
            if (($z1 > $z) !== ($z2 > $z)) {
                $xs[] = $x1 + ($x2 - $x1) * ($z - $z1) / ($z2 - $z1);
            }
        }
        sort($xs, SORT_NUMERIC);

        return $xs;
    }

    /** Test one horizontal slice per interval where the order of the edges is constant. */
    public static function overlap(array $a, array $b, ?array $meshA, ?array $meshB): bool
    {
        $left = self::lines($a, $meshA);
        $right = self::lines($b, $meshB);
        $levels = [];
        foreach ([...$left, ...$right] as [$u, $v]) {
            $levels[] = $u[1];
            $levels[] = $v[1];
        }
        foreach ($left as [$u, $v]) {
            foreach ($right as [$s, $t]) {
                if (max($u[1], $v[1]) < min($s[1], $t[1]) || max($s[1], $t[1]) < min($u[1], $v[1])) {
                    continue;
                }
                $c = self::cross($s, $t, $u);
                $d = self::cross($s, $t, $v);
                if ($c * $d < 0 && self::cross($u, $v, $s) * self::cross($u, $v, $t) < 0) {
                    $levels[] = $u[1] + ($v[1] - $u[1]) * $c / ($c - $d);
                }
            }
        }
        sort($levels, SORT_NUMERIC);
        for ($i = 1; $i < count($levels); $i++) {
            if ($levels[$i] - $levels[$i - 1] < self::EPS) {
                continue;
            }
            $z = ($levels[$i] + $levels[$i - 1]) / 2;
            $x = self::spans($left, $z);
            $y = self::spans($right, $z);
            for ($j = 0; $j < count($x); $j += 2) {
                for ($k = 0; $k < count($y); $k += 2) {
                    if (min($x[$j + 1], $y[$k + 1]) - max($x[$j], $y[$k]) > self::EPS) {
                        return true;
                    }
                }
            }
        }

        return false;
    }
}
