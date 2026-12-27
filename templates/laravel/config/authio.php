<?php

return [
    'project_id' => env('AUTHIO_PROJECT_ID', ''),
    'api_url' => rtrim(env('AUTHIO_API_URL', 'https://identity.authio.com'), '/'),
    'sign_in_url' => rtrim(env('AUTHIO_SIGN_IN_URL', 'https://lobby.authio.com'), '/'),
    'secret_key' => env('AUTHIO_SECRET_KEY', ''),
];
