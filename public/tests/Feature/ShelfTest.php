<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ShelfTest extends TestCase
{
    use RefreshDatabase;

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
            ->assertOk()->assertSee('Полки')->assertViewHas('orderId', $order->id);
        $url = $this->postJson(route('shelves.store'), $data)->assertOk()->json('url');

        $this->assertDatabaseHas('wardrobe_projects', ['company_id' => $user->company_id, 'order_id' => $order->id]);
        $this->get($url)->assertOk()->assertSee($data['title'])->assertDontSee('<угол>', false)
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
