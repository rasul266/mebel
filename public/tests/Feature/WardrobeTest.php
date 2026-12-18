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

    public function test_create_edit_and_link_a_wardrobe_to_an_order(): void
    {
        $this->get(route('wardrobes.create'))->assertRedirect(route('login'));
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $this->actingAs($user)->get(route('orders.index'))->assertOk()->assertSee('Распашной шкаф');
        $this->get(route('wardrobes.create', ['order' => $order->id]))->assertOk()->assertSee($order->title);
        $this->get(route('wardrobes.catalog'))->assertOk()->assertSee('Дуб натуральный');
        $data = $this->project() + ['order_id' => $order->id, 'company_id' => 999];
        $url = $this->postJson(route('wardrobes.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertSee($data['title'])->assertViewHas('settings', $data['settings']);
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
