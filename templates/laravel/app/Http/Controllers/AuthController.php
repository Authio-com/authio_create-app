<?php

namespace App\Http\Controllers;

use Authio\Authio;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Illuminate\View\View;

class AuthController extends Controller
{
    public function __construct(private Authio $authio)
    {
    }

    public function signInForm(Request $request): View
    {
        return view('auth.sign-in', [
            'next' => $this->safeRedirectPath($request->query('next')),
            'failed' => $request->has('failed'),
        ]);
    }

    /** Send the browser to the hosted sign-in page. */
    public function start(Request $request): RedirectResponse
    {
        // Kept in the session so the callback only accepts a sign-in that
        // this browser started.
        $state = Str::random(64);
        $request->session()->put('authio_state', $state);

        return redirect()->away(config('authio.sign_in_url').'/?'.http_build_query([
            'project_id' => config('authio.project_id'),
            'redirect_uri' => route('auth.callback'),
            'client_state_nonce' => $state,
            'next' => $this->safeRedirectPath($request->query('next')),
        ]));
    }

    /** Swap the one-time code for a token and start the app session. */
    public function callback(Request $request): RedirectResponse
    {
        $state = $request->session()->pull('authio_state');
        $returned = $request->query('client_state_nonce');
        $code = $request->query('code');
        if (! is_string($state) || ! is_string($returned) || ! is_string($code) || ! hash_equals($state, $returned)) {
            return $this->signInFailed();
        }

        $response = rescue(fn () => $this->api()->post('/v1/auth/session-handoff/exchange', [
            'code' => $code,
            'redirect_uri' => route('auth.callback'),
            'client_state_nonce' => $state,
        ]));
        $token = $response?->successful() ? $response->json('access_token') : null;
        if (! is_string($token) || $this->authio->verifyToken($token) === null) {
            return $this->signInFailed();
        }

        return redirect($this->safeRedirectPath($request->query('next')))->cookie(
            'authio_session',
            $token,
            (int) config('session.lifetime'),
            '/',
            null,
            $request->isSecure(),
            true,
            false,
            'lax'
        );
    }

    public function signOut(Request $request): RedirectResponse
    {
        $token = $request->cookie('authio_session');
        if (is_string($token)) {
            // End the Authio session too, so the next sign-in asks again.
            rescue(fn () => $this->api()->withToken($token)->post('/v1/auth/sign-out'));
        }

        return redirect('/')->withCookie(cookie()->forget('authio_session'));
    }

    private function api()
    {
        return Http::baseUrl(config('authio.api_url'))
            ->withHeaders(['X-Authio-Project' => config('authio.project_id')])
            ->acceptJson()
            ->timeout(10);
    }

    private function signInFailed(): RedirectResponse
    {
        return redirect('/auth/sign-in?failed=1');
    }

    private function safeRedirectPath(mixed $value): string
    {
        if (
            ! is_string($value) ||
            ! str_starts_with($value, '/') ||
            str_starts_with($value, '//') ||
            str_contains($value, '\\') ||
            preg_match('/[\x00-\x1F\x7F]/', $value)
        ) {
            return '/dashboard';
        }

        return $value;
    }
}
