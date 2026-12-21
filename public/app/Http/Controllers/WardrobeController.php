<?php

namespace App\Http\Controllers;

use App\Http\Requests\ShelfRequest;
use App\Http\Requests\WardrobeRequest;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\View\View;

class WardrobeController extends Controller
{
    public function index(Request $request): View
    {
        $projects = $request->user()->company->projects()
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
        $shelves = $request->routeIs('shelves.*');
        $projects = $shelves ? $company->shelves() : $company->wardrobes();
        $record = $project !== null ? $projects->find($project) : null;
        abort_if($project !== null && ! $record, 404);
        $orderId = $record?->order_id;
        if (! $record && $request->filled('order')) {
            $orderId = $company->orders()->findOrFail($request->integer('order'))->id;
        }

        return view($shelves ? 'shelves.editor' : 'wardrobes.editor', [
            'orders' => $company->orders()->latest()->get(['id', 'title']),
            'orderId' => $orderId,
            'record' => $record,
            'settings' => $record ? json_decode($record->settings, true, flags: JSON_THROW_ON_ERROR) : null,
        ]);
    }

    public function save(WardrobeRequest $request, ?int $project = null): JsonResponse
    {
        return $this->persist($request, $project, $request->validated('settings'));
    }

    public function saveShelves(ShelfRequest $request, ?int $project = null): JsonResponse
    {
        return $this->persist($request, $project, $request->projectSettings());
    }

    private function persist(FormRequest $request, ?int $project, array $settings): JsonResponse
    {
        $company = $request->user()->company;
        $shelves = $request instanceof ShelfRequest;
        $projects = $shelves ? $company->shelves() : $company->wardrobes();
        $attributes = [
            'title' => $request->validated('title'),
            'order_id' => $request->validated('order_id'),
            'settings' => json_encode($settings, JSON_THROW_ON_ERROR),
            'updated_at' => now(),
        ];

        if ($project !== null) {
            $projects->where('id', $project);
            abort_unless($projects->exists(), 404);
            $projects->update($attributes);
        } else {
            $project = $company->projects()->insertGetId($attributes + [
                'company_id' => $company->id, 'created_at' => now(),
            ]);
        }

        return response()->json(['url' => route($shelves ? 'shelves.edit' : 'wardrobes.edit', $project)]);
    }
}
