<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\TestWith;
use Tests\TestCase;

class SlidingWardrobeTest extends TestCase
{
    use RefreshDatabase;

    public function test_mirrored_sliding_doors_and_radiused_end_shelves_are_saved_together(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['sliding']['leaves'] = [['mirror'], ['mirror']];
        $data['settings']['builtIn'] = ['left' => false, 'right' => true, 'top' => true, 'bottom' => false, 'back' => false];
        $end = [
            'width' => 350, 'lift' => 0, 'depth' => 580, 'count' => 4, 'levels' => [500, 1020, 1540, 2060],
            'shape' => 'radius', 'radius' => 110, 'back' => 'none', 'inner' => false, 'outer' => false,
            'top' => false, 'bottom' => false, 'mount' => 'bracket', 'edge' => 'exposed',
        ];
        $data['settings']['ends'] = ['left' => $end, 'right' => $end];
        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertSee('Боковые секции');
        $this->get(route('wardrobes.index'))->assertSee('2800 × 2400 × 650');
        $data['settings']['ends']['left']['radius'] = 340;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.ends.left.shape');
        unset($data['settings']['ends']['left']['radius']);
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.ends.left.radius');
        unset($data['settings']['ends']);
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    private function project(): array
    {
        return [
            'title' => 'Купе <тест>',
            'settings' => [
                'kind' => 'sliding', 'width' => 2100, 'height' => 2400, 'depth' => 650, 'thickness' => 16,
                'body' => 'oak', 'front' => 'cashmere', 'handle' => 'black', 'markup' => 40,
                'sections' => [
                    ['shelves' => 3, 'rail' => false, 'drawers' => 2, 'innerDrawers' => true],
                    ['shelves' => 1, 'rail' => true, 'innerDrawers' => true],
                    ['shelves' => 4, 'rail' => false, 'innerDrawers' => true],
                ],
                'sliding' => [
                    'tracks' => 2, 'trackDepth' => 100, 'overlap' => 26, 'deduction' => 40,
                    'profile' => 'silver', 'reverse' => false, 'soft' => true,
                    'leaves' => [['front'], ['mirror'], ['oak', 'glass', 'oak']],
                ],
            ],
        ];
    }

    public function test_sliding_lighting_observes_track_depth_and_niche_supports(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $zone = [
            'type' => 'drawers', 'target' => 'all', 'level' => 2, 'side' => 'both', 'tone' => 'ledNeutral',
            'profile' => 'ledSurface', 'trim' => 20, 'offset' => 40, 'exit' => 'none', 'watts' => 4.8,
            'count' => 2, 'control' => 'open', 'brightness' => 100, 'wire' => 2,
        ];
        $data['settings']['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], false);
        $data['settings']['lighting'] = [$zone, ['type' => 'vertical', 'level' => 0, 'offset' => 544] + $zone];
        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings'])->assertSee('id="lighting"', false);
        foreach ([['type' => 'plinth'], ['type' => 'crown'], ['type' => 'top', 'profile' => 'ledInset'],
            ['profile' => 'ledInset'], ['offset' => 545], ['type' => 'spots', 'count' => 7]] as $change) {
            $invalid = $data;
            $invalid['settings']['lighting'][1] = $change + $data['settings']['lighting'][1];
            $this->patchJson($url, $invalid)->assertUnprocessable();
        }
        $data['settings']['sections'][0]['drawers'] = 1;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.lighting.0.target');
    }

    public function test_sliding_niche_reserves_each_wings_trim_before_validating_door_inserts(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], false);
        $data['settings']['mounting'] = ['clearance' => ['left' => 7, 'back' => 20], 'filler' => ['left' => 40]];
        $right = $data['settings'];
        $right['mounting'] = ['clearance' => ['top' => 10], 'filler' => ['top' => 90, 'bottom' => 40], 'joint' => 'vertical'];
        $right['sliding']['heights'] = [[null], [null], [1100, 1047, null]];
        $data['settings']['corner'] = ['leftGap' => 75, 'rightGap' => 90, 'right' => $right];
        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $data['settings']['corner']['right']['mounting']['filler']['top']++;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.corner.right.sliding.heights.2');
        $data['settings']['corner']['right']['mounting']['filler']['top']--;
        $data['settings']['mounting']['reveal'] = ['top' => 5];
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.mounting.reveal');
    }

    public function test_editor_and_order_links_reopen_the_saved_sliding_project(): void
    {
        $this->get(route('sliding.create'))->assertRedirect(route('login'));
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $data = $this->project() + ['order_id' => $order->id];
        $this->actingAs($user)->get(route('sliding.create', ['order' => $order->id]))
            ->assertOk()->assertViewHas('orderId', $order->id)->assertSee('Раздвижные двери')->assertDontSee('Петли слева')
            ->assertSee('id="project-start"', false);

        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');

        $this->get($url)->assertOk()->assertSee($data['title'])->assertViewHas('settings', $data['settings'])
            ->assertDontSee('id="project-start"', false);
        $this->get(route('orders.show', $order))->assertOk()->assertSee($url);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee($url)->assertSee('Шкаф-купе · Створок — 3');
        $data['settings']['sliding']['tracks'] = 3;
        $data['settings']['sliding']['reverse'] = true;
        $data['settings']['sliding']['heights'] = [[null], [null], [null, 350, null]];
        $data['order_id'] = null;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings', $data['settings']);
        $this->get(route('orders.show', $order))->assertOk()->assertDontSee($url);
        $this->assertDatabaseCount('wardrobe_projects', 1);
    }

    public function test_company_and_product_boundaries_prevent_cross_editing(): void
    {
        $user = User::factory()->create();
        $data = $this->project();
        $url = $this->actingAs($user)->postJson(route('sliding.store'), $data)->assertOk()->json('url');
        $id = $user->company->projects()->sole()->id;

        $this->get(route('wardrobes.edit', $id))->assertNotFound();
        $this->get(route('shelves.edit', $id))->assertNotFound();
        $this->postJson(route('wardrobes.store'), $data)->assertUnprocessable();
        $this->actingAs(User::factory()->create())->get($url)->assertNotFound();
        $this->patchJson($url, $data)->assertNotFound();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $this->postJson(route('sliding.store'), $data + ['order_id' => $order->id])->assertJsonValidationErrors('order_id');
        $this->assertDatabaseCount('wardrobe_projects', 1);
    }

    public function test_corner_uses_independent_systems_and_validates_the_second_wing(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $right = $data['settings'];
        $right['sliding']['leaves'] = [['mirror'], ['front']];
        $data['settings']['corner'] = ['leftGap' => 80, 'rightGap' => 90, 'right' => $right];

        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');

        $this->get(route('wardrobes.index'))->assertOk()->assertSee('Шкаф-купе · Створок — 5');
        $invalid = $data;
        $invalid['settings']['corner']['right']['sliding']['tracks'] = 3;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.corner.right.sliding.trackDepth');
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    #[TestWith(['sliding.leaves', [['mirror']]])]
    #[TestWith(['sliding.leaves.0.0', 'unknown'])]
    #[TestWith(['sliding.overlap', -1])]
    #[TestWith(['sliding.trackDepth', 50])]
    #[TestWith(['sliding.profile', 'unknown'])]
    #[TestWith(['sliding.heights', [[null], [null]]])]
    #[TestWith(['sections.0.innerDrawers', false])]
    #[TestWith(['sections.1.doorSplits', [600]])]
    #[TestWith(['kind', 'shelves'])]
    public function test_invalid_sliding_configuration_returns_422(string $key, mixed $value): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        data_set($data['settings'], $key, $value);

        $this->postJson(route('sliding.store'), $data)->assertJsonValidationErrors('settings.'.$key);

        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    public function test_tracks_reduce_depth_available_to_drawers(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['depth'] = 220;

        $this->postJson(route('sliding.store'), $data)->assertJsonValidationErrors('settings.sections.0');

        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    public function test_inserts_must_fit_inside_the_door_frame(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['sliding']['heights'] = [[null], [null], [null, 2200, null]];

        $this->postJson(route('sliding.store'), $data)->assertJsonValidationErrors('settings.sliding.heights.2');

        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    public function test_each_wing_can_have_its_own_built_in_panels_and_revert_to_a_full_cabinet(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $right = $data['settings'];
        $right['builtIn'] = ['left' => true, 'right' => false, 'top' => true, 'bottom' => false, 'back' => false];
        $right['sections'][0]['drawerBase'] = 0;
        $data['settings']['builtIn'] = ['left' => false, 'right' => true, 'top' => false, 'bottom' => true, 'back' => true];
        $data['settings']['corner'] = ['leftGap' => 80, 'rightGap' => 80, 'right' => $right];

        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');

        $this->get($url)->assertOk()->assertViewHas('settings', $data['settings']);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee('Встроенный шкаф-купе');
        $invalid = $data;
        $invalid['settings']['corner']['right']['builtIn']['bottom'] = true;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.corner.right.sections.0');
        $this->get($url)->assertViewHas('settings', $data['settings']);
        $this->patchJson($url, $this->project())->assertOk();
        $this->get($url)->assertViewHas('settings', $this->project()['settings']);
    }

    public function test_clearances_use_only_installed_panels_and_ignore_the_dormant_plinth(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['builtIn'] = ['left' => false, 'right' => true, 'top' => false, 'bottom' => false, 'back' => false];
        $data['settings']['sections'] = [
            ['shelves' => 2, 'shelfHeights' => [2399, 17], 'rail' => false, 'innerDrawers' => true, 'width' => 2058],
            ['shelves' => 0, 'rail' => false, 'innerDrawers' => true],
        ];
        $data['settings']['plinth'] = 110;
        $data['settings']['sliding']['heights'] = [[null], [null], [null, 2280, null]];

        $url = $this->postJson(route('sliding.store'), $data)->assertOk()->json('url');

        $invalid = $data;
        $invalid['settings']['builtIn']['left'] = true;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.sections');
        $invalid = $data;
        $invalid['settings']['builtIn']['top'] = true;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.sections.0.shelfHeights.0');
        $invalid = $data;
        $invalid['settings']['builtIn']['bottom'] = true;
        $this->patchJson($url, $invalid)->assertJsonValidationErrors('settings.sections.0.shelfHeights.1');
        $this->get($url)->assertViewHas('settings', $data['settings']);
    }

    public function test_block_on_the_floor_needs_a_local_bottom_panel(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['builtIn'] = array_fill_keys(['left', 'right', 'top', 'bottom', 'back'], false);
        $data['settings']['sections'][0]['shelves'] = 1;
        $data['settings']['sections'][0]['shelfHeights'] = [400];

        $this->postJson(route('sliding.store'), $data)->assertJsonValidationErrors('settings.sections.0.shelfHeights.0');

        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    #[TestWith([['left' => true]])]
    #[TestWith([['left' => true, 'right' => false, 'top' => true, 'bottom' => false, 'back' => true, 'other' => true]])]
    public function test_invalid_panel_sets_return_422(array $panels): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['builtIn'] = $panels;

        $this->postJson(route('sliding.store'), $data)->assertJsonValidationErrors('settings.builtIn');

        $this->assertDatabaseCount('wardrobe_projects', 0);
    }
}
