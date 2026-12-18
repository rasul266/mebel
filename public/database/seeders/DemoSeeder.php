<?php

namespace Database\Seeders;

use App\Enums\OrderStage;
use App\Models\Company;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('Демонстрационные данные разрешены только локально.');
        }

        $phone = '+79990000001';
        if (User::query()->where('phone', $phone)->exists()) {
            $this->command?->info('Демонстрационная компания уже создана. Пароль не изменён.');

            return;
        }

        $password = Str::password(20);
        DB::transaction(function () use ($phone, $password): void {
            $company = Company::create(['name' => 'Мебельная мастерская']);
            $company->users()->create(['name' => 'Владелец', 'phone' => $phone, 'password' => $password]);
            $company->orders()->create([
                'title' => 'Кухня с островом',
                'client_name' => 'Александр · демонстрационный заказ',
                'stage' => OrderStage::Production,
                'planned_ready_at' => today()->addDays(7),
                'public_note' => 'Корпуса готовы. Изготавливаем фасады и готовим комплект фурнитуры.',
            ]);
        });

        Storage::disk('local')->put('demo-access.txt',
            "Локальная демонстрационная учётная запись\nТелефон ".$phone."\nПароль ".$password."\n"
        );
        $this->command?->info('Доступ сохранён в storage/app/private/demo-access.txt.');
    }
}
