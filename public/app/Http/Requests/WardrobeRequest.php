<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class WardrobeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $board = Rule::in(array_keys(config('wardrobe.boards')));

        return [
            'title' => ['required', 'string', 'max:120'],
            'order_id' => ['nullable', 'integer', Rule::exists('orders', 'id')->where('company_id', $this->user()->company_id)],
            'settings' => ['required', 'array:width,height,depth,thickness,sections,body,front,hinge,handle,markup'],
            'settings.width' => ['required', 'integer', 'min:1'],
            'settings.height' => ['required', 'integer', 'min:1'],
            'settings.depth' => ['required', 'integer', 'min:21'],
            'settings.thickness' => ['required', 'integer', Rule::in([16, 18])],
            'settings.sections' => ['required', 'array', 'list', 'between:1,12'],
            'settings.sections.*' => ['required', 'array:shelves,shelfHeights,rail,width,railHeight,drawers,pitch,mirror,innerDrawers,drawerHeights,drawerBase,extraBlocks,extraMirrors,doorSplits,lower,upper'],
            'settings.sections.*.lower' => ['nullable', 'array:span,level,type,count,mirrors,doorCount'],
            'settings.sections.*.lower.doorCount' => ['sometimes', Rule::in(['auto', ...range(1, 12)])],
            'settings.sections.*.lower.mirrors' => ['sometimes', 'array', 'list', 'max:12'],
            'settings.sections.*.lower.mirrors.*' => ['nullable', 'array:width,height,left,top'],
            'settings.sections.*.lower.mirrors.*.width' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.lower.mirrors.*.height' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.lower.mirrors.*.left' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.lower.mirrors.*.top' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.lower.span' => ['required_with:settings.sections.*.lower', 'integer', 'between:2,12'],
            'settings.sections.*.lower.level' => ['required_with:settings.sections.*.lower', 'integer', 'min:1'],
            'settings.sections.*.lower.type' => ['required_with:settings.sections.*.lower', 'in:drawers,doors,open'],
            'settings.sections.*.lower.count' => ['required_with:settings.sections.*.lower', 'integer', 'between:0,12'],
            'settings.sections.*.upper' => ['nullable', 'array:span,level,type,count,mirrors,doorCount'],
            'settings.sections.*.upper.doorCount' => ['sometimes', Rule::in(['auto', ...range(1, 12)])],
            'settings.sections.*.upper.mirrors' => ['sometimes', 'array', 'list', 'max:12'],
            'settings.sections.*.upper.mirrors.*' => ['nullable', 'array:width,height,left,top'],
            'settings.sections.*.upper.mirrors.*.width' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.upper.mirrors.*.height' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.upper.mirrors.*.left' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.upper.mirrors.*.top' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.upper.span' => ['required_with:settings.sections.*.upper', 'integer', 'between:2,12'],
            'settings.sections.*.upper.level' => ['required_with:settings.sections.*.upper', 'integer', 'min:1'],
            'settings.sections.*.upper.type' => ['required_with:settings.sections.*.upper', 'in:doors,open'],
            'settings.sections.*.upper.count' => ['required_with:settings.sections.*.upper', 'integer', 'between:0,8'],
            'settings.sections.*.doorSplits' => ['sometimes', 'array', 'list'],
            'settings.sections.*.doorSplits.*' => ['required', 'integer', 'min:1'],
            'settings.sections.*.extraBlocks' => ['sometimes', 'array', 'list'],
            'settings.sections.*.extraBlocks.*' => ['required', 'array:drawers,pitch,drawerHeights,drawerBase,innerDrawers'],
            'settings.sections.*.extraBlocks.*.innerDrawers' => ['sometimes', 'boolean'],
            'settings.sections.*.extraMirrors' => ['sometimes', 'array', 'list'],
            'settings.sections.*.extraMirrors.*' => ['nullable', 'array:width,height,left,top'],
            'settings.sections.*.extraMirrors.*.width' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.extraMirrors.*.height' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.extraMirrors.*.left' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.extraMirrors.*.top' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.extraBlocks.*.drawers' => ['required', 'integer', 'between:1,12'],
            'settings.sections.*.extraBlocks.*.pitch' => ['required', 'integer', 'min:60'],
            'settings.sections.*.extraBlocks.*.drawerBase' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.extraBlocks.*.drawerHeights' => ['nullable', 'array', 'list', 'max:12'],
            'settings.sections.*.extraBlocks.*.drawerHeights.*' => ['required', 'integer', 'min:56'],
            'settings.sections.*.drawerHeights' => ['nullable', 'array', 'list', 'max:12'],
            'settings.sections.*.drawerHeights.*' => ['required', 'integer', 'min:56'],
            'settings.sections.*.drawerBase' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.innerDrawers' => ['sometimes', 'boolean'],
            'settings.sections.*.mirror' => ['nullable', 'array:width,height,left,top'],
            'settings.sections.*.mirror.width' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.mirror.height' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.mirror.left' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.mirror.top' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.width' => ['nullable', 'integer', 'min:10'],
            'settings.sections.*.railHeight' => ['nullable', 'integer', 'min:1'],
            'settings.sections.*.drawers' => ['sometimes', 'integer', 'between:0,12'],
            'settings.sections.*.pitch' => ['sometimes', 'integer', 'min:60'],
            'settings.sections.*.shelves' => ['required', 'integer', 'between:0,8'],
            'settings.sections.*.shelfHeights' => ['nullable', 'array', 'list', 'max:8'],
            'settings.sections.*.shelfHeights.*' => ['required', 'integer', 'min:1'],
            'settings.sections.*.rail' => ['required', 'boolean'],
            'settings.body' => ['required', 'string', $board],
            'settings.front' => ['required', 'string', $board],
            'settings.hinge' => ['required', 'string', Rule::in(array_keys(config('wardrobe.hinges')))],
            'settings.handle' => ['required', 'string', Rule::in(array_keys(config('wardrobe.handles')))],
            'settings.markup' => ['required', 'integer', 'between:0,300'],
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $settings = $validator->validated()['settings'];
            $sections = $settings['sections'];
            $t = (int) $settings['thickness'];
            $remaining = $settings['width'] - (count($sections) + 1) * $t - array_sum(array_column($sections, 'width'));
            $free = count(array_filter($sections, fn (array $section): bool => ! isset($section['width'])));
            if (! $free || $remaining < 10 * $free) {
                $validator->errors()->add('settings.sections', 'Оставьте место для автоматической секции или разделите шкаф поровну.');

                return;
            }

            $limits = ['lower' => [], 'upper' => []];
            $groups = [];
            foreach (['lower', 'upper'] as $side) {
                foreach ($sections as $start => $item) {
                    if (! isset($item[$side])) {
                        continue;
                    }
                    $group = $item[$side];
                    $field = "settings.sections.$start.$side";
                    if (! isset($group['level'], $group['type'], $group['span'], $group['count']) || isset($limits[$side][$start]) || $start + $group['span'] > count($sections)) {
                        $validator->errors()->add($field, 'Выберите свободные соседние секции.');

                        return;
                    }
                    $count = $group['count'];
                    $level = $group['level'];
                    $drawers = $group['type'] === 'drawers';
                    $clear = $side === 'upper' ? $level : $level - 80 - 1.5 * $t;
                    if ($clear < max(10, $drawers ? 60 * $count : ($t + 1) * $count + 1) ||
                        ($drawers ? ($count < 1 || $settings['depth'] < 70) : $count > 8)) {
                        $validator->errors()->add($field, 'Проверьте высоту и наполнение общего отделения.');

                        return;
                    }
                    for ($j = $start; $j < $start + $group['span']; $j++) {
                        $limits[$side][$j] = $level;
                    }
                    $groups[] = [$side, $start, $group];
                }
            }
            $widths = [];
            $sectionDoorWidths = [];
            $index = 0;
            foreach ($sections as $i => $section) {
                $width = $section['width'] ?? (round($remaining * ($index + 1) / $free) - round($remaining * $index / $free));
                if (! isset($section['width'])) {
                    $index++;
                }
                $widths[] = $width;
                $doorWidth = $width + ($i === 0 ? $t - 2 : $t / 2 - 1)
                    + ($i === count($sections) - 1 ? $t - 2 : $t / 2 - 1);
                $sectionDoorWidths[] = $doorWidth;
                $drawers = $section['drawers'] ?? 0;
                $inner = $section['innerDrawers'] ?? false;
                $fronts = $section['drawerHeights'] ?? null;
                if ($fronts !== null && count($fronts) !== (int) $drawers) {
                    $validator->errors()->add("settings.sections.$i.drawerHeights", 'Проверьте число высот ящиков.');

                    continue;
                }
                $span = $fronts === null ? $drawers * ($section['pitch'] ?? 180) : array_sum($fronts) + ($drawers ? 2 * ($drawers + 1) : 0);
                $lowerLevel = $limits['lower'][$i] ?? null;
                $upperClear = $limits['upper'][$i] ?? null;
                $floor = $lowerLevel !== null ? $lowerLevel + $t / 2 : 80 + $t;
                $frontEnd = $lowerLevel !== null ? $lowerLevel + 1 : 82;
                $top = $settings['height'] - $t - ($upperClear !== null ? $upperClear + $t : 0);
                if (($lowerLevel !== null || $upperClear !== null) && $top - $floor < 10) {
                    $validator->errors()->add("settings.sections.$i", 'Уменьшите высоту антресоли или общего низа.');

                    continue;
                }
                $shelves = $section['shelves'];
                $extra = $section['extraBlocks'] ?? [];
                $invalid = $extra && ! $drawers;
                $intervals = [];
                if ($drawers) {
                    $lower = $section['drawerBase'] ?? $floor;
                    $intervals[] = [$lower, $lower + $span + ($lower > $floor ? 2 * $t : $t), $inner, $span];
                }
                foreach ($extra as $group) {
                    $lower = $group['drawerBase'] ?? $floor;
                    $sizes = $group['drawerHeights'] ?? null;
                    if ($sizes !== null && count($sizes) !== (int) $group['drawers']) {
                        $invalid = true;
                    }
                    $size = $sizes === null ? $group['drawers'] * $group['pitch'] : array_sum($sizes) + 2 * ($group['drawers'] + 1);
                    $intervals[] = [$lower, $lower + $size + ($lower > $floor ? 2 * $t : $t), $group['innerDrawers'] ?? true, $size];
                }
                sort($intervals);
                $cursor = $upperClear !== null ? $top + $t / 2 - 1 : $settings['height'] - 2;
                $doors = [];
                foreach (array_reverse($intervals) as [$lo, $hi, $inside, $size]) {
                    if ($inside) {
                        $inner = true;

                        continue;
                    }
                    $cut = $lo > $floor ? $hi - $t : $frontEnd + $size;
                    $doors[] = [$cursor, $cut];
                    $cursor = $lo > $floor ? $lo + $t : $frontEnd;
                }
                if ($cursor > $frontEnd) {
                    $doors[] = [$cursor, $frontEnd];
                }
                foreach ($section['doorSplits'] ?? [] as $k => $level) {
                    $fits = false;
                    foreach ($intervals as [$lo, $hi, $inside]) {
                        if ($inside && $level >= $lo && $level <= $hi) {
                            $validator->errors()->add("settings.sections.$i.doorSplits.$k", 'Стык пересекает внутренний блок ящиков.');

                            continue 2;
                        }
                    }
                    foreach ($doors as $j => [$upper, $lower]) {
                        if ($level > $lower + 1 && $level < $upper - 1) {
                            array_splice($doors, $j, 1, [[$upper, $level + 1], [$level - 1, $lower]]);
                            $fits = true;
                            break;
                        }
                    }
                    if (! $fits) {
                        $validator->errors()->add("settings.sections.$i.doorSplits.$k", 'Проверьте высоту стыка в секции '.($i + 1).'.');
                    }
                }
                $mirrors = [$section['mirror'] ?? null, ...($section['extraMirrors'] ?? [])];
                foreach ($doors as $j => [$upper, $lower]) {
                    $doorHeight = $upper - $lower;
                    $mirror = $mirrors[$j] ?? null;
                    if ($mirror && (($mirror['left'] ?? 0) + ($mirror['width'] ?? $doorWidth) > $doorWidth ||
                        ($mirror['top'] ?? 0) + ($mirror['height'] ?? $doorHeight) > $doorHeight)) {
                        $field = $j ? 'extraMirrors.'.($j - 1) : 'mirror';
                        $validator->errors()->add("settings.sections.$i.$field", 'Зеркало выходит за края дверцы '.($j + 1).' в секции '.($i + 1).'.');
                    }
                }
                foreach ($section['doorSplits'] ?? [] as $level) {
                    $intervals[] = [$level - $t / 2, $level + $t / 2];
                }
                usort($intervals, fn ($a, $b) => $a[0] <=> $b[0]);
                $base = $floor;
                $zones = [];
                foreach ($intervals as [$lo, $hi]) {
                    if ($lo < $base || $hi > $top) {
                        $invalid = true;
                    }
                    $zones[] = [$base, $lo];
                    $base = $hi;
                }
                $zones[] = [$base, $top];
                $raised = ! empty($section['doorSplits']) || count($intervals) > 1 || ($intervals && $intervals[0][0] > $floor);
                if (! $raised && $top - $base < max(10, $shelves * ($t + 1) + 1)) {
                    $invalid = true;
                }
                if ($drawers && ($width <= 26 + ($inner ? 4 : 2) * $t || $settings['depth'] < 70 + ($inner ? 40 + $t : 0))) {
                    $invalid = true;
                }
                $axis = null;
                if ($section['rail']) {
                    $auto = $top - ($shelves ? round(($top - $base) * .15) + $t : 0) - 85;
                    $axis = $section['railHeight'] ?? max($auto, $base + 13);
                    if (! isset($section['railHeight']) && $raised && $top - $base < 26) {
                        foreach (array_reverse($zones) as [$lo, $hi]) {
                            if ($hi - $lo >= 26) {
                                $axis = $hi - 13;
                                break;
                            }
                        }
                    }
                    if (! isset($section['railHeight']) && ! empty($section['doorSplits'])) {
                        $fixed = $intervals;
                        foreach ($section['shelfHeights'] ?? [] as $height) {
                            $fixed[] = [$height - $t, $height];
                        }
                        usort($fixed, fn ($a, $b) => $b[1] <=> $a[1]);
                        $fixed[] = [$floor, $floor];
                        $ceiling = $top;
                        $largest = 25;
                        foreach ($fixed as [$lo, $hi]) {
                            if ($ceiling - $hi > $largest) {
                                $largest = $ceiling - $hi;
                                $axis = max($ceiling - 85, $hi + 13);
                            }
                            $ceiling = $lo;
                        }
                    }
                    foreach ($intervals as [$lo, $hi]) {
                        if ($axis + 13 > $lo && $axis - 13 < $hi) {
                            $invalid = true;
                        }
                    }
                    $capacity = floor(($axis - $base - 13) / ($t + 1)) + floor(($top - $axis - 13) / ($t + 1));
                    if ($axis < $floor + 13 || $axis > $top - 13 || (! $raised && ! isset($section['shelfHeights']) && $capacity < $shelves)) {
                        $invalid = true;
                    }
                }
                if ($raised && ! isset($section['shelfHeights'])) {
                    $available = 0;
                    foreach ($zones as [$lo, $hi]) {
                        $spaces = $axis !== null && $axis > $lo && $axis < $hi ? [$axis - 13 - $lo, $hi - $axis - 13] : [$hi - $lo];
                        foreach ($spaces as $space) {
                            $available += max(0, floor(($space - 1) / ($t + 1)));
                        }
                    }
                    $invalid = $invalid || $available < $shelves;
                }
                if (isset($section['shelfHeights'])) {
                    $heights = $section['shelfHeights'];
                    $ceiling = $top;
                    if (count($heights) !== (int) $shelves) {
                        $validator->errors()->add("settings.sections.$i.shelfHeights", 'Число высот должно совпадать с числом полок.');
                    }
                    foreach ($heights as $j => $height) {
                        $bottom = $height - $t;
                        if ($height > $ceiling || $bottom < $floor || ($axis !== null && $height > $axis - 13 && $bottom < $axis + 13)) {
                            $validator->errors()->add("settings.sections.$i.shelfHeights.$j", 'Проверьте высоту полки '.($j + 1).' в секции '.($i + 1).'.');
                        }
                        foreach ($intervals as [$lo, $hi]) {
                            if ($height > $lo && $bottom < $hi) {
                                $validator->errors()->add("settings.sections.$i.shelfHeights.$j", 'Полка пересекает блок ящиков или полку стыка.');
                            }
                        }
                        $ceiling = $bottom;
                    }
                }
                if ($invalid) {
                    $validator->errors()->add("settings.sections.$i", 'Проверьте размеры и наполнение секции '.($i + 1).'.');
                }
            }
            foreach ($groups as [$side, $start, $group]) {
                $span = $group['span'];
                $width = array_sum(array_slice($widths, $start, $span)) + ($span - 1) * $t;
                if ($group['type'] === 'doors') {
                    $leaves = $this->sharedDoorWidths(array_slice($sectionDoorWidths, $start, $span), $group['doorCount'] ?? null);
                    if (min($leaves) < 1) {
                        $validator->errors()->add("settings.sections.$start.$side.doorCount", 'Уменьшите число дверей общего отделения.');

                        continue;
                    }
                    $height = $side === 'upper' ? $group['level'] + 1.5 * $t - 3 : $group['level'] - 83;
                    foreach ($leaves as $k => $leaf) {
                        $mirror = $group['mirrors'][$k] ?? null;
                        if ($mirror && (($mirror['left'] ?? 0) + ($mirror['width'] ?? $leaf) > $leaf ||
                            ($mirror['top'] ?? 0) + ($mirror['height'] ?? $height) > $height)) {
                            $validator->errors()->add("settings.sections.$start.$side.mirrors.$k", 'Зеркало выходит за края двери общего отделения.');
                        }
                    }
                }
                if ($group['type'] === 'drawers' && $width <= 26 + 2 * $t) {
                    $validator->errors()->add("settings.sections.$start.lower", 'Недостаточно ширины для общих ящиков.');
                }
            }
        }];
    }

    // Match the cabinet preview, including its rounding of each 2 mm joint.
    private function sharedDoorWidths(array $fronts, int|string|null $choice): array
    {
        $span = count($fronts);
        if ($choice === null) {
            $usable = array_sum($fronts) + 2 * $span - 4;

            return [floor($usable / 2), ceil($usable / 2)];
        }
        $count = $choice === 'auto' ? $span : (int) $choice;
        $widths = [];
        if ($count <= $span) {
            $start = 0;
            for ($i = 1; $i <= $count; $i++) {
                $end = (int) round($span * $i / $count);
                $widths[] = array_sum(array_slice($fronts, $start, $end - $start)) + 2 * ($end - $start - 1);
                $start = $end;
            }
        } else {
            foreach ($fronts as $i => $width) {
                $pieces = round($count * ($i + 1) / $span) - round($count * $i / $span);
                for ($j = 0; $j < $pieces; $j++) {
                    $widths[] = round(($width + 2) * ($j + 1) / $pieces) - round(($width + 2) * $j / $pieces) - 2;
                }
            }
        }

        return $widths;
    }

    public function messages(): array
    {
        return [
            'title.required' => 'Укажите название проекта.',
            'title.max' => 'Название проекта должно быть короче 121 символа.',
            'order_id.exists' => 'Выберите заказ своей мастерской.',
            'settings.*' => 'Проверьте размеры, материалы и наполнение шкафа.',
        ];
    }
}
