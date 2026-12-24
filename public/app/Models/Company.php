<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class Company extends Model
{
    use HasFactory;

    protected $fillable = ['name'];

    public function users(): HasMany
    {
        return $this->hasMany(User::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function projects(): Builder
    {
        return DB::table('wardrobe_projects')->where('company_id', $this->id);
    }

    public function kitchens(): Builder
    {
        return $this->projects()->where('settings->kind', 'kitchen');
    }

    public function wardrobes(): Builder
    {
        return $this->projects()->whereNull('settings->kind');
    }

    public function shelves(): Builder
    {
        return $this->projects()->where('settings->kind', 'shelves');
    }

    public function slidingWardrobes(): Builder
    {
        return $this->projects()->where('settings->kind', 'sliding');
    }
}
