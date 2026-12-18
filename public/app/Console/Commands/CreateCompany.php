<?php

namespace App\Console\Commands;

use App\Models\Company;
use App\Models\User;
use App\Support\Phone;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use InvalidArgumentException;

class CreateCompany extends Command
{
    protected $signature = 'company:create {name} {phone} {--owner=Владелец}';

    protected $description = 'Создать компанию и первую учётную запись с паролем, введённым скрыто';

    public function handle(): int
    {
        if (! $this->input->isInteractive()) {
            $this->error('Запустите команду в терминале для скрытого ввода пароля.');

            return self::FAILURE;
        }

        try {
            $phone = Phone::normalize($this->argument('phone'));
        } catch (InvalidArgumentException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        if (User::query()->where('phone', $phone)->exists()) {
            $this->error('Этот телефон уже занят.');

            return self::FAILURE;
        }

        $data = [
            'name' => $this->argument('name'),
            'owner' => $this->option('owner'),
            'password' => $this->secret('Пароль, минимум 12 символов'),
            'password_confirmation' => $this->secret('Повторите пароль'),
        ];
        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:160'],
            'owner' => ['required', 'string', 'max:160'],
            'password' => ['required', 'string', 'min:12', 'max:256', 'confirmed'],
        ]);
        if ($validator->fails()) {
            $this->error($validator->errors()->first());

            return self::FAILURE;
        }

        DB::transaction(function () use ($data, $phone): void {
            $company = Company::create(['name' => $data['name']]);
            $company->users()->create([
                'name' => $data['owner'],
                'phone' => $phone,
                'password' => $data['password'],
            ]);
        });
        $this->info('Компания создана. Для входа используйте указанные телефон и пароль.');

        return self::SUCCESS;
    }
}
