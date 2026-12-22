"use strict";
/* Email fallback. The main Email us links are plain Gmail compose links,
   so they work even with no default mail app and no JavaScript. This only
   powers Copy address. */
(() => {
  const address = "support@alochef.ai";
  async function copy() {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(address);
      return;
    }
    const field = document.createElement("textarea");
    field.value = address;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    const ok = document.execCommand("copy");
    field.remove();
    if (!ok) throw new Error("copy unavailable");
  }
  document.querySelectorAll("[data-copy-email]").forEach((button) => {
    button.addEventListener("click", async () => {
      const status = button.closest("[data-email-block]")?.querySelector("[data-email-status]");
      try {
        await copy();
        if (status) status.textContent = "Copied";
      } catch {
        if (status) status.textContent = "Copy support@alochef.ai above";
      }
    });
  });
})();
