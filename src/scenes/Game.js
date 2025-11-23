import Phaser from "phaser";

export class Game extends Phaser.Scene {
  constructor() {
    super("PlayGame");

    // game state
    this.meteorGroup = null;
    this.currentScore = 0;
    this.maxEnemiesPerWave = 10; // nama lebih jelas
    this.healthPointPlayer = 100;
    this.moveBackground = 0.5;
    this.maxHealthPoint = 5;
    this.healthPointItems = [];
    this.statusPage = "Game";

    // posisi default (unused secara langsung, tapi saya biarkan)
    this.position = { x: 750, y: 384 };

    // references to sounds/sprites
    this.player = null;
    this.laserBlue = null;
    this.fireBlue = null;

    // timer event reference
    this.spawnTimer = null;
  }

  init() {
    this.statusPage = "Game";
  }

  create() {
    // --- sounds ---
    this.playerDamaged = this.sound.add("damage-player"); // jangan loop
    this.inGameSong = this.sound.add("in-game-song", { loop: true });
    this.inGameSong.play();
    this.soundLaser = this.sound.add("sound-laser"); // efek sesaat

    // --- background ---
    this.backgroundMenu = this.add
      .tileSprite(750, 384, 1500, 768, "background-game-3")
      .setScale(2);

    // --- UI ---
    this.text = this.add.text(30, 30, "", {
      font: "16px Courier",
      fill: "#fff6",
    });

    this.scoreText = this.add.text(215, 55, "0", { fontSize: 32 });
    this.scoreLogo = this.add.image(120, 70, "score-logo").setScale(0.3);
    this.healthPointLogo = this.add
      .image(75, 130, "health-point")
      .setScale(0.3);
    this.healthPoint = this.add.text(100, 115, " : 100%", { fontSize: 24 });

    // --- input ---
    this.cursor = this.input.keyboard.createCursorKeys();

    // --- player, laser, fire-thrust ---
    this.player = this.physics.add
      .sprite(750, 650, "player-blue")
      .setScale(0.5);
    this.player.flipY = true;
    this.player.setDamping(true);
    this.player.setMaxVelocity(500);
    this.player.setBodySize(this.player.width * 0.7, this.player.height * 0.7);

    this.laserBlue = this.physics.add
      .sprite(750, 500, "laser-blue")
      .setScale(1.3);
    this.laserBlue.body.allowGravity = false; // optional

    this.fireBlue = this.add
      .sprite(750, 700, "fire-blue")
      .setScale(0.2)
      .setVisible(false)
      .setFlipY(true);

    this.player.setDepth(10);

    this.fireBlue.setDepth(5);

    // --- group for meteors/enemies (safer than array) ---
    this.meteorGroup = this.physics.add.group();

    // --- collisions / overlaps ---
    // overlap lebih cocok untuk projectile vs enemies
    this.physics.add.overlap(
      this.laserBlue,
      this.meteorGroup,
      this.handleDestroyMeteors,
      null,
      this
    );
    this.physics.add.overlap(
      this.player,
      this.meteorGroup,
      this.handleDamagePlayer,
      null,
      this
    );

    // --- spawn timer: gunakan Phaser time event agar otomatis dibersihkan saat scene stop ---
    this.spawnTimer = this.time.addEvent({
      delay: 500,
      loop: true,
      callback: this.spawnEnemyWave,
      callbackScope: this,
    });

    // agar saat scene di-restart, variables reset
    this.currentScore = 0;
    this.updateScoreText();
    this.healthPointPlayer = 100;
    this.healthPoint.setText(` : ${this.healthPointPlayer}%`);
  }

  // Gunakan fungsi terpisah untuk spawn agar bersih
  spawnEnemyWave() {
    if (this.statusPage === "GameOver") return;

    if (this.maxEnemiesPerWave > 0) {
      // pilih tipe musuh berdasarkan score
      let key = "meteor";
      let scale = 0.25;
      if (this.currentScore >= 45) {
        key = "enemy-2";
        scale = 0.75;
      } else if (this.currentScore >= 30) {
        key = "enemy-1";
        scale = 0.9;
      } else {
        key = "meteor";
        scale = 0.25;
      }

      // buat instance dan tambahkan ke group
      const x = Phaser.Math.Between(5, 1455); // better random
      const y = -50;

      const newObj = this.meteorGroup.create(x, y, key);
      newObj.setScale(scale);
      newObj.setData("type", key);
      newObj.setCircle(Math.max(newObj.width, newObj.height) / 2); // optional body shape
      newObj.setVelocity(0, 0); // posisi bergerak manual di update()
      newObj.setCollideWorldBounds(false);

      this.maxEnemiesPerWave -= 1;
    } else if (this.maxEnemiesPerWave === 0) {
      // beri jeda untuk wave selanjutnya
      this.time.delayedCall(2500, () => {
        this.maxEnemiesPerWave = 10;
      });
    }
  }

  handleDamagePlayer(player, meteor) {
    if (!meteor.active) return;

    this.playerDamaged.play();

    // Animasi meteor
    meteor.setTexture("explosion-2").setScale(5);

    this.healthPointPlayer -= 25;
    this.healthPoint.setText(` : ${this.healthPointPlayer}%`);
    this.maxHealthPoint -= 1;

    setTimeout(() => {
      this.playerDamaged.stop();
      meteor.destroy();
    }, 1);
  }

  handleDestroyMeteors(laser, meteor) {
    if (!meteor.active) return;

    this.soundLaser.play();
    meteor.setTexture("explosion-2");
    laser.y = this.player.y; // reset laser vertical pos
    this.currentScore += 1;
    this.updateScoreText();

    this.time.delayedCall(100, () => {
      if (meteor && meteor.active) meteor.destroy();
    });
  }

  // random helper: perbaikan formula
  setBetween(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // handle per-frame movement / input
  update(time, delta) {
    // GAME OVER
    if (this.healthPointPlayer < 25 && this.maxHealthPoint < 1) {
      clearInterval(this.spawnNewEnemy);
      if (this.spawnTimer) this.spawnTimer.remove(false);
      this.statusPage = "GameOver";
      // stop music
      if (this.inGameSong && this.inGameSong.isPlaying) this.inGameSong.stop();

      this.scene.start("GameOver", this.currentScore);

      return;
    }

    // SHOOT LASER (single laser reuse)
    this.handleShootLaser(this.player, this.laserBlue, this.currentScore);

    // input & thrust visuals
    if (this.cursor.left.isDown) {
      this.fireBlue.setVisible(true);
      this.player.setAccelerationX(-1500);
      this.player.angle = -5;
    } else if (this.cursor.right.isDown) {
      this.fireBlue.setVisible(true);
      this.player.setAccelerationX(1500);
      this.player.angle = 5;
    } else {
      this.fireBlue.setVisible(false);
      this.player.setAccelerationX(0);
      this.player.angle = 0;
    }

    // wrap player across horizontal bounds
    this.physics.world.wrap(this.player, 50);

    // thrust position
    this.calcThrustPosition();

    // background movement
    this.backgroundMenu.tilePositionY -= this.moveBackground;

    // update meteors movement/rotation depending on score
    this.meteorGroup.getChildren().forEach((m) => {
      if (!m.active) return;

      if (this.currentScore <= 15) {
        m.y += 4;
        m.angle += 2;
        m.setScale(0.3);
        this.moveBackground = 0.5;
      } else if (this.currentScore <= 30) {
        this.player.setTexture("player-blue-2");
        m.y += 8;
        m.setScale(0.45);
        this.moveBackground = 2.5;
        this.laserBlue.setScale(1.5);
      } else if (this.currentScore <= 45) {
        this.player.setTexture("player-blue-3");
        m.y += 10;
        m.setScale(0.5);
        this.moveBackground = 3.5;
        this.laserBlue.setScale(1.7);
      } else {
        this.player.setTexture("player-blue-4");
        m.y += 12.5;
        m.setScale(0.55);
        this.moveBackground = 4.5;
        this.laserBlue.setScale(1.9);
      }

      // remove if out of screen
      if (m.y > 1050 && m.active) {
        m.destroy();
      }
    });
  }

  // menembak laser (single projectile reuse)
  handleShootLaser(player, laser, score) {
    // posisikan horizontal laser mengikuti player
    laser.x = player.x;

    // jika laser out of screen maka reset
    if (laser.y < -20) {
      laser.y = 650;
      return;
    }

    // kecepatan laser bertambah seiring skor
    let step = 25;
    if (score >= 45) step = 40;
    else if (score >= 30) step = 35;
    else if (score >= 15) step = 30;

    laser.y -= step;
  }

  calcThrustPosition() {
    const rotation = Phaser.Math.DegToRad(this.player.angle - 90);

    const distance = -45;

    const thrustX = this.player.x + Math.cos(rotation) * distance;
    const thrustY = this.player.y + Math.sin(rotation) * distance;

    this.fireBlue.setPosition(thrustX, thrustY);
    this.fireBlue.angle = this.player.angle;
  }

  updateScoreText() {
    this.scoreText.setText(`${this.currentScore}`);
  }

  // bila scene dihentikan / shutdown, bersihkan resources
  shutdown() {
    if (this.spawnTimer) {
      this.spawnTimer.remove(false);
      this.spawnTimer = null;
    }
    if (this.inGameSong && this.inGameSong.isPlaying) this.inGameSong.stop();
  }
}
