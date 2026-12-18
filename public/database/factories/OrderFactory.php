<?php

namespace Database\Factories;

use App\Enums\OrderStage;
use App\Models\Company;
use Illuminate\Database\Eloquent\Factories\Factory;

class OrderFactory extends Factory
{
    public function definition(): array
    {
        return [
            'company_id' => Company::factory(),
            'title' => 'Кухня '.fake()->word(),
            'client_name' => fake()->name(),
            'stage' => OrderStage::Measurement,
        ];
    }
}
