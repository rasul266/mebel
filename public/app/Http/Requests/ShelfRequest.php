<?php

namespace App\Http\Requests;

use App\Support\ShelfContour;
use App\Support\ShelfEquipment;
use App\Support\ShelfOpening;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;
use InvalidArgumentException;

class ShelfRequest extends FormRequest
{
    private const AXES = ['x' => 'width', 'y' => 'height', 'z' => 'depth'];

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        $rules = [
            'title' => ['required', 'string', 'max:120'],
            'order_id' => ['nullable', 'integer', Rule::exists('orders', 'id')->where('company_id', $this->user()->company_id)],
            'settings' => ['required', 'array:markup,parts,recipe,modules,corner,support'],
            'settings.modules' => ['sometimes', 'array', 'list', 'max:160'],
            'settings.modules.*' => ['required', 'array:refs,extraRefs,kind,fronts,back,inside,body,hinge,gap,thickness,spacing,light'],
            'settings.modules.*.extraRefs' => ['sometimes', 'array', 'list', 'between:1,159'],
            'settings.modules.*.extraRefs.*' => ['required', 'array', 'list', 'size:4'],
            'settings.modules.*.extraRefs.*.*' => ['required', 'integer:strict', 'between:-1,159'],
            'settings.modules.*.refs' => ['required', 'array', 'list', 'size:4'],
            'settings.modules.*.refs.*' => ['required', 'integer:strict', 'between:-1,159'],
            'settings.modules.*.kind' => ['required', 'in:open,left,right,pair,up,drawers,decor'],
            'settings.modules.*.back' => ['required', 'string', Rule::in(['none', ...array_keys(config('wardrobe.boards'))])],
            'settings.modules.*.inside' => ['required', 'integer:strict', 'between:0,12'],
            'settings.modules.*.body' => ['required', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.modules.*.hinge' => ['required', 'string', Rule::in(array_keys(config('wardrobe.hinges')))],
            'settings.modules.*.gap' => ['required', 'integer:strict', 'between:1,15'],
            'settings.modules.*.thickness' => ['required', 'integer:strict', 'in:16,18'],
            'settings.modules.*.spacing' => ['required', 'integer:strict', 'between:20,100'],
            'settings.modules.*.fronts' => ['present', 'array', 'list', 'max:10'],
            'settings.modules.*.fronts.*' => ['required', 'array:board,finish,handle,pitch'],
            'settings.modules.*.fronts.*.board' => ['required', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.modules.*.fronts.*.finish' => ['required', 'in:plain,glass,mirror,slats,horizontal,milled'],
            'settings.modules.*.fronts.*.handle' => ['required', 'string', Rule::in(['none', 'push', ...array_keys(config('wardrobe.handles'))])],
            'settings.modules.*.fronts.*.pitch' => ['required', 'integer:strict', 'between:0,10000'],
            'settings.markup' => ['required', 'integer:strict', 'between:0,300'],
            'settings.recipe' => ['sometimes', 'array:layout,width,height,depth,thickness,rows,columns,arm,back,board,flipped,base,span,sill,clear,worktop,low,space,stairSections'],
            'settings.recipe.stairSections' => ['sometimes', 'array', 'list', 'between:1,10'],
            'settings.recipe.stairSections.*' => ['required', 'array:width,height,gaps'],
            'settings.recipe.stairSections.*.width' => ['required', 'integer:strict', 'between:1,10000'],
            'settings.recipe.stairSections.*.height' => ['required', 'integer:strict', 'between:1,10000'],
            'settings.recipe.stairSections.*.gaps' => ['required', 'array', 'list', 'between:1,13'],
            'settings.recipe.stairSections.*.gaps.*' => ['required', 'integer:strict', 'between:1,10000'],
            'settings.recipe.base' => ['sometimes', 'integer:strict', 'between:64,9999'],
            'settings.recipe.flipped' => ['sometimes', 'boolean:strict'],
            'settings.recipe.layout' => ['required_with:settings.recipe', 'in:single,wall,corner,rack,box,steps,zigzag,offset,bookcase,stairs,attic,tv,window,doorway,desk,screen,honey,floating'],
            'settings.recipe.board' => ['required_with:settings.recipe', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.recipe.back' => ['required_with:settings.recipe', 'boolean:strict'],
            'settings.recipe.thickness' => ['required_with:settings.recipe', 'integer:strict', 'in:16,18'],
            'settings.recipe.rows' => ['required_with:settings.recipe', 'integer:strict', 'between:1,10'],
            'settings.recipe.columns' => ['required_with:settings.recipe', 'integer:strict', 'between:1,10'],
            'settings.recipe.arm' => ['required_with:settings.recipe', 'integer:strict', 'between:1,9999'],
            'settings.parts' => ['required', 'array', 'list', 'between:1,160'],
            'settings.parts.*' => ['required', 'array:type,x,y,z,width,height,depth,board,edge,mount,quantity,contour,light,gauge,rise,descending'],
            'settings.parts.*.gauge' => ['required_if:settings.parts.*.type,hex,slope', 'integer:strict', 'in:16,18'],
            'settings.parts.*.rise' => ['required_if:settings.parts.*.type,slope', 'integer:strict', 'between:1,9999'],
            'settings.parts.*.descending' => ['required_if:settings.parts.*.type,slope', 'boolean:strict'],
            'settings.parts.*.contour' => ['sometimes', 'array', 'list', 'between:3,32'],
            'settings.parts.*.type' => ['required', 'in:shelf,side,back,hex,slope'],
            'settings.parts.*.board' => ['required', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.parts.*.edge' => ['required', 'in:none,front,three,all'],
            'settings.parts.*.mount' => ['required', 'in:none,pin,screw,bracket,hidden'],
            'settings.parts.*.quantity' => ['required', 'integer:strict', 'between:0,100'],
            'settings.support' => ['sometimes', 'array:kind,height,inset,margin,size,pairs,board,notchH,notchD', 'required_array_keys:kind,height,inset,margin,size,pairs,board,notchH,notchD'],
            'settings.support.kind' => ['required_with:settings.support', 'in:none,plinth,footMetal,footAdjust,footWheel,footWood'],
            'settings.support.board' => ['required_with:settings.support', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
        ];

        foreach (['height' => '20,500', 'inset' => '0,1000', 'margin' => '0,1000', 'size' => '10,120', 'pairs' => '2,8', 'notchH' => '0,1000', 'notchD' => '0,1000'] as $key => $range) {
            $rules["settings.support.$key"] = ['required_with:settings.support', 'integer:strict', "between:$range"];
        }
        foreach (['parts', 'modules'] as $collection) {
            $path = "settings.$collection.*.light";
            $rules[$path] = ['sometimes', 'array:tone,profile,offset,trim,cable', 'required_array_keys:tone,profile,offset,trim,cable'];
            $rules["$path.tone"] = ['string', 'in:ledWarm,ledNeutral,ledCool'];
            $rules["$path.profile"] = ['string', 'in:ledInset,ledSurface'];
            $rules["$path.offset"] = ['integer:strict', 'between:6,9994'];
            $rules["$path.trim"] = ['integer:strict', 'between:0,4990'];
            $rules["$path.cable"] = ['string', 'in:none,start,end'];
        }
        foreach (['span' => 'tv,window,doorway,desk', 'clear' => 'tv,window,doorway,desk', 'sill' => 'tv,window,desk', 'worktop' => 'desk', 'low' => 'stairs,attic', 'space' => 'honey'] as $key => $layouts) {
            $rules["settings.recipe.$key"] = ["required_if:settings.recipe.layout,$layouts", 'integer:strict', $key === 'space' ? 'between:0,10000' : 'between:1,10000'];
        }

        foreach (self::AXES as $axis => $size) {
            $rules["settings.recipe.$size"] = ['required_with:settings.recipe', 'integer:strict', 'between:1,10000'];
            $rules["settings.parts.*.$axis"] = ['required', 'integer:strict', 'between:0,50000'];
            $rules["settings.parts.*.$size"] = ['required', 'integer:strict', 'between:1,10000'];
        }

        if ($this->has('settings.corner')) {
            $wrap = $this->has('settings.corner.end');
            $rules['settings.corner'] = ['required', 'array:left,joint,gap,leftLift,rightLift,walls,end,endLift'];
            $rules['settings.corner.joint'] = ['required', 'string', $wrap ? 'in:right' : 'in:left,right,clear'];
            $rules['settings.corner.endLift'] = [$wrap ? 'required' : 'prohibited', 'integer:strict', 'between:0,10000'];
            $rules['settings.corner.gap'] = ['required', 'integer:strict', 'between:0,3000'];
            $rules['settings.corner.leftLift'] = ['required', 'integer:strict', 'between:0,10000'];
            $rules['settings.corner.rightLift'] = ['required', 'integer:strict', 'between:0,10000'];
            $rules['settings.corner.walls'] = ['required', 'boolean:strict'];
            $rules['settings.recipe.layout'][] = 'not_in:corner';
            foreach ($wrap ? ['left', 'end'] : ['left'] as $side) {
                $rules["settings.corner.$side"] = ['required', 'array:parts,recipe,modules,support'];
                foreach ($rules as $key => $constraints) {
                    if (! preg_match('/^settings\.(parts|modules|recipe|support)(\.|$)/', $key)) {
                        continue;
                    }
                    $path = str_replace('settings.', "settings.corner.$side.", $key);
                    $rules[$path] = array_map(fn ($rule) => is_string($rule)
                        ? str_replace(':settings.', ":settings.corner.$side.", $rule)
                        : $rule, $constraints);
                }
            }
        }

        return $rules;
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $this->validateWing($validator, 'settings', 'right');
            if ($this->has('settings.corner')) {
                $this->validateWing($validator, 'settings.corner.left', 'left');
                if ($this->has('settings.corner.end')) {
                    $this->validateWing($validator, 'settings.corner.end', 'end');
                    $main = $this->input('settings.parts');
                    if ($this->lastEdge($main, 'x') - min(array_column($main, 'x')) < $this->lastEdge($this->input('settings.corner.left.parts'), 'z') + $this->lastEdge($this->input('settings.corner.end.parts'), 'z')) {
                        $validator->errors()->add('settings.corner.end', 'Боковые секции пересекаются.');
                    }
                }
            }
        }];
    }

    private function validateWing(Validator $validator, string $path, string $side): void
    {
        $parts = $this->input("$path.parts");
        $recipe = $this->input("$path.recipe");
        if (isset($recipe['stairSections'])) {
            $sections = $recipe['stairSections'];
            $t = $recipe['thickness'];
            $heights = array_column($sections, 'height');
            $width = array_sum(array_column($sections, 'width')) + (count($sections) + 1) * $t;
            if ($recipe['layout'] !== 'stairs' || count($sections) !== $recipe['columns'] || $width !== $recipe['width']
                || min($heights) !== $recipe['low'] || max($heights) !== $recipe['height']) {
                $validator->errors()->add("$path.recipe.stairSections", 'Размеры секций не совпадают с габаритами стеллажа.');

                return;
            }
            foreach ($sections as $i => $section) {
                $gaps = $section['gaps'];
                if (array_sum($gaps) + (count($gaps) + 1) * $t !== $section['height']) {
                    $validator->errors()->add("$path.recipe.stairSections.$i.gaps", 'Проверьте высоту проёмов с учётом толщины полок.');

                    return;
                }
            }
        }
        try {
            ShelfEquipment::validate($parts, $this->input("$path.support"), $this->input('settings.corner.'.$side.'Lift', 0));
        } catch (InvalidArgumentException $exception) {
            $validator->errors()->add("$path.parts", $exception->getMessage());

            return;
        }
        try {
            ShelfOpening::validate($parts, $this->input("$path.modules", []));
        } catch (InvalidArgumentException $exception) {
            $validator->errors()->add("$path.modules", $exception->getMessage());

            return;
        }
        $meshes = [];
        foreach ($parts as $index => $part) {
            if (isset($part['contour'])) {
                try {
                    $meshes[$index] = ShelfContour::mesh($part);
                } catch (InvalidArgumentException $exception) {
                    $validator->errors()->add("$path.parts.$index.contour", 'Полка №'.($index + 1).'. '.$exception->getMessage());

                    return;
                }
            }
            $thickness = match ($part['type']) {
                'shelf' => 'height',
                'side' => 'width',
                'back' => 'depth',
                'hex','slope' => 'gauge',
            };
            if (! in_array($part[$thickness], [16, 18], true)) {
                $validator->errors()->add("$path.parts.$index.$thickness", 'Выберите толщину ЛДСП 16 или 18 мм.');
            }
            if (($part['mount'] === 'none') !== ($part['quantity'] === 0)) {
                $validator->errors()->add("$path.parts.$index.quantity", 'Проверьте количество креплений.');
            }
            for ($other = 0; $other < $index; $other++) {
                if ($this->overlap($part, $parts[$other], $meshes[$index] ?? null, $meshes[$other] ?? null)) {
                    $validator->errors()->add("$path.parts", sprintf('Детали №%d и №%d пересекаются.', $other + 1, $index + 1));

                    return;
                }
            }
        }
    }

    private function overlap(array $a, array $b, ?array $meshA, ?array $meshB): bool
    {
        foreach (self::AXES as $axis => $size) {
            if ($b[$axis] >= $a[$axis] + $a[$size] || $a[$axis] >= $b[$axis] + $b[$size]) {
                return false;
            }
        }

        return ShelfEquipment::frontsOverlap($a, $b) && ((! $meshA && ! $meshB) || ShelfContour::overlap($a, $b, $meshA, $meshB));
    }

    /** @return array{kind:string, width:int, height:int, depth:int, parts:array, markup:int} */
    public function projectSettings(): array
    {
        $settings = $this->validated('settings');
        $settings['kind'] = 'shelves';
        foreach (self::AXES as $axis => $size) {
            $settings[$size] = $this->lastEdge($settings['parts'], $axis) - min(array_column($settings['parts'], $axis));
        }

        $settings['height'] += ShelfEquipment::rise($settings);
        if (isset($settings['corner'])) {
            $corner = $settings['corner'];
            $left = $corner['left']['parts'];
            $right = $settings['parts'];
            $leftDepth = $this->lastEdge($left, 'z');
            $rightDepth = $this->lastEdge($right, 'z');
            $leftLength = $this->lastEdge($left, 'x') - min(array_column($left, 'x'));
            $leftStart = $corner['joint'] === 'left' ? 0 : $rightDepth + $corner['gap'];
            $rightStart = $corner['joint'] === 'right' ? 0 : $leftDepth + $corner['gap'];
            $settings['width'] = max($leftDepth, $rightStart + $settings['width']);
            $settings['depth'] = max($rightDepth, $leftStart + $leftLength);
            $settings['height'] = max(
                $corner['leftLift'] + $this->lastEdge($left, 'y') + ShelfEquipment::rise($corner['left']),
                $corner['rightLift'] + $this->lastEdge($right, 'y') + ShelfEquipment::rise($settings),
            );
            if (isset($corner['end'])) {
                $end = $corner['end']['parts'];
                $settings['depth'] = max($settings['depth'], $leftStart + $this->lastEdge($end, 'x') - min(array_column($end, 'x')));
                $settings['height'] = max($settings['height'], $corner['endLift'] + $this->lastEdge($end, 'y') + ShelfEquipment::rise($corner['end']));
            }
        }

        return $settings;
    }

    private function lastEdge(array $parts, string $axis): int
    {
        return max(array_map(fn (array $part): int => $part[$axis] + $part[self::AXES[$axis]], $parts));
    }
}
