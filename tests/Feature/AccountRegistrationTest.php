<?php

namespace Tests\Feature;

use Tests\TestCase;

class AccountRegistrationTest extends TestCase
{
    public function test_public_account_registration_is_disabled(): void
    {
        $this->get('/register')->assertNotFound();
        $this->post('/register')->assertNotFound();
    }
}
