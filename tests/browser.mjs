import { chromium } from "playwright";
import { createServer, preview } from "vite";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
// Expose the current simulation only inside the benchmark server.
const prod = process.argv.includes("--production");
const server = prod
  ? await preview({ preview: { host: "127.0.0.1", port: 4198 } })
  : await createServer({
      server: { host: "127.0.0.1", port: 5198 },
      cacheDir: "node_modules/.vite-benchmark",
      plugins: [
        {
          name: "local-benchmark",
          enforce: "pre",
          transform(src, id) {
            if (id.endsWith("/src/main.ts"))
              return (
                src +
                '\nObject.defineProperty(window,"game",{get:()=>({sim,damage,gun,renderer})})'
              );
          },
        },
      ],
    });
if (!prod) await server.listen();
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "chrome",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
    if (m.type() === "warning") console.warn(m.text().slice(0, 140));
  });
  page.setDefaultTimeout(15000);
  await mkdir("output/playwright", { recursive: true });
  const snap = (name) =>
    page.screenshot({ path: "output/playwright/" + name + ".jpg" });
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForFunction(
    () => document.querySelector("#seed")?.textContent === "7319",
  );
  await page.waitForTimeout(550);
  await snap("menu");
  await page.locator("#options").click();
  if (!prod) await page.locator("#infinite").check();
  await page.locator("#back").click();
  await page.locator("#play").click();
  await page.waitForSelector("#hud");
  if (prod) await page.context().setOffline(true);
  await page.waitForTimeout(1000);
  await snap("game");
  if (prod) {
    await page.keyboard.press("1");
    await page.mouse.click(430, 370);
    await page.waitForFunction(
      () => document.querySelector("#loadout strong").textContent === "29",
    );
    await page.keyboard.press("r");
    await page.waitForFunction(() =>
      document.querySelector("#loadout").textContent.includes("Reloading"),
    );
    await page.waitForTimeout(360);
    await snap("reload");
    await page.waitForFunction(
      () => document.querySelector("#loadout strong").textContent === "30",
    );
    await page.keyboard.press("3");
  }
  const sample = (ms) =>
    page.evaluate(
      (ms) =>
        new Promise((resolve) => {
          let last = performance.now(),
            start = last,
            frames = 0,
            worst = 0,
            peak = 0;
          function next(now) {
            frames++;
            worst = Math.max(worst, now - last);
            last = now;
            peak = Math.max(
              peak,
              Number(
                document
                  .querySelector("#stats")
                  .innerText.match(/(\d+) ACTIVE/)?.[1] ?? 0,
              ),
            );
            if (now - start < ms) requestAnimationFrame(next);
            else
              resolve({
                fps: Math.round((1000 * frames) / (now - start)),
                worstMs: Math.round(worst),
                peak,
              });
          }
          requestAnimationFrame(next);
        }),
      ms,
    );
  console.log("intact", await sample(1700));
  if (!prod) {
    console.log(
      "GPU",
      await page.evaluate(() => {
        const gl = game.renderer.getContext();
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        return ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER);
      }),
    );
    await page.evaluate(() => {
      const b = game.damage.buildings.find((b) => b.length === 289);
      const [x, , z] = b.at(-1).p;
      game.sim.player.body.setTranslation(
        { x: x - 12, y: 0.94, z: z + 9 },
        true,
      );
      game.sim.player.yaw = -0.92;
      game.sim.player.pitch = 0.55;
      for (const p of b.filter((p) => p.floor === 0 && p.kind !== "slab"))
        game.damage.hit(p, game.sim.player.eye().set(...p.p), 1000);
      window.building = b;
    });
    const stats = sample(3700);
    await page.waitForTimeout(1050);
    await snap("collapse");
    console.log("collapse", await stats);
    assert(
      await page.evaluate(() => building.every((p) => !game.sim.fixed.has(p))),
    );
    await page.keyboard.press("Escape");
    await page.locator("#reset").click();
    await page.waitForTimeout(1400);
    await page.locator("#play").click();
    await page.waitForSelector("#hud");
  }
  await page.keyboard.down("w");
  await page.waitForTimeout(550);
  await page.keyboard.up("w");
  await page.mouse.down();
  await page.waitForTimeout(1200);
  await snap("blast");
  if (!prod) {
    await page.waitForFunction(
      () => {
        game.sim.player.yaw = -0.35 - game.gun.shots * 0.11;
        game.sim.player.pitch = -0.055;
        return game.gun.shots >= 20;
      },
      null,
      { timeout: 45000 },
    );
  }
  await page.mouse.up();
  console.log("after firing", await page.locator("#stats").innerText());
  if (!prod) {
    assert.equal(await page.evaluate(() => game.gun.shots), 20);
    await page.waitForFunction(() => game.gun.launches.length === 0);
    console.log("settling", await sample(4500));
  }
  for (const key of ["1", "2", "4"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(700);
    await page.mouse.down();
    await page.waitForTimeout(180);
    await page.mouse.up();
  }
  await page.keyboard.press("f");
  if (prod) {
    await page.keyboard.press("j");
    await page.keyboard.down("Space");
    await page.keyboard.down("Shift");
    await page.waitForFunction(
      () =>
        Number(
          document
            .querySelector("#flight")
            .textContent.split("/")[1]
            ?.trim()
            .split(" ")[0],
        ) >= 46,
    );
    await page.keyboard.up("Shift");
    await page.keyboard.up("Space");
    await page.waitForFunction(() =>
      document.querySelector("#flight").textContent.includes("HOVER"),
    );
    await snap("jetpack");
    for (const key of ["1", "2", "3"]) {
      await page.keyboard.press(key);
      await page.mouse.down({ button: "right" });
      await page.waitForSelector("#aim", { state: "hidden" });
      await snap("scope-" + key);
      await page.mouse.up({ button: "right" });
      await page.waitForSelector("#aim", { state: "visible" });
    }
    await page.keyboard.press("j");
    await page.waitForFunction(
      () => !document.querySelector("#flight").textContent.includes("/"),
    );
  }
  await page.keyboard.press("Escape");
  await page.locator("#new").click();
  assert.notEqual(await page.locator("#seed").innerText(), "7319");
  await page.locator("#reset").click();
  assert.deepEqual(errors, []);
  console.log(
    "Browser passed",
    prod ? "production offline" : "development benchmark",
  );
} finally {
  await browser.close();
  await server.close();
}
