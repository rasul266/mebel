<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class KitchenRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $catalog = array_replace_recursive(config('wardrobe'), config('kitchen'));
        $boards = array_keys($catalog['boards']);
        $board = Rule::in($boards);
        $handles = ['none', 'push', ...array_keys($catalog['handles'])];
        $handle = Rule::in(['auto', ...$handles]);
        $codes = [];
        foreach (['boards', 'items', 'handles', 'hinges'] as $group) {
            foreach (array_keys($catalog[$group]) as $key) {
                $codes[] = $group.'_'.$key;
            }
        }
        $dimensions = [
            'width' => [1200, 20000], 'height' => [1800, 6000], 'depth' => [1200, 20000],
            'thickness' => [12, 30], 'slab' => [12, 100], 'gap' => [1, 8], 'splash' => [0, 1500],
            'markup' => [0, 300], 'rate' => [0, 500000], 'labor' => [0, 10000000],
        ];
        $interior = [
            'tileSize' => [45, 600], 'tileFill' => [0, 100], 'tileContrast' => [0, 100], 'grout' => [0, 15],
            'sunAngle' => [-80, 80], 'sunElevation' => [2, 80], 'sunPower' => [0, 180],
            'sunSoftness' => [0, 100], 'sunWall' => [0, 3],
        ];
        $unitDimensions = [
            'wall' => [0, 3], 'x' => [0, 20000], 'y' => [0, 6000], 'z' => [0, 20000],
            'w' => [10, 6000], 'h' => [10, 6000], 'd' => [10, 3000],
            'shelves' => [0, 15], 'count' => [1, 8], 'blind' => [0, 2500], 'extra' => [0, 10000000],
        ];
        $options = [
            'cover' => [5, 100], 'folds' => [2, 24], 'tie' => [0, 90], 'density' => [10, 100],
            'shadeHeight' => [60, 2000], 'lampPower' => [0, 180], 'seatHeight' => [150, 1100],
            'tableThickness' => [12, 150], 'transom' => [0, 85], 'blinds' => [0, 100],
            'shiftX' => [-3000, 3000], 'fromBack' => [0, 3000], 'rim' => [0, 100],
            'tapShift' => [-1500, 1500], 'tapBack' => [0, 3000], 'tapHeight' => [100, 800],
            'tapReach' => [50, 900], 'bowlDepth' => [60, 600], 'rackHeight' => [50, 5000],
            'splitHeight' => [100, 5900], 'hoodHeight' => [50, 2000], 'hoodDepth' => [60, 3000],
            'railHeight' => [10, 70], 'portalHeight' => [20, 2000], 'portalRise' => [1, 1500], 'portalSide' => [5, 2000],
            'portalDepth' => [8, 120], 'portalInset' => [0, 1000], 'tapRadius' => [6, 20], 'tapYaw' => [-90, 90],
            'decorX' => [0, 100], 'decorZ' => [0, 100], 'decorScale' => [25, 150],
            'burners' => [2, 5], 'displayCount' => [1, 8], 'stripBack' => [10, 3000], 'firstWidth' => [50, 5950],
        ];
        $rules = [
            'title' => ['required', 'string', 'max:120'],
            'order_id' => ['nullable', 'integer', Rule::exists('orders', 'id')->where('company_id', $this->user()->company_id)],
            'settings' => ['required', 'array:kind,units,prices,camera,body,lower,upper,worktop,handle,handles,plinth,recess,splashBoard,sinkColor,tapColor,wallFinish,floorFinish,daylight,brightness,warmth,gloss,light,ledPower,ledTone,railHeight,cornice,tileStyle,tileInk,sun,ceilingFinish,wallBoard0,wallBoard1,wallBoard2,wallBoard3,'.implode(',', array_keys($dimensions + $interior))],
            'settings.prices' => ['sometimes', 'array', 'list', 'max:'.count($codes)],
            'settings.prices.*' => ['array:code,price'],
            'settings.prices.*.code' => ['required', 'string', 'distinct', Rule::in($codes)],
            'settings.prices.*.price' => ['required', 'integer:strict', 'between:0,10000000'],
            'settings.camera' => ['sometimes', 'array:yaw,pitch,zoom,dx,dy', 'required_array_keys:yaw,pitch,zoom,dx,dy'],
            'settings.camera.yaw' => ['sometimes', 'integer:strict', 'between:-6284,6284'],
            'settings.camera.pitch' => ['sometimes', 'integer:strict', 'between:-350,1520'],
            'settings.camera.zoom' => ['sometimes', 'integer:strict', 'between:350,5000'],
            'settings.camera.dx' => ['sometimes', 'integer:strict', 'between:-10000,10000'],
            'settings.camera.dy' => ['sometimes', 'integer:strict', 'between:-10000,10000'],
            'settings.kind' => ['required', 'in:kitchen'],
            'settings.handle' => ['required', 'string', Rule::in($handles)],
            'settings.handles' => ['sometimes', 'array:lower,upper,tall,loft'],
            'settings.handles.*' => ['string', $handle],
            'settings.plinth' => ['sometimes', 'string', $board],
            'settings.recess' => ['sometimes', 'integer:strict', 'between:0,2000'],
            'settings.splashBoard' => ['sometimes', 'string', $board],
            'settings.sinkColor' => ['sometimes', 'string', 'in:black,white,cashmere,brass'],
            'settings.tapColor' => ['sometimes', 'string', 'in:black,steel,brass'],
            'settings.wallFinish' => ['sometimes', 'string', 'in:tile,paint,grey'],
            'settings.floorFinish' => ['sometimes', 'string', 'in:oak,walnut,tile,marble'],
            'settings.tileStyle' => ['sometimes', 'string', 'in:none,mix,rose,diamond,circles,cross'],
            'settings.tileInk' => ['sometimes', 'string', $board],
            'settings.ceilingFinish' => ['sometimes', 'string', $board],
            'settings.sun' => ['sometimes', 'boolean:strict'],
            'settings.daylight' => ['sometimes', 'boolean:strict'],
            'settings.brightness' => ['sometimes', 'integer:strict', 'between:35,160'],
            'settings.warmth' => ['sometimes', 'integer:strict', 'between:0,100'],
            'settings.gloss' => ['sometimes', 'integer:strict', 'between:0,100'],
            'settings.ledPower' => ['sometimes', 'integer:strict', 'between:0,150'],
            'settings.ledTone' => ['sometimes', 'string', 'in:warm,neutral,cool'],
            'settings.railHeight' => ['sometimes', 'integer:strict', 'between:10,70'],
            'settings.light' => ['required', 'boolean:strict'],
            'settings.units' => ['present', 'array', 'list', 'max:120'],
            'settings.units.*' => ['array:type,accent,crownArc,slope,legs,drape,shade,weave,finish,flip,top,zones,hinge,angle,cornice,faces,handle,plinth,recess,stack,ovenBase,ovenHeight,microHeight,tilt,ductWidth,ductDepth,ductHeight,sinkWidth,sinkDepth,hobWidth,hobDepth,gas,portal,tapStyle,display,counter,applianceFinish,knobs,concealed,rack,strip,insideLight,mount,showDishes,startOpen,'.implode(',', array_keys($unitDimensions + $options))],
            'settings.units.*.accent' => ['sometimes', 'string', $board],
            'settings.units.*.crownArc' => ['sometimes', 'boolean:strict'],
            'settings.units.*.slope' => ['sometimes', 'string', 'in:straight,bell,bow'],
            'settings.units.*.legs' => ['sometimes', 'string', 'in:square,round'],
            'settings.units.*.drape' => ['sometimes', 'string', 'in:left,right,both'],
            'settings.units.*.shade' => ['sometimes', 'string', 'in:oval,cone,drum'],
            'settings.units.*.weave' => ['sometimes', 'boolean:strict'],
            'settings.units.*.handle' => ['sometimes', 'string', $handle],
            'settings.units.*.plinth' => ['sometimes', 'string', Rule::in(['auto', ...$boards])],
            'settings.units.*.recess' => ['sometimes', 'integer:strict', 'between:0,2000'],
            'settings.units.*.sinkWidth' => ['sometimes', 'integer:strict', 'between:100,3000'],
            'settings.units.*.sinkDepth' => ['sometimes', 'integer:strict', 'between:100,2000'],
            'settings.units.*.counter' => ['sometimes', 'string', 'in:none,flowers,jars,set,branches'],
            'settings.units.*.portal' => ['sometimes', 'string', 'in:none,straight,arch,ellipse'],
            'settings.units.*.display' => ['sometimes', 'string', 'in:none,goblets,china,vases,mix'],
            'settings.units.*.tapStyle' => ['sometimes', 'string', 'in:square,swan,round,flex'],
            'settings.units.*.applianceFinish' => ['sometimes', 'string', 'in:black,ivory,steel,gold'],
            'settings.units.*.knobs' => ['sometimes', 'boolean:strict'],
            'settings.units.*.gas' => ['sometimes', 'boolean:strict'],
            'settings.units.*.concealed' => ['sometimes', 'boolean:strict'],
            'settings.units.*.startOpen' => ['sometimes', 'array', 'list', 'max:20'],
            'settings.units.*.startOpen.*' => ['integer:strict', 'between:0,19'],
            'settings.units.*.mount' => ['sometimes', 'string', 'in:over,under,flush'],
            'settings.units.*.strip' => ['sometimes', 'boolean:strict'],
            'settings.units.*.insideLight' => ['sometimes', 'boolean:strict'],
            'settings.units.*.showDishes' => ['sometimes', 'boolean:strict'],
            'settings.units.*.rack' => ['sometimes', 'boolean:strict'],
            'settings.units.*.hobWidth' => ['sometimes', 'integer:strict', 'between:100,3000'],
            'settings.units.*.hobDepth' => ['sometimes', 'integer:strict', 'between:100,2000'],
            'settings.units.*.stack' => ['sometimes', 'string', 'in:oven,above,below'],
            'settings.units.*.ovenBase' => ['sometimes', 'integer:strict', 'between:0,6000'],
            'settings.units.*.ovenHeight' => ['sometimes', 'integer:strict', 'between:300,1200'],
            'settings.units.*.microHeight' => ['sometimes', 'integer:strict', 'between:200,1000'],
            'settings.units.*.tilt' => ['sometimes', 'integer:strict', 'between:0,65'],
            'settings.units.*.ductWidth' => ['sometimes', 'integer:strict', 'between:40,3000'],
            'settings.units.*.ductDepth' => ['sometimes', 'integer:strict', 'between:40,3000'],
            'settings.units.*.ductHeight' => ['sometimes', 'integer:strict', 'between:0,6000'],
            'settings.units.*.hinge' => ['sometimes', 'string', 'in:left,right'],
            'settings.units.*.angle' => ['sometimes', 'integer:strict', 'between:15,110'],
            'settings.units.*.zones' => ['sometimes', 'array', 'list', 'between:2,10'],
            'settings.units.*.zones.*' => ['array:type,h,finish,shelves,faces'],
            'settings.units.*.zones.*.type' => ['required', 'string', 'in:open,door,pair,drawer,lift'],
            'settings.units.*.zones.*.h' => ['required', 'integer:strict', 'between:0,6000'],
            'settings.units.*.zones.*.shelves' => ['required', 'integer:strict', 'between:0,8'],
            'settings.units.*.zones.*.finish' => ['required', 'string', Rule::in(['auto', ...$boards])],
            'settings.units.*.type' => ['required', 'string', 'in:base,drawers,cargo,sink,hob,oven,dishwasher,corner,shelves,upper,lift,glass,hood,incline,dome,dining,chair,pendant,curtain,microwave,loft,tall,fridge,tower,filler,top,window,door,pillar,water,socket'],
            'settings.units.*.finish' => ['required', 'string', Rule::in(['auto', ...$boards])],
            'settings.units.*.flip' => ['required', 'boolean:strict'],
            'settings.units.*.top' => ['required', 'boolean:strict'],
        ];
        foreach (['settings.units.*.faces' => 8, 'settings.units.*.zones.*.faces' => 2] as $path => $count) {
            $rules[$path] = ['sometimes', 'array', 'list', 'max:'.$count];
            $rules["$path.*"] = ['array:slot,kind,finish,pattern,frame,pitch,handle,hinge,angle,pullAngle,pullLength,pullDepth,pullX,pullY,profile,millWidth,millDepth,opacity,bars,barWidth,rows,columns'];
            $rules["$path.*.profile"] = ['sometimes', 'string', 'in:flat,bevel,classic,raised'];
            $rules["$path.*.bars"] = ['sometimes', 'boolean:strict'];
            $limits = [
                'pullAngle' => [0, 180], 'pullLength' => [20, 3000], 'pullDepth' => [15, 120],
                'pullX' => [0, 6000], 'pullY' => [0, 6000], 'millWidth' => [4, 100], 'millDepth' => [1, 14],
                'opacity' => [5, 100], 'barWidth' => [4, 60], 'rows' => [1, 16], 'columns' => [1, 10],
            ];
            foreach ($limits as $name => [$min, $max]) {
                $rules["$path.*.$name"] = ['sometimes', 'integer:strict', "between:$min,$max"];
            }
            $rules["$path.*.hinge"] = ['sometimes', 'string', 'in:auto,left,right'];
            $rules["$path.*.angle"] = ['sometimes', 'integer:strict', 'between:15,110'];
            $rules["$path.*.handle"] = ['sometimes', 'string', $handle];
            $rules["$path.*.slot"] = ['required', 'integer:strict', 'between:0,'.($count - 1)];
            $rules["$path.*.kind"] = ['required', 'string', 'in:solid,clear,frosted,smoke,bronze,mirror'];
            $rules["$path.*.finish"] = ['required', 'string', Rule::in(['auto', ...$boards])];
            $rules["$path.*.pattern"] = ['required', 'string', 'in:none,frame,double,fluted,lines,grid,diamond,arch'];
            $rules["$path.*.frame"] = ['required', 'integer:strict', 'between:10,200'];
            $rules["$path.*.pitch"] = ['required', 'integer:strict', 'between:15,600'];
        }
        $cornice = [
            'enabled' => ['boolean:strict'],
            'ceiling' => ['boolean:strict'],
            'profile' => ['string', 'in:plain,step,classic'],
            'finish' => ['string', Rule::in(['auto', ...$boards])],
            'ends' => ['string', 'in:auto,both,left,right,none'],
            'height' => ['integer:strict', 'between:5,1500'],
            'thickness' => ['integer:strict', 'between:8,60'],
            'projection' => ['integer:strict', 'between:-250,400'],
            'offset' => ['integer:strict', 'between:0,1000'],
            'left' => ['integer:strict', 'between:-1500,1500'],
            'right' => ['integer:strict', 'between:-1500,1500'],
        ];
        $keys = implode(',', array_keys($cornice));
        foreach (['settings.cornice', 'settings.units.*.cornice'] as $path) {
            $rules[$path] = ['sometimes', 'array:'.$keys, 'required_array_keys:'.$keys];
            foreach ($cornice as $name => $constraints) {
                $rules["$path.$name"] = ['sometimes', ...$constraints];
            }
        }
        foreach (['body', 'lower', 'upper', 'worktop'] as $name) {
            $rules["settings.$name"] = ['required', 'string', $board];
        }
        foreach ($dimensions as $name => [$min, $max]) {
            $rules["settings.$name"] = ['required', 'integer:strict', "between:$min,$max"];
        }
        foreach (range(0, 3) as $wall) {
            $rules["settings.wallBoard$wall"] = ['sometimes', 'string', $board];
        }
        foreach ($interior as $name => [$min, $max]) {
            $rules["settings.$name"] = ['sometimes', 'integer:strict', "between:$min,$max"];
        }
        foreach ($options as $name => [$min, $max]) {
            $rules["settings.units.*.$name"] = ['sometimes', 'integer:strict', "between:$min,$max"];
        }
        foreach ($unitDimensions as $name => [$min, $max]) {
            $rules["settings.units.*.$name"] = ['required', 'integer:strict', "between:$min,$max"];
        }

        return $rules;
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($validator->errors()->isNotEmpty()) {
                return;
            }
            foreach ($this->input('settings.units') as $index => $unit) {
                if (! isset($unit['zones'])) {
                    continue;
                }
                $zones = $unit['zones'];
                if (! in_array($unit['type'], ['base', 'upper', 'loft', 'tall'], true)
                    || end($zones)['h'] !== 0 || array_sum(array_column($zones, 'h')) >= $unit['h']) {
                    $validator->errors()->add("settings.units.$index.zones", 'Проверьте тип и высоты секций модуля № '.($index + 1).'.');
                }
            }
        }];
    }
}
