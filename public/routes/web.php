<?php

use App\Http\Controllers\Auth\SessionController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\PortalController;
use App\Http\Controllers\WardrobeController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/orders');

Route::middleware('guest')->group(function () {
    Route::get('/login', [SessionController::class, 'create'])->name('login');
    Route::post('/login', [SessionController::class, 'store'])->middleware('throttle:30,1')->name('login.store');
});

Route::middleware('auth')->group(function () {
    Route::prefix('constructor/kitchens')->name('kitchens.')->controller(WardrobeController::class)->group(function () {
        Route::get('/', 'editor')->name('create');
        Route::post('/', 'saveKitchen')->name('store');
        Route::get('/{project}', 'editor')->whereNumber('project')->name('edit');
        Route::patch('/{project}', 'saveKitchen')->whereNumber('project')->name('update');
    });
    Route::prefix('constructor/sliding')->name('sliding.')->controller(WardrobeController::class)->group(function () {
        Route::get('/', 'editor')->name('create');
        Route::post('/', 'saveSliding')->name('store');
        Route::get('/{project}', 'editor')->whereNumber('project')->name('edit');
        Route::patch('/{project}', 'saveSliding')->whereNumber('project')->name('update');
    });
    Route::prefix('constructor/shelves')->name('shelves.')->controller(WardrobeController::class)->group(function () {
        Route::get('/', 'editor')->name('create');
        Route::post('/', 'saveShelves')->name('store');
        Route::get('/{project}', 'editor')->whereNumber('project')->name('edit');
        Route::patch('/{project}', 'saveShelves')->whereNumber('project')->name('update');
    });
    Route::prefix('constructor')->name('wardrobes.')->controller(WardrobeController::class)->group(function () {
        Route::get('/projects', 'index')->name('index');
        Route::get('/catalog', 'catalog')->name('catalog');
        Route::get('/wardrobe', 'editor')->name('create');
        Route::post('/wardrobe', 'save')->name('store');
        Route::get('/wardrobe/{project}', 'editor')->whereNumber('project')->name('edit');
        Route::patch('/wardrobe/{project}', 'save')->whereNumber('project')->name('update');
    });
    Route::post('/logout', [SessionController::class, 'destroy'])->name('logout');
    Route::get('/orders', [OrderController::class, 'index'])->name('orders.index');
    Route::post('/orders', [OrderController::class, 'store'])->name('orders.store');
    Route::get('/orders/{order}', [OrderController::class, 'show'])->whereNumber('order')->name('orders.show');
    Route::patch('/orders/{order}', [OrderController::class, 'update'])->whereNumber('order')->name('orders.update');
    Route::post('/orders/{order}/share', [OrderController::class, 'share'])->whereNumber('order')->name('orders.share');
    Route::delete('/orders/{order}/share', [OrderController::class, 'unshare'])->whereNumber('order')->name('orders.unshare');
});

Route::get('/track/{token}', [PortalController::class, 'show'])
    ->where('token', '[a-zA-Z0-9]{64}')->middleware('throttle:60,1')->name('portal.show');
