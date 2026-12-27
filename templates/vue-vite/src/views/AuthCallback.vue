<script setup lang="ts">
import { onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthio } from "@useauthio/vue";
import { completeSignIn } from "../authio";
import SignInButton from "../components/SignInButton.vue";

const { handleSignInResult } = useAuthio();
const router = useRouter();
const error = ref<string | null>(null);

onMounted(async () => {
  try {
    const { session, next } = await completeSignIn();
    await handleSignInResult(session);
    await router.replace(next);
  } catch (err) {
    error.value = err instanceof Error ? err.message : "Sign-in failed";
  }
});
</script>

<template>
  <main v-if="error">
    <p role="alert" style="color: crimson">{{ error }}</p>
    <SignInButton />
  </main>
  <p v-else>Completing sign-in…</p>
</template>
