import "lenis/dist/lenis.css";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/shell.css";
import "./styles/home.css";
import "./styles/result.css";
import "./styles/pages.css";
import "./styles/print.css";

/**
 * The pages are finished HTML, so the browser can draw them without any script of ours. This tiny file makes sure it
 * does that first; the code that makes the page work (already on its way, see scripts/prerender.mjs) runs right after.
 * All CSS is imported here and nowhere else: the build puts it into the page itself.
 */
let hindi = false;
try {
  hindi = localStorage.getItem("asli-lang") === "hi";
  // "Turn motion off" also decides how high the page is (home.css), so it can't wait. From then on motion/prefs.ts looks after it.
  if (localStorage.getItem("asli-motion") === "off") document.documentElement.classList.add("motion-off");
} catch { /* storage is blocked: English, with motion */ }

// A press on a button before that code has taken over the page isn't lost: it is done, once, as soon as the app says it is
// ready (App.tsx). Until then nothing else gets to see it: React listens a little earlier, and would do it a second time.
let pressed: HTMLButtonElement | null = null;
const remember = (e: Event) => {
  const button = (e.target as Element).closest("button");
  if (button) { pressed = button; e.preventDefault(); e.stopPropagation(); }
};
const letGo = () => document.removeEventListener("click", remember, true);
document.addEventListener("click", remember, true);
addEventListener("asli:ready", () => { letGo(); if (pressed?.isConnected) pressed.click(); }, { once: true });

/** The code didn't arrive. The page looks finished but its buttons are dead, so say that. */
function dead() {
  letGo();
  const note = document.createElement("div"), again = document.createElement("button");
  note.className = "notice boot-note";
  note.setAttribute("role", "alert");
  note.append(hindi ? "यह पेज पूरा लोड नहीं हुआ, इसलिए इसके बटन अभी काम नहीं करेंगे।" : "This page didn't load fully, so its buttons don't work yet.", again);
  again.className = "btn";
  again.textContent = hindi ? "फिर से लोड करें" : "Load it again";
  again.onclick = () => location.reload();
  document.body.append(note);
}

const start = () => void import("./main").catch(dead);
// Two cases don't wait for the first drawing: a tab nobody is looking at draws nothing, and for someone who chose Hindi
// it would be in the wrong language.
if (document.hidden || hindi) start(); else requestAnimationFrame(() => setTimeout(start));
