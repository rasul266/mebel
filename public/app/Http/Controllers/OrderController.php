<?php

namespace App\Http\Controllers;

use App\Enums\OrderStage;
use App\Http\Requests\OrderRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\View\View;

class OrderController extends Controller
{
    public function index(Request $request): View
    {
        return view('orders.index', [
            'orders' => $request->user()->company->orders()->latest()->paginate(15),
            'stages' => OrderStage::cases(),
        ]);
    }

    public function store(OrderRequest $request): RedirectResponse
    {
        $order = $request->user()->company->orders()->create($request->validated());

        return redirect()->route('orders.show', $order)->with('status', 'Заказ создан.');
    }

    public function show(Request $request, int $order): View
    {
        return view('orders.show', [
            'order' => $request->user()->company->orders()->findOrFail($order),
            'projects' => $request->user()->company->projects()->where('order_id', $order)->latest('updated_at')->get(['id', 'title', 'settings->kind as kind']),
            'stages' => OrderStage::cases(),
        ]);
    }

    public function update(OrderRequest $request, int $order): RedirectResponse
    {
        $record = $request->user()->company->orders()->findOrFail($order);
        $record->update($request->validated());

        return redirect()->route('orders.show', $record)->with('status', 'Изменения сохранены.');
    }

    public function share(Request $request, int $order): RedirectResponse
    {
        $record = $request->user()->company->orders()->findOrFail($order);
        $token = Str::random(64);
        $record->forceFill(['portal_token_hash' => hash('sha256', $token)])->save();

        return redirect()->route('orders.show', $record)
            ->with('portal_url', route('portal.show', $token))
            ->with('status', 'Ссылка создана. Предыдущая ссылка больше не работает.');
    }

    public function unshare(Request $request, int $order): RedirectResponse
    {
        $record = $request->user()->company->orders()->findOrFail($order);
        $record->forceFill(['portal_token_hash' => null])->save();

        return redirect()->route('orders.show', $record)->with('status', 'Доступ по ссылке отключён.');
    }
}
