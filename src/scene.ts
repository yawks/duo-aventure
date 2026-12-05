import Phaser from 'phaser';
import { controls, type AttackRequest, type AttackResult } from './events';
import { armAnchorX, armColors, RAPID_ATTACK_INTERVAL_MS, resolveAttacks, type ArmSide, type ArmAttack } from './motion';
import { levels, type MonsterDefinition } from './level';
import { campaignState, nextStage, type CampaignState } from './campaign';
import { heroSvg, monsterSvg } from './art';
import { isInAttackCone } from './combat';
import { POWER_DURATION_MS, BONUS_SPEED, BRICK_STAR_REWARD, bonusBounds, SHIELD_CHARGES, MAGNET_DURATION_MS, MAGNET_RANGE, bonusColors, type BonusKind } from './bonuses';

type Monster = Phaser.Physics.Arcade.Sprite & { patrol: MonsterDefinition; nextJump: number };
type Brick = Phaser.Physics.Arcade.Sprite & { bonus: BonusKind };
type PowerStar = Phaser.Physics.Arcade.Sprite & { range: { left: number; right: number }; bonus: Exclude<BonusKind, 'stars'> };
const PUNCH_DURATION = 230;

export class Adventure extends Phaser.Scene {
  private campaign: CampaignState = campaignState();
  private get level() { return levels[this.campaign.levelIndex]; }
  private transitioning = false;
  private hero!: Phaser.Physics.Arcade.Sprite;
  private monsters!: Phaser.Physics.Arcade.Group;
  private bricks!: Phaser.Physics.Arcade.StaticGroup;
  private powerStars!: Phaser.Physics.Arcade.Group;
  private powerGlow!: Phaser.GameObjects.Graphics;
  private powerUntil = 0;
  private powerSeconds = 0;
  private shieldCharges = 0;
  private magnetUntil = 0;
  private magnetSeconds = 0;
  private collectibles!: Phaser.Physics.Arcade.Group;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<'A' | 'D' | 'W' | 'F' | 'G' | 'R', Phaser.Input.Keyboard.Key>;
  private hud!: HTMLElement;
  private message!: HTMLElement;
  private arm!: Phaser.GameObjects.Graphics;
  private attackCaption?: Phaser.GameObjects.Text;
  private punches: Partial<Record<ArmSide, { direction: ArmAttack; at: number }>> = {};
  private score = 0;
  private rescued = 0;
  private checkpoint = 100;
  private attackAt = -1000;
  private attackRealAt = { left: -Infinity, right: -Infinity };
  private invincibleUntil = 0;
  private lastGrounded = -1000;
  private jumpQueued = -1000;
  private lastJump = false;
  private lastMagic = false;
  private lastDoubleMagic = false;
  private won = false;
  private alive = true;
  private face = 1;
  private onAttack = (event: Event) => {
    const result = this.magic((event as CustomEvent<AttackRequest | undefined>).detail);
    controls.dispatchEvent(new CustomEvent('attack-result', { detail: result }));
  };
  private onRestart = () => this.scene.restart(this.won ? campaignState() : this.campaign);
  private onResize = () => {
    this.cameras.main.setZoom(this.scale.height / 540);
    this.cameras.main.setBounds(0, 0, this.level.width, 540);
  };

  constructor() { super('adventure'); }

  init(data: Partial<CampaignState> = {}) {
    this.campaign = campaignState(data);
  }

  preload() {
    const frames: ('idle' | 'jump' | 'attack' | number)[] = ['idle', 'jump', 'attack', 0, 1, 2, 3];
    for (const frame of frames) {
      if (!this.textures.exists(`hero-${frame}`)) {
        this.load.svg(`hero-${frame}`, `data:image/svg+xml;base64,${btoa(heroSvg(frame))}`, { width: 256, height: 320 });
      }
    }
    for (const kind of ['blob', 'hopper', 'moth'] as const) {
      if (!this.textures.exists(`monster-${kind}`)) {
        this.load.svg(`monster-${kind}`, `data:image/svg+xml;base64,${btoa(monsterSvg(kind))}`, { width: 224, height: 200 });
      }
    }
  }

  create() {
    this.score = 0; this.rescued = 0; this.checkpoint = 100;
    this.attackAt = -1000; this.attackRealAt = { left: -Infinity, right: -Infinity }; this.invincibleUntil = 0; this.lastGrounded = -1000;
    this.jumpQueued = -1000; this.lastJump = false; this.lastMagic = false;
    this.won = false; this.alive = true; this.face = 1; this.punches = {};
    this.attackCaption = undefined;
    this.powerUntil = 0; this.powerSeconds = 0; this.lastDoubleMagic = false;
    this.shieldCharges = 0; this.magnetUntil = 0; this.magnetSeconds = 0; this.transitioning = false;
    this.physics.resume();
    this.cameras.main.resetFX();
    this.cameras.main.setBackgroundColor(this.level.theme.sky).fadeIn(350);
    document.body.dataset.ambience = this.level.theme.ambience;
    document.querySelector('#level-name')!.textContent = `${this.campaign.levelIndex + 1} / ${levels.length} · ${this.level.name}`;
    this.makeTextures();
    this.physics.world.setBounds(0, -400, this.level.width, 1200);
    this.cameras.main.setBounds(0, 0, this.level.width, 540);
    this.drawBackground();
    const platforms = this.physics.add.staticGroup();
    for (const [x, y, width] of this.level.platforms) {
      const height = y === 480 ? 90 : 28;
      const ground = this.add.rectangle(x + width / 2, y + height / 2, width, height, this.level.theme.soil);
      this.physics.add.existing(ground, true);
      platforms.add(ground);
      this.add.rectangle(x + width / 2, y + 6, width, 12, this.level.theme.grass);
      for (let tx = x + 20; tx < x + width; tx += 34) this.add.circle(tx, y + 5, 6, this.level.theme.grassLight);
    }
    this.hero = this.physics.add.sprite(100, 400, 'hero-idle').setDepth(5).setScale(0.275).setCollideWorldBounds(true);
    this.hero.setSize(146, 264).setOffset(55, 48);
    this.arm = this.add.graphics().setDepth(7);
    this.powerGlow = this.add.graphics().setDepth(4);
    this.physics.add.collider(this.hero, platforms);
    this.setupBricks(platforms);
    this.collectibles = this.physics.add.group({ allowGravity: false, immovable: true });
    for (const [x, y] of this.level.stars) {
      const star = this.collectibles.create(x, y, 'star') as Phaser.Physics.Arcade.Sprite;
      this.tweens.add({ targets: star, y: y - 7, duration: 850, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    this.physics.add.overlap(this.hero, this.collectibles, (_hero, item) => {
      const star = item as Phaser.Physics.Arcade.Sprite;
      if (!star.active) return;
      this.sparkle(star.x, star.y, 0xffe892);
      this.tweens.killTweensOf(star);
      star.destroy(); this.score++; this.updateHud();
    });
    this.monsters = this.physics.add.group();
    for (const [index, data] of this.level.monsters.entries()) {
      const monster = this.monsters.create(data.x, data.kind === 'moth' ? 365 : 435, `monster-${data.kind}`) as Monster;
      monster.patrol = data;
      monster.nextJump = this.time.now + 400 + index * 100;
      monster.setScale(0.32).setVelocityX(data.kind === 'hopper' ? -75 : -65).setSize(180, 138).setOffset(22, 52);
      if (data.kind === 'moth') (monster.body as Phaser.Physics.Arcade.Body).setAllowGravity(false);
    }
    this.physics.add.collider(this.monsters, platforms, undefined, item => (item as Monster).patrol.kind !== 'moth');
    this.physics.add.overlap(this.hero, this.monsters, (_hero, item) => {
      if (this.won || this.transitioning) return;
      if (this.time.now < this.powerUntil) { this.freeMonster(item as Monster); return; }
      if (this.time.now < this.invincibleUntil) return;
      if (this.shieldCharges > 0) {
        this.shieldCharges--;
        this.invincibleUntil = this.time.now + 1500;
        this.sparkle(this.hero.x, this.hero.y, 0x9edbff);
        const monster = item as Monster;
        monster.setVelocityX(-(monster.body as Phaser.Physics.Arcade.Body).velocity.x);
        this.updateHud();
        this.toast(`🛡 Le bouclier te protège ! ${this.shieldCharges} protection(s) restante(s).`);
        return;
      }
      this.invincibleUntil = this.time.now + 1800;
      this.hero.setVelocity(-this.face * 180, -250);
      this.cameras.main.shake(120, 0.003);
      this.toast('Oups ! Un petit rebond, et on continue.');
    });
    for (const x of this.level.checkpoints) {
      this.add.rectangle(x, 419, 6, 120, 0xf8f2d9);
      this.add.triangle(x + 30, 378, 0, 0, 55, 17, 0, 34, 0xffc971);
      this.add.text(x - 45, 490, 'REPAIRE DU DUO', { fontFamily: 'sans-serif', fontSize: '10px', color: this.level.theme.sign });
    }
    this.add.rectangle(this.level.finishX, 405, 82, 150, 0x9a72ce).setStrokeStyle(8, 0xc3a0ef);
    this.add.ellipse(this.level.finishX, 340, 90, 50, 0xc3a0ef);
    this.add.text(this.level.finishX - 32, 385, '✦', { fontSize: '68px', color: '#ffe28f' });
    this.add.text(this.level.finishX - 64, 495, this.campaign.levelIndex < levels.length - 1 ? 'VERS LE PROCHAIN MONDE' : 'LA MAISON MAGIQUE',
      { fontFamily: 'sans-serif', fontSize: '10px', color: this.level.theme.sign });
    this.hud = document.querySelector<HTMLElement>('#score')!;
    this.message = document.querySelector<HTMLElement>('#announcement')!;
    this.message.classList.remove('victory');
    this.message.hidden = true;
    this.updateHud();
    this.toast(`${this.campaign.levelIndex + 1} / ${levels.length} · ${this.level.name}\n${this.level.intro}`, 6500);
    this.cameras.main.startFollow(this.hero, true, 0.09, 0.09, -180, 0);
    this.onResize();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize);
    this.cursors = this.input.keyboard!.createCursorKeys();
    this.keys = this.input.keyboard!.addKeys('A,D,W,F,G,R') as typeof this.keys;
    controls.addEventListener('attack', this.onAttack);
    controls.addEventListener('restart', this.onRestart);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      controls.removeEventListener('attack', this.onAttack);
      controls.removeEventListener('restart', this.onRestart);
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize);
    });
  }

  update() {
    if (Phaser.Input.Keyboard.JustDown(this.keys.R)) { this.onRestart(); return; }
    const pad = this.input.gamepad?.gamepads.find(p => p?.connected);
    document.querySelector('#pad-status')!.textContent = pad ? `🎮 ${pad.id.slice(0, 35)} · prête` : '⌨ Clavier prêt · branchez une manette';
    if (this.won || this.transitioning) { this.hero.setVelocityX(0); this.arm.clear(); this.hero.setTexture('hero-idle').setRotation(0); return; }
    const body = this.hero.body as Phaser.Physics.Arcade.Body;
    const axis = pad?.axes[0]?.getValue() ?? 0;
    const left = this.cursors.left.isDown || this.keys.A.isDown || axis < -0.22 || !!pad?.left;
    const right = this.cursors.right.isDown || this.keys.D.isDown || axis > 0.22 || !!pad?.right;
    this.hero.setVelocityX(left === right ? 0 : left ? -245 : 245);
    if (left !== right && this.time.now - this.attackAt > PUNCH_DURATION) { this.face = left ? -1 : 1; this.hero.setFlipX(left); }
    const jump = this.cursors.space.isDown || this.cursors.up.isDown || this.keys.W.isDown || !!pad?.buttons[0]?.pressed;
    if (jump && !this.lastJump) this.jumpQueued = this.time.now;
    if (body.blocked.down) this.lastGrounded = this.time.now;
    if (this.time.now - this.jumpQueued < 130 && this.time.now - this.lastGrounded < 100) {
      this.hero.setVelocityY(-555); this.jumpQueued = -1000; this.lastGrounded = -1000;
    }
    if (!jump && this.lastJump && body.velocity.y < -230) this.hero.setVelocityY(-230);
    this.lastJump = jump;
    const magic = this.keys.F.isDown || !!pad?.buttons[2]?.pressed;
    if (magic && !this.lastMagic) this.magic();
    this.lastMagic = magic;
    const doubleMagic = this.keys.G.isDown || !!pad?.buttons[3]?.pressed;
    if (doubleMagic && !this.lastDoubleMagic) this.magic([{ x: -1, y: 0, arm: 'left' }, { x: 1, y: 0, arm: 'right' }]);
    this.lastDoubleMagic = doubleMagic;
    this.animateHero();
    this.updatePower();
    for (const child of this.monsters.getChildren()) {
      const monster = child as Monster;
      const body = monster.body as Phaser.Physics.Arcade.Body;
      const speed = monster.patrol.kind === 'hopper' ? 75 : 65;
      if (monster.x < monster.patrol.left) monster.setVelocityX(speed);
      if (monster.x > monster.patrol.right) monster.setVelocityX(-speed);
      if (monster.patrol.kind === 'hopper' && body.blocked.down && this.time.now >= monster.nextJump) {
        monster.setVelocityY(-370); monster.nextJump = this.time.now + 1250;
      } else if (monster.patrol.kind === 'moth') {
        monster.setY(365 + Math.sin(this.time.now / 450 + monster.patrol.x / 100) * 35);
        monster.setAngle(Math.sin(this.time.now / 130) * 7);
      }
      monster.setFlipX(body.velocity.x > 0);
    }
    if (this.hero.y > 650 && this.alive) {
      this.alive = false;
      this.hero.setPosition(this.checkpoint, 360).setVelocity(0, 0);
      this.invincibleUntil = this.time.now + 1800;
      this.time.delayedCall(100, () => { this.alive = true; });
      this.toast('Hop ! On revient au dernier drapeau.');
    }
    for (const x of this.level.checkpoints) {
      if (this.hero.x > x && this.checkpoint < x) {
        this.checkpoint = x + 20;
        this.sparkle(x, 380, 0xffd277); this.toast('Checkpoint ! Votre aventure est sauvegardée ici.');
      }
    }
    if (this.hero.x > this.level.finishX - 60) this.victory();
  }

  private magic(request?: AttackRequest): AttackResult {
    if (!this.hero) return { accepted: false, reason: 'not-ready' };
    if (this.won) return { accepted: false, reason: 'finished' };
    if (this.transitioning) return { accepted: false, reason: 'cooldown' };
    // Use real time, just like camera recognition: a slow rendered frame must
    // not stretch a 180 ms cooldown into several seconds.
    const realNow = performance.now();
    const attacks = resolveAttacks(request, this.face).filter(motion => realNow - this.attackRealAt[motion.arm] >= RAPID_ATTACK_INTERVAL_MS);
    if (!attacks.length) return { accepted: false, reason: 'cooldown' };
    const aim = attacks[0];
    if (Math.abs(aim.x) > 0.25) this.face = aim.x < 0 ? -1 : 1;
    this.hero.setFlipX(this.face < 0);
    this.attackAt = this.time.now;
    for (const motion of attacks) {
      this.attackRealAt[motion.arm] = realNow;
      this.punches[motion.arm] = { direction: motion, at: this.time.now };
      this.strike(motion);
    }
    this.animateHero();
    this.showAttackCaption(attacks);
    document.querySelector('#last-action')!.textContent = attacks.length === 2 ? '✦ Double attaque !'
      : `✦ Bras ${aim.arm === 'right' ? 'droit' : 'gauche'}`;
    return { accepted: true, reason: 'accepted' };
  }

  private strike(aim: ArmAttack) {
    const angle = Math.atan2(aim.y, aim.x);
    const swipe = this.add.graphics().setPosition(this.hero.x, this.hero.y).setRotation(angle).setDepth(8);
    const effect = { radius: 25, alpha: 1 };
    this.tweens.add({
      targets: effect, radius: 145, alpha: 0, duration: 380, ease: 'Cubic.out',
      onUpdate: () => {
        swipe.clear().lineStyle(13 * effect.alpha, 0xc39afa, effect.alpha * 0.5);
        swipe.beginPath(); swipe.arc(0, 0, effect.radius, -0.65, 0.65); swipe.strokePath();
        swipe.lineStyle(4, 0xfff0bc, effect.alpha);
        swipe.beginPath(); swipe.arc(0, 0, effect.radius + 5, -0.5, 0.5); swipe.strokePath();
      },
      onComplete: () => swipe.destroy(),
    });
    for (const child of [...this.monsters.getChildren()]) {
      const monster = child as Monster;
      if (isInAttackCone(monster.x - this.hero.x, monster.y - this.hero.y, aim)) {
        this.freeMonster(monster);
      }
    }
    for (const item of [...this.bricks.getChildren()]) {
      const brick = item as Brick;
      if (isInAttackCone(brick.x - this.hero.x, brick.y - this.hero.y, aim)) this.breakBrick(brick);
    }
  }

  private showAttackCaption(attacks: ArmAttack[]) {
    if (this.attackCaption) {
      this.tweens.killTweensOf(this.attackCaption);
      this.attackCaption.destroy();
    }
    const arrows = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
    const directions = attacks.map(aim => arrows[(Math.round(Math.atan2(aim.y, aim.x) / (Math.PI / 4)) + 8) % 8]).join(' ');
    const caption = this.add.text(this.hero.x, this.hero.y - 78, `${attacks.length === 2 ? 'DOUBLE ' : ''}POUF ${directions}`, {
      fontFamily: 'sans-serif', fontSize: '18px', fontStyle: 'bold',
      color: '#8055ac', stroke: '#fff9e8', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(9);
    this.attackCaption = caption;
    this.tweens.add({ targets: caption, y: caption.y - 24, alpha: 0, duration: 450, onComplete: () => {
      if (this.attackCaption === caption) this.attackCaption = undefined;
      caption.destroy();
    } });
  }

  private animateHero() {
    const elapsed = this.time.now - this.attackAt;
    const punching = Object.values(this.punches).some(punch => this.time.now - punch.at < PUNCH_DURATION);
    const body = this.hero.body as Phaser.Physics.Arcade.Body;
    const frame = punching ? 'attack' : !body.blocked.down ? 'jump'
      : Math.abs(body.velocity.x) > 10 ? Math.floor(this.time.now / 100) % 4 : 'idle';
    this.hero.setTexture(`hero-${frame}`);
    this.hero.setRotation(punching ? this.face * Math.sin(elapsed / PUNCH_DURATION * Math.PI) * 0.12 : 0);
    this.arm.clear().setPosition(this.hero.x, this.hero.y);
    if (!punching) return;
    for (const side of ['left', 'right'] as const) {
      const punch = this.punches[side];
      if (punch && this.time.now - punch.at < PUNCH_DURATION) this.drawPunch(side, punch);
      else {
        const restingX = armAnchorX(side);
        this.arm.lineStyle(13, 0x7351ab).lineBetween(restingX, 5, restingX * 1.35, 23);
        this.arm.fillStyle(0xf4c48f).fillCircle(restingX * 1.35, 25, 7);
        this.arm.fillStyle(armColors[side]).fillCircle(restingX * 1.35, 18, 5);
      }
    }
  }

  private drawPunch(side: ArmSide, punch: { direction: ArmAttack; at: number }) {
    const reach = 20 + 36 * Math.sin((this.time.now - punch.at) / PUNCH_DURATION * Math.PI);
    const shoulderX = armAnchorX(side);
    const aim = punch.direction;
    const x = shoulderX + aim.x * reach;
    const y = 6 + aim.y * reach;
    this.arm.lineStyle(16, 0x49345e).lineBetween(shoulderX, 6, x, y);
    this.arm.lineStyle(11, 0xa184da).lineBetween(shoulderX, 6, x, y);
    this.arm.fillStyle(0x49345e).fillCircle(x, y, 11);
    this.arm.fillStyle(0xffdca1).fillCircle(x, y, 9);
    this.arm.fillStyle(0xfff1c7).fillCircle(x - 2, y - 3, 3);
    this.arm.lineStyle(3, armColors[side], 0.9).strokeCircle(x, y, 15);
  }

  private updateHud() {
    const total = this.level.stars.length + this.level.bricks.filter(brick => brick.bonus === 'stars').length * BRICK_STAR_REWARD;
    this.hud.textContent = `★ ${this.score}/${total} · ♥ ${this.rescued}${this.powerSeconds ? ` · ⚡${this.powerSeconds}s` : ''}${this.shieldCharges ? ` · 🛡${this.shieldCharges}` : ''}${this.magnetSeconds ? ` · 🧲${this.magnetSeconds}s` : ''}`;
  }

  private setupBricks(platforms: Phaser.Physics.Arcade.StaticGroup) {
    this.bricks = this.physics.add.staticGroup();
    for (const data of this.level.bricks) {
      const brick = this.bricks.create(data.x, data.y, `brick-${data.bonus}`) as Brick;
      brick.bonus = data.bonus;
      brick.setScale(0.75).refreshBody();
    }
    this.physics.add.collider(this.hero, this.bricks, (_hero, item) => {
      const brick = item as Brick;
      if ((this.hero.body as Phaser.Physics.Arcade.Body).blocked.up && this.hero.y > brick.y) this.breakBrick(brick);
    });
    this.powerStars = this.physics.add.group();
    this.physics.add.collider(this.powerStars, platforms);
    this.physics.add.collider(this.powerStars, this.bricks);
    this.physics.add.overlap(this.hero, this.powerStars, (_hero, item) => this.collectPower(item as PowerStar));
  }

  private breakBrick(brick: Brick) {
    if (!brick.active) return;
    const { x, y, bonus } = brick;
    brick.destroy();
    this.sparkle(x, y, bonusColors[bonus]);
    if (bonus !== 'stars') {
      const range = bonusBounds(x, this.level.platforms);
      const star = this.powerStars.create(Math.min(x + 36, range.right), y - 45, bonus === 'power' ? 'power-star' : `${bonus}-bonus`) as PowerStar;
      star.range = range;
      star.bonus = bonus;
      star.setScale(0.75).setSize(46, 46).setOffset(9, 9);
      star.setVelocity(BONUS_SPEED, -170).setBounce(0.8, 0).setCollideWorldBounds(true).setDepth(6);
      (star.body as Phaser.Physics.Arcade.Body).setMaxVelocity(90, 500);
      this.toast(bonus === 'power' ? '★ Une étoile magique ! Attrape-la pour devenir invincible.'
        : bonus === 'shield' ? '🛡 Attrape la bulle bleue : elle protège de 3 contacts !'
        : '🧲 Attrape l’aimant vert : les étoiles viendront vers toi !');
    } else {
      this.score += BRICK_STAR_REWARD; this.updateHud();
      this.toast(`★ +${BRICK_STAR_REWARD} étoiles !`);
    }
  }

  private collectPower(star: PowerStar) {
    if (!star.active || this.won) return;
    const bonus = star.bonus;
    this.sparkle(star.x, star.y, 0xffee91);
    star.destroy();
    if (bonus === 'shield') {
      this.shieldCharges = SHIELD_CHARGES;
      this.toast('🛡 Bouclier activé ! Les 3 prochains contacts sont protégés.');
    } else if (bonus === 'magnet') {
      this.magnetUntil = this.time.now + MAGNET_DURATION_MS;
      this.magnetSeconds = Math.ceil(MAGNET_DURATION_MS / 1000);
      this.toast('🧲 Aimant activé ! Les étoiles proches viennent à toi pendant 12 secondes.');
    } else {
      this.powerUntil = this.time.now + POWER_DURATION_MS;
      this.powerSeconds = Math.ceil(POWER_DURATION_MS / 1000);
      this.toast('⚡ Super duo ! 8 secondes pour traverser les monstres !');
    }
    this.updateHud();
  }

  private freeMonster(monster: Monster) {
    if (!monster.active) return;
    this.sparkle(monster.x, monster.y, 0xf6b0e5);
    monster.destroy(); this.rescued++; this.updateHud();
  }

  private updatePower() {
    for (const item of this.powerStars.getChildren()) {
      const star = item as PowerStar;
      const body = star.body as Phaser.Physics.Arcade.Body;
      if (star.x <= star.range.left) star.setX(star.range.left + 1).setVelocityX(BONUS_SPEED);
      if (star.x >= star.range.right) star.setX(star.range.right - 1).setVelocityX(-BONUS_SPEED);
      if (Math.abs(body.velocity.x) < 10) star.setVelocityX(BONUS_SPEED);
      if (body.blocked.down) star.setVelocityY(-220);
      // Keep missed bonuses recoverable instead of losing them in pits.
      if (star.y > 650) star.setPosition(Phaser.Math.Clamp(star.x, star.range.left, star.range.right), 390).setVelocityY(-150);
      star.setAngle(Math.sin(this.time.now / 180) * 12);
    }
    const seconds = Math.ceil(Math.max(0, this.powerUntil - this.time.now) / 1000);
    if (seconds !== this.powerSeconds) { this.powerSeconds = seconds; this.updateHud(); }
    const magnetSeconds = Math.ceil(Math.max(0, this.magnetUntil - this.time.now) / 1000);
    if (magnetSeconds !== this.magnetSeconds) { this.magnetSeconds = magnetSeconds; this.updateHud(); }
    for (const item of this.collectibles.getChildren()) {
      const star = item as Phaser.Physics.Arcade.Sprite;
      const distance = Phaser.Math.Distance.Between(star.x, star.y, this.hero.x, this.hero.y);
      if (magnetSeconds > 0 && distance < MAGNET_RANGE && distance > 1) {
        this.tweens.killTweensOf(star);
        star.setVelocity((this.hero.x - star.x) / distance * 330, (this.hero.y - star.y) / distance * 330);
      } else star.setVelocity(0, 0);
    }
    this.powerGlow.clear();
    if (seconds > 0) {
      const color = Phaser.Display.Color.HSVToRGB((this.time.now / 1400) % 1, 0.45, 1).color;
      this.hero.setTint(color).setAlpha(1);
      this.powerGlow.fillStyle(0xffe6a1, 0.2).fillCircle(this.hero.x, this.hero.y + 5, 53);
      this.powerGlow.lineStyle(3, color, 0.8).strokeCircle(this.hero.x, this.hero.y + 5, 49 + Math.sin(this.time.now / 100) * 3);
    } else {
      this.hero.clearTint().setAlpha(this.time.now < this.invincibleUntil ? (Math.sin(this.time.now / 55) > 0 ? 0.4 : 1) : 1);
      if (this.shieldCharges > 0) {
        this.powerGlow.fillStyle(0x9edbff, 0.13).fillCircle(this.hero.x, this.hero.y, 52);
        this.powerGlow.lineStyle(3, 0xa2dfff, 0.8).strokeCircle(this.hero.x, this.hero.y, 52);
      }
    }
    if (magnetSeconds > 0) this.powerGlow.lineStyle(2, 0xa5ffe0, 0.3).strokeCircle(this.hero.x, this.hero.y, 68 + Math.sin(this.time.now / 160) * 5);
  }

  private toast(text: string, duration = 3000) {
    this.message.textContent = text; this.message.hidden = false;
    const original = text;
    this.time.delayedCall(duration, () => { if (!this.won && this.message.textContent === original) this.message.hidden = true; });
  }

  private victory() {
    if (this.won || this.transitioning) return;
    const next = nextStage(this.campaign, this.score, this.rescued);
    if (next) {
      this.transitioning = true;
      this.physics.pause();
      this.hero.setVelocity(0, 0);
      this.arm.clear();
      this.message.textContent = `BRAVO LE DUO !\nEn route pour ${levels[next.levelIndex].name}…`;
      this.message.hidden = false; this.message.classList.add('victory');
      this.time.delayedCall(1000, () => this.cameras.main.fadeOut(400));
      this.time.delayedCall(1500, () => this.scene.restart(next));
      return;
    }
    this.won = true;
    this.physics.pause();
    this.message.textContent = `LES 3 MONDES SONT LIBÉRÉS !\n${this.campaign.bankedScore + this.score} étoiles · ${this.campaign.bankedRescued + this.rescued} copains libérés\n↻ Rejouer pour une nouvelle aventure`;
    this.message.hidden = false; this.message.classList.add('victory');
    for (let i = 0; i < 10; i++) this.time.delayedCall(i * 180, () => this.sparkle(this.hero.x + Phaser.Math.Between(-150, 150), Phaser.Math.Between(160, 360), Phaser.Display.Color.RandomRGB().color));
  }

  private sparkle(x: number, y: number, color: number) {
    for (let i = 0; i < 12; i++) {
      const bit = this.add.circle(x, y, Phaser.Math.Between(3, 7), color).setDepth(12);
      this.tweens.add({ targets: bit, x: x + Phaser.Math.Between(-75, 75), y: y + Phaser.Math.Between(-85, 35), alpha: 0, duration: 650, onComplete: () => bit.destroy() });
    }
  }

  private makeTextures() {
    if (this.textures.exists('star')) return;
    const g = this.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0xffcf56);
    const points = Array.from({ length: 10 }, (_, i) => {
      const angle = -Math.PI / 2 + i * Math.PI / 5; const r = i % 2 ? 8 : 17;
      return new Phaser.Math.Vector2(20 + Math.cos(angle) * r, 20 + Math.sin(angle) * r);
    });
    g.fillPoints(points, true); g.generateTexture('star', 40, 40); g.clear();
    for (const bonus of ['power', 'stars', 'shield', 'magnet'] as const) {
      g.fillStyle(0x86563d).fillRoundedRect(1, 3, 62, 60, 8);
      g.fillStyle(bonusColors[bonus]).fillRoundedRect(3, 1, 58, 57, 7);
      g.lineStyle(3, bonus === 'power' ? 0xffe49a : 0xeeb98a).strokeRoundedRect(7, 5, 50, 46, 5);
      g.lineStyle(2, 0x996a48, 0.6).lineBetween(4, 33, 60, 33);
      g.lineBetween(19, 34, 19, 56); g.lineBetween(44, 3, 44, 32);
      if (bonus === 'power') {
        g.fillStyle(0xfff0b1);
        const star = points.map(p => new Phaser.Math.Vector2(32 + (p.x - 20) * 0.95, 29 + (p.y - 20) * 0.95));
        g.fillPoints(star, true);
      } else if (bonus === 'shield') {
        g.fillStyle(0xe4f6ff).fillPoints([
          new Phaser.Math.Vector2(32, 13), new Phaser.Math.Vector2(47, 19),
          new Phaser.Math.Vector2(43, 35), new Phaser.Math.Vector2(32, 45),
          new Phaser.Math.Vector2(21, 35), new Phaser.Math.Vector2(17, 19),
        ], true);
      } else if (bonus === 'magnet') {
        g.lineStyle(8, 0xe2fff3).beginPath().arc(32, 28, 12, 0, Math.PI).strokePath();
        g.fillStyle(0xe2fff3).fillRect(16, 16, 8, 13).fillRect(40, 16, 8, 13);
      }
      g.generateTexture(`brick-${bonus}`, 64, 64); g.clear();
    }
    const powerPoints = points.map(p => new Phaser.Math.Vector2(32 + (p.x - 20) * 1.65, 32 + (p.y - 20) * 1.65));
    g.fillStyle(0xffe26e).fillPoints(powerPoints, true);
    g.lineStyle(3, 0xfff5c2).strokePoints(powerPoints, true);
    g.fillStyle(0x6a4b64).fillRoundedRect(25, 26, 4, 10, 2).fillRoundedRect(36, 26, 4, 10, 2);
    g.generateTexture('power-star', 64, 64); g.clear();
    for (const bonus of ['shield', 'magnet'] as const) {
      g.fillStyle(bonusColors[bonus], 0.85).fillCircle(32, 32, 28);
      g.lineStyle(3, 0xe4fff6).strokeCircle(32, 32, 27);
      if (bonus === 'shield') {
        g.fillStyle(0xe9f9ff).fillPoints([
          new Phaser.Math.Vector2(32, 13), new Phaser.Math.Vector2(47, 20),
          new Phaser.Math.Vector2(43, 38), new Phaser.Math.Vector2(32, 49),
          new Phaser.Math.Vector2(21, 38), new Phaser.Math.Vector2(17, 20),
        ], true);
        g.lineStyle(3, 0x7bb3df).lineBetween(32, 19, 32, 41);
      } else {
        g.lineStyle(11, 0xf1ffef).beginPath().arc(32, 32, 13, 0, Math.PI).strokePath();
        g.fillStyle(0xf1ffef).fillRect(14, 17, 11, 15).fillRect(39, 17, 11, 15);
        g.fillStyle(0x8173b6).fillRect(14, 15, 11, 7).fillRect(39, 15, 11, 7);
      }
      g.generateTexture(`${bonus}-bonus`, 64, 64); g.clear();
    }
    g.destroy();
  }

  private drawBackground() {
    const theme = this.level.theme;
    this.add.circle(780, 80, 46, theme.ambience === 'night' ? 0xe2ecce : theme.ambience === 'sunset' ? 0xffd496 : 0xffe9a1).setScrollFactor(0.08);
    if (theme.ambience === 'night') {
      this.add.circle(765, 69, 10, 0xc3d2c2).setScrollFactor(0.08);
      for (let i = 0; i < 80; i++) this.add.circle((i * 193) % this.level.width, 30 + (i * 43) % 230, i % 3 ? 1.5 : 2.5, 0xe9f1d5, 0.7).setScrollFactor(0.15);
    }
    for (let x = 0; x < this.level.width; x += 350) {
      this.add.ellipse(x + 150, 460, 520, 360, theme.farHill).setScrollFactor(0.35);
      this.add.ellipse(x + 90, 500, 360, 280, theme.nearHill).setScrollFactor(0.55);
      const cloudX = x + 150;
      this.add.ellipse(cloudX, 100 + x % 100, 130, 32, theme.cloud, 0.65).setScrollFactor(0.2);
      this.add.ellipse(cloudX - 18, 86 + x % 100, 62, 45, theme.cloud, 0.65).setScrollFactor(0.2);
      if (theme.ambience === 'night') {
        this.add.rectangle(x + 170, 390, 24, 180, 0x395064).setScrollFactor(0.6);
        this.add.ellipse(x + 170, 295, 155, 150, 0x3c7777, 0.65).setScrollFactor(0.6);
        const light = this.add.circle(x + 90, 260 + x % 100, 4, 0xd4ffb2, 0.8).setScrollFactor(0.65);
        this.tweens.add({ targets: light, alpha: 0.2, duration: 900 + x % 700, yoyo: true, repeat: -1 });
      }
    }
    for (let x = 40; x < this.level.width; x += 175) {
      if (!this.level.platforms.some(([left, y, width]) => y === 480 && x >= left && x <= left + width)) continue;
      this.add.rectangle(x, 455, 4, 35, theme.grass);
      this.add.circle(x, 435, 9, x % 2 ? theme.flower : theme.grassLight);
      this.add.circle(x, 435, 3, 0xfff3be);
    }
  }
}
