import { Scene } from "phaser";

export class MainMenu extends Scene {
  constructor() {
    super("MainMenu");
  }

  create() {
    // --- AUDIO ---
    this.menuSong = this.sound.add("main-menu-audio", { loop: true });
    this.startGameSound = this.sound.add("start-game");
    this.menuSong.play();

    // --- BACKGROUND ---
    this.backgroundMenu = this.add
      .tileSprite(0, 0, 512, 384, "background-game-3")
      .setScale(3)
      .setOrigin(0, 0);

    // --- START BUTTON ---
    this.textStart = this.add
      .sprite(750, 600, "start-game-2")
      .setScale(0.5)
      .setInteractive();

    // --- OBJECTS ---
    this.ufo = this.add.image(0, 200, "ufo").setScale(0.4);
    this.ufo.flipX = true;

    this.meteor = this.add.image(1500, 0, "meteor").setScale(0.4);
    this.planet = this.add.image(1300, 870, "planet").setScale(1.8);

    this.pesawatLuarAngkasa = this.add
      .image(200, 160, "pesawat-luar-angkasa")
      .setScale(0.8);
    this.pesawatLuarAngkasa.flipX = true;

    this.logoPrimary = this.add.image(750, 300, "logo-primary").setScale(1.1);

    // --- STATE ---
    this.floatDirection = 1;

    // --- PHASER TIMER EVENT (SAFE) ---
    this.time.addEvent({
      delay: 2500,
      loop: true,
      callback: () => {
        this.floatDirection *= -1;
      },
    });

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        const nextTexture =
          this.textStart.texture.key === "start-game-2"
            ? "start-game-1"
            : "start-game-2";
        this.textStart.setTexture(nextTexture);
      },
    });

    // --- EVENTS ---
    this.textStart.on("pointerdown", () => {
      this.startGameSound.play();
      this.menuSong.stop();
      this.scene.start("LoadingPage");
    });
  }

  // --- Move UFO ---
  handleMoveUfo(ufo) {
    if (ufo.x > 1500) {
      ufo.x = -100;
      ufo.y = Phaser.Math.Between(10, 750);
      return;
    }

    ufo.x += 4;
    ufo.y += 1;
  }

  update() {
    this.handleMoveUfo(this.ufo);

    // float animation
    this.pesawatLuarAngkasa.y += 0.2 * this.floatDirection;
    this.planet.y += 0.2 * this.floatDirection;

    // meteor movement
    this.meteor.angle += 1;
    this.meteor.x -= 2;

    // background scroll
    this.backgroundMenu.tilePositionX -= 0.9;
  }
}
