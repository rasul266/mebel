<?php

namespace App\Http\Controllers;

use App\Http\Requests\WardrobeRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class WardrobeController extends Controller
{
    public function index(Request $request): View
    {
        $projects = $request->user()->company->wardrobes()
            ->latest('updated_at')->orderByDesc('id')->paginate(18);

        return view('wardrobes.index', compact('projects'));
    }

    public function catalog(): View
    {
        return view('wardrobes.catalog');
    }

    public function editor(Request $request, ?int $project = null): View
    {
        $company = $request->user()->company;
        $record = $project !== null ? $company->wardrobes()->find($project) : null;
        abort_if($project !== null && ! $record, 404);
        $orderId = $record?->order_id;
        if (! $record && $request->filled('order')) {
            $orderId = $company->orders()->findOrFail($request->integer('order'))->id;
        }

        return view('wardrobes.editor', [
            'orders' => $company->orders()->latest()->get(['id', 'title']),
            'orderId' => $orderId,
            'record' => $record,
            'settings' => $record ? json_decode($record->settings, true, flags: JSON_THROW_ON_ERROR) : null,
        ]);
    }

    public function save(WardrobeRequest $request, ?int $project = null): JsonResponse
    {
        $company = $request->user()->company;
        $attributes = [
            'title' => $request->validated('title'),
            'order_id' => $request->validated('order_id'),
            'settings' => json_encode($request->validated('settings'), JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ];

        if ($project !== null) {
            abort_unless($company->wardrobes()->where('id', $project)->exists(), 404);
            $company->wardrobes()->where('id', $project)->update($attributes);
        } else {
            $project = $company->wardrobes()->insertGetId($attributes + [
                'company_id' => $company->id, 'created_at' => now(),
            ]);
        }

        return response()->json(['url' => route('wardrobes.edit', $project)]);
    }
}
