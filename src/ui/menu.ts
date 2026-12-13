import "./style.css";
import { names, type Arsenal } from "../weapons/arsenal";
export const el = (id: string) => document.getElementById(id)!;
export const input = (id: string) => el(id) as HTMLInputElement;
document.body.insertAdjacentHTML(
  "beforeend",
  `
<main id="menu"><section>
<div class="tag"><i></i> DESTRUCTION SANDBOX</div>
<h1>RUBBLE<br><em>CITY</em></h1>
<div id="home">
<button id="play">Enter city <b>❯❯</b></button>
<div class="row"><button id="new">New city</button><button id="reset">Reset destruction</button></div>
<button id="options">Controls & settings <b>+</b></button>
</div>
<div id="settings" hidden>
<div class="keys">Move <strong>W A S D</strong> Jump <strong>Space</strong> Sprint <strong>Shift</strong><br>
Crouch <strong>C</strong> Fire / place <strong>LMB</strong> Reload <strong>R</strong><br>
Aim <strong>Hold RMB</strong> Jetpack <strong>J</strong> Boost <strong>Shift</strong><br>
Fly up <strong>Space</strong> Down <strong>C / Ctrl</strong><br>
Switch <strong>1 – 4 / Wheel</strong> Detonate <strong>F</strong> Pause <strong>Esc</strong></div>
<label>Sensitivity<input type="range" min=".2" max="3" step=".1" value="1" id="sens"></label>
<label>Volume<input type="range" max="100" value="45" id="volume"></label>
<label>Graphics<select id="quality"><option>Low</option><option selected>Medium</option><option>High</option></select></label>
<label>Unlimited ammo<input type="checkbox" id="infinite"></label>
<label>Slow motion · 35%<input type="checkbox" id="slow"></label>
<button id="back">Back <b>❮</b></button></div>
<footer>City seed <span id="seed"></span></footer>
</section></main>
<aside id="hud" hidden><div id="flight"></div><div id="stats"></div><div id="aim">•</div><div id="loadout"></div></aside>`,
);
el("options").onclick = () => {
  el("home").hidden = true;
  el("settings").hidden = false;
};
el("back").onclick = () => {
  el("home").hidden = false;
  el("settings").hidden = true;
};
export function hud(gun: Arsenal, fps: number, active: number, seed: number) {
  const pilot = gun.sim.player;
  el("aim").hidden = gun.ads > 0.98;
  const alt = Math.max(0, Math.round(pilot.body.translation().y - 0.9));
  el("flight").textContent = pilot.flying
    ? "JETPACK   /   " +
      alt +
      " M   /   " +
      (alt >= 59
        ? "CEILING"
        : pilot.keys.has("ShiftLeft")
          ? "BOOST"
          : pilot.velocity > 1
            ? "CLIMB"
            : pilot.velocity < -1
              ? "DESCEND"
              : "HOVER")
    : "J   JETPACK";
  const status = gun.reload
    ? "Reloading"
    : gun.id === 3
      ? "Place within 6 m"
      : "";
  const charges = gun.charges.length
    ? "F · DETONATE × " + gun.charges.length
    : "";
  const info = [status, charges, input("slow").checked ? "SLOW MOTION" : ""]
    .filter(Boolean)
    .join(" / ");
  const content =
    "<small>" +
    info +
    "</small><div><i></i> 0" +
    (gun.id + 1) +
    " &nbsp; " +
    names[gun.id] +
    " <strong>" +
    (gun.unlimited ? "∞" : String(gun.ammo[gun.id]).padStart(2, "0")) +
    "</strong></div>";
  if (el("loadout").innerHTML !== content) el("loadout").innerHTML = content;
  el("stats").textContent =
    seed + "   /   " + fps + " FPS   /   " + active + " ACTIVE   /   ESC MENU";
}
