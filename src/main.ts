import Phaser from "phaser";
import { PoolScene } from "./scenes/PoolScene";
import "./style.css";

let game: Phaser.Game | null = null;

function startGame(): void {
  if (game) {
    return;
  }

  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "app",
    backgroundColor: "#120f0a",
    width: 1280,
    height: 720,
    scene: [PoolScene],
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH
    }
  });
}

function stopGame(): void {
  if (!game) {
    return;
  }

  game.destroy(true);
  game = null;
}

function showGame(): void {
  document.body.classList.add("playing");
  startGame();
}

function showLanding(): void {
  document.body.classList.remove("playing");
  stopGame();
}

function wireControls(): void {
  const playButtons = document.querySelectorAll<HTMLElement>("[data-play]");
  playButtons.forEach((button) => {
    button.addEventListener("click", (event) => {
      event.preventDefault();
      showGame();
    });
  });

  const backButton = document.querySelector<HTMLElement>("[data-back]");
  backButton?.addEventListener("click", (event) => {
    event.preventDefault();
    showLanding();
  });

  // Allow Escape to return to the landing page while playing.
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && document.body.classList.contains("playing")) {
      showLanding();
    }
  });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", wireControls);
} else {
  wireControls();
}

window.addEventListener("beforeunload", () => {
  stopGame();
});
