<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WardrobeTest extends TestCase
{
    use RefreshDatabase;

    private function project(): array
    {
        return [
            'title' => 'Платяной шкаф',
            'settings' => [
                'width' => 1000, 'height' => 2050, 'depth' => 560, 'thickness' => 16, 'markup' => 40,
                'sections' => [['shelves' => 2, 'rail' => true], ['shelves' => 4, 'rail' => false]],
                'body' => 'oak', 'front' => 'white', 'handle' => 'black', 'hinge' => 'soft',
            ],
        ];
    }

    public function test_open_ends_round_trip_and_are_limited_to_outside_faces_of_corner_wings(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $end = [
            'width' => 320, 'depth' => 500, 'height' => 1900, 'lift' => 100, 'board' => 'cotton',
            'shape' => 'bevel', 'cutWidth' => 90, 'cutDepth' => 140, 'mount' => 'pin', 'edge' => 'all',
            'count' => 2, 'levels' => [600, 1100], 'back' => 'board',
            'inner' => false, 'outer' => true, 'top' => true, 'bottom' => true,
            'light' => [
                'tone' => 'ledNeutral', 'profile' => 'ledInset', 'level' => 1, 'offset' => 30, 'trim' => 20,
                'control' => 'touch', 'watts' => 9.6, 'wire' => 4,
            ],
        ];
        $right = $data['settings'];
        $right['ends'] = ['right' => $end];
        $data['settings']['ends'] = ['left' => $end];
        $data['settings']['corner'] = ['leftGap' => 70, 'rightGap' => 70, 'right' => $right];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertSee('id="ends"', false);
        $this->get(route('wardrobes.index'))->assertSee('1320 × 2050 × 560')->assertSee('Боковых секций — 2');
        foreach ([
            ['outer' => false], ['cutDepth' => 451], ['height' => 1990], ['depth' => 600],
            ['levels' => [600, 620]], ['levels' => [600]], ['board' => 'invalid'], ['invalid' => 4],
            ['light' => ['trim' => 148] + $end['light']], ['light' => []],
        ] as $change) {
            $bad = $data;
            $bad['settings']['corner']['right']['ends']['right'] = $change + $end;
            $this->patchJson($url, $bad)->assertUnprocessable();
        }
        $data['settings']['ends']['right'] = $end;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.ends');
    }

    public function test_lighting_round_trips_per_wing_and_rejects_missing_or_overlapping_locations(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $zone = [
            'type' => 'shelves', 'target' => 's0', 'level' => 1, 'side' => 'both', 'tone' => 'ledWarm',
            'profile' => 'ledInset', 'trim' => 20, 'offset' => 40, 'exit' => 'start', 'watts' => 9.6,
            'count' => 2, 'control' => 'open', 'brightness' => 80, 'wire' => 3,
        ];
        $right = $data['settings'];
        $right['lighting'] = [['type' => 'rod', 'profile' => 'ledSurface', 'level' => 0] + $zone];
        $data['settings']['lighting'] = [$zone, ['type' => 'spots', 'target' => 'all', 'level' => 0, 'offset' => 100] + $zone];
        $data['settings']['corner'] = ['leftGap' => 80, 'rightGap' => 90, 'right' => $right];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertSee('id="lighting"', false);
        $invalid = $data;
        $invalid['settings']['corner']['right']['sections'][0]['rail'] = false;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.corner.right.lighting.0.target');
        foreach ([
            ['target' => 's2'], ['level' => 3], ['trim' => 260], ['offset' => 540], ['wire' => -1],
            ['watts' => 999], ['tone' => 'other'], ['brightness' => 0], ['control' => 'other'], ['unexpected' => true],
        ] as $change) {
            $invalid = $data;
            $invalid['settings']['lighting'][0] = $change + $zone;
            $this->patchJson($url, $invalid)->assertUnprocessable();
        }
        $invalid = $data;
        $invalid['settings']['lighting'][] = ['target' => 'all', 'level' => 0] + $zone;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.lighting.2');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        unset($data['settings']['lighting']);
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_hinged_mounting_checks_reveals_against_the_fitted_door_and_preserves_floor_levels(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $wing = &$data['settings'];
        $wing['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], false);
        $wing['mounting'] = [
            'clearance' => ['left' => 5, 'right' => 5, 'top' => 10, 'back' => 12],
            'filler' => ['left' => 45, 'right' => 45, 'top' => 60, 'bottom' => 40],
            'reveal' => ['left' => 3, 'bottom' => 8], 'joint' => 'horizontal', 'board' => 'oak',
        ];
        $wing['sections'][0]['mirror'] = ['width' => 446, 'height' => 1930];
        $wing['sections'][1] += ['drawers' => 1, 'drawerBase' => 40];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $wing);
        foreach (['left', 'bottom'] as $side) {
            $invalid = $data;
            $invalid['settings'] = array_replace($wing, ['mounting' => $wing['mounting']]);
            $invalid['settings']['mounting']['reveal'][$side]++;
            $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.sections.0.mirror');
        }
        unset($wing['sections'][0]['mirror']);
        $wing['mounting']['reveal']['left'] = 16;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.mounting.reveal.left');
        unset($wing['mounting']['reveal']);
        $wing['faces']['s0d0'] = ['opening' => 'down'];
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.faces.s0d0.opening');
        unset($wing['faces']);
        $wing['mounting']['filler']['bottom']++;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.sections.1');
    }

    public function test_mounting_requires_a_niche_and_valid_dimensions(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['mounting'] = ['clearance' => ['right' => 20]];
        $this->postJson(route('wardrobes.store'), $data)->assertJsonValidationErrors('settings.mounting');
        $data['settings']['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], true);
        foreach ([
            ['filler' => ['left' => -5]], ['clearance' => ['back' => 1.5]], ['clearance' => ['left' => 600], 'filler' => ['right' => 400]],
            ['filler' => ['back' => 30]], ['joint' => 'other'], ['board' => 'unknown'], ['reveal' => ['left' => 0]],
        ] as $invalid) {
            $data['settings']['mounting'] = $invalid;
            $this->postJson(route('wardrobes.store'), $data)->assertUnprocessable();
        }
    }

    public function test_hinged_niches_persist_each_wing_and_check_actual_front_clearances(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $right = $data['settings'];
        $right['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], false);
        $right['sections'][0]['mirror'] = ['width' => 495, 'height' => 2035];
        $right['sections'][1] += ['drawers' => 2, 'drawerBase' => 0];
        $data['settings']['corner'] = ['leftGap' => 70, 'rightGap' => 80, 'right' => $right];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertSee('id="installation"', false);
        $this->get(route('wardrobes.index'))->assertSee('Встроенный распашной шкаф');
        $wing = &$data['settings']['corner']['right'];
        $wing['sections'][0]['mirror']['width']++;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.right.sections.0.mirror');
        unset($wing['sections'][0]['mirror']);
        $wing['depth'] = 190;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.right.depth');
        unset($wing['builtIn']['left']);
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.right.builtIn');
    }

    public function test_hinged_niche_requires_a_real_hinge_support_for_each_opening(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $settings = &$data['settings'];
        $settings['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], false);
        $settings['sections'][0] = ['shelves' => 0, 'rail' => false, 'paired' => true, 'doorSplits' => [900],
            'upper' => ['span' => 2, 'type' => 'doors', 'level' => 360, 'count' => 0, 'doorCount' => 3]];
        $settings['faces'] = ['s0d0' => ['opening' => 'down'], 'u0d1' => ['opening' => 'down']];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $settings['faces']['s0d1'] = ['opening' => 'left'];
        $settings['faces']['s0d2'] = ['opening' => 'down'];
        unset($settings['faces']['u0d1']);
        $this->patchJson($url, $data)->assertJsonValidationErrors([
            'settings.faces.s0d1.opening', 'settings.faces.s0d2.opening', 'settings.faces.u0d1.opening',
        ]);
        $settings['builtIn']['bottom'] = true;
        $settings['faces']['s0d1']['opening'] = 'right';
        $settings['faces']['u0d1'] = ['opening' => 'down'];
        $this->patchJson($url, $data)->assertOk();
    }

    public function test_corner_wardrobe_saves_both_wings_and_checks_the_second_cabinet(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $right = array_replace($data['settings'], ['width' => 1300, 'depth' => 420, 'front' => 'oak']);
        $data['settings']['corner'] = ['leftGap' => 75, 'rightGap' => 90, 'right' => $right];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $this->get(route('wardrobes.index'))->assertSee('Угловой шкаф');

        $invalid = $data;
        $invalid['settings']['corner']['right']['plinth'] = 3000;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.corner.right.plinth');
        $invalid['settings']['corner']['right'] = $data['settings'];
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.corner.right');
        $invalid['settings']['corner']['leftGap'] = -1;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.corner.leftGap');
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_corner_modules_round_trip_and_reject_invalid_geometry(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['corner'] = ['leftGap' => 430, 'rightGap' => 410, 'right' => $data['settings']];
        $corner = &$data['settings']['corner'];
        foreach (['access', 'diagonal', 'fold'] as $type) {
            $corner['module'] = ['type' => $type, 'side' => 'right', 'doors' => 2, 'shelves' => 2,
                'levels' => [500, 1400], 'front' => 'oak', 'height' => 2000];
            $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
            $this->get($url)->assertViewHas('settings', $data['settings']);
        }
        $corner['module']['levels'] = [500, 510];
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.module');
        unset($corner['module']['levels']);
        $corner['leftGap'] = 0;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.module');
        $corner['module']['type'] = 'unknown';
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.module.type');
    }

    public function test_create_edit_and_link_a_wardrobe_to_an_order(): void
    {
        $this->get(route('wardrobes.create'))->assertRedirect(route('login'));
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $this->actingAs($user)->get(route('orders.index'))->assertOk()->assertSee('Распашной шкаф');
        $this->get(route('wardrobes.create', ['order' => $order->id]))->assertOk()->assertSee($order->title)
            ->assertSee('id="project-start"', false);
        $this->get(route('wardrobes.catalog'))->assertOk()->assertSee('Дуб натуральный');
        $data = $this->project() + ['order_id' => $order->id, 'company_id' => 999];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertSee($data['title'])->assertViewHas('settings', $data['settings'])
            ->assertDontSee('id="project-start"', false);
        $this->get(route('orders.show', $order))->assertOk()->assertSee($data['title']);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee($data['title']);
        $data['order_id'] = null;
        $data['settings']['width'] = 1200;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $this->get(route('orders.show', $order))->assertDontSee($data['title']);
        $this->assertDatabaseCount('wardrobe_projects', 1);
    }

    public function test_projects_and_linked_orders_are_isolated_by_company(): void
    {
        $user = User::factory()->create();
        $url = $this->actingAs($user)->postJson(route('wardrobes.store'), $this->project())->assertOk()->json('url');
        $foreignOrder = Order::factory()->create(['company_id' => $user->company_id]);
        $this->actingAs(User::factory()->create())->get($url)->assertNotFound();
        $this->patchJson($url, $this->project())->assertNotFound();
        $this->get(route('wardrobes.index'))->assertDontSee($this->project()['title']);
        $this->get(route('wardrobes.create', ['order' => $foreignOrder->id]))->assertNotFound();
        $this->postJson(route('wardrobes.store'), $this->project() + ['order_id' => $foreignOrder->id])->assertUnprocessable();
    }

    public function test_invalid_parameters_and_unknown_material_are_rejected(): void
    {
        $data = $this->project();
        $data['settings']['width'] = 0;
        $data['settings']['front'] = 'invalid';
        $data['settings']['sections'][0]['shelves'] = 9;
        $this->actingAs(User::factory()->create())->postJson(route('wardrobes.store'), $data)
            ->assertJsonValidationErrors(['settings.width', 'settings.front', 'settings.sections.0.shelves']);
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    public function test_custom_dimensions_and_section_settings_survive_reopening(): void
    {
        $data = $this->project();
        $data['settings'] = array_replace($data['settings'], [
            'width' => 3087, 'height' => 2750, 'depth' => 905,
            'sections' => [
                ['shelves' => 2, 'rail' => true, 'railHeight' => 1750, 'drawers' => 2, 'pitch' => 195, 'width' => 600],
                ['shelves' => 3, 'rail' => false, 'width' => null],
                ['shelves' => 1, 'rail' => false, 'width' => 720],
                ['shelves' => 0, 'rail' => true, 'railHeight' => null],
                ['shelves' => 1, 'rail' => false],
            ],
        ]);
        $url = $this->actingAs(User::factory()->create())->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['height'] = 900;
        $data['settings']['depth'] = 260;
        $data['settings']['sections'][0]['railHeight'] = 630;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_impossible_geometry_is_rejected_before_saving(): void
    {
        $this->actingAs(User::factory()->create());
        foreach ([
            ['width' => 970],
            ['drawers' => 12, 'pitch' => 220],
            ['drawers' => 3, 'pitch' => 180, 'railHeight' => 500],
            ['width' => 50, 'drawers' => 1],
            ['railHeight' => 2040],
        ] as $values) {
            $data = $this->project();
            $data['settings']['sections'][0] += $values;
            $this->postJson(route('wardrobes.store'), $data)->assertUnprocessable();
        }
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    public function test_shelf_heights_can_be_saved_independently_and_reset_per_section(): void
    {
        $data = $this->project();
        $data['settings']['sections'][0] += ['shelfHeights' => [1700, 620], 'railHeight' => 1500];
        $data['settings']['sections'][1]['shelfHeights'] = [1800, 1200, 900, 440];
        $url = $this->actingAs(User::factory()->create())->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['sections'][0]['shelfHeights'] = null;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_board_palette_is_available_for_both_body_and_fronts(): void
    {
        $this->actingAs(User::factory()->create());
        $editor = $this->get(route('wardrobes.create'))->assertOk();
        foreach (config('wardrobe.boards') as $board) {
            $this->assertArrayHasKey($board['group'], config('wardrobe.board_groups'));
            $this->assertMatchesRegularExpression('/^#[a-f0-9]{6}$/i', $board['color']);
            $this->assertGreaterThan(0, $board['price']);
            $editor->assertSee($board['name']);
        }
        $data = $this->project();
        $data['settings']['body'] = 'sonoma';
        $data['settings']['front'] = 'olive';
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_mirrors_can_be_saved_per_door_and_removed(): void
    {
        $data = $this->project();
        $data['settings']['sections'][0]['mirror'] = ['width' => null, 'height' => null, 'top' => null, 'left' => null];
        $data['settings']['sections'][1]['mirror'] = ['width' => 400, 'height' => 1450, 'left' => 40, 'top' => 200];
        $url = $this->actingAs(User::factory()->create())->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['sections'][0]['mirror'] = null;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_mirror_must_fit_the_actual_leaf_above_drawers(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['sections'][0]['drawers'] = 2;
        $mirror = ['width' => 497, 'height' => 1606, 'left' => 0, 'top' => 0];
        $data['settings']['sections'][0]['mirror'] = $mirror;
        $this->postJson(route('wardrobes.store'), $data)->assertOk();
        foreach ([['width' => 498], ['height' => 1607], ['left' => 1], ['top' => 1], ['top' => -1], ['width' => 0], ['extra' => 1]] as $change) {
            $data['settings']['sections'][0]['mirror'] = $change + $mirror;
            $this->postJson(route('wardrobes.store'), $data)->assertUnprocessable();
        }
        $this->assertDatabaseCount('wardrobe_projects', 1);
    }

    public function test_inner_drawers_keep_the_full_mirror_and_need_extra_clearance(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['sections'][0] += ['drawers' => 2, 'innerDrawers' => true, 'mirror' => ['height' => 1966]];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['depth'] = 125;
        $this->patchJson($url, $data)->assertUnprocessable();
        $data['settings']['depth'] = 560;
        $data['settings']['sections'][0]['innerDrawers'] = false;
        $this->patchJson($url, $data)->assertUnprocessable();
    }

    public function test_raised_drawers_allow_shelves_below_but_reject_overlaps(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $section = ['shelves' => 3, 'shelfHeights' => [1650, 600, 300], 'rail' => false, 'drawers' => 2, 'drawerHeights' => [150, 230], 'innerDrawers' => true, 'drawerBase' => 800];
        $data['settings']['sections'][0] = $section;
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        foreach ([['drawerBase' => 1850], ['drawerBase' => 500], ['drawerHeights' => [150]], ['drawerHeights' => [150, 5]], ['rail' => true, 'railHeight' => 970]] as $change) {
            $data['settings']['sections'][0] = $change + $section;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
    }

    public function test_separate_inner_blocks_can_surround_shelves_but_cannot_overlap(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $block = ['drawers' => 2, 'pitch' => 180, 'drawerBase' => 1100, 'drawerHeights' => [150, 230]];
        $section = ['shelves' => 2, 'shelfHeights' => [950, 650], 'rail' => false, 'drawers' => 2, 'innerDrawers' => true, 'extraBlocks' => [$block]];
        $data['settings']['sections'][0] = $section;
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['sections'][0]['innerDrawers'] = false;
        $this->patchJson($url, $data)->assertOk();
        $data['settings']['sections'][0] = ['extraBlocks' => [['innerDrawers' => false] + $block], 'mirror' => ['height' => 546], 'extraMirrors' => [['height' => 1034]]] + $section;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['sections'][0]['extraMirrors'][0]['height']++;
        $this->patchJson($url, $data)->assertUnprocessable();
        foreach ([['extraBlocks' => [['drawerBase' => 430] + $block]], ['extraBlocks' => [$block, $block]], ['shelfHeights' => [1200, 650]], ['rail' => true, 'railHeight' => 1300]] as $change) {
            $data['settings']['sections'][0] = $change + $section;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
    }

    public function test_manual_door_joints_and_separate_mirrors_are_saved_and_checked(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $section = ['shelves' => 1, 'rail' => false, 'drawers' => 2, 'innerDrawers' => true,
            'doorSplits' => [1650], 'mirror' => ['height' => 397], 'extraMirrors' => [['height' => 1567]]];
        $data['settings']['sections'][0] = $section;
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        foreach ([['doorSplits' => [1650, 1650]], ['doorSplits' => [2049]], ['doorSplits' => [1700]], ['extraMirrors' => [['height' => 1568]]]] as $change) {
            $data['settings']['sections'][0] = $change + $section;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
        foreach ([true, false] as $inner) {
            $data['settings']['sections'][0] = ['shelves' => 0, 'rail' => false, 'innerDrawers' => $inner, 'drawers' => 2, 'doorSplits' => [220]];
            $this->patchJson($url, $data)->assertUnprocessable();
        }
    }

    public function test_joint_shelf_reserves_its_full_thickness_on_both_sides_of_the_joint(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $section = ['shelves' => 1, 'shelfHeights' => [1692], 'rail' => false, 'doorSplits' => [1700]];
        $data['settings']['sections'][0] = $section;
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        foreach ([['shelfHeights' => [1693]], ['doorSplits' => [1700, 1715]], ['doorSplits' => [2030]], ['rail' => true, 'railHeight' => 1720], ['drawers' => 2, 'drawerBase' => 1301, 'shelves' => 0, 'shelfHeights' => null]] as $change) {
            $data['settings']['sections'][0] = $change + $section;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
        $data['settings']['sections'][0] = ['rail' => true] + $section;
        $this->patchJson($url, $data)->assertOk();
        $data['settings']['thickness'] = 18;
        $this->patchJson($url, $data)->assertUnprocessable();
    }

    public function test_shared_lower_modules_preserve_settings_and_validate_available_space(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $base = ['shelves' => 1, 'rail' => false, 'lower' => null];
        $group = ['type' => 'drawers', 'span' => 2, 'level' => 600, 'count' => 2];
        foreach (['drawers', 'open', 'doors'] as $type) {
            $data['settings']['sections'] = [['lower' => ['type' => $type] + $group] + $base, $base];
            $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
            $this->get($url)->assertViewHas('settings', $data['settings']);
        }
        $data['settings']['sections'][0]['lower']['mirrors'] = [null, ['height' => 517]];
        $this->patchJson($url, $data)->assertOk();
        $data['settings']['sections'][0]['lower']['mirrors'][1]['height']++;
        $this->patchJson($url, $data)->assertUnprocessable();
        foreach ([['span' => 3], ['count' => 0], ['level' => 180], ['type' => 'bad']] as $change) {
            $data['settings']['sections'][0]['lower'] = $change + $group;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
        $data['settings']['sections'][0]['lower'] = $group;
        foreach ([['lower' => $group], ['shelfHeights' => [500]], ['doorSplits' => [510]], ['mirror' => ['height' => 1500]], ['drawers' => 1, 'drawerBase' => 300]] as $change) {
            $data['settings']['sections'][1] = $change + $base;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
    }

    public function test_shared_mezzanine_saves_independently_of_lower_group_and_limits_section_contents(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $base = ['rail' => false, 'shelves' => 0, 'upper' => null];
        $upper = ['span' => 3, 'level' => 400, 'type' => 'doors', 'count' => 0, 'mirrors' => [null, ['height' => 421]]];
        $lower = ['span' => 2, 'level' => 600, 'type' => 'open', 'count' => 1];
        $sections = [compact('upper', 'lower') + $base, $base, ['shelves' => 1, 'shelfHeights' => [1618]] + $base];
        $data['settings']['sections'] = $sections;
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        foreach ([['span' => 4], ['level' => 1500], ['mirrors' => [['height' => 422]]], ['type' => 'drawers']] as $change) {
            $data['settings']['sections'][0]['upper'] = $change + $upper;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
        $data['settings']['sections'] = $sections;
        foreach ([['upper' => $upper], ['rail' => true, 'railHeight' => 1650], ['doorSplits' => [1800]], ['shelves' => 1, 'shelfHeights' => [1619]], ['drawers' => 1, 'drawerBase' => 1500]] as $change) {
            $data['settings']['sections'][1] = $change + $base;
            $this->patchJson($url, $data)->assertUnprocessable();
        }
        $data['settings']['sections'] = $sections;
        $data['settings']['sections'][0]['upper'] = ['type' => 'open', 'count' => 1, 'span' => 2, 'level' => 500];
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_shared_door_counts_and_mirrors_use_section_front_widths(): void
    {
        $this->actingAs(User::factory()->create());
        foreach (['upper', 'lower'] as $side) {
            $data = $this->project();
            $base = ['rail' => false, 'shelves' => 0];
            $module = ['type' => 'doors', 'span' => 3, 'count' => 0, 'level' => 400, 'doorCount' => 'auto',
                'mirrors' => [null, null, ['width' => 257]]];
            $data['settings']['sections'] = [[$side => $module, 'width' => 400] + $base, ['width' => 300] + $base, $base];
            $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
            $this->get($url)->assertViewHas('settings', $data['settings']);
            $this->get($url)->assertSee('id="lower-doors"', false)->assertSee('id="upper-doors"', false);
            $group = &$data['settings']['sections'][0][$side];
            $group['doorCount'] = 3;
            $this->patchJson($url, $data)->assertOk();
            $this->get($url)->assertViewHas('settings', $data['settings']);
            $group['mirrors'][2]['width']++;
            $this->patchJson($url, $data)->assertUnprocessable()->assertJsonValidationErrors("settings.sections.0.$side.mirrors.2");
            $group['mirrors'] = [];
            foreach ([1, 2, 4, 12] as $choice) {
                $group['doorCount'] = $choice;
                $this->patchJson($url, $data)->assertOk();
            }
            foreach ([0, 13, 1.5, 'invalid'] as $choice) {
                $group['doorCount'] = $choice;
                $this->patchJson($url, $data)->assertUnprocessable();
            }
            unset($group);
        }
    }

    public function test_face_hardware_materials_and_plinth_round_trip(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings'] += [
            'plinth' => 100, 'inset' => 45, 'leftBoard' => 'sage', 'rightBoard' => 'oak',
            'plinthBoard' => 'white', 'interior' => 'white',
            'faces' => [
                's0d0' => ['board' => 'sage', 'opening' => 'left', 'axis' => 'vertical', 'length' => 320, 'x' => 220, 'y' => 900, 'finish' => 'brass', 'kind' => 'profile'],
                's0d1' => ['opening' => 'right', 'kind' => 'push'],
                'l0d0' => ['opening' => 'down', 'kind' => 'none'],
            ],
        ];
        $data['settings']['sections'][0] += ['paired' => true, 'lower' => ['type' => 'doors', 'span' => 2, 'level' => 600, 'count' => 0, 'doorCount' => 1]];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertSee('Откидной вниз')->assertSee('Две створки на секцию');
        foreach ([['plinth' => -1], ['inset' => 550], ['interior' => 'unknown']] as $change) {
            $this->patchJson($url, ['settings' => $change + $data['settings']] + $data)->assertUnprocessable();
        }
        foreach ([['x' => 250], ['opening' => 'bad'], ['length' => 3000], ['board' => 'bad'], ['kind' => 'bad']] as $change) {
            $invalid = $data;
            $invalid['settings']['faces']['s0d0'] = $change + $invalid['settings']['faces']['s0d0'];
            $this->patchJson($url, $invalid)->assertUnprocessable();
        }
        $data['settings']['plinth'] = 0;
        $this->patchJson($url, $data)->assertOk();
        $data['settings']['sections'][0]['extraMirrors'] = [['width' => 249]];
        $this->patchJson($url, $data)->assertUnprocessable();
    }

    public function test_invalid_shelf_levels_are_rejected(): void
    {
        $this->actingAs(User::factory()->create());
        foreach ([[1800], [2050, 600], [1400, 1395], [700, 1600], [1510, 600], [1800, 490], [1700, 'bad']] as $levels) {
            $data = $this->project();
            $data['settings']['sections'][0] += ['drawers' => 2, 'pitch' => 200, 'railHeight' => 1500, 'shelfHeights' => $levels];
            $this->postJson(route('wardrobes.store'), $data)->assertUnprocessable();
        }
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }
}
