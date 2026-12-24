<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class KitchenTest extends TestCase
{
    use RefreshDatabase;

    private function project(): array
    {
        return [
            'title' => 'Кухня с островом',
            'settings' => [
                'kind' => 'kitchen', 'width' => 4200, 'height' => 2700, 'depth' => 3400,
                'thickness' => 18, 'slab' => 38, 'gap' => 3, 'splash' => 630, 'markup' => 35,
                'rate' => 5800, 'labor' => 1000, 'body' => 'cashmere', 'lower' => 'forest',
                'upper' => 'cotton', 'worktop' => 'halifax', 'handle' => 'brass', 'light' => true,
                'units' => [[
                    'type' => 'drawers', 'wall' => 1, 'x' => 600, 'y' => 100, 'z' => 0,
                    'w' => 800, 'h' => 720, 'd' => 600, 'shelves' => 0, 'count' => 3,
                    'finish' => 'auto', 'flip' => false, 'top' => true, 'blind' => 0, 'extra' => 1000,
                ]],
            ],
        ];
    }

    public function test_kitchens_can_be_linked_to_orders_and_saved_or_copied(): void
    {
        $this->get(route('kitchens.create'))->assertRedirectToRoute('login');
        $this->actingAs($user = User::factory()->create());
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $this->get(route('kitchens.create', ['order' => $order->id]))
            ->assertOk()->assertViewHas('orderId', $order->id)->assertSee('js/kitchens.js')
            ->assertDontSee('Сравнить с фото')->assertDontSee('id="reference-file"', false);
        $data = $this->project() + ['order_id' => $order->id];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings', $data['settings']);
        $this->get(route('orders.show', $order))->assertOk()->assertSee($url);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee($url)->assertSee($data['title']);
        $data['settings']['units'][0]['finish'] = 'walnut';
        $data['order_id'] = null;
        $this->patchJson($url, $data)->assertOk()->assertJsonPath('url', $url);
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertViewHas('orderId', null);
        $this->get(route('orders.show', $order))->assertDontSee($url);
        $data['settings']['units'] = [];
        $this->assertNotSame($url, $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url'));
        $this->assertSame(2, $user->company->kitchens()->count());
    }

    public function test_appliances_room_materials_and_handle_overrides_round_trip_and_are_validated(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $settings = &$data['settings'];
        $settings += [
            'handles' => ['upper' => 'none', 'loft' => 'push', 'lower' => 'black'],
            'recess' => 80, 'plinth' => 'halifax', 'splashBoard' => 'white', 'sinkColor' => 'black',
            'floorFinish' => 'oak', 'wallFinish' => 'tile', 'brightness' => 110, 'warmth' => 40, 'gloss' => 60,
        ];
        $base = $settings['units'][0];
        $settings['units'] = [
            array_replace($base, [
                'type' => 'tower', 'stack' => 'above', 'h' => 2100, 'ovenBase' => 480, 'ovenHeight' => 600,
                'microHeight' => 380, 'handle' => 'none', 'plinth' => 'walnut', 'recess' => 55,
                'faces' => [['slot' => 0, 'kind' => 'solid', 'finish' => 'auto', 'pattern' => 'none', 'frame' => 50, 'pitch' => 80, 'handle' => 'brass']],
            ]),
            array_replace($base, ['type' => 'incline', 'tilt' => 32, 'ductWidth' => 280, 'ductDepth' => 230, 'ductHeight' => 0]),
            array_replace($base, ['type' => 'microwave']),
            array_replace($base, ['type' => 'sink', 'sinkWidth' => 610, 'sinkDepth' => 445]),
            array_replace($base, ['type' => 'hob', 'hobWidth' => 600, 'hobDepth' => 460]),
        ];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $settings);

        $settings['units'][0]['faces'][0]['handle'] = 'missing';
        $settings['units'][0]['stack'] = 'side';
        $settings['units'][1]['tilt'] = 85;
        $settings['units'][1]['ductDepth'] = -1;
        $settings['handles']['other'] = 'none';
        $settings['brightness'] = '100';
        $this->patchJson($url, $data)->assertUnprocessable()->assertJsonValidationErrors([
            'settings.units.0.faces.0.handle', 'settings.units.0.stack', 'settings.units.1.tilt',
            'settings.units.1.ductDepth', 'settings.handles', 'settings.brightness',
        ]);
    }

    public function test_brass_kitchen_materials_and_equipment_can_be_saved(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $base = $data['settings']['units'][0];
        $data['settings'] = array_replace($data['settings'], [
            'handles' => ['lower' => 'edgeBrass'], 'plinth' => 'satin',
            'worktop' => 'calacatta', 'splashBoard' => 'calacatta', 'tapColor' => 'brass',
            'floorFinish' => 'marble', 'daylight' => true,
            'prices' => [['code' => 'handles_edgeBrass', 'price' => 530]],
            'units' => [
                array_replace($base, ['type' => 'hob', 'gas' => true]),
                array_replace($base, ['type' => 'hood', 'concealed' => true]),
                array_replace($base, ['type' => 'upper', 'rack' => true]),
            ],
        ]);
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['units'][0]['gas'] = 'true';
        $data['settings']['tapColor'] = 'unknown';
        $this->patchJson($url, $data)->assertJsonValidationErrors(['settings.units.0.gas', 'settings.tapColor']);
    }

    public function test_custom_mounts_front_motion_and_camera_can_be_restored(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $base = $data['settings']['units'][0];
        $data['settings'] += [
            'camera' => ['yaw' => -303, 'pitch' => -8, 'zoom' => 1200, 'dx' => 0, 'dy' => 0],
            'ledPower' => 65, 'ledTone' => 'neutral', 'railHeight' => 25,
        ];
        $data['settings']['units'] = [
            array_replace($base, ['type' => 'sink', 'shiftX' => -20, 'fromBack' => 120, 'rim' => 12,
                'mount' => 'under', 'tapShift' => -50, 'tapBack' => 40, 'bowlDepth' => 180, 'tapHeight' => 280, 'tapReach' => 220]),
            array_replace($base, ['type' => 'upper', 'startOpen' => [0], 'rackHeight' => 305,
                'insideLight' => true, 'strip' => false, 'showDishes' => false, 'firstWidth' => 370,
                'faces' => [['slot' => 0, 'kind' => 'solid', 'finish' => 'auto', 'pattern' => 'none',
                    'frame' => 50, 'pitch' => 80, 'hinge' => 'right', 'angle' => 49]]]),
            array_replace($base, ['type' => 'dishwasher', 'handle' => 'railBrass', 'railHeight' => 17]),
        ];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['units'][0]['mount'] = 'invalid';
        $data['settings']['units'][1]['startOpen'] = [20];
        $data['settings']['units'][1]['faces'][0]['angle'] = 250;
        $data['settings']['camera']['zoom'] = 0;
        $this->patchJson($url, $data)->assertJsonValidationErrors([
            'settings.units.0.mount', 'settings.units.1.startOpen.0', 'settings.units.1.faces.0.angle', 'settings.camera.zoom',
        ]);
    }

    public function test_company_and_project_type_are_isolated(): void
    {
        $this->actingAs($user = User::factory()->create());
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $url = $this->postJson(route('kitchens.store'), $this->project())->assertOk()->json('url');
        $id = $user->company->kitchens()->value('id');
        foreach (['wardrobes', 'sliding', 'shelves'] as $kind) {
            $this->get(route($kind.'.edit', $id))->assertNotFound();
        }
        $this->actingAs(User::factory()->create());
        $this->get($url)->assertNotFound();
        $this->patchJson($url, $this->project())->assertNotFound();
        $this->get(route('kitchens.create', ['order' => $order->id]))->assertNotFound();
        $this->postJson(route('kitchens.store'), $this->project() + ['order_id' => $order->id])->assertJsonValidationErrors('order_id');
    }

    public function test_custom_sections_and_project_specific_prices_round_trip(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['units'][0]['type'] = 'base';
        $data['settings']['units'][0]['zones'] = [
            ['h' => 210, 'shelves' => 0, 'type' => 'drawer', 'finish' => 'auto'],
            ['h' => 0, 'shelves' => 1, 'type' => 'pair', 'finish' => 'walnut'],
        ];
        $data['settings']['prices'] = [['code' => 'items_edge', 'price' => 47]];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        foreach (['prices.0.code' => 'invented', 'prices.0.price' => -5, 'units.0.zones.0.h' => 725,
            'units.0.zones.0.type' => 'invalid', 'units.0.type' => 'oven'] as $path => $value) {
            $invalid = $data;
            data_set($invalid['settings'], $path, $value);
            $this->patchJson($url, $invalid)->assertUnprocessable();
        }
    }

    public function test_cornice_overrides_opening_angles_and_face_styles_are_saved_and_checked(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $cornice = [
            'enabled' => true, 'ceiling' => false, 'profile' => 'step', 'height' => 80,
            'thickness' => 18, 'offset' => 15, 'projection' => 12, 'finish' => 'halifax',
            'left' => -5, 'right' => 20, 'ends' => 'both',
        ];
        $glass = ['slot' => 0, 'kind' => 'bronze', 'pattern' => 'diamond', 'finish' => 'auto', 'frame' => 35, 'pitch' => 95];
        $plain = array_replace($glass, ['slot' => 1, 'kind' => 'solid', 'pattern' => 'none']);
        $data['settings']['cornice'] = $cornice;
        $data['settings']['units'][0] = [
            'type' => 'upper', 'count' => 2, 'angle' => 95, 'hinge' => 'right',
            'cornice' => ['ceiling' => true] + $cornice, 'faces' => [$glass, $plain],
        ] + $data['settings']['units'][0];
        $data['settings']['units'][] = [
            'x' => 1500, 'zones' => [
                ['h' => 260, 'shelves' => 0, 'type' => 'drawer', 'finish' => 'auto'],
                ['h' => 0, 'shelves' => 1, 'type' => 'pair', 'finish' => 'walnut', 'faces' => [$plain, $glass]],
            ],
        ] + $data['settings']['units'][0];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        foreach (['cornice.profile' => 'other', 'units.0.cornice.height' => -1, 'units.0.cornice.finish' => 'unknown',
            'units.0.angle' => 180, 'units.0.hinge' => 'bad', 'units.0.faces.0.kind' => 'fake',
            'units.0.faces.0.pitch' => 0, 'units.1.zones.1.faces.0.pattern' => 'invalid'] as $path => $value) {
            $invalid = $data;
            data_set($invalid['settings'], $path, $value);
            $this->patchJson($url, $invalid)->assertUnprocessable();
        }
    }

    public function test_kitchen_profiles_portals_display_and_appliances_round_trip(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $base = $data['settings']['units'][0];
        $face = ['slot' => 0, 'kind' => 'bronze', 'pattern' => 'grid', 'pitch' => 120, 'frame' => 50,
            'finish' => 'auto', 'pullAngle' => 90, 'pullLength' => 180, 'pullDepth' => 35, 'pullX' => 26, 'pullY' => 210,
            'bars' => true, 'barWidth' => 14, 'rows' => 4, 'columns' => 2, 'opacity' => 40];
        $solid = ['kind' => 'solid', 'pattern' => 'frame', 'profile' => 'classic', 'millWidth' => 24, 'millDepth' => 8] + $face;
        $data['settings']['sinkColor'] = 'brass';
        $data['settings']['units'] = [
            ['type' => 'glass', 'display' => 'mix', 'displayCount' => 4, 'faces' => [$face]] + $base,
            ['type' => 'hood', 'portal' => 'arch', 'portalHeight' => 300, 'portalRise' => 140, 'portalSide' => 60,
                'portalInset' => 15, 'portalDepth' => 20, 'faces' => [$solid]] + $base,
            ['type' => 'sink', 'tapStyle' => 'round', 'tapRadius' => 14, 'tapYaw' => -35] + $base,
            ['type' => 'hob', 'knobs' => true, 'applianceFinish' => 'ivory', 'burners' => 5] + $base,
            ['type' => 'base', 'counter' => 'set', 'decorX' => 42, 'decorZ' => 45, 'decorScale' => 90] + $base,
        ];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        foreach (['0.faces.0.pullAngle' => 181, '0.faces.0.rows' => 0, '0.display' => 'other',
            '1.portal' => 'bad', '1.faces.0.millDepth' => 19, '2.tapYaw' => 92, '3.burners' => 12, '4.counter' => 'other', '4.decorZ' => 111] as $path => $value) {
            $invalid = $data;
            data_set($invalid['settings']['units'], $path, $value);
            $this->patchJson($url, $invalid)->assertUnprocessable();
        }
    }

    public function test_room_furniture_dome_tiles_and_sunlight_round_trip_with_limits(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $base = ['top' => false, 'count' => 1] + $data['settings']['units'][0];
        $data['settings'] += [
            'daylight' => true, 'sun' => true, 'sunAngle' => -45, 'sunElevation' => 30, 'sunPower' => 80,
            'sunSoftness' => 20, 'sunWall' => 1, 'tileStyle' => 'mix', 'tileSize' => 115, 'tileFill' => 40,
            'tileContrast' => 70, 'grout' => 2, 'tileInk' => 'taupe', 'ceilingFinish' => 'walnut', 'wallBoard3' => 'oak',
        ];
        $data['settings']['units'] = [
            ['type' => 'dome', 'slope' => 'bell', 'crownArc' => true, 'accent' => 'dust', 'hoodHeight' => 160] + $base,
            ['type' => 'pendant', 'shade' => 'cone', 'weave' => false, 'lampPower' => 72, 'shadeHeight' => 440] + $base,
            ['type' => 'curtain', 'drape' => 'both', 'folds' => 7, 'tie' => 35, 'cover' => 70, 'density' => 58] + $base,
            ['type' => 'dining', 'legs' => 'square', 'tableThickness' => 28, 'counter' => 'branches'] + $base,
            ['type' => 'chair', 'legs' => 'round', 'seatHeight' => 430] + $base,
            ['type' => 'window', 'transom' => 35, 'blinds' => 22] + $base,
        ];
        $url = $this->postJson(route('kitchens.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $invalid = ['tileSize' => 0, 'sunWall' => 4, 'sunAngle' => 89, 'tileInk' => 'other', 'units.0.slope' => 'x',
            'units.1.lampPower' => 250, 'units.2.folds' => 500, 'units.3.legs' => 'other', 'units.4.seatHeight' => 0];
        foreach ($invalid as $key => $value) {
            data_set($data['settings'], $key, $value);
        }
        $this->patchJson($url, $data)->assertUnprocessable()
            ->assertJsonValidationErrors(array_map(fn (string $key): string => 'settings.'.$key, array_keys($invalid)));
    }

    public function test_unknown_types_materials_and_invalid_dimensions_are_rejected(): void
    {
        $this->actingAs(User::factory()->create());
        foreach (['kind' => 'shelves', 'width' => 0, 'light' => 'true', 'body' => 'fake', 'markup' => 301,
            'units.0.wall' => 4, 'units.0.type' => 'bad', 'units.0.finish' => 'fake',
            'units.0.x' => -5, 'units.0.h' => '720', 'units.0.count' => 90, 'units.0.inject' => 1] as $path => $value) {
            $data = $this->project();
            data_set($data['settings'], $path, $value);
            $this->postJson(route('kitchens.store'), $data)->assertUnprocessable();
        }
    }
}
