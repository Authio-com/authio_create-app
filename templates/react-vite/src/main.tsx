import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { AuthioProvider } from "@useauthio/react";
import { App } from "./App";
import { apiUrl, projectId, signInUrl } from "./authio";

const root = document.getElementById("root");
if (!root) throw new Error("missing #root");

createRoot(root).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthioProvider
        apiUrl={apiUrl}
        projectId={projectId}
        signInUrl={signInUrl}
      >
        <App />
      </AuthioProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
