<script setup lang="ts">
import { useRoute } from "vue-router";
import { startSignIn } from "../authio";

const route = useRoute();
</script>

<template>
  <button type="button" @click="startSignIn(route.query.next)">Sign in</button>
</template>
