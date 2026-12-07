import { HandMotion, spring, solveArm, clamp, mix, type Point, type ArmPose } from './ggbondMotion';
import { CompanionArt, type PetExpression } from './companionArt';
import { beginMeshBatch, endMeshBatch } from './textureMesh';
import { GazeMotion } from './gazeMotion';
import { petAudio } from './petAudio';

export interface PetLayout {
  logicalW: number;
  kbCenterX: number;
  kbCenterY: number;
  kbWidth: number;
  kbHeight: number;
  kbTiltRad: number;
  mouseCenterX: number;
  mouseCenterY: number;
  mouseAngle: number;
  mouseBtnX: number;
  mouseBtnY: number;
  mouseNX: number;
  mouseNY: number;
  mouseLeft: boolean;
  mouseRight: boolean;
  mouseMiddle: boolean;
  mouseScroll: number;
  mouseActiveAt: number;
  privacyMode: boolean;
  privacyTypingAt: number;
  is108: boolean;
}

export type EatPhase = 'idle' | 'confirm' | 'eat' | 'chew' | 'laugh' | 'spin' | 'return';

interface Reaction {
  level: number;
  at: number;
  until: number;
  title: string;
}

export class GGBondRenderer {
  public gaze = new GazeMotion();
  public onEatBubble: ((text: string) => void) | null = null;
  public onSpawnCrowd: (() => void) | null = null;
  public canvasCrowdEnabled = false;

  private art = new CompanionArt();
  private left = new HandMotion('left', { x: 154, y: 300 });
  private right = new HandMotion('right', { x: 278, y: 300 });
  private shift = 0;
  private shiftV = 0;
  private tilt = 0;
  private tiltV = 0;
  private bob = 0;
  private bobV = 0;
  private lastKey = -1e6;
  private held = new Set<number>();
  private count = 0;
  private best = 0;
  private reaction: Reaction | null = null;
  private comboUntil = 0;
  private lastPeak = 0;
  private configured = '';
  private now = 0;
  private bodyX = 214;
  private bodyY = 346;
  private lastLayout: PetLayout | null = null;
  private leftPose: ArmPose | null = null;
  private rightPose: ArmPose | null = null;
  private prevContacts = 0;
  private vertices: Record<'left' | 'right', Point[]> = { left: [], right: [] };

  // File-eating state machine (ported from naiwa-file-deleter)
  public eatPhase: EatPhase = 'idle';
  private eatStartAt = 0;
  private eatFileName = '';
  private eatGulpPlayed = false;
  private eatSwallowCb: (() => void) | null = null;
  private eatChewBeat = -1;
  private eatSpinAngle = 0;
  private eatScale = 1;
  private eatOffsetX = 0;
  private eatOffsetY = 0;

  // Interactive states (priority: eat > airborne/cry > headSeq > bellyLaugh > stuffed > sleep > hungry > typing)
  private bellyLaughAt = -1e6;
  private bellyLaughUntil = -1e6;
  private headSeqAt = -1e6;
  private headSeqUntil = -1e6;
  private headSeqStage = -1;
  private stuffedAt = -1e6;
  private stuffedUntil = -1e6;
  private landCryAt = -1e6;
  private landCryUntil = -1e6;
  private hungry = false;
  private sleeping = false;
  private airborne = false;
  private airborneTilt = 0;
  private edgePeek = false;
  private stageThrowX = 0;
  private stageThrowY = 0;
  private stageThrowTilt = 0;
  private crowdStartAt = -1e6;
  private crowdUntil = -1e6;

  public get ready(): boolean {
    return this.art.ready;
  }

  public get isEatingActive(): boolean {
    return this.eatPhase !== 'idle';
  }

  public get isHungry(): boolean {
    return this.hungry;
  }

  public get isSleeping(): boolean {
    return this.sleeping;
  }

  public get isAirborne(): boolean {
    return this.airborne;
  }

  public get isEdgePeek(): boolean {
    return this.edgePeek;
  }

  public triggerBellyLaugh(): void {
    const now = performance.now();
    this.sleeping = false;
    this.bellyLaughAt = now;
    this.bellyLaughUntil = now + 1800;
    this.bobV -= 16;
    petAudio.playLaugh();
    this.onEatBubble?.('哈哈哈别挠痒痒！');
  }

  public triggerHeadSequence(): void {
    const now = performance.now();
    this.sleeping = false;
    this.headSeqAt = now;
    this.headSeqUntil = now + 2000;
    this.headSeqStage = 0;
    this.bobV += 10;
    this.onEatBubble?.('起势…');
  }

  public triggerStuffed(): void {
    const now = performance.now();
    this.sleeping = false;
    this.stuffedAt = now;
    this.stuffedUntil = now + 2200;
    this.bobV -= 14;
    petAudio.playLaugh();
    this.onEatBubble?.('吃撑啦！嗝～胖成球了！');
  }

  public setHungry(hungry: boolean): void {
    this.hungry = hungry;
  }

  public setSleep(sleeping: boolean): void {
    this.sleeping = sleeping;
  }

  public wakeUp(): void {
    if (this.sleeping) {
      this.sleeping = false;
      this.bobV -= 6;
    }
  }

  public setAirborne(active: boolean, dragTilt?: number): void {
    this.airborne = active;
    this.airborneTilt = dragTilt ?? 0;
    if (active) this.sleeping = false;
  }

  public triggerLandCry(): void {
    const now = performance.now();
    this.airborne = false;
    this.sleeping = false;
    this.landCryAt = now;
    this.landCryUntil = now + 2400;
    this.bobV += 18;
    petAudio.playCry();
    this.onEatBubble?.('呜呜呜摔疼了！');
  }

  public setEdgePeek(peek: boolean): void {
    this.edgePeek = peek;
    if (peek) this.sleeping = false;
  }

  public setStageThrowOffset(dx: number, dy: number, tilt?: number): void {
    this.stageThrowX = dx;
    this.stageThrowY = dy;
    this.stageThrowTilt = tilt ?? 0;
  }

  public hitTestPoint(lx: number, ly: number): 'head' | 'belly' | 'other' {
    const s = this.eatScale;
    const dx = Math.abs(lx - this.bodyX);
    if (ly >= this.bodyY - 255 * s && ly <= this.bodyY - 155 * s && dx <= 62 * s) {
      return 'head';
    }
    if (ly > this.bodyY - 155 * s && ly <= this.bodyY - 15 * s && dx <= 72 * s) {
      return 'belly';
    }
    return 'other';
  }

  public startConfirmEat(fileName: string): void {
    this.eatPhase = 'confirm';
    this.eatFileName = fileName;
    this.eatStartAt = performance.now();
    this.eatSpinAngle = 0;
    this.eatScale = 1;
    this.eatOffsetX = 0;
    this.eatOffsetY = 0;
  }

  public cancelEat(): void {
    this.eatPhase = 'idle';
    this.eatSwallowCb = null;
    this.eatSpinAngle = 0;
    this.eatScale = 1;
    this.eatOffsetX = 0;
    this.eatOffsetY = 0;
  }

  public startSwallow(fileName: string, onSwallowReady?: () => void): void {
    this.eatPhase = 'eat';
    this.eatFileName = fileName;
    this.eatStartAt = performance.now();
    this.eatGulpPlayed = false;
    this.eatSwallowCb = onSwallowReady ?? null;
    this.onEatBubble?.('啊——张嘴！');
  }

  public startChew(): void {
    this.eatPhase = 'chew';
    this.eatStartAt = performance.now();
    this.eatChewBeat = 0;
    this.onEatBubble?.('吧唧…吧唧…吧唧…');
    petAudio.playBaji();
  }

  public failEat(): void {
    this.bellyLaughUntil = -1e6;
    this.headSeqUntil = -1e6;
    this.headSeqStage = -1;
    this.stuffedUntil = -1e6;
    this.landCryUntil = -1e6;
    this.crowdUntil = -1e6;
    this.sleeping = false;
    this.airborne = false;
    this.airborneTilt = 0;
    this.edgePeek = false;
    this.stageThrowX = 0;
    this.stageThrowY = 0;
    this.stageThrowTilt = 0;
    this.cancelEat();
  }

  public onPrivacyModeChanged(active: boolean): void {
    if (active) {
      this.held.clear();
      this.left.held.clear();
      this.right.held.clear();
      this.count = 0;
      this.reaction = null;
      this.comboUntil = 0;
    }
  }

  public onPrivacyTyping(): void {
    this.bobV += 4;
  }

  public resetLeftHandForMouse(): void {
    this.left.held.clear();
    this.left.lastKeyAt = -1e6;
  }

  public reset(): void {
    this.gaze.reset();
    this.configured = '';
    this.held.clear();
    this.count = 0;
    this.lastKey = -1e6;
    this.reaction = null;
    this.comboUntil = 0;
    this.bellyLaughUntil = -1e6;
    this.headSeqUntil = -1e6;
    this.headSeqStage = -1;
    this.stuffedUntil = -1e6;
    this.landCryUntil = -1e6;
    this.crowdUntil = -1e6;
    this.sleeping = false;
    this.airborne = false;
    this.airborneTilt = 0;
    this.edgePeek = false;
    this.stageThrowX = 0;
    this.stageThrowY = 0;
    this.stageThrowTilt = 0;
    this.cancelEat();
  }

  public onKeyDown(vk: number, pt: Point, layout: PetLayout, repeat: boolean): void {
    if (layout.privacyMode || repeat || this.held.has(vk)) return;
    const now = performance.now();
    this.held.add(vk);
    const mouseBusy = layout.mouseLeft || layout.mouseRight || now - layout.mouseActiveAt < 650;
    const hand = mouseBusy ? this.right : pt.x < layout.kbCenterX ? this.left : this.right;
    hand.key(vk, pt, now);
    this.bobV += 4;

    if (
      ![16, 17, 18, 20, 91, 92, 160, 161, 162, 163, 164, 165, 27, 37, 38, 39, 40].includes(vk) &&
      ![17, 18, 91, 92, 162, 163, 164, 165].some((k) => this.held.has(k))
    ) {
      if (now - this.lastKey > 2500) this.count = 0;
      this.count++;
      this.best = Math.max(this.best, this.count);
      this.lastKey = now;
      this.comboUntil = now + 2500;
      if ([10, 30, 60, 100].includes(this.count) || (this.count > 100 && this.count % 100 === 0)) {
        const level = this.count;
        this.reaction = {
          level,
          at: now,
          until: now + (level >= 60 ? 3000 : 1800),
          title: level === 10 ? '好耶' : level === 30 ? '停不下来' : level === 60 ? '再来一点' : '太厉害了',
        };
      }
    }
  }

  public onKeyUp(vk: number): void {
    this.held.delete(vk);
    const now = performance.now();
    this.left.up(vk, now);
    this.right.up(vk, now);
  }

  private updateEatMachine(now: number): void {
    this.eatSpinAngle = 0;
    this.eatScale = 1;
    this.eatOffsetX = 0;
    this.eatOffsetY = 0;

    if (this.eatPhase === 'eat') {
      const age = now - this.eatStartAt;
      if (!this.eatGulpPlayed && age >= 380) {
        this.eatGulpPlayed = true;
        petAudio.playGulp();
      }
      if (age >= 680) {
        const cb = this.eatSwallowCb;
        this.eatSwallowCb = null;
        if (cb) cb();
        else this.startChew();
      }
    } else if (this.eatPhase === 'chew') {
      const age = now - this.eatStartAt;
      const beat = Math.floor(age / 260);
      if (beat !== this.eatChewBeat) {
        this.eatChewBeat = beat;
        this.bobV += 14;
      }
      if (age >= 1150) {
        this.eatPhase = 'laugh';
        this.eatStartAt = now;
        this.onEatBubble?.('嗝～真香！\n哇哈哈哈哈哈！');
        petAudio.playLaugh();
      }
    } else if (this.eatPhase === 'laugh') {
      const age = now - this.eatStartAt;
      this.eatOffsetY = -Math.abs(Math.sin(age * 0.014)) * 5;
      if (age >= 1450) {
        this.eatPhase = 'spin';
        this.eatStartAt = now;
        this.onEatBubble?.('');
      }
    } else if (this.eatPhase === 'spin') {
      const t = clamp((now - this.eatStartAt) / 650, 0, 1);
      const ease = t * t;
      this.eatSpinAngle = t * Math.PI * 3.2;
      this.eatOffsetX = ease * 210;
      this.eatOffsetY = -ease * 220;
      this.eatScale = Math.max(0.15, 1 - ease * 0.75);
      if (t >= 1) {
        this.eatPhase = 'return';
        this.eatStartAt = now;
      }
    } else if (this.eatPhase === 'return') {
      const t = clamp((now - this.eatStartAt) / 420, 0, 1);
      const overshoot = 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 1.4);
      this.eatScale = mix(0.25, 1, clamp(overshoot, 0.2, 1.08));
      this.eatOffsetY = (1 - t) * -28;
      if (t >= 1) {
        this.eatPhase = 'idle';
        this.eatScale = 1;
        this.eatOffsetY = 0;
      }
    }
  }

  private activeExpression(now: number): PetExpression {
    if (this.eatPhase === 'confirm' || this.eatPhase === 'eat') return 'mouth';
    if (this.eatPhase === 'chew') {
      return Math.floor((now - this.eatStartAt) / 220) % 2 === 0 ? 'chew' : 'mouth';
    }
    if (this.eatPhase === 'laugh' || this.eatPhase === 'spin') return 'laugh';
    if (this.airborne || now < this.landCryUntil) return 'cry';
    if (now < this.headSeqUntil) {
      const age = now - this.headSeqAt;
      if (age < 600) return 'idle';
      if (age < 1300) return 'cry';
      return 'mouth';
    }
    if (now < this.bellyLaughUntil) return 'laugh';
    if (now < this.stuffedUntil) return 'laugh';
    if (this.sleeping) return 'sleep';
    if (this.hungry) return 'cry';
    if (this.reaction && this.reaction.level >= 30) return 'laugh';
    return 'idle';
  }

  private updateInteractiveTimers(now: number): void {
    if (this.headSeqStage >= 0) {
      const age = now - this.headSeqAt;
      if (age >= 2000) {
        this.headSeqStage = -1;
        this.headSeqUntil = -1e6;
        this.onEatBubble?.('');
        this.onSpawnCrowd?.();
        petAudio.playDance(6000);
        if (this.canvasCrowdEnabled) {
          this.crowdStartAt = now;
          this.crowdUntil = now + 6000;
        }
      } else {
        const nextStage = age < 600 ? 0 : age < 1300 ? 1 : 2;
        if (nextStage !== this.headSeqStage) {
          this.headSeqStage = nextStage;
          this.bobV += nextStage === 1 ? 12 : -10;
          this.onEatBubble?.(nextStage === 1 ? '哼！别敲我头！' : '喂？摇人过来！');
        }
      }
    }
  }

  public update(dt: number, now: number, l: PetLayout): void {
    this.now = now;
    this.lastLayout = l;
    dt = clamp(dt, 0.001, 0.05);
    this.gaze.update(dt, l.mouseNX, l.mouseNY, l.privacyMode);

    const config = `${l.is108}-${l.kbCenterX}-${l.kbWidth}`;
    if (config !== this.configured) {
      this.configured = config;
      this.shift = 0;
      this.shiftV = 0;
      this.bodyX = l.kbCenterX - 10;
      this.bodyY = 346;
      this.left.reset(now, { x: this.bodyX - 48, y: 300 });
      this.right.reset(now, { x: this.bodyX + 48, y: 300 });
    }

    if (this.count && now - this.lastKey > 2500) {
      this.lastPeak = this.count;
      this.count = 0;
      this.comboUntil = now + 1250;
      if (this.lastPeak >= 30) {
        this.reaction = { level: 0, at: now, until: now + 1200, title: '啊？断了？' };
      }
    }
    if (this.reaction && now > this.reaction.until) this.reaction = null;

    this.updateEatMachine(now);
    this.updateInteractiveTimers(now);

    const inHeadSeq = now < this.headSeqUntil;
    const inBellyLaugh = now < this.bellyLaughUntil;
    const inStuffed = now < this.stuffedUntil;
    const inLandCry = now < this.landCryUntil;

    const mouse = !l.privacyMode && (l.mouseLeft || l.mouseRight || l.mouseMiddle || now - l.mouseActiveAt < 650);
    const lt = this.left.isTyping(now) && !mouse;
    const rt = this.right.isTyping(now);
    const base = l.kbCenterX - 10;
    let destination = base;
    let desiredTilt = 0;

    if (this.eatPhase !== 'idle') {
      destination = base;
      desiredTilt = this.eatPhase === 'laugh' ? Math.sin(now * 0.018) * 0.05 : 0;
    } else if (this.airborne) {
      destination = base;
      desiredTilt = this.airborneTilt + Math.sin(now * 0.012) * 0.08;
    } else if (inLandCry) {
      destination = base;
      desiredTilt = Math.sin(now * 0.024) * 0.04;
    } else if (inHeadSeq) {
      destination = base;
      desiredTilt = this.headSeqStage === 1 ? Math.sin(now * 0.028) * 0.06 : this.headSeqStage === 0 ? -0.03 : 0.04;
    } else if (inBellyLaugh) {
      destination = base;
      desiredTilt = Math.sin(now * 0.02) * 0.06;
    } else if (inStuffed) {
      destination = base;
      desiredTilt = Math.sin(now * 0.012) * 0.04;
    } else if (mouse) {
      destination = rt ? (l.mouseBtnX + this.right.target.x) * 0.5 : base - (l.is108 ? 110 : 58);
      desiredTilt = -0.04 + (l.mouseNX - 0.5) * 0.04;
    } else if (lt || rt) {
      const targetX = lt && rt ? (this.left.target.x + this.right.target.x) * 0.5 : lt ? this.left.target.x + 48 : this.right.target.x - 48;
      destination = mix(base, targetX, 0.65);
      desiredTilt = clamp((targetX - base) / 100, -1, 1) * 0.045;
    }

    destination = clamp(destination, base - (l.is108 ? 135 : 92), base + (l.is108 ? 105 : 65));
    if (this.edgePeek && this.eatPhase === 'idle' && !this.airborne) {
      destination = l.logicalW - 14;
      desiredTilt = -0.22;
    } else if (this.sleeping && this.eatPhase === 'idle' && !this.airborne && !inLandCry && !inHeadSeq && !inBellyLaugh && !inStuffed) {
      destination = base;
      desiredTilt = 0.06;
    }
    if (l.privacyMode) {
      destination = base;
      desiredTilt = Math.sin(now * 0.003) * 0.012;
    }

    [this.shift, this.shiftV] = spring(this.shift, this.shiftV, destination - base, 11, dt);
    [this.tilt, this.tiltV] = spring(this.tilt, this.tiltV, desiredTilt, 13, dt);
    [this.bob, this.bobV] = spring(this.bob, this.bobV, 0, 18, dt);

    const extraY = inBellyLaugh
      ? -Math.abs(Math.sin((now - this.bellyLaughAt) * 0.018)) * 7
      : inStuffed
        ? -Math.abs(Math.sin((now - this.stuffedAt) * 0.012)) * 5
        : this.sleeping
          ? Math.sin(now * 0.0018) * 1.5
          : 0;
    const stuffedScale = inStuffed ? 1 + Math.abs(Math.sin((now - this.stuffedAt) * 0.012)) * 0.07 : 1;
    const activeScale = this.eatScale * stuffedScale;

    this.bodyX = base + this.shift + this.eatOffsetX + this.stageThrowX;
    this.bodyY = 346 + this.bob + Math.sin(now * 0.0022) * 0.7 + this.eatOffsetY + extraY + this.stageThrowY;

    const origin = { x: this.bodyX, y: this.bodyY };
    const effectiveTilt = this.tilt + this.eatSpinAngle + this.stageThrowTilt;
    const shL = this.art.shoulder('left', origin, effectiveTilt, activeScale);
    const shR = this.art.shoulder('right', origin, effectiveTilt, activeScale);

    const restY = 310;
    let leftTarget = { x: shL.x - 10, y: restY };
    let rightTarget = { x: shR.x + 10, y: restY };
    let lm: Parameters<HandMotion['update']>[3] = 'idle';
    let rm: Parameters<HandMotion['update']>[3] = 'idle';

    if (l.privacyMode) {
      leftTarget = this.art.point(this.art.profile.eyes[0], origin, effectiveTilt, activeScale);
      rightTarget = this.art.point(this.art.profile.eyes[1], origin, effectiveTilt, activeScale);
      lm = rm = 'privacy';
    } else if (this.eatPhase === 'laugh' || this.eatPhase === 'spin') {
      const wave = Math.sin(now * 0.018) * 9;
      leftTarget = { x: shL.x - 24, y: shL.y - 44 + wave };
      rightTarget = { x: shR.x + 24, y: shR.y - 44 - wave };
      lm = rm = 'cheer';
    } else if (this.eatPhase === 'confirm' || this.eatPhase === 'eat') {
      leftTarget = { x: shL.x - 16, y: shL.y + 42 };
      rightTarget = { x: shR.x + 16, y: shR.y + 42 };
    } else if (this.airborne) {
      const wave = Math.sin(now * 0.022) * 10;
      leftTarget = { x: shL.x - 26, y: shL.y - 36 + wave };
      rightTarget = { x: shR.x + 26, y: shR.y - 36 - wave };
      lm = rm = 'cheer';
    } else if (inLandCry) {
      leftTarget = { x: shL.x - 14, y: shL.y - 22 };
      rightTarget = { x: shR.x + 14, y: shR.y - 22 };
    } else if (inHeadSeq) {
      if (this.headSeqStage === 2) {
        rightTarget = { x: shR.x + 12, y: shR.y - 42 };
        rm = 'cheer';
      } else if (this.headSeqStage === 1) {
        leftTarget = { x: shL.x - 20, y: shL.y - 32 };
        rightTarget = { x: shR.x + 20, y: shR.y - 32 };
        lm = rm = 'cheer';
      }
    } else if (inBellyLaugh || inStuffed) {
      const wave = Math.sin(now * 0.02) * 8;
      leftTarget = { x: shL.x - 24, y: shL.y - 40 + wave };
      rightTarget = { x: shR.x + 24, y: shR.y - 40 - wave };
      lm = rm = 'cheer';
    } else {
      if (mouse) {
        leftTarget = {
          x: l.mouseCenterX + Math.sin(l.mouseAngle) * 10.5,
          y: l.mouseCenterY - Math.cos(l.mouseAngle) * 10.5,
        };
        lm = 'mouse';
      } else if (lt) {
        leftTarget = this.left.target;
        lm = 'key';
      }
      if (rt) {
        rightTarget = this.right.target;
        rm = 'key';
      }
      if (this.reaction && this.reaction.level >= 60 && now - this.reaction.at > 180) {
        const wave = Math.sin((now - this.reaction.at) * 0.009) * 6;
        if (lm === 'idle') {
          leftTarget = { x: shL.x - 24, y: shL.y - 48 + wave };
          lm = 'cheer';
        }
        if (rm === 'idle' && this.reaction.level >= 100) {
          rightTarget = { x: shR.x + 24, y: shR.y - 48 - wave };
          rm = 'cheer';
        }
      }
    }

    this.left.update(dt, now, leftTarget, lm);
    this.right.update(dt, now, rightTarget, rm);
    const contacts = this.left.contactSerial + this.right.contactSerial;
    if (contacts !== this.prevContacts) {
      this.prevContacts = contacts;
      this.bobV += 9;
    }

    this.leftPose = solveArm(shL, this.left.pos, 'left', this.left.squash, this.left.palmAngle);
    this.rightPose = solveArm(shR, this.right.pos, 'right', this.right.squash, this.right.palmAngle);
  }

  private activeScale(now: number): number {
    const inStuffed = this.eatPhase === 'idle' && now < this.stuffedUntil;
    const stuffedScale = inStuffed ? 1 + Math.abs(Math.sin((now - this.stuffedAt) * 0.012)) * 0.07 : 1;
    return this.eatScale * stuffedScale;
  }

  public renderBody(ctx: CanvasRenderingContext2D, now: number, l: PetLayout): void {
    if (!this.ready) return;
    ctx.save();
    if (this.eatPhase !== 'spin' && !this.airborne && this.stageThrowX === 0 && this.stageThrowY === 0) {
      ctx.beginPath();
      ctx.rect(0, 0, l.logicalW, 440);
      ctx.clip();
    }
    this.art.drawBody(
      ctx,
      { x: this.bodyX, y: this.bodyY },
      this.tilt + this.eatSpinAngle + this.stageThrowTilt,
      this.gaze,
      this.activeExpression(now),
      this.activeScale(now),
    );
    ctx.restore();
  }

  private drawFlyingFile(ctx: CanvasRenderingContext2D, now: number): void {
    const t = clamp((now - this.eatStartAt) / 680, 0, 1);
    const ease = 1 - Math.pow(1 - t, 2);
    const origin = { x: this.bodyX, y: this.bodyY };
    const mouth = this.art.mouthPoint(origin, this.tilt, this.eatScale);
    const start = { x: Math.max(46, this.bodyX - 115), y: 215 };
    const x = mix(start.x, mouth.x, ease);
    const y = mix(start.y, mouth.y, ease) - Math.sin(Math.PI * t) * 58;
    const scale = Math.max(0.18, 1 - t * 0.82);

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(t * 0.45);
    ctx.scale(scale, scale);
    ctx.globalAlpha = t > 0.85 ? Math.max(0, (1 - t) / 0.15) : 1;

    // Document icon card
    ctx.shadowColor = 'rgba(0,0,0,0.28)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#3b82f6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-16, -20, 32, 40, 5);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#93c5fd';
    ctx.fillRect(-10, -10, 20, 3);
    ctx.fillRect(-10, -3, 16, 3);
    ctx.fillRect(-10, 4, 18, 3);

    if (this.eatFileName) {
      ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#1e3a8a';
      ctx.textAlign = 'center';
      ctx.fillText(this.eatFileName.slice(0, 10), 0, 15);
    }
    ctx.restore();
  }

  private drawSleepParticles(ctx: CanvasRenderingContext2D, now: number, origin: Point, tilt: number, scale: number): void {
    const head = this.art.point({ x: this.art.profile.anchor.x + 56, y: this.art.profile.headTop + 12 }, origin, tilt, scale);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) {
      const p = ((now * 0.00045 + i * 0.33) % 1);
      const x = head.x + p * 26 + Math.sin(p * Math.PI * 2 + i) * 5;
      const y = head.y - p * 46;
      const alpha = p < 0.2 ? p / 0.2 : p > 0.75 ? (1 - p) / 0.25 : 1;
      const size = 11 + i * 3;
      ctx.globalAlpha = clamp(alpha, 0, 1) * 0.92;
      ctx.font = `800 ${size}px "Segoe UI", system-ui, sans-serif`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#1e3a8a';
      ctx.strokeText('Z', x, y);
      ctx.fillStyle = '#bfdbfe';
      ctx.fillText('Z', x, y);
    }
    ctx.restore();
  }

  private drawCryTears(ctx: CanvasRenderingContext2D, now: number, origin: Point, tilt: number, scale: number): void {
    ctx.save();
    for (let side = 0; side < 2; side++) {
      const eye = this.art.point(this.art.profile.eyes[side], origin, tilt, scale);
      const dir = side === 0 ? -1 : 1;
      for (let i = 0; i < 2; i++) {
        const p = (now * 0.0018 + i * 0.5 + side * 0.25) % 1;
        const x = eye.x + dir * (4 + p * 12);
        const y = eye.y + 6 + p * 34;
        const alpha = p > 0.7 ? (1 - p) / 0.3 : 1;
        ctx.globalAlpha = clamp(alpha, 0, 1);
        ctx.fillStyle = '#60a5fa';
        ctx.beginPath();
        ctx.moveTo(x, y - 5);
        ctx.quadraticCurveTo(x + 4, y + 2, x, y + 5);
        ctx.quadraticCurveTo(x - 4, y + 2, x, y - 5);
        ctx.fill();
        ctx.fillStyle = '#eff6ff';
        ctx.beginPath();
        ctx.arc(x - 1, y + 1, 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawCanvasCrowd(ctx: CanvasRenderingContext2D, now: number, l: PetLayout): void {
    const age = now - this.crowdStartAt;
    const fanT = clamp(age / 450, 0, 1);
    const fanEase = 1 - Math.pow(1 - fanT, 3);
    const remaining = this.crowdUntil - now;
    const fadeAlpha = remaining < 500 ? clamp(remaining / 500, 0, 1) : 1;
    const scale = 0.36;

    ctx.save();
    ctx.globalAlpha = fadeAlpha;
    for (let i = 0; i < 6; i++) {
      const targetX = mix(46, l.logicalW - 46, i / 5);
      const x = mix(this.bodyX, targetX, fanEase);
      const phase = i * 0.95;
      const bounce = Math.abs(Math.sin(age * 0.008 + phase)) * 18;
      const y = 398 - bounce;
      const tilt = Math.sin(age * 0.008 + phase) * 0.16;
      const pos = { x, y };
      this.art.drawBody(ctx, pos, tilt, this.gaze, 'laugh', scale);
      const shL = this.art.shoulder('left', pos, tilt, scale);
      const shR = this.art.shoulder('right', pos, tilt, scale);
      const wave = Math.sin(age * 0.015 + phase) * 6;
      const lp = solveArm(shL, { x: shL.x - 10, y: shL.y - 16 + wave }, 'left', 0, Math.PI);
      const rp = solveArm(shR, { x: shR.x + 10, y: shR.y - 16 - wave }, 'right', 0, Math.PI);
      beginMeshBatch(ctx);
      this.art.drawArm(ctx, 'left', lp, 0, pos, tilt, scale);
      this.art.drawArm(ctx, 'right', rp, 0, pos, tilt, scale);
      endMeshBatch(ctx);
    }
    ctx.restore();
  }

  public renderForeground(ctx: CanvasRenderingContext2D, _dt: number, now: number, l: PetLayout): void {
    if (!this.ready || !this.leftPose || !this.rightPose) return;

    const scale = this.activeScale(now);
    const origin = { x: this.bodyX, y: this.bodyY };
    const effectiveTilt = this.tilt + this.eatSpinAngle + this.stageThrowTilt;
    beginMeshBatch(ctx);
    this.vertices.left = this.art.drawArm(ctx, 'left', this.leftPose, this.left.squash, origin, effectiveTilt, scale);
    this.vertices.right = this.art.drawArm(ctx, 'right', this.rightPose, this.right.squash, origin, effectiveTilt, scale);
    endMeshBatch(ctx);

    if (this.eatPhase === 'eat') {
      this.drawFlyingFile(ctx, now);
    }

    if (this.canvasCrowdEnabled && now < this.crowdUntil) {
      this.drawCanvasCrowd(ctx, now, l);
    }

    if (l.privacyMode) return;

    if (this.eatPhase === 'idle' && now < this.landCryUntil) {
      this.drawCryTears(ctx, now, origin, effectiveTilt, scale);
    }

    const expr = this.activeExpression(now);
    if (expr === 'sleep') {
      this.drawSleepParticles(ctx, now, origin, effectiveTilt, scale);
    }

    if (this.eatPhase === 'idle' && !this.airborne && !this.edgePeek && (this.count || now < this.comboUntil || this.reaction)) {
      const count = this.count || this.lastPeak;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 29px system-ui';
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1e3a8a';
      if (count > 0) {
        ctx.strokeText(`×${count}`, this.bodyX, 29);
        ctx.fillStyle = '#93c5fd';
        ctx.fillText(`×${count}`, this.bodyX, 29);
      }
      ctx.font = '700 10px system-ui';
      const label = this.reaction?.title ?? 'COMBO';
      ctx.lineWidth = 3;
      ctx.strokeText(label, this.bodyX, 51);
      ctx.fillStyle = '#eff6ff';
      ctx.fillText(label, this.bodyX, 51);
      ctx.restore();
    }

    if (this.eatPhase === 'laugh' || (this.reaction && this.reaction.level > 0)) {
      const baseAt = this.eatPhase === 'laugh' ? this.eatStartAt : this.reaction!.at;
      const age = (now - baseAt) / 1000;
      const numStars = this.eatPhase === 'laugh' || (this.reaction && this.reaction.level >= 100) ? 18 : 8;
      ctx.save();
      ctx.fillStyle = '#ffd45c';
      ctx.globalAlpha = Math.max(0, 1 - age / 2);
      for (let i = 0; i < numStars; i++) {
        const a = i * 2.399;
        const rx = 110 + age * 22;
        const ry = 80 + age * 12;
        const x = this.bodyX + Math.cos(a) * rx;
        const y = 190 + Math.sin(a) * ry - age * 24;
        ctx.beginPath();
        ctx.moveTo(x - 3, y);
        ctx.lineTo(x, y - 6);
        ctx.lineTo(x + 3, y);
        ctx.lineTo(x, y + 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  public snapshot() {
    return {
      skin: 'lianweijun',
      eatPhase: this.eatPhase,
      gaze: this.gaze.snapshot(),
      ready: this.ready,
      now: this.now,
      combo: this.count,
      best: this.best,
      reaction: this.reaction,
      body: { x: this.bodyX, y: this.bodyY, tilt: this.tilt },
      left: this.left.snapshot(),
      right: this.right.snapshot(),
      leftArm: this.leftPose,
      rightArm: this.rightPose,
      vertices: this.vertices,
      layout: this.lastLayout,
    };
  }
}
