<?php

namespace App\Models;

use App\Enums\OrderStage;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Order extends Model
{
    use HasFactory;

    protected $fillable = ['title', 'client_name', 'stage', 'planned_ready_at', 'public_note'];

    protected $hidden = ['portal_token_hash'];

    protected function casts(): array
    {
        return ['stage' => OrderStage::class, 'planned_ready_at' => 'date'];
    }

    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }
}
