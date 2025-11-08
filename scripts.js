const canvas = document.getElementById("battlefield");
const ctx = canvas.getContext("2d");

const statusLabel = document.getElementById("gameStatus");
const restartBtn = document.getElementById("restartBtn");
const playerHealthFill = document.querySelector(
  '.health-bar[data-role="player"] .fill'
);
const enemyHealthFill = document.querySelector(
  '.health-bar[data-role="enemy"] .fill'
);
const playerCombo = document.getElementById("playerCombo");
const enemyMood = document.getElementById("enemyMood");

const GAME_STATE = {
  READY: "ready",
  PLAYING: "playing",
  PLAYER_WIN: "player_win",
  ENEMY_WIN: "enemy_win",
};

const ground = canvas.height - 70;
const gravity = 0.55;

const keys = {
  ArrowLeft: false,
  ArrowRight: false,
  ArrowUp: false,
  Space: false,
};

class Character {
  constructor({ name, color, x }) {
    this.name = name;
    this.color = color;
    this.width = 54;
    this.height = 96;
    this.position = { x, y: ground - this.height };
    this.velocity = { x: 0, y: 0 };
    this.facing = 1;
    this.speed = 4.5;
    this.jumpStrength = 12;
    this.onGround = true;
    this.health = 100;
    this.attackCooldown = 0;
    this.isAttacking = false;
    this.attackDuration = 14;
    this.attackTimer = 0;
    this.combo = 0;
  }

  reset(x) {
    this.position.x = x;
    this.position.y = ground - this.height;
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.health = 100;
    this.combo = 0;
    this.attackCooldown = 0;
    this.isAttacking = false;
    this.attackTimer = 0;
  }

  update(target) {
    this.position.x += this.velocity.x;
    this.position.y += this.velocity.y;

    if (!this.onGround) {
      this.velocity.y += gravity;
    }

    if (this.position.y + this.height >= ground) {
      this.position.y = ground - this.height;
      this.velocity.y = 0;
      this.onGround = true;
    } else {
      this.onGround = false;
    }

    this.position.x = Math.max(40, Math.min(canvas.width - this.width - 40, this.position.x));

    if (this.attackCooldown > 0) {
      this.attackCooldown -= 1;
    }

    if (this.isAttacking) {
      this.attackTimer -= 1;
      if (this.attackTimer <= 0) {
        this.isAttacking = false;
      }
    }

    this.facing = target.position.x > this.position.x ? 1 : -1;
  }

  moveLeft() {
    this.velocity.x = -this.speed;
  }

  moveRight() {
    this.velocity.x = this.speed;
  }

  stopHorizontalMovement() {
    this.velocity.x = 0;
  }

  jump() {
    if (this.onGround) {
      this.velocity.y = -this.jumpStrength;
      this.onGround = false;
    }
  }

  attack() {
    if (this.attackCooldown <= 0) {
      this.isAttacking = true;
      this.attackTimer = this.attackDuration;
      this.attackCooldown = 35;
      return true;
    }
    return false;
  }

  takeDamage(amount) {
    this.health = Math.max(0, this.health - amount);
  }

  draw() {
    ctx.save();
    ctx.translate(this.position.x + this.width / 2, this.position.y + this.height / 2);
    ctx.scale(this.facing, 1);

    ctx.fillStyle = this.isAttacking ? lightenColor(this.color, 0.3) : this.color;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 2;

    roundRect(ctx, -this.width / 2, -this.height / 2, this.width, this.height, 10, true, true);

    ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
    ctx.fillRect(-10, -this.height / 2 - 8, 20, 6);
    ctx.restore();

    if (this.isAttacking) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 220, 90, 0.5)";
      const attackBox = this.getAttackBox();
      ctx.fillRect(attackBox.x, attackBox.y, attackBox.width, attackBox.height);
      ctx.restore();
    }
  }

  getAttackBox() {
    const range = 60;
    return {
      x:
        this.facing === 1
          ? this.position.x + this.width - 6
          : this.position.x - range + 6,
      y: this.position.y + 20,
      width: range,
      height: 40,
    };
  }

  getHitBox() {
    return {
      x: this.position.x,
      y: this.position.y,
      width: this.width,
      height: this.height,
    };
  }
}

const player = new Character({ name: "赵云", color: "#5dd0ff", x: 160 });
const enemy = new Character({ name: "张辽", color: "#f87171", x: canvas.width - 220 });
enemy.speed = 3.4;
enemy.jumpStrength = 11;

enemy.updateBehaviour = function updateBehaviour(target) {
  const distance = target.position.x - this.position.x;

  if (Math.abs(distance) > 120) {
    this.velocity.x = Math.sign(distance) * this.speed;
  } else {
    this.velocity.x *= 0.82;
    if (!this.isAttacking && this.attackCooldown === 0 && Math.random() > 0.92) {
      this.attack();
    }
  }

  if (target.position.y + target.height < this.position.y && this.onGround && Math.random() > 0.95) {
    this.jump();
  }

  if (this.isAttacking && intersects(this.getAttackBox(), target.getHitBox())) {
    if (!target.isHitRecently) {
      target.takeDamage(10);
      target.velocity.x += this.facing * 6;
      target.velocity.y = -5;
      target.combo = 0;
      updatePlayerCombo();
      target.isHitRecently = 12;
      this.combo += 1;
      updateMood(this.combo);
    }
  }

  if (this.attackCooldown > 0 && Math.random() > 0.97) {
    this.jump();
  }
};

let playerState = GAME_STATE.READY;
let frameCount = 0;

function updateMood(combo) {
  if (combo >= 5) {
    enemyMood.textContent = "士气：狂暴";
  } else if (combo >= 3) {
    enemyMood.textContent = "士气：高涨";
  } else {
    enemyMood.textContent = "士气：稳定";
  }
}

function updatePlayerCombo() {
  playerCombo.textContent = `连击：${player.combo}`;
}

function lightenColor(color, amount) {
  const num = parseInt(color.replace("#", ""), 16);
  const r = Math.min(255, ((num >> 16) & 0xff) + amount * 255);
  const g = Math.min(255, ((num >> 8) & 0xff) + amount * 255);
  const b = Math.min(255, (num & 0xff) + amount * 255);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function roundRect(ctx, x, y, width, height, radius, fill, stroke) {
  if (typeof radius === "undefined") {
    radius = 5;
  }
  if (typeof radius === "number") {
    radius = { tl: radius, tr: radius, br: radius, bl: radius };
  } else {
    const defaultRadius = { tl: 0, tr: 0, br: 0, bl: 0 };
    for (const side in defaultRadius) {
      radius[side] = radius[side] || defaultRadius[side];
    }
  }
  ctx.beginPath();
  ctx.moveTo(x + radius.tl, y);
  ctx.lineTo(x + width - radius.tr, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius.tr);
  ctx.lineTo(x + width, y + height - radius.br);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius.br, y + height);
  ctx.lineTo(x + radius.bl, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius.bl);
  ctx.lineTo(x, y + radius.tl);
  ctx.quadraticCurveTo(x, y, x + radius.tl, y);
  ctx.closePath();
  if (fill) {
    ctx.fill();
  }
  if (stroke) {
    ctx.stroke();
  }
}

function intersects(rect1, rect2) {
  return !(
    rect1.x + rect1.width < rect2.x ||
    rect1.x > rect2.x + rect2.width ||
    rect1.y + rect1.height < rect2.y ||
    rect1.y > rect2.y + rect2.height
  );
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#204463");
  gradient.addColorStop(0.4, "#17344a");
  gradient.addColorStop(1, "#0b1c29");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  ctx.font = "20px 'Noto Sans SC', sans-serif";
  ctx.fillText("长坂坡", 24, 36);

  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.beginPath();
  ctx.moveTo(0, ground + 48);
  ctx.lineTo(canvas.width, ground + 32);
  ctx.stroke();

  ctx.fillStyle = "rgba(12, 35, 42, 0.8)";
  ctx.fillRect(0, ground, canvas.width, canvas.height - ground);

  ctx.strokeStyle = "rgba(90, 193, 219, 0.4)";
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(70, ground);
  ctx.lineTo(canvas.width - 70, ground);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawFloatingParticles() {
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
  for (let i = 0; i < 40; i += 1) {
    const x = (frameCount * 0.6 + i * 45) % (canvas.width + 90) - 45;
    const y = 60 + Math.sin((frameCount + i * 8) * 0.02) * 12 + (i % 5) * 18;
    ctx.beginPath();
    ctx.arc(x, y, (i % 3) + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHUDOverlays() {
  ctx.save();
  ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
  ctx.fillRect(0, 0, canvas.width, 60);
  ctx.fillRect(0, canvas.height - 50, canvas.width, 50);

  ctx.fillStyle = "rgba(240, 162, 2, 0.35)";
  ctx.font = "16px 'Noto Sans SC', sans-serif";
  ctx.fillText("曹军先锋", canvas.width - 120, 32);
  ctx.fillText("蜀军突骑", 40, canvas.height - 20);
  ctx.restore();
}

function render() {
  frameCount += 1;
  drawBackground();
  drawFloatingParticles();

  player.draw();
  enemy.draw();

  drawHUDOverlays();
}

function handleAttacks() {
  if (player.isAttacking && intersects(player.getAttackBox(), enemy.getHitBox())) {
    if (!enemy.isHitRecently) {
      enemy.takeDamage(12);
      enemy.velocity.x += player.facing * 6.5;
      enemy.velocity.y = -6;
      enemy.isHitRecently = 14;
      player.combo += 1;
      updatePlayerCombo();
      enemy.combo = 0;
      updateMood(enemy.combo);
    }
  }

  if (player.isHitRecently) {
    player.isHitRecently -= 1;
    if (player.isHitRecently < 0) player.isHitRecently = 0;
  }

  if (enemy.isHitRecently) {
    enemy.isHitRecently -= 1;
    if (enemy.isHitRecently < 0) enemy.isHitRecently = 0;
  }
}

function updateHealthBars() {
  playerHealthFill.style.transform = `scaleX(${player.health / 100})`;
  enemyHealthFill.style.transform = `scaleX(${enemy.health / 100})`;
}

function checkWinner() {
  if (enemy.health <= 0) {
    setGameState(GAME_STATE.PLAYER_WIN);
  } else if (player.health <= 0) {
    setGameState(GAME_STATE.ENEMY_WIN);
  }
}

function setGameState(state) {
  if (playerState === state) return;

  playerState = state;

  if (state === GAME_STATE.READY) {
    statusLabel.textContent = "按空格开始战斗";
    restartBtn.classList.add("hidden");
  } else if (state === GAME_STATE.PLAYING) {
    statusLabel.textContent = "斩杀敌将，守护刘备！";
    restartBtn.classList.add("hidden");
  } else if (state === GAME_STATE.PLAYER_WIN) {
    statusLabel.textContent = "胜利！长坂坡再现赵云英姿！";
    restartBtn.classList.remove("hidden");
  } else if (state === GAME_STATE.ENEMY_WIN) {
    statusLabel.textContent = "惜败……再来磨砺枪法。";
    restartBtn.classList.remove("hidden");
  }
}

function resetGame() {
  player.reset(160);
  enemy.reset(canvas.width - 220);
  enemy.combo = 0;
  updatePlayerCombo();
  updateMood(enemy.combo);
  setGameState(GAME_STATE.READY);
  updateHealthBars();
}

function updatePlayerMovement() {
  if (keys.ArrowLeft && !keys.ArrowRight) {
    player.moveLeft();
  } else if (keys.ArrowRight && !keys.ArrowLeft) {
    player.moveRight();
  } else {
    player.stopHorizontalMovement();
  }
}

function gameLoop() {
  requestAnimationFrame(gameLoop);
  if (playerState === GAME_STATE.READY) {
    render();
    return;
  }
  if (playerState === GAME_STATE.PLAYER_WIN || playerState === GAME_STATE.ENEMY_WIN) {
    render();
    return;
  }

  updatePlayerMovement();

  player.update(enemy);
  enemy.update(player);
  enemy.updateBehaviour(player);

  handleAttacks();
  updateHealthBars();
  checkWinner();
  render();
}

function startGame() {
  if (playerState === GAME_STATE.READY) {
    setGameState(GAME_STATE.PLAYING);
  }
}

document.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    event.preventDefault();
  }
  if (event.code in keys) {
    keys[event.code] = true;
  }

  if (event.code === "Space") {
    if (playerState === GAME_STATE.READY) {
      startGame();
    } else if (playerState === GAME_STATE.PLAYING) {
      player.attack();
    } else {
      resetGame();
    }
  }

  if (event.code === "ArrowUp" && playerState === GAME_STATE.PLAYING) {
    player.jump();
  }
});

document.addEventListener("keyup", (event) => {
  if (event.code in keys) {
    keys[event.code] = false;
  }

  if ((event.code === "ArrowLeft" && !keys.ArrowRight) || (event.code === "ArrowRight" && !keys.ArrowLeft)) {
    player.stopHorizontalMovement();
  }
});

restartBtn.addEventListener("click", () => {
  resetGame();
});

resetGame();
setGameState(GAME_STATE.READY);
updateHealthBars();
render();
requestAnimationFrame(gameLoop);
