<?php

namespace App\Http\Controllers;

use App\Enums\OrderStage;
use App\Models\Order;
use Illuminate\Http\Response;

class PortalController extends Controller
{
    public function show(string $token): Response
    {
        $order = Order::query()->with('company')
            ->where('portal_token_hash', hash('sha256', $token))->firstOrFail();

        return response()->view('portal.show', [
            'order' => $order,
            'stages' => OrderStage::cases(),
        ])->withHeaders([
            'Cache-Control' => 'private, no-store',
            'X-Robots-Tag' => 'noindex, nofollow',
            'Referrer-Policy' => 'no-referrer',
        ]);
    }
}
