<?php

namespace Tests\Feature;

use App\Enums\OrderStage;
use App\Models\Company;
use App\Models\Order;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Tests\TestCase;

class WorkspaceTest extends TestCase
{
    use RefreshDatabase;

    public function test_phone_login_and_logout(): void
    {
        $user = User::factory()->create(['phone' => '+79001234567']);
        $this->get('/orders')->assertRedirect('/login');
        $this->post('/login', ['phone' => '8 (900) 123-45-67', 'password' => 'Test-password-123'])->assertRedirect('/orders');
        $this->assertAuthenticatedAs($user);
        $this->get('/orders')->assertOk()->assertSee($user->company->name);
        $this->post('/logout')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_bad_password_and_unknown_number_return_same_error(): void
    {
        User::factory()->create(['phone' => '+79001234567']);
        foreach (['+79001234567', '+79009999999'] as $phone) {
            $this->post('/login', ['phone' => $phone, 'password' => 'wrong'])
                ->assertSessionHasErrors(['phone' => 'Телефон или пароль указаны неверно.']);
            $this->assertGuest();
        }
    }

    public function test_phone_attempt_limit_uses_normalized_number(): void
    {
        User::factory()->create(['phone' => '+79001234567']);
        for ($i = 0; $i < 5; $i++) {
            $this->post('/login', ['phone' => '8 (900) 123-45-67', 'password' => 'wrong']);
        }
        $this->post('/login', ['phone' => '+79001234567', 'password' => 'Test-password-123'])
            ->assertSessionHasErrors('phone');
        $this->assertGuest();
        $this->travel(61)->seconds();
        $this->post('/login', ['phone' => '+79001234567', 'password' => 'Test-password-123'])->assertRedirect('/orders');
        $this->assertAuthenticated();
    }

    public function test_orders_only_come_from_current_company(): void
    {
        $user = User::factory()->create();
        $own = Order::factory()->create(['company_id' => $user->company_id, 'title' => 'Собственный заказ']);
        $foreign = Order::factory()->create(['title' => 'Чужой секретный заказ']);
        $this->actingAs($user)->get('/orders')->assertOk()->assertSee($own->title)->assertDontSee($foreign->title);
        $this->get('/orders/'.$foreign->id)->assertNotFound();
        $this->patch('/orders/'.$foreign->id, $this->orderData())->assertNotFound();
        $this->post('/orders/'.$foreign->id.'/share')->assertNotFound();
        $this->delete('/orders/'.$foreign->id.'/share')->assertNotFound();
        $this->assertSame('Чужой секретный заказ', $foreign->fresh()->title);
        $this->assertNull($foreign->fresh()->portal_token_hash);
    }

    public function test_company_and_token_cannot_be_overridden_by_form_input(): void
    {
        $user = User::factory()->create();
        $foreign = Company::factory()->create();
        $data = $this->orderData() + ['company_id' => $foreign->id, 'portal_token_hash' => str_repeat('a', 64)];
        $this->actingAs($user)->post('/orders', $data)->assertRedirect();
        $order = Order::firstOrFail();
        $this->assertSame($user->company_id, $order->company_id);
        $this->assertNull($order->portal_token_hash);
        $this->patch('/orders/'.$order->id, $data)->assertRedirect();
        $this->assertSame($user->company_id, $order->fresh()->company_id);
        $this->assertNull($order->fresh()->portal_token_hash);
    }

    public function test_order_update_is_visible_on_client_page(): void
    {
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $this->actingAs($user)->post('/orders/'.$order->id.'/share')->assertRedirect();
        $url = session('portal_url');
        $this->patch('/orders/'.$order->id, $this->orderData())->assertRedirect();
        $this->post('/logout');
        $this->get($url)->assertOk()->assertSee('Изготовление мебели')->assertSee('Собираем корпуса')
            ->assertDontSee('Имя клиента скрыто')
            ->assertHeader('Referrer-Policy', 'no-referrer')
            ->assertHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    public function test_rotating_and_revoking_links_invalidates_previous_token(): void
    {
        $user = User::factory()->create();
        $order = Order::factory()->create(['company_id' => $user->company_id]);
        $this->actingAs($user)->post('/orders/'.$order->id.'/share');
        $first = session('portal_url');
        $this->post('/orders/'.$order->id.'/share');
        $second = session('portal_url');
        $this->assertNotSame($first, $second);
        $this->get($first)->assertNotFound();
        $this->get($second)->assertOk();
        $this->delete('/orders/'.$order->id.'/share')->assertRedirect();
        $this->get($second)->assertNotFound();
        $this->assertNull($order->fresh()->portal_token_hash);
    }

    public function test_public_page_is_private_unindexed_and_escapes_text(): void
    {
        $token = Str::random(64);
        $order = Order::factory()->create([
            'portal_token_hash' => hash('sha256', $token),
            'public_note' => '<script>alert(1)</script>',
            'client_name' => 'PrivateCustomerName',
        ]);
        $response = $this->get('/track/'.$token)->assertOk()
            ->assertDontSee('<script>alert(1)</script>', false)
            ->assertSee('&lt;script&gt;alert(1)&lt;/script&gt;', false)
            ->assertDontSee('PrivateCustomerName');
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $this->assertNotSame($token, $order->portal_token_hash);
        $this->get('/track/'.Str::random(64))->assertNotFound();
        $this->get('/track/'.$order->id)->assertNotFound();
    }

    public function test_invalid_stage_and_date_are_rejected(): void
    {
        $user = User::factory()->create();
        $this->actingAs($user)->post('/orders', array_merge($this->orderData(), [
            'stage' => 'unknown', 'planned_ready_at' => 'not-a-date',
        ]))->assertSessionHasErrors(['stage', 'planned_ready_at']);
        $this->assertDatabaseCount('orders', 0);
    }

    public function test_international_phone_and_russian_format_are_normalized(): void
    {
        $this->assertSame('+79001234567', Phone::normalize('8 (900) 123-45-67'));
        $this->assertSame('+79001234567', Phone::normalize('+7 900 123 45 67'));
        $this->assertSame('+375291234567', Phone::normalize('+375 (29) 123-45-67'));
        $this->expectException(InvalidArgumentException::class);
        Phone::normalize('text+79001234567');
    }

    private function orderData(): array
    {
        return [
            'title' => 'Кухня с островом',
            'client_name' => 'Имя клиента скрыто',
            'stage' => OrderStage::Production->value,
            'planned_ready_at' => '2027-01-20',
            'public_note' => 'Собираем корпуса',
        ];
    }
}
