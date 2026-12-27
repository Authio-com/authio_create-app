<!doctype html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sign in · %PROJECT_NAME%</title>
    <style>
        body {
            font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            margin: 0; padding: 2rem; background: #fafafa; color: #0a0a0a;
        }
        main { max-width: 420px; margin: 0 auto; }
    </style>
</head>
<body>
<main>
    <h1>Sign in</h1>
    @if ($failed)
        <p role="alert" style="color: #b91c1c;">That sign-in didn't finish. Please try again.</p>
    @endif
    <a href="{{ route('auth.start', ['next' => $next]) }}">Continue to sign in</a>
</main>
</body>
</html>
