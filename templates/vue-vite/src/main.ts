import { createApp } from "vue";
import { createAuthio, createAuthioRouterGuard } from "@useauthio/vue";
import { createRouter, createWebHistory } from "vue-router";
import App from "./App.vue";
import { apiUrl, projectId } from "./authio";
import AuthCallback from "./views/AuthCallback.vue";
import Dashboard from "./views/Dashboard.vue";
import Home from "./views/Home.vue";
import SignInView from "./views/SignIn.vue";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", component: Home },
    { path: "/sign-in", component: SignInView },
    { path: "/auth/callback", component: AuthCallback },
    {
      path: "/dashboard",
      component: Dashboard,
      meta: { requiresAuth: true },
    },
  ],
});

const app = createApp(App);
app.use(createAuthio({ apiUrl, projectId, jwtIssuer: apiUrl }));
router.beforeEach(
  createAuthioRouterGuard({ signInPath: "/sign-in", returnToParam: "next" }),
);
app.use(router);
app.mount("#app");
