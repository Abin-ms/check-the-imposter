import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode><App /></React.StrictMode>
);

// Register the static-file-only service worker for offline use.
if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).then((registration) => {
      const announce = () => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(new Event("app-update-available"));
        }
      };
      announce();
      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        worker?.addEventListener("statechange", announce);
      });
      let reloadAfterUpdate = false;
      window.addEventListener("activate-app-update", () => {
        if (!registration.waiting) return;
        reloadAfterUpdate = true;
        registration.waiting.postMessage("ACTIVATE_UPDATE");
      });
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloadAfterUpdate) window.location.reload();
      });
    }).catch(() => {});
  });
}
