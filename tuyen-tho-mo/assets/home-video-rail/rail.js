(() => {
  'use strict';
  const root = document.querySelector('[data-tkv-video]');
  if (!root) return;
  const stage = root.querySelector('[data-tkv-stage]');
  const rail = root.querySelector('[data-tkv-rail]');
  const status = root.querySelector('[data-tkv-status]');
  const source = root.querySelector('[data-tkv-source]');
  const actions = root.querySelector('[data-tkv-actions]');
  const notice = root.querySelector('[data-tkv-notice]');
  const retry = root.querySelector('[data-tkv-retry]');
  const cards = Array.from(rail.querySelectorAll('[data-tkv-pick]'));

  // The local poster sheets are fetched only near the video chooser.
  if (rail.dataset) {
    if (typeof IntersectionObserver === 'function') {
      const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          rail.dataset.thumbnails = 'ready';
          observer.disconnect();
        }
      }, {rootMargin:'260px 0px'});
      observer.observe(rail);
    } else rail.dataset.thumbnails = 'ready';
  }
  const filter = root.querySelector('[data-tkv-filter]');
  const empty = root.querySelector('[data-tkv-empty]');

  const advance = root.querySelector('[data-tkv-advance]');
  const back = root.querySelector('[data-tkv-back]');
  const currentTitle = root.querySelector('[data-tkv-current-title]');
  const hostLink = root.querySelector('[data-tkv-host-link]');
  const browseNext = root.querySelector('[data-tkv-browse-next]');
  const stack = window.matchMedia('(min-width: 841px)');
  function syncQueue() {
    if (!back || !advance) return;
    const position = stack.matches ? rail.scrollTop : rail.scrollLeft;
    const max = stack.matches ? rail.scrollHeight - rail.clientHeight : rail.scrollWidth - rail.clientWidth;
    back.disabled = position <= 2;
    advance.disabled = position >= max - 2;
  }
  if (advance && cards.length > 1) {
    advance.hidden = false;
    if (back) back.hidden = false;
    function step(direction) {
      const vertical = stack.matches;
      const visible = cards.filter(card => !card.hidden);
      if (visible.length < 2) return;
      const stride = vertical ? visible[1].offsetTop - visible[0].offsetTop : visible[1].offsetLeft - visible[0].offsetLeft;
      const from = vertical ? rail.scrollTop : rail.scrollLeft;
      const axis = vertical ? 'top' : 'left';
      rail.scrollTo({[axis]: from + stride * direction, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
    advance.addEventListener('click', () => step(1));
    back?.addEventListener('click', () => step(-1));
    rail.addEventListener('scroll', syncQueue, {passive: true});
    window.addEventListener('resize', syncQueue);
    document.fonts?.ready.then(syncQueue);
    syncQueue();
  }
  const search = filter?.querySelector('input');
  const province = root.querySelector('[data-tkv-province]');
  const count = root.querySelector('[data-tkv-count]');
  if (search) {
    filter.hidden = false;
    const fold = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
    const words = text => fold(text).replace(/[^a-z0-9]+/g,' ').trim();
    const groups = new Map(Array.from(province?.options || [], option => [
      option.value, option.textContent.split(' · ')[0],
    ]));
    const labels = cards.map(card => {
      const title = card.querySelector('span');
      const group = groups.get(card.dataset.g) || '';
      if (group) title.dataset.region = group.split(' (')[0];
      return ' '+words((card.dataset.tkvTitle || title.textContent) + ' ' + group)+' ';
    });
    function filterQueue() {
      const query = words(search.value);
      const terms = query.split(' ').filter(Boolean);
      const provinceValue = province?.value || '';
      const inProvince = card => !provinceValue || card.dataset.g === provinceValue;
      const phrase = ' '+query+' ';
      const hasPhrase = terms.length > 1 &&
        cards.some((card,index) => inProvince(card) && labels[index].includes(phrase));
      let visible = 0;
      cards.forEach((card,index) => {
        card.hidden = !inProvince(card) || (hasPhrase ? !labels[index].includes(phrase) :
          !terms.every(term => labels[index].includes(term)));
        if (!card.hidden) visible++;
      });
      if (count) count.textContent = visible + ' video';
      if (empty) empty.hidden = visible > 0;
      rail.scrollTo({top:0,left:0,behavior:'instant'});
      syncQueue();
    }
    search.addEventListener('input', filterQueue);
    province?.addEventListener('change', filterQueue);
    if (search.value || province?.value) filterQueue();
  }
  const playbackMeasured = new Set();
  let current, generation = 0, timeout, player, apiPromise;
  function youtubeAPI() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      const script = document.createElement('script');
      let deadline, settled = false;
      function cleanup() {
        window.clearTimeout(deadline);
        if (window.onYouTubeIframeAPIReady === ready) window.onYouTubeIframeAPIReady = previous;
      }
      function fail() {
        if (settled) return;
        settled = true;
        cleanup();
        script.remove();
        reject(new Error('YouTube player API unavailable'));
      }
      function ready() {
        if (settled) return;
        if (!window.YT?.Player) return fail();
        settled = true;
        cleanup();
        resolve(window.YT);
        if (typeof previous === 'function') previous();
      }
      window.onYouTubeIframeAPIReady = ready;
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.addEventListener('error', fail, {once: true});
      deadline = window.setTimeout(fail, 8000);
      document.head.appendChild(script);
    }).catch(error => {
      apiPromise = undefined;
      throw error;
    });
    return apiPromise;
  }
  function feedback(text, canRetry) {
    notice.textContent = text;
    notice.hidden = !text;
    retry.hidden = !canRetry;
    actions.hidden = !canRetry;
  }
  function load(link, keyboard, autoplay = true) {
    const id = link.dataset.tkvPick;
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return;
    const title = link.dataset.tkvTitle || link.querySelector('span').textContent.trim();
    const movedFocus = stage.contains(document.activeElement);
    const url = new URL('https://www.youtube.com/embed/' + id);
    url.searchParams.set('autoplay', autoplay ? '1' : '0');
    url.searchParams.set('enablejsapi', '1');
    url.searchParams.set('origin', window.location.origin);
    url.searchParams.set('playsinline', '1');
    url.searchParams.set('rel', '0');
    url.searchParams.set('cc_load_policy', '0');
    const frame = document.createElement('iframe');
    frame.src = url.href;
    frame.title = title;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    const run = ++generation;
    if (timeout) window.clearTimeout(timeout);
    timeout = undefined;
    if (player) { player.destroy(); player = null; }
    current = link;
    stage.replaceChildren(frame);
    feedback(autoplay ? '' : 'Bấm nút Play ở giữa video để phát.', !autoplay);
    function clearWatch() {
      if (timeout !== undefined) window.clearTimeout(timeout);
      timeout = undefined;
    }
    function slow() {
      if (run !== generation) return;
      clearWatch();
      feedback('Video chưa phát. Bấm Play trong khung, thử lại hoặc mở trên YouTube.', true);
    }
    if (autoplay) timeout = window.setTimeout(slow, 8000);
    youtubeAPI().then(YT => {
      if (run !== generation || !YT?.Player) return;
      // Reset the initial track only. Never undo CC changes made after playback starts.
      let starting = true, resetCaptions = false;
      function initialCaptionsOff(event) {
        if (!starting || resetCaptions || run !== generation) return;
        const instance = event.target;
        try {
          if (!instance?.getOptions?.().includes('captions') ||
              typeof instance.setOption !== 'function') return;
          resetCaptions = true;
          instance.setOption('captions', 'track', {});
        } catch { /* Keep native playback and the viewer's CC button available. */ }
      }
      player = new YT.Player(frame, {events: {
        onReady: initialCaptionsOff,
        onApiChange: initialCaptionsOff,
        onStateChange(event) {
          if (run !== generation) return;
          if (event.data === YT.PlayerState.BUFFERING && timeout === undefined) {
            timeout = window.setTimeout(slow, 8000);
          }
          if (event.data === YT.PlayerState.PLAYING) {
            initialCaptionsOff(event);
            starting = false;
            clearWatch();
            feedback('', false);
            const analytics = window.thayLinhAnalytics;
            if (analytics?.consentState() === 'granted' && !playbackMeasured.has(id)) {
              playbackMeasured.add(id);
              analytics.track({event:'home_video_started', page_path:'/', context:'home_video_rail', content:id});
            }
          }
        },
        onAutoplayBlocked: slow,
        onError() {
          if (run !== generation) return;
          clearWatch();
          feedback('Không phát được trong khung. Anh chị có thể thử lại hoặc mở trên YouTube.', true);
        }
      }});
    }).catch(slow);
    cards.forEach(card => card.dataset.tkvPick === id ? card.setAttribute('aria-current', 'true') : card.removeAttribute('aria-current'));
    status.textContent = 'Đã chọn: ' + title;
    if (currentTitle) currentTitle.textContent = title;
    source.href = link.href;
    if (hostLink) { hostLink.href = link.href; hostLink.hidden = false; }
    if (browseNext) browseNext.hidden = false;
    if (movedFocus) stage.focus({preventScroll: true});
    if (!keyboard && !stack.matches) {
      stage.scrollIntoView({block: 'start', behavior: 'instant'});
    }
  }

  retry.addEventListener('click', () => {
    if (!current) return;
    load(current, true, false);
    stage.focus({preventScroll: true});
  });
  root.addEventListener('click', event => {
    const link = event.target.closest('[data-tkv-pick]');
    if (!link || !root.contains(link) || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    load(link, event.detail === 0);
  });
})();
