export const cloakFadeSeconds = 0.65;

export const personalities = {
  bud: {
    name: '熱情友善',
    reply: '接受邀請，以暖光與璃泡獸一起追逐。',
    delay: 0.8,
    acceptsPlay: true,
    intent: 'peaceful',
  },
  shell: {
    name: '慢熟害羞',
    reply: '縮殼婉拒，璃泡獸停止邀請並留出空間。',
    delay: 2,
    acceptsPlay: false,
    intent: 'peaceful',
  },
  ray: {
    name: '好奇愛模仿',
    reply: '接受邀請，展翼模仿璃泡獸的擺動。',
    delay: 1.1,
    acceptsPlay: true,
    intent: 'peaceful',
  },
  horn: {
    name: '謹慎守界',
    reply: '放低頭角但婉拒玩耍，雙方保持安全距離。',
    delay: 1.5,
    acceptsPlay: false,
    intent: 'peaceful',
  },
  swarm: {
    name: '活潑合群',
    reply: '一起接受邀請，輪流擺動回光。',
    delay: 0.6,
    acceptsPlay: true,
    intent: 'peaceful',
  },
  hunter: {
    name: '伏擊追獵',
    reply: '確認沒有敵意後接受邀請，小心地跟隨玩耍。',
    delay: 2.5,
    acceptsPlay: true,
    intent: 'attack',
    attackDelay: 3,
  },
  mantis: {
    name: '急躁、主動進攻',
    reply: '沒有攻擊意圖時接受邀請，用前肢輕輕回應擺動。',
    delay: 1.8,
    acceptsPlay: true,
    intent: 'attack',
    attackDelay: 1.8,
  },
};

export class EncounterBehavior {
  reset(profile, intent = 'natural') {
    this.profile = profile;
    this.intent = intent === 'natural' ? profile?.intent : intent;
    this.phase = profile ? 'observing' : 'idle';
    this.elapsed = 0;
    this.hasScanned = false;
    this.hasAttacked = false;
    this.invitationCount = 0;
  }

  setIntent(intent) {
    this.intent = intent === 'natural' ? this.profile.intent : intent;
    if (this.intent === 'attack') return this.phase === 'cloaked' ? undefined : this.attack();
    if (this.phase === 'cloaked') return;
    if (this.hasScanned) this.invite();
  }

  attack() {
    this.phase = 'cloaked';
    this.elapsed = 0;
    this.hasAttacked = true;
    return 'attack';
  }

  invite() {
    this.phase = 'inviting';
    this.elapsed = 0;
    this.invitationCount++;
  }

  scanned() {
    this.hasScanned = true;
    if (this.phase === 'cloaked') return;
    if (this.intent === 'attack') {
      this.phase = 'watching';
      this.elapsed = 0;
    } else this.invite();
  }

  step(dt, distance) {
    this.elapsed += dt;
    if (
      this.phase === 'observing' &&
      this.intent === 'attack' &&
      !this.hasAttacked &&
      this.elapsed >= this.profile.attackDelay
    )
      return this.attack();
    if (this.phase === 'watching' && !this.hasAttacked && this.elapsed >= 1) return this.attack();
    if (this.phase === 'inviting' && this.elapsed >= this.profile.delay) {
      this.phase = this.profile.acceptsPlay ? 'playing' : 'declined';
      this.elapsed = 0;
      return this.phase;
    }
    if (this.phase === 'cloaked' && this.elapsed >= 3 + cloakFadeSeconds && distance >= 4.5) {
      this.phase = 'safe';
      this.elapsed = 0;
      return 'safe';
    }
  }
}
