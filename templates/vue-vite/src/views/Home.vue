<script setup lang="ts">
import { SignedIn, SignedOut } from "@useauthio/vue";
import { RouterLink } from "vue-router";
import SignInButton from "../components/SignInButton.vue";
</script>

<template>
  <main>
    <SignedOut>
      <p>You are signed out. Try signing in below.</p>
      <SignInButton />
    </SignedOut>
    <SignedIn>
      <p>
        You are signed in. Visit the <RouterLink to="/dashboard">dashboard</RouterLink>.
      </p>
    </SignedIn>
  </main>
</template>
