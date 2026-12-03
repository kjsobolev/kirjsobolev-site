function openOverlay(name) {
  const el = document.getElementById(`overlay-${name}`);
  if (!el) return;

  el.classList.add("is-open");
  el.setAttribute("aria-hidden", "false");
}

function closeOverlay(name) {
  const el = document.getElementById(`overlay-${name}`);
  if (!el) return;

  el.classList.remove("is-open");
  el.setAttribute("aria-hidden", "true");
}

document.addEventListener("click", (e) => {
  const openBtn = e.target.closest("[data-open]");
  if (openBtn) {
    e.preventDefault();
    openOverlay(openBtn.getAttribute("data-open"));
    return;
  }

  const closeBtn = e.target.closest("[data-close]");
  if (closeBtn) {
    closeOverlay(closeBtn.getAttribute("data-close"));
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;

  const opened = document.querySelector(".overlay.is-open");
  if (!opened) return;

  opened.classList.remove("is-open");
  opened.setAttribute("aria-hidden", "true");
});

window.addEventListener("DOMContentLoaded", () => {
  const v = document.querySelector(".bg__video");
  const bg = document.querySelector(".bg");
  if (!v || !bg) return;

  v.muted = true;
  v.playsInline = true;

  v.addEventListener("playing", () => {
    bg.classList.add("is-playing");
  }, { once: true });

  const p = v.play();
  if (p && typeof p.catch === "function") {
    p.catch(() => {});
  }
});

// ========== Audio Preview Player ==========

document.addEventListener("DOMContentLoaded", () => {

  const hero = document.querySelector(".hero__center");
  const player = document.getElementById("preview-player");
  const audio = document.getElementById("release-audio");
  const button = document.getElementById("preview-toggle");

  if (!hero || !player || !audio || !button) return;
  if (hero.dataset.releaseState !== "play") return;

  const hint = player.querySelector(".preview-player__hint");
  const status = player.querySelector(".preview-player__status");

  // Настройки воспроизведения

  const FADE_IN = 0.35;
  const FADE_OUT = 0.5;
  const END_FADE = 0;
  const VOLUME = 1.0;

  let audioContext = null;
  let gainNode = null;
  let busy = false;
  let endingFade = false;
  let restartOnNextPlay = false;

  // Инициализация Web Audio API

  function initAudio() {
    if (audioContext) return;

    const AudioContext =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContext) return;

    audioContext = new AudioContext();

    gainNode = audioContext.createGain();
    gainNode.gain.value = 0;

    const source =
      audioContext.createMediaElementSource(audio);

    source.connect(gainNode);
    gainNode.connect(audioContext.destination);
  }

  // Плавное изменение громкости

  function fadeTo(volume, duration) {
    if (!gainNode || !audioContext) return;

    const now = audioContext.currentTime;
    const gain = gainNode.gain;

    if (typeof gain.cancelAndHoldAtTime === "function") {
      gain.cancelAndHoldAtTime(now);
    } else {
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
    }

    if (duration > 0) {
      gain.linearRampToValueAtTime(
        volume,
        now + duration
      );
    } else {
      gain.setValueAtTime(volume, now);
    }
  }

  // Переключение визуального состояния

  function setPlaying(playing) {
    player.classList.toggle("is-playing", playing);

    button.setAttribute(
      "aria-label",
      playing ? "Пауза" : "Слушать"
    );
  }

  // Воспроизведение и пауза

  button.addEventListener("click", async () => {
    if (busy) return;

    busy = true;
    status.textContent = "";

    try {

      if (audio.paused || audio.ended) {

        initAudio();

        if (restartOnNextPlay || audio.ended) {
          audio.load();
          restartOnNextPlay = false;
        }

        endingFade = false;
        fadeTo(audio.currentTime > 0 ? 0 : VOLUME, 0);

        const resumePromise = audioContext
          ? audioContext.resume()
          : Promise.resolve();

        await Promise.all([
          resumePromise,
          audio.play()
        ]);

      } else {

        fadeTo(0, FADE_OUT);

        await new Promise(resolve =>
          setTimeout(
            resolve,
            gainNode ? FADE_OUT * 1000 : 0
          )
        );

        audio.pause();

      }

    } catch (error) {

      audio.pause();
      setPlaying(false);

      player.classList.add("has-played");
      status.textContent = "Не удалось воспроизвести аудио";

      console.error("Audio preview:", error);

    } finally {

      busy = false;

    }
  });

  // Подпись «Слушать» тоже запускает аудио

  if (hint) {
    hint.addEventListener("click", () => {
      button.click();
    });
  }

  // Начало воспроизведения

  audio.addEventListener("playing", () => {
    if (audio.paused) return;

    if (!player.classList.contains("is-playing")) {
      fadeTo(VOLUME, FADE_IN);
    }

    player.classList.add("has-played");
    setPlaying(true);

    status.textContent = "";
  });

  // Плавное затухание в конце фрагмента

  audio.addEventListener("timeupdate", () => {
    if (audio.paused || endingFade) return;

    if (!Number.isFinite(audio.duration)) return;

    const remaining = audio.duration - audio.currentTime;

    if (END_FADE > 0 &&
        remaining <= END_FADE &&
        remaining > 0) {

      endingFade = true;
      fadeTo(0, remaining);

    }
  });

  // Пауза

  audio.addEventListener("pause", () => {
    if (!audio.paused) return;

    fadeTo(0, 0);
    setPlaying(false);
    endingFade = false;
  });

  // Окончание аудиофрагмента

  audio.addEventListener("ended", () => {
    restartOnNextPlay = true;

    fadeTo(0, 0);
    setPlaying(false);

    endingFade = false;
  });

  // Обработка ошибки загрузки

  audio.addEventListener("error", () => {
    setPlaying(false);
    player.classList.add("has-played");

    status.textContent = "Аудио недоступно";
  });

  // Активируем новый плеер

  hero.classList.add("has-audio-preview");
  player.hidden = false;

});



// ========== Artist Hover Portrait ==========

document.addEventListener("DOMContentLoaded", () => {

  const artist = document.querySelector(".artist");
  const hoverCard = document.getElementById("artist-hover-card");

  if (!artist || !hoverCard) return;

  const desktopHoverQuery =
    window.matchMedia("(hover: hover) and (pointer: fine)");

  if (!desktopHoverQuery.matches) return;

  // Привязываем карточку к окну браузера

  document.body.appendChild(hoverCard);

  // Точное позиционирование под курсором

  function moveCard(event) {
    if (event.pointerType !== "mouse") return;

    const x = event.clientX;
    const y = event.clientY;

    const offsetX = -20;
    const offsetY = -20;

    hoverCard.style.transform =
      `translate3d(${x + offsetX}px, ${y + offsetY}px, 0) translate(-50%, -50%) rotate(-4deg)`;

    hoverCard.classList.add("is-visible");
  }

  // Появление и движение

  artist.addEventListener("pointerenter", moveCard);
  artist.addEventListener("pointermove", moveCard);

  // Плавное исчезновение без перемещения

  function hideCard() {
    hoverCard.classList.remove("is-visible");
  }

  artist.addEventListener("pointerleave", hideCard);
  window.addEventListener("blur", hideCard);

});
