<script lang="ts">
  import { page } from "$app/stores";

  const next = $derived($page.url.searchParams.get("next") ?? "/dashboard");
  const failed = $derived($page.url.searchParams.has("failed"));
</script>

<h1>Sign in</h1>
{#if failed}
  <p role="alert" style="color: #b91c1c;">
    That sign-in didn't finish. Please try again.
  </p>
{/if}
<!-- Leaves the app, so SvelteKit must not route or preload it. -->
<a
  href="/api/auth/sign-in?next={encodeURIComponent(next)}"
  data-sveltekit-reload
  data-sveltekit-preload-data="off">Continue to sign in</a
>
