<?php

namespace App\Http\Requests;

use App\Support\ShelfContour;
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
            'settings' => ['required', 'array:markup,parts,recipe,modules'],
            'settings.modules' => ['sometimes', 'array', 'list', 'max:160'],
            'settings.modules.*' => ['required', 'array:refs,kind,fronts,back,inside,body,hinge,gap,thickness,spacing'],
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
            'settings.recipe' => ['sometimes', 'array:layout,width,height,depth,thickness,rows,columns,arm,back,board,flipped'],
            'settings.recipe.flipped' => ['sometimes', 'boolean:strict'],
            'settings.recipe.layout' => ['required_with:settings.recipe', 'in:single,wall,corner,rack,box,steps,zigzag,offset,bookcase'],
            'settings.recipe.board' => ['required_with:settings.recipe', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.recipe.back' => ['required_with:settings.recipe', 'boolean:strict'],
            'settings.recipe.thickness' => ['required_with:settings.recipe', 'integer:strict', 'in:16,18'],
            'settings.recipe.rows' => ['required_with:settings.recipe', 'integer:strict', 'between:1,10'],
            'settings.recipe.columns' => ['required_with:settings.recipe', 'integer:strict', 'between:1,10'],
            'settings.recipe.arm' => ['required_with:settings.recipe', 'integer:strict', 'between:1,9999'],
            'settings.parts' => ['required', 'array', 'list', 'between:1,160'],
            'settings.parts.*' => ['required', 'array:type,x,y,z,width,height,depth,board,edge,mount,quantity,contour'],
            'settings.parts.*.contour' => ['sometimes', 'array', 'list', 'between:3,32'],
            'settings.parts.*.type' => ['required', 'in:shelf,side,back'],
            'settings.parts.*.board' => ['required', 'string', Rule::in(array_keys(config('wardrobe.boards')))],
            'settings.parts.*.edge' => ['required', 'in:none,front,three,all'],
            'settings.parts.*.mount' => ['required', 'in:none,pin,screw,bracket,hidden'],
            'settings.parts.*.quantity' => ['required', 'integer:strict', 'between:0,100'],
        ];

        foreach (self::AXES as $axis => $size) {
            $rules["settings.recipe.$size"] = ['required_with:settings.recipe', 'integer:strict', 'between:1,10000'];
            $rules["settings.parts.*.$axis"] = ['required', 'integer:strict', 'between:0,50000'];
            $rules["settings.parts.*.$size"] = ['required', 'integer:strict', 'between:1,10000'];
        }

        return $rules;
    }

    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }

            $parts = $this->input('settings.parts');
            try {
                ShelfOpening::validate($parts, $this->input('settings.modules', []));
            } catch (InvalidArgumentException $exception) {
                $validator->errors()->add('settings.modules', $exception->getMessage());

                return;
            }
            $meshes = [];
            foreach ($parts as $index => $part) {
                if (isset($part['contour'])) {
                    try {
                        $meshes[$index] = ShelfContour::mesh($part);
                    } catch (InvalidArgumentException $exception) {
                        $validator->errors()->add("settings.parts.$index.contour", 'Полка №'.($index + 1).'. '.$exception->getMessage());

                        return;
                    }
                }
                $thickness = match ($part['type']) {
                    'shelf' => 'height',
                    'side' => 'width',
                    'back' => 'depth',
                };
                if (! in_array($part[$thickness], [16, 18], true)) {
                    $validator->errors()->add("settings.parts.$index.$thickness", 'Выберите толщину ЛДСП 16 или 18 мм.');
                }
                if (($part['mount'] === 'none') !== ($part['quantity'] === 0)) {
                    $validator->errors()->add("settings.parts.$index.quantity", 'Проверьте количество креплений.');
                }
                for ($other = 0; $other < $index; $other++) {
                    if ($this->overlap($part, $parts[$other], $meshes[$index] ?? null, $meshes[$other] ?? null)) {
                        $validator->errors()->add('settings.parts', sprintf('Детали №%d и №%d пересекаются.', $other + 1, $index + 1));

                        return;
                    }
                }
            }
        }];
    }

    private function overlap(array $a, array $b, ?array $meshA, ?array $meshB): bool
    {
        foreach (self::AXES as $axis => $size) {
            if ($b[$axis] >= $a[$axis] + $a[$size] || $a[$axis] >= $b[$axis] + $b[$size]) {
                return false;
            }
        }

        return (! $meshA && ! $meshB) || ShelfContour::overlap($a, $b, $meshA, $meshB);
    }

    /** @return array{kind:string, width:int, height:int, depth:int, parts:array, markup:int} */
    public function projectSettings(): array
    {
        $settings = $this->validated('settings');
        $settings['kind'] = 'shelves';
        foreach (self::AXES as $axis => $size) {
            $ends = array_map(fn (array $part): int => $part[$axis] + $part[$size], $settings['parts']);
            $settings[$size] = max($ends) - min(array_column($settings['parts'], $axis));
        }

        return $settings;
    }
}
