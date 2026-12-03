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

  const desktopHoverQuery = window.matchMedia(
    "(min-width: 901px) and (hover: hover) and (pointer: fine)"
  );

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  document.body.appendChild(hoverCard);

  // Геометрия поля

  const FIELD_WIDTH = 2.00;
  const FIELD_HEIGHT = 1.05;

  // Настройки визуального эффекта

  const MAX_OPACITY = 0.88;
  const MAX_SCALE = 1.10;

  const OFFSET_X = -26;
  const OFFSET_Y = -23;
  const ROTATION = -4;

  // Плавность реакции

  const SMOOTHING = 85;

  let currentStrength = 0;
  let targetStrength = 0;

  let animationFrame = null;
  let lastTime = 0;

  // Отображение текущего состояния

  function renderStrength() {
    const opacity = MAX_OPACITY * currentStrength;

    const scale = reducedMotion.matches
      ? 1
      : 1 + (MAX_SCALE - 1) * currentStrength;

    hoverCard.style.setProperty(
      "--portrait-opacity",
      opacity
    );

    artist.style.setProperty(
      "--artist-scale",
      scale
    );

    hoverCard.classList.toggle(
      "is-visible",
      currentStrength > 0
    );
  }

  // Непрерывная плавная анимация

  function animate(now) {
    const deltaTime = Math.max(0, now - lastTime);
    lastTime = now;

    const easing =
      1 - Math.exp(-deltaTime / SMOOTHING);

    currentStrength +=
      (targetStrength - currentStrength) * easing;

    if (Math.abs(targetStrength - currentStrength) < 0.001) {
      currentStrength = targetStrength;
    }

    renderStrength();

    if (currentStrength !== targetStrength) {
      animationFrame = requestAnimationFrame(animate);
    } else {
      animationFrame = null;
    }
  }

  // Обновление целевой интенсивности

  function setStrength(value) {
    targetStrength = Math.max(0, Math.min(1, value));

    if (reducedMotion.matches) {
      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }

      currentStrength = targetStrength;
      renderStrength();
      return;
    }

    if (animationFrame === null &&
        currentStrength !== targetStrength) {

      lastTime = performance.now();
      animationFrame = requestAnimationFrame(animate);

    }
  }

  // Плавное или немедленное исчезновение

  function hideCard(immediate = false) {
    if (immediate) {

      if (animationFrame !== null) {
        cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }

      currentStrength = 0;
      targetStrength = 0;
      renderStrength();

    } else {

      setStrength(0);

    }
  }

  // Реакция на движение курсора

  function moveCard(event) {
    if (!desktopHoverQuery.matches ||
        event.pointerType !== "mouse" ||
        document.querySelector(".overlay.is-open")) {
      hideCard(true);
      return;
    }

    const x = event.clientX;
    const y = event.clientY;

    // Не перекрываем элементы управления

    if (event.target instanceof Element &&
        event.target.closest(".play, .preview-player, .topbar")) {
      hideCard(true);
      return;
    }

    // Фотография всегда следует за мышкой

    hoverCard.style.transform =
      `translate3d(${x + OFFSET_X}px, ${y + OFFSET_Y}px, 0) translate(-50%, -50%) rotate(${ROTATION}deg)`;

    // Исходные границы надписи

    const rect = artist.getBoundingClientRect();

    const left = rect.left;
    const right = left + artist.offsetWidth;

    const bottom = rect.bottom;
    const top = bottom - artist.offsetHeight;

    // Эллиптическое поле взаимодействия

    const originX = 0;
    const originY = window.innerHeight;

    const artistWidth = artist.offsetWidth;

    const radiusX = Math.max(
      artistWidth * FIELD_WIDTH,
      (right - originX) * 1.25
    );

    const radiusY = Math.max(
      artistWidth * FIELD_HEIGHT,
      (originY - top) * 1.8
    );

    const outerDistance = Math.hypot(
      (x - originX) / radiusX,
      (originY - y) / radiusY
    );

    // За пределами поля плавно уменьшаем эффект

    if (outerDistance >= 1) {
      setStrength(0);
      return;
    }

    // Расстояние до имени

    const dx = Math.max(left - x, 0, x - right);
    const dy = Math.max(top - y, 0, y - bottom);

    const innerDistance = Math.hypot(
      dx / radiusX,
      dy / radiusY
    );

    const edgeDistance = 1 - outerDistance;

    const progress =
      edgeDistance / (edgeDistance + innerDistance);

    const strength =
      progress * progress * (3 - 2 * progress);

    setStrength(strength);
  }

  // Отслеживание мышки

  document.addEventListener("pointermove", moveCard);

  document.documentElement.addEventListener(
    "pointerleave",
    () => hideCard()
  );

  window.addEventListener(
    "blur",
    () => hideCard(true)
  );

  window.addEventListener(
    "resize",
    () => hideCard(true)
  );

  desktopHoverQuery.addEventListener(
    "change",
    () => hideCard(true)
  );

});
