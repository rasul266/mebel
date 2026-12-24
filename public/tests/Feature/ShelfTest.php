<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShelfTest extends TestCase
{
    use RefreshDatabase;

    private function bookcase(): array
    {
        $data = $this->project();
        $shelf = array_replace($data['settings']['parts'][0], [
            'x' => 18, 'y' => 0, 'width' => 764, 'depth' => 320, 'mount' => 'screw', 'quantity' => 4,
        ]);
        $side = array_replace($shelf, ['type' => 'side', 'x' => 0, 'width' => 18, 'height' => 900]);
        $data['settings']['parts'] = [
            $side, array_replace($side, ['x' => 782]), $shelf,
            array_replace($shelf, ['y' => 582]), array_replace($shelf, ['y' => 882]),
        ];
        $module = [
            'refs' => [0, 1, 2, 3], 'kind' => 'pair', 'back' => 'none', 'inside' => 1,
            'body' => 'oak', 'hinge' => 'soft', 'gap' => 2, 'thickness' => 18, 'spacing' => 32,
            'fronts' => [
                ['board' => 'sage', 'finish' => 'glass', 'handle' => 'push', 'pitch' => 0],
                ['board' => 'walnut', 'finish' => 'slats', 'handle' => 'brass', 'pitch' => 0],
            ],
        ];
        $data['settings']['modules'] = [$module, array_replace($module, [
            'refs' => [0, 1, 3, 4], 'kind' => 'open', 'back' => 'white', 'inside' => 0, 'fronts' => [],
        ])];

        return $data;
    }

    private function cornerProject(): array
    {
        $data = $this->bookcase();
        $left = $data['settings'];
        unset($left['markup']);
        $left['recipe'] = [
            'layout' => 'bookcase', 'base' => 564, 'width' => 800, 'height' => 900, 'depth' => 320,
            'columns' => 1, 'rows' => 1, 'board' => 'oak', 'thickness' => 18, 'arm' => 260, 'back' => false,
        ];
        $left['modules'][0]['fronts'][0]['board'] = 'white';
        $data['settings']['corner'] = [
            'joint' => 'clear', 'gap' => 60, 'leftLift' => 350, 'rightLift' => 0, 'walls' => true, 'left' => $left,
        ];

        return $data;
    }

    public function test_three_walls_keep_independent_lighting_support_and_full_height(): void
    {
        $data = $this->cornerProject();
        $light = ['tone' => 'ledWarm', 'offset' => 30, 'trim' => 20, 'profile' => 'ledInset', 'cable' => 'end'];
        $base = ['kind' => 'plinth', 'height' => 110, 'inset' => 35, 'margin' => 20, 'size' => 40, 'pairs' => 2, 'board' => 'graphite', 'notchH' => 130, 'notchD' => 20];
        $data['settings']['support'] = $base;
        $data['settings']['modules'][0]['light'] = $light;
        $corner = &$data['settings']['corner'];
        $corner['joint'] = 'right';
        $corner['end'] = $corner['left'];
        $corner['endLift'] = 450;
        $corner['end']['support'] = array_replace($base, ['kind' => 'footMetal']);
        $corner['end']['parts'][0]['light'] = $light;
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.height', 1460)->assertViewHas('settings.width', 800)
            ->assertViewHas('settings.depth', 1180)->assertViewHas('settings.corner', $corner)
            ->assertViewHas('settings.modules.0.light', $light)->assertViewHas('settings.support', $base);
        $this->get(route('wardrobes.index'))->assertSee('П-образные полки · Деталей — 15');
        $corner['end']['parts'][0]['light']['tone'] = 'wrong';
        $corner['left']['support'] = array_replace($base, ['pairs' => 1]);
        $this->patchJson($url, $data)->assertJsonValidationErrors(['settings.corner.end.parts.0.light.tone', 'settings.corner.left.support.pairs']);
        unset($data['settings']['corner']);
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertViewHas('settings.height', 1010);
        $data['settings']['support']['inset'] = 310;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.parts');
    }

    public function test_hexagonal_cells_and_inclined_panels_use_actual_outlines(): void
    {
        $data = $this->project();
        $part = array_replace($data['settings']['parts'][0], ['type' => 'hex', 'x' => 0, 'y' => 0, 'z' => 0, 'width' => 480, 'height' => 416, 'gauge' => 18]);
        $data['settings']['parts'] = [$part, array_replace($part, ['x' => 376, 'y' => 216])];
        $data['settings']['recipe'] = ['layout' => 'honey', 'width' => 480, 'height' => 416, 'depth' => 230, 'space' => 16,
            'rows' => 1, 'columns' => 2, 'arm' => 260, 'board' => 'oak', 'thickness' => 18, 'back' => false];
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertViewHas('settings.recipe', $data['settings']['recipe']);
        $data['settings']['parts'][1]['x'] = 300;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.parts');
        unset($data['settings']['recipe']);
        $data['settings']['parts'] = [array_replace($part, ['type' => 'slope', 'rise' => 360, 'height' => 383, 'descending' => false]),
            ['type' => 'side', 'x' => 400, 'y' => 0, 'z' => 0, 'width' => 18, 'height' => 300, 'depth' => 230, 'board' => 'oak', 'mount' => 'screw', 'quantity' => 4, 'edge' => 'front']];
        $this->patchJson($url, $data)->assertOk();
        $data['settings']['parts'][0]['descending'] = true;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.parts');
        unset($data['settings']['parts'][0]['rise']);
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.parts.0.rise');
    }

    public function test_corner_sides_keep_independent_openings_recipes_and_room_dimensions(): void
    {
        $data = $this->cornerProject();
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.corner', $data['settings']['corner'])
            ->assertViewHas('settings.width', 1180)->assertViewHas('settings.depth', 1180)->assertViewHas('settings.height', 1250);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee('Угловые полки · Деталей — 10')->assertSee('Заполнено проёмов — 4');

        $data['settings']['corner']['joint'] = 'right';
        $data['settings']['corner']['walls'] = false;
        $data['settings']['corner']['left']['modules'][0]['inside'] = 3;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings.width', 800)->assertViewHas('settings.depth', 1180)
            ->assertViewHas('settings.modules', $data['settings']['modules'])->assertViewHas('settings.corner', $data['settings']['corner']);
    }

    public function test_corner_rejects_bad_parts_references_and_invalid_join_settings(): void
    {
        $this->actingAs(User::factory()->create());
        foreach ([
            'gap' => -5, 'joint' => 'unknown', 'leftLift' => 0.5, 'walls' => 'no',
            'left.parts.0.width' => 20, 'left.parts.1.x' => 0, 'left.modules.0.refs.2' => 98,
            'left.modules.0.fronts.0.board' => 'bad', 'left.recipe.layout' => 'corner',
        ] as $key => $value) {
            $data = $this->cornerProject();
            data_set($data, 'settings.corner.'.$key, $value);
            $this->postJson(route('shelves.store'), $data)->assertUnprocessable();
        }
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    public function test_each_opening_keeps_its_own_fronts_and_interior_when_edited(): void
    {
        $data = $this->bookcase();
        $data['settings']['recipe'] = [
            'layout' => 'bookcase', 'base' => 564, 'width' => 800, 'height' => 900, 'depth' => 320,
            'columns' => 1, 'rows' => 1, 'board' => 'oak', 'thickness' => 18, 'arm' => 260, 'back' => false,
        ];
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.recipe.base', 564)
            ->assertViewHas('settings.modules', $data['settings']['modules']);

        $data['settings']['modules'][0] = array_replace($data['settings']['modules'][0], [
            'kind' => 'drawers', 'inside' => 0, 'fronts' => [
                ['board' => 'sage', 'finish' => 'milled', 'handle' => 'push', 'pitch' => 180],
                ['board' => 'oak', 'finish' => 'plain', 'handle' => 'black', 'pitch' => 0],
            ],
        ]);
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $data['settings']['modules']);
    }

    public function test_common_front_can_be_changed_and_removed_without_losing_shelves_or_backs(): void
    {
        $data = $this->bookcase();
        $modules = &$data['settings']['modules'];
        $door = $modules[0];
        $door['inside'] = 0;
        $door['extraRefs'] = [$modules[1]['refs']];
        $modules[0]['kind'] = 'open';
        $modules[0]['fronts'] = [];
        $modules[] = $door;
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $modules);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee('Заполнено проёмов — 2');

        $modules[2]['kind'] = 'right';
        array_pop($modules[2]['fronts']);
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $modules);

        array_pop($modules);
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $modules)
            ->assertViewHas('settings.parts', $data['settings']['parts']);
    }

    public function test_internal_drawers_leave_other_shelves_and_shared_doors_intact_on_reopening(): void
    {
        $data = $this->bookcase();
        [$door, $upper] = $data['settings']['modules'];
        $bottom = array_replace($door, ['kind' => 'open', 'fronts' => []]);
        $door['inside'] = 0;
        $door['extraRefs'] = [$upper['refs']];
        $upper['kind'] = 'drawers';
        $upper['fronts'] = [
            ['board' => 'oak', 'finish' => 'plain', 'handle' => 'push', 'pitch' => 130],
            ['board' => 'white', 'finish' => 'plain', 'handle' => 'push', 'pitch' => 0],
        ];
        foreach ($data['settings']['parts'] as $i => $part) {
            $data['settings']['parts'][$i]['depth'] = 195;
        }
        $data['settings']['modules'] = [$bottom, $door, $upper];
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $data['settings']['modules']);
        $data['settings']['modules'] = [$upper, $door, $bottom];
        $this->patchJson($url, $data)->assertOk();
        $invalid = $data;
        $invalid['settings']['modules'][0]['fronts'][1]['handle'] = 'brass';
        $this->patchJson($url, $invalid)->assertUnprocessable()->assertJsonValidationErrors('settings.modules');
        $invalid = $data;
        $invalid['settings']['modules'][] = $upper;
        $this->patchJson($url, $invalid)->assertUnprocessable()->assertJsonValidationErrors('settings.modules');
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $data['settings']['modules']);
        $data['settings']['modules'] = [$door, $bottom];
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings.modules', $data['settings']['modules']);
    }

    public function test_a_common_front_cannot_skip_or_repeat_an_opening_or_hide_another_front(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->bookcase();
        $data['settings']['parts'][] = array_replace($data['settings']['parts'][2], ['y' => 270]);
        $door = $data['settings']['modules'][0];
        $door['inside'] = 0;
        $door['refs'] = [0, 1, 2, 5];
        $door['extraRefs'] = [[0, 1, 5, 3]];
        $data['settings']['modules'] = [$door];
        $url = $this->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        foreach ([
            ['extraRefs' => [[0, 1, 3, 4]]], ['extraRefs' => [$door['refs']]],
            ['extraRefs' => [[0, 1, 5]]], ['extraRefs' => [[0, 1, 5, 99]]],
            ['kind' => 'drawers'], ['inside' => 1], ['back' => 'white'],
        ] as $invalid) {
            $data['settings']['modules'] = [array_replace($door, $invalid)];
            $this->patchJson($url, $data)->assertUnprocessable();
        }
        $individual = $door;
        unset($individual['extraRefs']);
        $data['settings']['modules'] = [$door, $individual];
        $this->patchJson($url, $data)->assertUnprocessable();
        $this->get($url)->assertOk()->assertViewHas('settings.modules', [$door]);
    }

    public function test_invalid_boundaries_incompatible_fronts_and_unknown_materials_are_rejected(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->bookcase();
        $pair = $data['settings']['modules'][0];
        $front = $pair['fronts'][1];
        $drawers = ['kind' => 'drawers', 'inside' => 0, 'fronts' => [$front, $front]];
        foreach ([
            ['refs' => [0, 1, 2, 4]], ['refs' => [0, 1, 2, 99]], ['refs' => [0, 1, 3, 4]],
            ['refs' => [0, 1, 2]], ['refs' => [2, 1, 0, 3]], ['fronts' => [$front]],
            ['fronts' => [$front, array_replace($front, ['board' => 'unknown'])]],
            ['fronts' => [$front, $front + ['price' => 1]]],
            ['kind' => 'decor', 'fronts' => [$front]],
            ['kind' => 'drawers', 'inside' => 0], ['inside' => 1] + $drawers,
            ['fronts' => array_fill(0, 8, $front)] + $drawers,
            ['fronts' => [$front, array_replace($front, ['pitch' => 510])]] + $drawers,
        ] as $invalid) {
            $data['settings']['modules'][0] = array_replace($pair, $invalid);
            $this->postJson(route('shelves.store'), $data)->assertUnprocessable();
        }
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    private function shapedProject(): array
    {
        $data = $this->project();
        $data['settings']['parts'] = [$data['settings']['parts'][0]];
        $data['settings']['parts'][0]['contour'] = [
            ['x' => 0, 'z' => 0, 'r' => 0],
            ['x' => 850, 'z' => 0, 'r' => 12.5],
            ['x' => 850, 'z' => 100, 'r' => 32],
            ['x' => 260, 'z' => 100, 'r' => 55],
            ['x' => 260, 'z' => 250, 'r' => 0],
            ['x' => 0, 'z' => 250, 'r' => 20],
        ];

        return $data;
    }

    public function test_custom_outline_and_independent_radii_survive_saving_and_editing(): void
    {
        $data = $this->shapedProject();
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.parts', $data['settings']['parts']);

        $data['settings']['parts'][0]['contour'][3]['r'] = 85;
        $this->patchJson($url, $data)->assertOk();
        $this->get($url)->assertOk()->assertViewHas('settings.parts', $data['settings']['parts']);
    }

    public function test_a_circle_with_touching_corner_arcs_can_be_reopened(): void
    {
        $data = $this->shapedProject();
        $data['settings']['parts'][0]['width'] = 501;
        $data['settings']['parts'][0]['depth'] = 501;
        $data['settings']['parts'][0]['contour'] = [
            ['x' => 0, 'z' => 0, 'r' => 250.5],
            ['x' => 501, 'z' => 0, 'r' => 250.5],
            ['x' => 501, 'z' => 501, 'r' => 250.5],
            ['x' => 0, 'z' => 501, 'r' => 250.5],
        ];

        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');

        $this->get($url)->assertOk()->assertViewHas('settings.parts', $data['settings']['parts']);
    }

    public function test_stand_in_notch_is_allowed_until_it_intersects_the_inside_fillet(): void
    {
        $data = $this->shapedProject();
        $data['settings']['parts'][] = [
            'type' => 'side', 'x' => 380, 'y' => 0, 'z' => 100, 'width' => 18, 'height' => 500, 'depth' => 150,
            'board' => 'oak', 'mount' => 'screw', 'quantity' => 4, 'edge' => 'front',
        ];
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');

        $data['settings']['parts'][1]['x'] = 280;
        $this->patchJson($url, $data)->assertUnprocessable()->assertJsonValidationErrors(['settings.parts' => 'Детали №1 и №2 пересекаются.']);
        $this->get($url)->assertOk()->assertViewHas('settings.parts.1.x', 380);
    }

    public function test_invalid_contours_are_not_saved(): void
    {
        $this->actingAs(User::factory()->create());
        $contour = $this->shapedProject()['settings']['parts'][0]['contour'];
        foreach ([
            array_slice($contour, 0, 2),
            [$contour[0], $contour[2], $contour[1], $contour[3]],
            array_replace($contour, [1 => $contour[0]]),
            array_replace($contour, [1 => ['x' => 851, 'z' => 0, 'r' => 0]]),
            array_replace($contour, [1 => ['x' => 850, 'z' => 0, 'r' => -1]]),
            array_replace($contour, [1 => ['x' => 850, 'z' => 0, 'r' => 69]]),
            array_replace($contour, [1 => ['x' => 850, 'z' => 0, 'r' => 1, 'extra' => true]]),
        ] as $invalid) {
            $data = $this->shapedProject();
            $data['settings']['parts'][0]['contour'] = $invalid;
            $this->postJson(route('shelves.store'), $data)->assertUnprocessable()->assertJsonValidationErrors('settings.parts.0.contour');
        }
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }

    private function project(): array
    {
        $base = [
            'type' => 'shelf', 'width' => 850, 'height' => 18, 'depth' => 250,
            'x' => 20, 'y' => 100, 'z' => 0, 'board' => 'oak',
            'edge' => 'three', 'mount' => 'bracket', 'quantity' => 2,
        ];

        return [
            'title' => 'Полки <угол>',
            'settings' => ['markup' => 32, 'parts' => [
                $base,
                array_replace($base, ['z' => 250, 'depth' => 500, 'width' => 250, 'board' => 'sage']),
            ]],
        ];
    }

    public function test_create_update_and_link_shelves_with_calculated_dimensions(): void
    {
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $data = $this->project() + ['order_id' => $order->id, 'company_id' => 999];

        $this->actingAs($user)->get(route('shelves.create', ['order' => $order->id]))
            ->assertOk()->assertSee('Полки')->assertViewHas('orderId', $order->id)
            ->assertSee('id="project-start"', false);
        $url = $this->postJson(route('shelves.store'), $data)->assertOk()->json('url');

        $this->assertDatabaseHas('wardrobe_projects', ['company_id' => $user->company_id, 'order_id' => $order->id]);
        $this->get($url)->assertOk()->assertSee($data['title'])->assertDontSee('<угол>', false)
            ->assertDontSee('id="project-start"', false)
            ->assertViewHas('settings', $data['settings'] + ['kind' => 'shelves', 'width' => 850, 'height' => 18, 'depth' => 750]);
        $this->get(route('orders.show', $order))->assertOk()->assertSee($url)->assertSee($data['title']);
        $this->get(route('wardrobes.index'))->assertOk()->assertSee($url)->assertSee('850 × 18 × 750 мм')->assertSee('Деталей — 2');

        $data['order_id'] = null;
        $data['settings']['parts'][1]['y'] = 560;
        $this->patchJson($url, $data)->assertOk()->assertJsonPath('url', $url);
        $this->get($url)->assertOk()->assertViewHas('settings', $data['settings'] + ['kind' => 'shelves', 'width' => 850, 'height' => 478, 'depth' => 750]);
        $this->get(route('orders.show', $order))->assertOk()->assertDontSee($data['title']);
        $this->assertDatabaseCount('wardrobe_projects', 1);
    }

    public function test_stair_sections_survive_reopening_and_validate_clearances_on_each_wall(): void
    {
        $data = $this->cornerProject();
        $recipe = [
            'layout' => 'stairs', 'low' => 900, 'width' => 800, 'height' => 900, 'depth' => 320,
            'columns' => 1, 'rows' => 2, 'board' => 'oak', 'thickness' => 18, 'arm' => 260, 'back' => false,
            'stairSections' => [['width' => 764, 'height' => 900, 'gaps' => [564, 282]]],
        ];
        $data['settings']['corner']['left']['recipe'] = $recipe;
        $data['settings']['recipe'] = $recipe;
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');
        $this->get($url)->assertOk()->assertViewHas('settings.recipe', $recipe)
            ->assertViewHas('settings.corner.left.recipe', $recipe)->assertViewHas('settings.modules', $data['settings']['modules']);
        $data['settings']['recipe']['stairSections'][0]['width']++;
        $data['settings']['corner']['left']['recipe']['stairSections'][0]['gaps'][0]++;
        $this->patchJson($url, $data)->assertJsonValidationErrors(['settings.recipe.stairSections', 'settings.corner.left.recipe.stairSections.0.gaps']);
        $data['settings']['recipe']['stairSections'][0]['gaps'] = [0];
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.recipe.stairSections.0.gaps.0');
    }

    public function test_layout_parameters_survive_reopening_a_template(): void
    {
        $data = $this->project();
        $data['settings']['recipe'] = [
            'layout' => 'corner', 'width' => 850, 'height' => 18, 'depth' => 750, 'arm' => 250,
            'rows' => 1, 'columns' => 1, 'thickness' => 18, 'back' => false, 'board' => 'oak',
        ];
        $url = $this->actingAs(User::factory()->create())->postJson(route('shelves.store'), $data)->assertOk()->json('url');

        $this->get($url)->assertOk()->assertViewHas('settings.recipe', $data['settings']['recipe']);
        $data['settings']['recipe']['rows'] = 999;
        $this->patchJson($url, $data)->assertJsonValidationErrors('settings.recipe.rows');
        $this->get($url)->assertOk()->assertViewHas('settings.recipe.rows', 1);
    }

    public function test_private_projects_cannot_be_accessed_or_linked_by_other_companies(): void
    {
        $this->get(route('shelves.create'))->assertRedirect(route('login'));
        $this->postJson(route('shelves.store'), $this->project())->assertUnauthorized();
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $url = $this->actingAs($user)->postJson(route('shelves.store'), $this->project())->assertOk()->json('url');

        $this->actingAs(User::factory()->create())->get($url)->assertNotFound();
        $this->patchJson($url, $this->project())->assertNotFound();
        $this->get(route('wardrobes.index'))->assertOk()->assertDontSee($this->project()['title']);
        $this->get(route('shelves.create', ['order' => $order->id]))->assertNotFound();
        $this->postJson(route('shelves.store'), $this->project() + ['order_id' => $order->id])->assertJsonValidationErrors('order_id');
        $this->assertDatabaseCount('wardrobe_projects', 1);
    }

    public function test_editors_do_not_open_or_overwrite_each_others_projects(): void
    {
        $user = User::factory()->create();
        $wardrobe = [
            'title' => 'Шкаф', 'settings' => [
                'width' => 600, 'height' => 2100, 'depth' => 550, 'thickness' => 16, 'markup' => 40,
                'sections' => [['shelves' => 2, 'rail' => false]], 'body' => 'oak', 'front' => 'white',
                'handle' => 'black', 'hinge' => 'soft',
            ],
        ];
        $this->actingAs($user)->postJson(route('wardrobes.store'), $wardrobe)->assertOk();
        $this->postJson(route('shelves.store'), $this->project())->assertOk();
        $wrongShelf = route('shelves.edit', $user->company->wardrobes()->sole()->id);
        $wrongWardrobe = route('wardrobes.edit', $user->company->shelves()->sole()->id);

        $this->get($wrongShelf)->assertNotFound();
        $this->get($wrongWardrobe)->assertNotFound();
        $this->patchJson($wrongWardrobe, $wardrobe)->assertNotFound();
        $this->patchJson($wrongShelf, $this->project())->assertNotFound();
        $this->get(route('wardrobes.index'))->assertOk()->assertSee($wardrobe['title'])->assertSee($this->project()['title']);
    }

    public function test_invalid_parameters_and_overlapping_parts_return_422(): void
    {
        $this->actingAs(User::factory()->create());
        $data = $this->project();
        $data['settings']['parts'][1]['z'] = 249;
        $this->postJson(route('shelves.store'), $data)->assertUnprocessable()
            ->assertJsonValidationErrors(['settings.parts' => 'Детали №1 и №2 пересекаются.']);

        $data = $this->project();
        $data['settings']['parts'][0]['height'] = 17;
        $data['settings']['parts'][1]['mount'] = 'none';
        $this->postJson(route('shelves.store'), $data)->assertJsonValidationErrors(['settings.parts.0.height', 'settings.parts.1.quantity']);

        $data['settings']['parts'][0] = array_replace($data['settings']['parts'][0], [
            'type' => 'door', 'board' => 'unknown', 'x' => -5, 'width' => 0, 'quantity' => 1.5, 'edge' => 'invalid',
        ]);
        $data['settings']['kind'] = 'other';
        $data['settings']['markup'] = 301;
        $this->postJson(route('shelves.store'), $data)->assertJsonValidationErrors([
            'settings', 'settings.markup', 'settings.parts.0.board', 'settings.parts.0.type', 'settings.parts.0.x',
            'settings.parts.0.width', 'settings.parts.0.quantity', 'settings.parts.0.edge',
        ]);
        $this->assertDatabaseCount('wardrobe_projects', 0);
    }
}
