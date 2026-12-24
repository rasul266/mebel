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
        $rules = $this->wingRules();
        $rules['settings'][1] .= ',corner';

        return [
            'title' => ['required', 'string', 'max:120'],
            'order_id' => ['nullable', 'integer', Rule::exists('orders', 'id')->where('company_id', $this->user()->company_id)],
            'settings.corner' => ['sometimes', 'array:leftGap,rightGap,right,module', 'required_array_keys:leftGap,rightGap,right'],
            'settings.corner.leftGap' => ['sometimes', 'integer', 'min:0'],
            'settings.corner.rightGap' => ['sometimes', 'integer', 'min:0'],
            'settings.corner.right' => ['sometimes', 'array'],
            'settings.corner.module' => ['sometimes', 'array:type,side,doors,shelves,levels,height,front', 'required_array_keys:type,side,doors,shelves'],
            'settings.corner.module.type' => ['sometimes', 'in:access,diagonal,fold'],
            'settings.corner.module.side' => ['sometimes', 'in:left,right'],
            'settings.corner.module.doors' => ['sometimes', 'integer', 'between:1,2'],
            'settings.corner.module.shelves' => ['sometimes', 'integer', 'between:0,12'],
            'settings.corner.module.height' => ['sometimes', 'integer', 'min:1'],
            'settings.corner.module.front' => ['sometimes', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.corner.module.levels' => ['sometimes', 'array', 'list', 'max:12'],
            'settings.corner.module.levels.*' => ['required', 'integer', 'min:1'],
            ...$rules,
        ];
    }

    protected function wingRules(): array
    {
        $board = Rule::in(array_keys(config('wardrobe.boards')));

        return [
            'settings' => ['required', 'array:width,height,depth,thickness,sections,body,front,hinge,handle,markup,plinth,inset,leftBoard,rightBoard,interior,plinthBoard,faces,builtIn,mounting,lighting,ends'],
            'settings.ends' => ['sometimes', 'array:left,right', 'min:1'],
            'settings.ends.*' => ['required', 'array:width,height,depth,lift,board,top,bottom,inner,outer,back,count,levels,shape,radius,cutWidth,cutDepth,mount,edge,light'],
            'settings.ends.*.width' => ['required', 'integer:strict', 'between:100,2000'],
            'settings.ends.*.height' => ['sometimes', 'integer:strict', 'min:80'],
            'settings.ends.*.depth' => ['sometimes', 'integer:strict', 'min:80'],
            'settings.ends.*.lift' => ['required', 'integer:strict', 'min:0'],
            'settings.ends.*.board' => ['sometimes', 'string', $board],
            'settings.ends.*.top' => ['required', 'boolean:strict'],
            'settings.ends.*.bottom' => ['required', 'boolean:strict'],
            'settings.ends.*.inner' => ['required', 'boolean:strict'],
            'settings.ends.*.outer' => ['required', 'boolean:strict'],
            'settings.ends.*.back' => ['required', 'in:none,board,hdf'],
            'settings.ends.*.count' => ['required', 'integer:strict', 'between:0,24'],
            'settings.ends.*.levels' => ['sometimes', 'array', 'list', 'max:24'],
            'settings.ends.*.levels.*' => ['required', 'integer:strict', 'min:1'],
            'settings.ends.*.shape' => ['required', 'in:straight,radius,arc,bevel'],
            'settings.ends.*.radius' => ['required_if:settings.ends.*.shape,radius', 'integer:strict', 'between:1,2000'],
            'settings.ends.*.cutWidth' => ['required_if:settings.ends.*.shape,bevel', 'integer:strict', 'between:1,2000'],
            'settings.ends.*.cutDepth' => ['required_if:settings.ends.*.shape,bevel', 'integer:strict', 'between:1,10000'],
            'settings.ends.*.mount' => ['required', 'in:bracket,hidden,pin,screw'],
            'settings.ends.*.edge' => ['required', 'in:exposed,all'],
            'settings.ends.*.light' => ['sometimes', 'array:level,tone,profile,offset,trim,watts,control,wire', 'required_array_keys:level,tone,profile,offset,trim,watts,control,wire'],
            'settings.ends.*.light.level' => ['sometimes', 'integer:strict', 'between:0,24'],
            'settings.ends.*.light.tone' => ['sometimes', 'in:ledWarm,ledNeutral,ledCool'],
            'settings.ends.*.light.profile' => ['sometimes', 'in:ledSurface,ledInset'],
            'settings.ends.*.light.offset' => ['sometimes', 'integer:strict', 'min:6'],
            'settings.ends.*.light.trim' => ['sometimes', 'integer:strict', 'between:0,1000'],
            'settings.ends.*.light.watts' => ['sometimes', 'numeric:strict', 'in:4.8,9.6,14.4'],
            'settings.ends.*.light.control' => ['sometimes', 'in:manual,touch,motion,dimmer'],
            'settings.ends.*.light.wire' => ['sometimes', 'integer:strict', 'between:0,100'],
            'settings.lighting' => ['sometimes', 'array', 'list', 'max:32'],
            'settings.lighting.*' => ['required', 'array:type,target,level,side,tone,profile,trim,offset,exit,watts,count,control,brightness,wire'],
            'settings.lighting.*.type' => ['required', 'in:top,shelves,vertical,spots,rod,drawers,plinth,crown'],
            'settings.lighting.*.target' => ['required', 'string', 'regex:/^(?:all|[sul](?:[0-9]|1[01]))$/D'],
            'settings.lighting.*.level' => ['required', 'integer', 'between:0,144'],
            'settings.lighting.*.side' => ['required', 'in:left,right,both'],
            'settings.lighting.*.tone' => ['required', 'in:ledWarm,ledNeutral,ledCool'],
            'settings.lighting.*.profile' => ['required', 'in:ledInset,ledSurface'],
            'settings.lighting.*.trim' => ['required', 'integer', 'between:0,4990'],
            'settings.lighting.*.offset' => ['required', 'integer', 'between:6,9994'],
            'settings.lighting.*.exit' => ['required', 'in:none,start,end'],
            'settings.lighting.*.watts' => ['required', 'numeric', 'in:4.8,9.6,14.4'],
            'settings.lighting.*.count' => ['required', 'integer', 'between:1,6'],
            'settings.lighting.*.control' => ['required', 'in:manual,touch,motion,open,dimmer'],
            'settings.lighting.*.brightness' => ['required', 'integer', 'between:5,100', 'multiple_of:5'],
            'settings.lighting.*.wire' => ['required', 'integer', 'between:0,100'],
            'settings.builtIn' => ['sometimes', 'array:left,right,top,bottom,back', 'required_array_keys:left,right,top,bottom,back'],
            'settings.builtIn.*' => ['required', 'boolean'],
            'settings.mounting' => ['sometimes', 'array:clearance,filler,joint,board,reveal'],
            'settings.mounting.reveal' => ['sometimes', 'array:left,right,top,bottom'],
            'settings.mounting.reveal.*' => ['required', 'integer', 'min:1', 'lt:settings.thickness'],
            'settings.mounting.clearance' => ['sometimes', 'array:left,right,top,bottom,back'],
            'settings.mounting.filler' => ['sometimes', 'array:left,right,top,bottom'],
            'settings.mounting.clearance.*' => ['required', 'integer', 'between:0,10000'],
            'settings.mounting.filler.*' => ['required', 'integer', 'between:0,10000'],
            'settings.mounting.joint' => ['sometimes', 'in:vertical,horizontal'],
            'settings.mounting.board' => ['sometimes', 'string', $board],
            'settings.plinth' => ['sometimes', 'integer', 'min:0'],
            'settings.inset' => ['sometimes', 'integer', 'min:0'],
            'settings.leftBoard' => ['sometimes', 'string', $board],
            'settings.rightBoard' => ['sometimes', 'string', $board],
            'settings.interior' => ['sometimes', 'string', $board],
            'settings.plinthBoard' => ['sometimes', 'string', $board],
            'settings.faces' => ['sometimes', 'array'],
            'settings.faces.*' => ['array:board,kind,opening,finish,axis,length,x,y'],
            'settings.faces.*.board' => ['sometimes', 'string', $board],
            'settings.faces.*.kind' => ['sometimes', 'in:bar,profile,knob,none,push'],
            'settings.faces.*.opening' => ['sometimes', 'in:left,right,down'],
            'settings.faces.*.finish' => ['sometimes', Rule::in(array_keys(config('wardrobe.handles')))],
            'settings.faces.*.axis' => ['sometimes', 'in:vertical,horizontal'],
            'settings.faces.*.length' => ['sometimes', 'integer', 'min:1'],
            'settings.faces.*.x' => ['sometimes', 'integer', 'min:0'],
            'settings.faces.*.y' => ['sometimes', 'integer', 'min:0'],
            'settings.width' => ['required', 'integer', 'min:1'],
            'settings.height' => ['required', 'integer', 'min:1'],
            'settings.depth' => ['required', 'integer', 'min:21'],
            'settings.thickness' => ['required', 'integer', Rule::in([16, 18])],
            'settings.sections' => ['required', 'array', 'list', 'between:1,12'],
            'settings.sections.*' => ['required', 'array:shelves,shelfHeights,rail,width,railHeight,drawers,pitch,mirror,innerDrawers,drawerHeights,drawerBase,extraBlocks,extraMirrors,doorSplits,lower,upper,paired'],
            'settings.sections.*.paired' => ['sometimes', 'boolean'],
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
            'settings.sections.*.extraBlocks.*.drawerBase' => ['nullable', 'integer', 'min:0'],
            'settings.sections.*.extraBlocks.*.drawerHeights' => ['nullable', 'array', 'list', 'max:12'],
            'settings.sections.*.extraBlocks.*.drawerHeights.*' => ['required', 'integer', 'min:56'],
            'settings.sections.*.drawerHeights' => ['nullable', 'array', 'list', 'max:12'],
            'settings.sections.*.drawerHeights.*' => ['required', 'integer', 'min:56'],
            'settings.sections.*.drawerBase' => ['nullable', 'integer', 'min:0'],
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

    private function validateEnds(array $settings, Validator $validator): void
    {
        if (isset($settings['corner']) && (isset($settings['ends']['right']) || isset($settings['corner']['right']['ends']['left']))) {
            $validator->errors()->add('settings.ends', 'Открытые секции можно ставить только на внешних торцах крыльев.');
        }
        $opening = $this->opening($settings);
        $t = (int) $settings['thickness'];
        foreach ($settings['ends'] ?? [] as $side => $end) {
            $key = 'settings.ends.'.$side;
            $inner = $end['inner'] || ! ($settings['builtIn'][$side] ?? true)
                || ! empty($settings['mounting']['clearance'][$side]) || ! empty($settings['mounting']['filler'][$side]);
            $loose = $end['mount'] === 'pin';
            $width = $end['width'] - $t * ((int) $inner + (int) $end['outer']) - ($loose ? 2 : 0);
            $depth = $end['depth'] ?? max(80, $settings['depth'] - 20);
            $run = $depth - match ($end['back']) {
                'board' => $t, 'hdf' => 3, default => 0,
            };
            $lift = $end['lift'];
            $limit = $settings['height'] - $opening['above'] - $lift;
            $height = $end['height'] ?? $limit;
            if ($width < 80 || $run < 70 || $depth > $settings['depth'] || $height < 80 || $height > $limit || (! $inner && $lift < $opening['below'])) {
                $validator->errors()->add($key, 'Проверьте габариты, подъём и опору боковой секции.');

                continue;
            }
            $count = $end['count'];
            if ((! $count && ! $end['top'] && ! $end['bottom']) ||
                ($loose && (! $end['outer'] || ! $end['top'] || ! $end['bottom'] || ! $count)) ||
                ($end['mount'] === 'screw' && ! $end['outer'] && $end['back'] !== 'board')) {
                $validator->errors()->add($key.'.mount', 'Недостаточно деталей для выбранного крепления.');
            }
            $base = $lift + ($end['bottom'] ? $t : 0);
            $top = $lift + $height - ($end['top'] ? $t : 0);
            $ok = $top - $base >= $count * $t + ($count + 1) * 20;
            if (isset($end['levels'])) {
                $ok = $ok && count($end['levels']) === $count;
                foreach ($end['levels'] as $level) {
                    $ok = $ok && $level >= $base + $t + 20;
                    $base = $level;
                }
                $ok = $ok && $top - $base >= 20;
            }
            if (! $ok) {
                $validator->errors()->add($key.'.levels', 'Проверьте число и высоты полок. Нужны просветы от 20 мм.');
            }
            $radius = match ($end['shape']) {
                'radius' => $end['radius'], 'arc' => min($width, $run), default => 0,
            };
            $a = $end['shape'] === 'bevel' ? $end['cutWidth'] : $radius;
            $b = $end['shape'] === 'bevel' ? $end['cutDepth'] : $radius;
            $outerCut = $end['shape'] === 'arc' && $loose ? min($width + 2, $run) : $b;
            if ($a > $width || $b > $run || ($end['outer'] && $run - $outerCut < 80)) {
                $validator->errors()->add($key.'.shape', 'Контур выходит за заготовку или не оставляет места для стойки.');
            }
            if (isset($end['light'])) {
                $light = $end['light'];
                $y = $light['offset'] - 6;
                $cut = $y >= $b ? 0 : ceil($radius ? $radius - sqrt($radius ** 2 - ($radius - $y) ** 2) : $a * (1 - $y / $b));
                if (! $count || $light['level'] > $count || $light['offset'] > $run - 6 || $width - $cut - 2 * $light['trim'] < 20) {
                    $validator->errors()->add($key.'.light', 'Проверьте номер полки и положение профиля относительно контура.');
                }
            }
        }
    }

    /** @return array{width: int, height: int, top: int, floor: int, plinth: int, above: int, below: int} */
    protected function opening(array $settings): array
    {
        $panels = $settings['builtIn'] ?? [];
        $mount = $settings['mounting'] ?? [];
        $offset = fn (string $side): int => ($mount['clearance'][$side] ?? 0) + ($mount['filler'][$side] ?? 0);
        $above = $offset('top');
        $below = $offset('bottom');
        $t = (int) $settings['thickness'];
        $top = ($panels['top'] ?? true) ? $t : 0;
        $plinth = ($panels['bottom'] ?? true) ? (int) ($settings['plinth'] ?? 80) : 0;
        $floor = ($panels['bottom'] ?? true) ? $plinth + $t : 0;
        // Hinged doors keep a pair of mounting strips at each omitted side.
        $sides = isset($settings['sliding']) ? (int) ($panels['left'] ?? true) + (int) ($panels['right'] ?? true) : 2;

        return [
            'width' => $settings['width'] - $sides * $t - $offset('left') - $offset('right'),
            'height' => $settings['height'] - $floor - $top - $above - $below,
            'top' => $top + $above,
            'floor' => $floor + $below,
            'above' => $above,
            'below' => $below,
            'plinth' => $plinth,
        ];
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $settings = $validator->validated()['settings'];
            $this->validateEnds($settings, $validator);
            if (isset($settings['mounting']) && ! isset($settings['builtIn'])) {
                $validator->errors()->add('settings.mounting', 'Зазоры и доборы доступны для встроенного шкафа.');

                return;
            }
            if (isset($settings['corner'])) {
                $right = validator(['settings' => $settings['corner']['right']], $this->wingRules(), $this->messages());
                $right->after($this->after());
                foreach ($right->errors()->messages() as $key => $messages) {
                    $validator->errors()->add('settings.corner.right'.substr($key, 8), 'Правое крыло. '.$messages[0]);
                }
            }
            if (isset($settings['corner']['module']) && $validator->errors()->isEmpty()) {
                $this->validateCornerModule($settings, $validator);
            }
            $sections = $settings['sections'];
            $t = (int) $settings['thickness'];
            $opening = $this->opening($settings);
            $plinth = $opening['plinth'];
            $panels = isset($settings['sliding']) ? [] : ($settings['builtIn'] ?? []);
            $mount = $settings['mounting'] ?? [];
            $reveal = fn (string $edge, int $default): int => $mount['reveal'][$edge]
                ?? ((($panels[$edge] ?? true) || ! empty($mount['filler'][$edge])) ? 2 : $default);
            $leftGap = $reveal('left', 4);
            $rightGap = $reveal('right', 4);
            $topGap = $opening['above'] + $reveal('top', 5);
            $bottomGap = $opening['below'] + $reveal('bottom', 10);
            $hasBottom = $opening['floor'] > $opening['below'];
            if (isset($settings['mounting']) && ($opening['height'] < 10 || $opening['width'] < (count($sections) - 1) * $t + 10 * count($sections))) {
                $validator->errors()->add('settings.mounting', 'Зазоры и доборы не оставляют места для секций.');

                return;
            }
            if ($panels && $settings['height'] <= $plinth + $bottomGap + $topGap) {
                $validator->errors()->add('settings.mounting', 'Не осталось места для фасада.');

                return;
            }
            if ($panels && (! $panels['left'] || ! $panels['right']) && $settings['depth'] < 200) {
                $validator->errors()->add('settings.depth', 'Для двух монтажных стоек нужна глубина от 200 мм.');

                return;
            }
            $usableDepth = $settings['depth'] - ($settings['sliding']['trackDepth'] ?? 0);
            if ($opening['height'] <= 0 || ($plinth && ($settings['inset'] ?? 0) + $t > $settings['depth'])) {
                $validator->errors()->add('settings.plinth', 'Проверьте размеры цоколя.');

                return;
            }
            $faces = $settings['faces'] ?? [];
            foreach (array_keys($faces) as $key) {
                if (! preg_match('/^(?:[slu]\d+d\d+|s\d+b\d+r\d+|l\d+r\d+)$/D', (string) $key)) {
                    $validator->errors()->add('settings.faces', 'Проверьте выбранный фасад.');

                    return;
                }
            }
            $remaining = $opening['width'] - (count($sections) - 1) * $t - array_sum(array_column($sections, 'width'));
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
                    $clear = $side === 'upper' ? $level : $level - $opening['floor'] - $t / 2;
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
            $lightTargets = [];
            $index = 0;
            foreach ($sections as $i => $section) {
                $width = $section['width'] ?? (round($remaining * ($index + 1) / $free) - round($remaining * $index / $free));
                if (! isset($section['width'])) {
                    $index++;
                }
                $widths[] = $width;
                $doorWidth = $width + ($i === 0 ? $t - $leftGap : $t / 2 - 1)
                    + ($i === count($sections) - 1 ? $t - $rightGap : $t / 2 - 1);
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
                $floor = $lowerLevel !== null ? $lowerLevel + $t / 2 : $opening['floor'];
                $hasBase = $lowerLevel !== null || $hasBottom;
                $frontEnd = $lowerLevel !== null ? $lowerLevel + 1 : $plinth + $bottomGap;
                $top = $settings['height'] - $opening['top'] - ($upperClear !== null ? $upperClear + $t : 0);
                if (($lowerLevel !== null || $upperClear !== null) && $top - $floor < 10) {
                    $validator->errors()->add("settings.sections.$i", 'Уменьшите высоту антресоли или общего низа.');

                    continue;
                }
                $shelves = $section['shelves'];
                $extra = $section['extraBlocks'] ?? [];
                foreach ([$section, ...$extra] as $b => $block) {
                    $number = $block['drawers'] ?? 0;
                    $inside = $block['innerDrawers'] ?? ($b > 0);
                    for ($r = 0; $r < $number; $r++) {
                        $frontHeight = $block['drawerHeights'][$r] ?? (($block['pitch'] ?? 180) - ($r == $number - 1 ? 4 : 2));
                        $this->checkHandle($validator, $faces, "s{$i}b{$b}r{$r}", $inside ? $width - 2 * $t - 4 : $doorWidth, $frontHeight, true);
                    }
                }
                $invalid = $extra && ! $drawers;
                $intervals = [];
                if ($drawers) {
                    $lower = $section['drawerBase'] ?? $floor;
                    $intervals[] = [$lower, $lower + $span + (! $hasBase || $lower > $floor ? 2 * $t : $t), $inner, $span];
                }
                foreach ($extra as $group) {
                    $lower = $group['drawerBase'] ?? $floor;
                    $sizes = $group['drawerHeights'] ?? null;
                    if ($sizes !== null && count($sizes) !== (int) $group['drawers']) {
                        $invalid = true;
                    }
                    $size = $sizes === null ? $group['drawers'] * $group['pitch'] : array_sum($sizes) + 2 * ($group['drawers'] + 1);
                    $intervals[] = [$lower, $lower + $size + (! $hasBase || $lower > $floor ? 2 * $t : $t), $group['innerDrawers'] ?? true, $size];
                }
                sort($intervals);
                $cursor = $upperClear !== null ? $top + $t / 2 - 1 : $settings['height'] - $topGap;
                $doors = [];
                foreach (array_reverse($intervals) as [$lo, $hi, $inside, $size]) {
                    if ($inside) {
                        $inner = true;

                        continue;
                    }
                    $cut = $lo > $floor ? $hi - $t : $frontEnd + $size - ($panels ? 2 : 0);
                    if ($cursor > $cut) {
                        $doors[] = [$cursor, $cut];
                    }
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
                $paired = $section['paired'] ?? false;
                if ($paired) {
                    $doors = array_merge(...array_map(fn ($door) => [$door, $door], $doors));
                }
                $mirrors = [$section['mirror'] ?? null, ...($section['extraMirrors'] ?? [])];
                foreach ($doors as $j => [$upper, $lower]) {
                    $doorHeight = $upper - $lower;
                    $leafWidth = $paired ? ($j % 2 ? ceil(($doorWidth - 2) / 2) : floor(($doorWidth - 2) / 2)) : $doorWidth;
                    $this->checkHandle($validator, $faces, "s{$i}d{$j}", $leafWidth, $doorHeight);
                    if ($panels) {
                        $this->checkMount($validator, $faces, "s{$i}d{$j}", $paired ? $j % 2 : 0, $paired ? 2 : 1, $hasBottom || $lower > $bottomGap);
                    }
                    $mirror = $mirrors[$j] ?? null;
                    if ($mirror && (($mirror['left'] ?? 0) + ($mirror['width'] ?? $leafWidth) > $leafWidth ||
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
                if (! empty($settings['lighting'])) {
                    $drawerWidths = [];
                    $blocks = [$section, ...$extra];
                    foreach ($blocks as $b => &$block) {
                        $block['innerDrawers'] ??= $b > 0;
                    }
                    unset($block);
                    usort($blocks, fn ($a, $b) => ($b['drawerBase'] ?? $floor) <=> ($a['drawerBase'] ?? $floor));
                    foreach ($blocks as $block) {
                        $drawerWidths = [...$drawerWidths, ...array_fill(0, $block['drawers'] ?? 0, $width - 26 - ($block['innerDrawers'] ? 4 : 2) * $t)];
                    }
                    $lightTargets['s'.$i] = [
                        'width' => $width, 'shelves' => $shelves + count($section['doorSplits'] ?? []),
                        'rod' => $section['rail'], 'drawers' => $drawerWidths,
                        'doors' => (bool) $doors,
                        'span' => max(array_map(fn ($zone) => $zone[1] - $zone[0], $zones)),
                        'top' => $upperClear !== null || ($settings['builtIn']['top'] ?? true),
                        'left' => $i === 0, 'right' => $i === count($sections) - 1,
                    ];
                }
                $raised = ! empty($section['doorSplits']) || count($intervals) > 1 || ($intervals && (! $hasBase || $intervals[0][0] > $floor));
                if (! $raised && $top - $base < max(10, $shelves * ($t + 1) + 1)) {
                    $invalid = true;
                }
                if ($drawers && ($width <= 26 + ($inner ? 4 : 2) * $t || $usableDepth < 70 + ($inner ? 40 + $t : 0))) {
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
                if (! empty($settings['lighting'])) {
                    $drawers = $group['type'] === 'drawers';
                    $lightTargets[$side[0].$start] = [
                        'width' => $width, 'shelves' => $drawers ? 0 : $group['count'], 'rod' => false,
                        'drawers' => $drawers ? array_fill(0, $group['count'], $width - 26 - 2 * $t) : [],
                        'doors' => $group['type'] === 'doors',
                        'span' => $side === 'upper' ? $group['level'] : $group['level'] - $opening['floor'] - $t / 2,
                        'top' => $side === 'lower' || ($settings['builtIn']['top'] ?? true),
                        'left' => $start === 0, 'right' => $start + $span === count($sections),
                    ];
                }
                if ($group['type'] === 'doors') {
                    $leaves = $this->sharedDoorWidths(array_slice($sectionDoorWidths, $start, $span), $group['doorCount'] ?? null);
                    if (min($leaves) < 1) {
                        $validator->errors()->add("settings.sections.$start.$side.doorCount", 'Уменьшите число дверей общего отделения.');

                        continue;
                    }
                    $height = $side === 'upper' ? $group['level'] + $opening['top'] + $t / 2 - $topGap - 1 : $group['level'] - $plinth - $bottomGap - 1;
                    foreach ($leaves as $k => $leaf) {
                        $this->checkHandle($validator, $faces, $side[0].$start.'d'.$k, $leaf, $height);
                        if ($panels) {
                            $this->checkMount($validator, $faces, $side[0].$start.'d'.$k, $k, count($leaves), $side === 'upper' || $hasBottom);
                        }
                        $mirror = $group['mirrors'][$k] ?? null;
                        if ($mirror && (($mirror['left'] ?? 0) + ($mirror['width'] ?? $leaf) > $leaf ||
                            ($mirror['top'] ?? 0) + ($mirror['height'] ?? $height) > $height)) {
                            $validator->errors()->add("settings.sections.$start.$side.mirrors.$k", 'Зеркало выходит за края двери общего отделения.');
                        }
                    }
                }
                if ($group['type'] === 'drawers') {
                    $front = array_sum(array_slice($sectionDoorWidths, $start, $span)) + 2 * ($span - 1);
                    $pitch = ($group['level'] - $plinth - $bottomGap + 1) / $group['count'];
                    for ($r = 0; $r < $group['count']; $r++) {
                        $this->checkHandle($validator, $faces, "l{$start}r{$r}", $front, round($pitch * ($r + 1)) - round($pitch * $r) - 2, true);
                    }
                }
                if ($group['type'] === 'drawers' && $width <= 26 + 2 * $t) {
                    $validator->errors()->add("settings.sections.$start.lower", 'Недостаточно ширины для общих ящиков.');
                }
            }
            if ($validator->errors()->isEmpty() && $lightTargets) {
                $this->checkLighting($validator, $settings, $lightTargets, $opening, $usableDepth);
            }
        }];
    }

    private function checkLighting(Validator $validator, array $settings, array $targets, array $opening, int $depth): void
    {
        $seen = [];
        foreach ($settings['lighting'] as $i => $light) {
            $type = $light['type'];
            $level = (int) $light['level'];
            $offset = (int) $light['offset'];
            $field = "settings.lighting.$i";
            $min = 2 * $light['trim'] + 20;
            $inset = $light['profile'] === 'ledInset';
            $panels = $settings['builtIn'] ?? [];
            $margin = $type === 'spots' ? 30 : 6;
            $available = $type === 'crown' ? $settings['depth'] : $depth - ($type === 'shelves' ? 20 : 0);
            if (in_array($type, ['top', 'shelves', 'vertical', 'spots', 'crown'], true) && ($offset < $margin || $offset + $margin > $available)) {
                $validator->errors()->add("$field.offset", 'Светильник не помещается по глубине.');
            }
            if (($inset && in_array($type, ['drawers', 'rod'], true)) || ($type === 'spots' && $light['exit'] === 'end')) {
                $validator->errors()->add($field, 'Проверьте тип профиля и вывод провода.');
            }
            if (in_array($type, ['plinth', 'crown'], true)) {
                $fits = $type === 'plinth'
                    ? $opening['plinth'] && ($settings['inset'] ?? min(35, $settings['depth'] - $settings['thickness'])) >= 12
                    : ($panels['top'] ?? true) && (! $panels || $opening['above'] >= 20);
                if (! $fits || $opening['width'] < $min || $light['target'] !== 'all') {
                    $validator->errors()->add($field, 'Нет места для наружной подсветки.');
                }
                $id = $type === 'plinth' ? $type : $type.$offset;
                if (isset($seen[$id])) {
                    $validator->errors()->add($field, 'Зона подсветки уже занята.');
                }
                $seen[$id] = true;

                continue;
            }
            $found = false;
            foreach ($targets as $id => $target) {
                if ($light['target'] !== 'all' && $light['target'] !== $id) {
                    continue;
                }
                $quantity = match ($type) {
                    'shelves' => $target['shelves'],
                    'drawers' => count($target['drawers']),
                    'rod' => (int) $target['rod'],
                    default => (int) ($id[0] !== 'l' || ! $target['drawers']),
                };
                if (! $quantity || $level > $quantity) {
                    continue;
                }
                $found = true;
                $width = $target['width'];
                if ($light['control'] === 'open' && ! isset($settings['sliding']) && $type !== 'drawers' && ! $target['doors']) {
                    $validator->errors()->add("$field.control", 'В открытом отделении нет двери для датчика.');
                    break;
                }
                $fits = match ($type) {
                    'spots' => $width >= 60 * $light['count'],
                    'shelves' => $width >= $min,
                    'rod' => $width - 6 >= $min,
                    'drawers' => ($level ? $target['drawers'][$level - 1] : min($target['drawers'])) >= $min,
                    'vertical' => $target['span'] >= $min,
                    default => $width >= $min && (! $inset || $target['top']),
                };
                $sides = $type === 'vertical' ? ($light['side'] === 'both' ? ['left', 'right'] : [$light['side']]) : ['center'];
                foreach ($sides as $side) {
                    if ($type === 'vertical' && $target[$side] && ! ($panels[$side] ?? true)) {
                        $fits = $fits && (isset($settings['sliding']) ? ! $inset : $offset <= 94 || $offset >= $depth - 94);
                    }
                    $position = in_array($type, ['drawers', 'rod'], true) ? 0 : $offset;
                    foreach ($level ? [$level] : range(1, $quantity) as $number) {
                        $key = "$id-$type-$side-$position-$number";
                        if (isset($seen[$key])) {
                            $fits = false;
                        }
                        $seen[$key] = true;
                    }
                }
                if (! $fits) {
                    $validator->errors()->add($field, 'Проверьте свободное место и крепление подсветки.');
                    break;
                }
            }
            if (! $found) {
                $validator->errors()->add("$field.target", 'Нет выбранного места для подсветки.');
            }
        }
    }

    private function validateCornerModule(array $settings, Validator $validator): void
    {
        $corner = $settings['corner'];
        $module = $corner['module'];
        $t = (int) $settings['thickness'];
        $height = $module['height'] ?? min($settings['height'], $corner['right']['height']);
        $bottom = $this->opening($settings)['plinth'] + $t;
        $count = (int) $module['shelves'];
        $key = 'settings.corner.module';
        if (isset($settings['sliding']) || min($corner['leftGap'], $corner['rightGap']) < 2 * $t + 10) {
            $validator->errors()->add($key, 'Проверьте тип шкафа и ширину сторон углового модуля.');
        }
        if ($height - $t - $bottom < $count * ($t + 1) + 1) {
            $validator->errors()->add($key, 'Недостаточно высоты для угловых полок.');
        }
        if (isset($module['levels'])) {
            $last = $bottom;
            foreach ($module['levels'] as $level) {
                if ($level <= $last + $t || $level >= $height - $t) {
                    $validator->errors()->add($key, 'Угловые полки пересекаются или выходят за корпус.');

                    return;
                }
                $last = $level;
            }
            if (count($module['levels']) !== $count) {
                $validator->errors()->add($key, 'Проверьте количество угловых полок.');
            }
        }
    }

    private function checkMount(Validator $validator, array $faces, string $key, int $index, int $count, bool $base): void
    {
        $opening = $faces[$key]['opening'] ?? ($index < $count / 2 ? 'left' : 'right');
        if ($opening === 'down' && ! $base) {
            $validator->errors()->add("settings.faces.$key.opening", 'Для откидного фасада нужна опора снизу.');
        } elseif (($opening === 'left' && $index !== 0) || ($opening === 'right' && $index !== $count - 1)) {
            $validator->errors()->add("settings.faces.$key.opening", 'На стыке створок нет опоры для петель.');
        }
    }

    private function checkHandle(Validator $validator, array $faces, string $key, int $width, int $height, bool $drawer = false): void
    {
        $options = $faces[$key] ?? [];
        $kind = $options['kind'] ?? 'bar';
        if (in_array($kind, ['none', 'push'], true)) {
            return;
        }
        $vertical = ($options['axis'] ?? ($drawer || ($options['opening'] ?? '') === 'down' ? 'horizontal' : 'vertical')) === 'vertical';
        $length = $kind === 'knob' ? min(24, $width, $height) : ($options['length'] ?? min(160, floor(($vertical ? $height : $width) * .6)));
        $across = $kind === 'knob' ? $length : min(10, $width, $height);
        foreach (['x' => [$width, $vertical ? $across : $length], 'y' => [$height, $vertical ? $length : $across]] as $axis => [$size, $extent]) {
            $center = $options[$axis] ?? $size / 2;
            if ($center < $extent / 2 || $center > $size - $extent / 2) {
                $validator->errors()->add("settings.faces.$key.$axis", 'Ручка выходит за границы фасада.');
            }
        }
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
