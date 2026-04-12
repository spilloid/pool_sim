import Phaser from "phaser";
import { PoolScene } from "./scenes/PoolScene";
import "./style.css";

const game = new Phaser.Game({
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

window.addEventListener("beforeunload", () => {
  game.destroy(true);
});
