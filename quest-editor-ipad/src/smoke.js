// Self-test for the iPad build, injected only when sync runs with PDIPAD_SMOKE_PHONE=http://host:port (a phone or a
// stand-in answering /api/ping, /api/me, /api/packs). Connects through the page's own Connect button, checks a POST
// body round trip, and reports the result to <phone>/smoke, so the test can be read from the stand-in's log.
(function () {
  const phone = window.PDIPAD_SMOKE_PHONE;
  window.addEventListener("load", () => setTimeout(async () => {
    const out = { bridge: !!window.pdApp, saveFile: !!(window.pdApp && window.pdApp.saveFile), leaflet: typeof window.L === "object" };
    await new Promise((r) => setTimeout(r, 2000));   // a saved address reconnects on its own at launch
    if (document.getElementById("phoneStatus").textContent !== "Phone: Connected") {
      document.getElementById("appAddr").value = phone;
      document.getElementById("appConnect").click();
      await new Promise((r) => setTimeout(r, 3000));
    }
    out.chip = document.getElementById("phoneStatus").textContent;
    const echo = await window.pdApp.request(phone + "/echo", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{\"a\":1}" });
    out.echo = echo.status + " " + echo.body;
    out.unreachable = (await window.pdApp.request("http://10.255.255.1:9/api/ping")).status;
    window.pdApp.saveFile("smoke-test.pack.json", "{}\n")
      .then(() => {}, (e) => window.pdApp.request(phone + "/smoke-share", { method: "POST", body: String(e && (e.message || e)) }));   // leaves the Share sheet open to look at
    await window.pdApp.request(phone + "/smoke", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(out) });
  }, 500));
})();
