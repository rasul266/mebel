<?php

namespace App\Http\Requests;

use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class SlidingWardrobeRequest extends WardrobeRequest
{
    protected function wingRules(): array
    {
        $rules = parent::wingRules();
        $rules['settings'][1] = str_replace(',hinge', '', $rules['settings'][1]).',kind,sliding';
        unset($rules['settings.hinge']);

        return [
            ...$rules,
            'settings.kind' => ['required', 'in:sliding'],
            'settings.mounting.reveal' => ['missing'],
            'settings.sliding' => ['required', 'array:tracks,trackDepth,overlap,deduction,profile,reverse,soft,leaves,heights'],
            'settings.sliding.tracks' => ['required', 'integer', 'in:2,3'],
            'settings.sliding.trackDepth' => ['required', 'integer', 'between:60,250'],
            'settings.sliding.overlap' => ['required', 'integer', 'between:10,60'],
            'settings.sliding.deduction' => ['required', 'integer', 'between:10,150'],
            'settings.sliding.profile' => ['required', 'string', Rule::in(array_keys(config('wardrobe.profiles')))],
            'settings.sliding.reverse' => ['required', 'boolean'],
            'settings.sliding.soft' => ['required', 'boolean'],
            'settings.sliding.leaves' => ['required', 'array', 'list', 'between:2,6'],
            'settings.sliding.leaves.*' => ['required', 'array', 'list', 'between:1,4'],
            'settings.sliding.heights' => ['sometimes', 'array', 'list', 'between:2,6'],
            'settings.sliding.heights.*' => ['required', 'array', 'list', 'between:1,4'],
            'settings.sliding.heights.*.*' => ['nullable', 'integer', 'min:1'],
            'settings.sliding.leaves.*.*' => ['required', 'string', Rule::in(['front', 'mirror', 'glass', ...array_keys(config('wardrobe.boards'))])],
            'settings.sections.*.innerDrawers' => ['required', 'boolean', 'accepted'],
            'settings.sections.*.extraBlocks.*.innerDrawers' => ['required', 'boolean', 'accepted'],
            'settings.sections.*.paired' => ['sometimes', 'boolean', 'declined'],
            'settings.sections.*.mirror' => ['prohibited'],
            'settings.sections.*.extraMirrors' => ['prohibited'],
            'settings.sections.*.doorSplits' => ['prohibited'],
            'settings.sections.*.upper' => ['nullable', 'array:span,level,type,count'],
            'settings.sections.*.lower' => ['nullable', 'array:span,level,type,count'],
            'settings.sections.*.upper.type' => ['required_with:settings.sections.*.upper', 'in:open'],
            'settings.sections.*.lower.type' => ['required_with:settings.sections.*.lower', 'in:open'],
        ];
    }

    public function after(): array
    {
        return [...parent::after(), function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            $settings = $validator->validated()['settings'];
            $system = $settings['sliding'];
            $count = count($system['leaves']);
            $overlap = $system['overlap'];
            $opening = $this->opening($settings);
            $height = $opening['height'] - $system['deduction'];
            $width = floor(($opening['width'] + ($count - 1) * $overlap) / $count);
            if ($system['tracks'] > $count || $system['trackDepth'] < 30 * $system['tracks'] || $settings['depth'] - $system['trackDepth'] < 100) {
                $validator->errors()->add('settings.sliding.trackDepth', 'Проверьте число дорожек и глубину под направляющие.');
            }
            $panels = max(array_map('count', $system['leaves']));
            if ($width <= 2 * $overlap || $height < 44 + 14 * ($panels - 1) + $panels) {
                $validator->errors()->add('settings.sliding.leaves', 'Для рамок и вставок не хватает места в проёме.');
            }
            if (isset($system['heights']) && count($system['heights']) !== $count) {
                $validator->errors()->add('settings.sliding.heights', 'Проверьте число створок.');

                return;
            }
            foreach ($system['heights'] ?? [] as $i => $sizes) {
                $available = $height - 44 - (count($sizes) - 1) * 14;
                $free = count(array_keys($sizes, null, true));
                if (count($sizes) !== count($system['leaves'][$i]) || ! $free || array_sum($sizes) + $free > $available) {
                    $validator->errors()->add("settings.sliding.heights.$i", 'Проверьте высоты вставок створки '.($i + 1).'.');
                }
            }
        }];
    }
}
