import { settings, saveSetting } from '../core/settings.js';
import { GOLD_BURST } from '../fx/palette.js';
import { $ } from './dom.js';
import { ICONS } from './icons.js';

const NEEDLE_DROP_MS = 720;

/** The turntable music player: deck toggle, next button, spinning disc. */
export function createPlayer({ audio, cursor }) {
  const player = $('player');
  const deck = $('deck');
  const disc = $('disc');
  const songName = $('songName');
  $('nextBtn').innerHTML = ICONS.next;

  function fitTitle() {
    const box = songName.parentElement;
    const shift = box.clientWidth - songName.offsetWidth;
    box.classList.toggle('scroll', shift < 0);
    box.style.setProperty('--shift', `${shift}px`);
    box.style.setProperty('--dur', `${Math.max(6, -shift / 14)}s`);
  }

  function sync() {
    const want = settings.music;
    player.classList.toggle('is-playing', audio.audible);
    deck.setAttribute('aria-pressed', want);
    deck.setAttribute('aria-label', want ? 'Dừng nhạc' : 'Phát nhạc');
    $('playerTag').textContent = audio.audible ? 'Đang phát' : want ? 'Chạm để nghe' : 'Bấm đĩa để phát';
  }

  audio.onSong = (name, i) => {
    songName.textContent = name;
    saveSetting('song', i);
    fitTitle();
  };

  let needleTimer;
  function setMusic(on) {
    saveSetting('music', on);
    clearTimeout(needleTimer);
    if (on) {
      audio.whenUnlocked(() => {
        if (!settings.music) return;
        player.classList.add('arm-on');
        clearTimeout(needleTimer);
        needleTimer = setTimeout(() => {
          if (!settings.music) return;
          audio.play();
          sync();
        }, NEEDLE_DROP_MS);
        sync();
      });
    } else {
      audio.pause();
      player.classList.remove('arm-on');
    }
    sync();
  }

  function toggleMusic() {
    setMusic(!(settings.music && player.classList.contains('arm-on')));
  }

  deck.addEventListener('click', (e) => {
    toggleMusic();
    cursor.burst(e.clientX, e.clientY, 20, GOLD_BURST);
  });
  $('nextBtn').addEventListener('click', (e) => {
    audio.nextSong();
    cursor.burst(e.clientX, e.clientY, 20, GOLD_BURST);
  });

  let discAngle = 0;
  let discSpeed = 0;
  function update(dt) {
    const target = settings.music && audio.unlocked ? 200 : 0;
    discSpeed += (target - discSpeed) * Math.min(1, dt * (target > discSpeed ? 2.5 : 1.4));
    if (discSpeed < 0.5 && target === 0) discSpeed = 0;
    discAngle = (discAngle + discSpeed * dt) % 360;
    disc.style.transform = `rotate(${discAngle.toFixed(2)}deg)`;
  }

  audio.setSong(settings.song);
  songName.textContent = audio.songName;
  fitTitle();
  setMusic(settings.music);
  addEventListener('resize', fitTitle);

  return { toggleMusic, update };
}
