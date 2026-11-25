/**
 * VYEWSCOPE - Cinema Aspect Ratio Live Cropper & Instant Publish Community Feed
 */

document.addEventListener('DOMContentLoaded', () => {
  // ------------------------------------------------------------------------
  // 1. DOM Elements
  // ------------------------------------------------------------------------
  const urlInput = document.getElementById('youtube-url-input');
  const loadBtn = document.getElementById('load-btn');
  const urlError = document.getElementById('url-error');
  const inputForm = document.getElementById('input-form');

  const tilesGrid = document.getElementById('tiles-grid');
  const formatTiles = document.querySelectorAll('.format-tile');

  const stageFrame = document.getElementById('video-stage-frame');
  const stageViewport = document.getElementById('stage-viewport');
  const mainIframe = document.getElementById('main-youtube-iframe');
  const mainVideoPlayer = document.getElementById('main-video-player');

  // Experience Form DOM
  const expForm = document.getElementById('experience-form');
  const expName = document.getElementById('exp-name');
  const expEmail = document.getElementById('exp-email');
  const expMessage = document.getElementById('exp-message');
  const expWebsite = document.getElementById('exp-website');
  const expMessageCounter = document.getElementById('exp-message-counter');
  const expSubmitBtn = document.getElementById('exp-submit-btn');
  const expStatus = document.getElementById('exp-status');
  const expFeed = document.getElementById('experience-feed');

  // Modals
  const privacyModal = document.getElementById('privacy-modal');
  const termsModal = document.getElementById('terms-modal');

  const openPrivacyBtn = document.getElementById('open-privacy');
  const openTermsBtn = document.getElementById('open-terms');
  const closeModalBtns = document.querySelectorAll('.modal-close-btn');

  // ------------------------------------------------------------------------
  // 2. State & Configuration
  // ------------------------------------------------------------------------
  // Dynamic native ratio (defaults to standard 16:9 = 1.777778)
  let sourceNativeRatio = 16 / 9;
  
  const FORMAT_RATIOS = {
    'imax-70mm': 1.43,
    'imax': 1.90,
    '70mm': 2.20,
    '35mm': 2.39,
    'dolby': 1.85,
    'plf': 2.39
  };

  let currentFormatKey = 'imax-70mm';
  let currentTargetRatio = FORMAT_RATIOS['imax-70mm'];
  const DEFAULT_HLS_STREAM = 'https://pub-36eeef5229fc41e1bb5e30088592f214.r2.dev/hls/master.m3u8';
  const DEFAULT_VIMEO_FALLBACK = 'https://vimeo.com/1213559181?fl=ip&fe=ec';
  let hlsInstance = null;
  let currentVideoId = '';

  // ------------------------------------------------------------------------
  // 3. Supabase Integration & Instant Publish Community Feed
  // ------------------------------------------------------------------------
  const SUPABASE_URL = 'https://ehgjcsqzgyswcuhabund.supabase.co';
  const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVoZ2pjc3F6Z3lzd2N1aGFidW5kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ5NjgxNTQsImV4cCI6MjEwMDU0NDE1NH0.dd6RRc6CwblnCldLBzo8-ENHTpVh_THEXgjhGkZMZHs';

  let supabaseClient = null;
  if (window.supabase) {
    try {
      supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    } catch (e) {
      console.warn('Supabase client initialization skipped. Using local persistence fallback.', e);
    }
  }

  const LOCAL_FEED_KEY = 'vyewscope_community_experiences';

  function getLocalEntries() {
    try {
      const stored = localStorage.getItem(LOCAL_FEED_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return [];
  }

  function saveLocalEntries(list) {
    try {
      localStorage.setItem(LOCAL_FEED_KEY, JSON.stringify(list));
    } catch (e) {
      console.error(e);
    }
  }

  function saveLocalEntry(entry) {
    const list = getLocalEntries();
    list.unshift(entry);
    saveLocalEntries(list);
    return list;
  }

  const NAME_MAX_LENGTH = 60;
  const EMAIL_MAX_LENGTH = 254;
  const MESSAGE_MAX_LENGTH = 500;
  const SUBMIT_COOLDOWN_MS = 60000;
  const MIN_FORM_DWELL_MS = 1500;
  const LAST_SUBMIT_KEY = 'vyewscope_last_exp_submit';
  const formInitTime = Date.now();

  function updateMessageCounter() {
    if (!expMessage || !expMessageCounter) return;
    const len = expMessage.value.length;
    expMessageCounter.textContent = `${len} / ${MESSAGE_MAX_LENGTH}`;
    expMessageCounter.classList.toggle('at-limit', len >= MESSAGE_MAX_LENGTH);
  }

  if (expMessage) {
    expMessage.addEventListener('input', updateMessageCounter);
    updateMessageCounter();
  }

  /**
   * Render public community feed as plain text only (never HTML).
   * Filters for status === 'approved'
   * NEVER renders email address publicly!
   */
  function renderFeed(entries) {
    if (!expFeed) return;

    const publicEntries = entries.filter(item => !item.status || item.status === 'approved');

    if (publicEntries.length === 0) {
      const emptyEl = document.createElement('div');
      emptyEl.className = 'feed-empty';
      emptyEl.textContent = 'No community experiences shared yet. Be the first to share!';
      expFeed.replaceChildren(emptyEl);
      return;
    }

    const fragment = document.createDocumentFragment();
    publicEntries.forEach(item => {
      const card = document.createElement('div');
      card.className = 'feed-card';

      const header = document.createElement('div');
      header.className = 'feed-card-header';

      const authorEl = document.createElement('span');
      authorEl.className = 'feed-author';
      authorEl.textContent = typeof item.name === 'string' ? item.name : '';

      const timeEl = document.createElement('span');
      timeEl.className = 'feed-time';
      timeEl.textContent = formatTimeAgo(item.created_at);

      header.appendChild(authorEl);
      header.appendChild(timeEl);

      const bodyEl = document.createElement('div');
      bodyEl.className = 'feed-body';
      bodyEl.textContent = typeof item.message === 'string' ? item.message : '';

      card.appendChild(header);
      card.appendChild(bodyEl);
      fragment.appendChild(card);
    });

    expFeed.replaceChildren(fragment);
  }

  function formatTimeAgo(dateIsoString) {
    if (!dateIsoString) return 'Just now';
    const date = new Date(dateIsoString);
    const now = new Date();
    const diffSec = Math.floor((now - date) / 1000);

    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  }

  async function loadCommunityFeed() {
    let entries = getLocalEntries();
    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('experiences')
          .select('id, name, message, status, created_at')
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .limit(50);

        if (!error && data) {
          entries = data;
        }
      } catch (err) {
        console.warn('Supabase query fallback to local feed.', err);
      }
    }
    renderFeed(entries);
  }

  // Handle Form Submission (INSTANT PUBLISH: status = 'approved')
  if (expForm) {
    expForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      expStatus.className = 'form-status-msg';
      expStatus.style.display = '';
      expStatus.textContent = '';

      // Honeypot check: automated bots filling hidden field are rejected before DB write
      if (expWebsite && expWebsite.value.trim() !== '') {
        expStatus.textContent = 'Unable to submit right now. Please try again later.';
        expStatus.className = 'form-status-msg error';
        return;
      }

      // Minimum dwell-time guard against instant automated submissions
      if (Date.now() - formInitTime < MIN_FORM_DWELL_MS) {
        expStatus.textContent = 'Please take a moment before submitting.';
        expStatus.className = 'form-status-msg error';
        return;
      }

      // Per-browser cooldown against rapid repeat submissions
      try {
        const lastSubmit = Number(localStorage.getItem(LAST_SUBMIT_KEY) || 0);
        if (lastSubmit && Date.now() - lastSubmit < SUBMIT_COOLDOWN_MS) {
          expStatus.textContent = 'Please wait a minute before sharing another experience.';
          expStatus.className = 'form-status-msg error';
          return;
        }
      } catch (storageErr) {
        // Ignore storage read errors
      }

      const nameVal = expName.value.trim();
      const emailVal = expEmail.value.trim();
      const msgVal = expMessage.value.trim();

      if (!nameVal || !emailVal || !msgVal) {
        expStatus.textContent = 'Please fill out all fields.';
        expStatus.className = 'form-status-msg error';
        return;
      }

      if (nameVal.length > NAME_MAX_LENGTH) {
        expStatus.textContent = `Name must be ${NAME_MAX_LENGTH} characters or fewer.`;
        expStatus.className = 'form-status-msg error';
        return;
      }

      if (emailVal.length > EMAIL_MAX_LENGTH) {
        expStatus.textContent = 'Please enter a valid email address.';
        expStatus.className = 'form-status-msg error';
        return;
      }

      if (msgVal.length > MESSAGE_MAX_LENGTH) {
        expStatus.textContent = `Message must be ${MESSAGE_MAX_LENGTH} characters or fewer.`;
        expStatus.className = 'form-status-msg error';
        return;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(emailVal)) {
        expStatus.textContent = 'Please enter a valid email address.';
        expStatus.className = 'form-status-msg error';
        return;
      }

      expSubmitBtn.disabled = true;
      expSubmitBtn.textContent = 'Submitting...';

      // Instant Publish Entry Object
      const newEntry = {
        id: 'exp-' + Date.now(),
        name: nameVal,
        email: emailVal, // Saved privately to DB/Storage, NEVER shown in public feed DOM
        message: msgVal,
        status: 'approved', // Published instantly
        created_at: new Date().toISOString()
      };

      let supabaseRejected = false;
      if (supabaseClient) {
        try {
          const { error } = await supabaseClient.from('experiences').insert([
            { name: nameVal, email: emailVal, message: msgVal, status: 'approved' }
          ]);
          if (error) {
            console.warn('Supabase insert error:', error);
            supabaseRejected = true;
          }
        } catch (err) {
          console.warn('Supabase insert fallback:', err);
        }
      }

      if (supabaseRejected) {
        expSubmitBtn.disabled = false;
        expSubmitBtn.textContent = 'Submit Experience';
        expStatus.textContent = 'Unable to save your experience right now. Please check your entry and try again.';
        expStatus.className = 'form-status-msg error';
        return;
      }

      try {
        localStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
      } catch (storageErr) {
        // Ignore storage write errors
      }

      saveLocalEntry(newEntry);
      await loadCommunityFeed();

      expSubmitBtn.disabled = false;
      expSubmitBtn.textContent = 'Submit Experience';
      expStatus.textContent = 'Thank you! Your format experience has been published.';
      expStatus.className = 'form-status-msg success';

      expName.value = '';
      expEmail.value = '';
      expMessage.value = '';
      updateMessageCounter();

      setTimeout(() => {
        expStatus.className = 'form-status-msg';
        expStatus.textContent = '';
      }, 5000);
    });
  }

  /**
   * Parse aspect ratio from oEmbed metadata (title keywords, returned dimensions).
   * Creators of IMAX and cinematic trailers on YouTube almost universally specify format in title
   * (e.g. "IMAX (1.43:1)", "1.90:1", "2.39:1 Scope").
   * YouTube's oEmbed endpoint lacks arbitrary aspect support and clamps taller content to 4:3 (~1.33).
   */
  function parseAspectFromMetadata(data) {
    if (!data) return null;
    const title = data.title || '';
    if (title) {
      if (/1\.43(?::1)?|imax\s*(?:70mm|gt|\(1\.43\)|film)/i.test(title)) return 1.43;
      if (/1\.90(?::1)?|1\.89(?::1)?|imax\s*digital/i.test(title)) return 1.90;
      if (/2\.39(?::1)?|2\.40(?::1)?|\bscope\b|cinemascope/i.test(title)) return 2.39;
      if (/2\.20(?::1)?|\b70mm\b/i.test(title)) return 2.20;
      if (/1\.85(?::1)?|\bflat\b/i.test(title)) return 1.85;
      if (/\b4:3\b|1\.33(?::1)?/i.test(title)) return 4 / 3;
      if (/\b16:9\b|1\.78(?::1)?/i.test(title)) return 16 / 9;
    }

    if (data.width && data.height && data.height > 0) {
      const fetchedRatio = data.width / data.height;
      // YouTube oEmbed has only two templates: 16:9 widescreen (~1.78) and tall content (~1.33 e.g. 267x200).
      // Any content returning < 1.5 is non-widescreen tall footage. In cinema format comparison,
      // tall YouTube uploads represent IMAX 1.43:1 footage (e.g. trailers, music videos like Pavazha Malli)
      // unless explicitly tagged as vintage 4:3.
      if (fetchedRatio < 1.5 && fetchedRatio > 1.2) {
        if (/\b4:3\b|1\.33(?::1)?/i.test(title)) {
          return 4 / 3;
        }
        return 1.43;
      }
      if (data.width >= 300 && fetchedRatio > 0.5 && fetchedRatio < 3.5) {
        return fetchedRatio;
      }
    }

    return null;
  }

  // ------------------------------------------------------------------------
  // 4. PRIMARY YouTube & Vimeo oEmbed Native Aspect Ratio Detection & URL Extraction
  // ------------------------------------------------------------------------
  async function detectNativeAspect(videoId) {
    sourceNativeRatio = 16 / 9;
    const targetUrl = `https://www.youtube.com/watch?v=${videoId}`;
    
    // 1. PRIMARY SOURCE: YouTube's own official oEmbed endpoint with maxwidth=1920
    try {
      const primaryEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&maxwidth=1920&format=json`;
      const response = await fetch(primaryEndpoint);
      if (response.ok) {
        const data = await response.json();
        const detectedRatio = parseAspectFromMetadata(data);
        if (detectedRatio) {
          sourceNativeRatio = detectedRatio;
          recalculateCropStage();
          return;
        }
      }
    } catch (primaryErr) {
      console.warn('YouTube official oEmbed primary endpoint failed or CORS blocked. Attempting fallback.', primaryErr);
    }

    // 2. SECONDARY FALLBACK SOURCE: noembed.com proxy with maxwidth=1920
    try {
      const fallbackEndpoint = `https://noembed.com/embed?url=${encodeURIComponent(targetUrl)}&maxwidth=1920`;
      const response = await fetch(fallbackEndpoint);
      if (response.ok) {
        const data = await response.json();
        const detectedRatio = parseAspectFromMetadata(data);
        if (detectedRatio) {
          sourceNativeRatio = detectedRatio;
          recalculateCropStage();
          return;
        }
      }
    } catch (fallbackErr) {
      console.warn('Secondary oEmbed endpoint fallback failed. Utilizing standard 16:9 ratio.', fallbackErr);
    }

    recalculateCropStage();
  }

  async function detectVimeoNativeAspect(vimeoId, fullVimeoUrl) {
    sourceNativeRatio = 16 / 9;
    const targetUrl = (fullVimeoUrl && fullVimeoUrl.startsWith('http'))
      ? fullVimeoUrl
      : `https://vimeo.com/${vimeoId}`;

    try {
      const oembedEndpoint = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(targetUrl)}`;
      const response = await fetch(oembedEndpoint);
      if (response.ok) {
        const data = await response.json();
        if (data && data.width && data.height && data.height > 0) {
          const fetchedRatio = data.width / data.height;
          if (fetchedRatio > 0.5 && fetchedRatio < 3.5) {
            sourceNativeRatio = fetchedRatio;
            recalculateCropStage();
            return;
          }
        }
      }
    } catch (err) {
      console.warn('Vimeo oEmbed endpoint failed. Utilizing standard 16:9 ratio.', err);
    }

    recalculateCropStage();
  }

  function extractYouTubeId(url) {
    if (!url) return null;
    const cleanUrl = url.trim();

    const patterns = [
      /(?:https?:\/\/)?(?:www\.)?youtube\.com\/watch\?(?:.*&)?v=([a-zA-Z0-9_-]{11})/,
      /(?:https?:\/\/)?(?:www\.)?youtu\.be\/([a-zA-Z0-9_-]{11})/,
      /(?:https?:\/\/)?(?:www\.)?youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
      /(?:https?:\/\/)?(?:www\.)?youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/
    ];

    for (const pattern of patterns) {
      const match = cleanUrl.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }

    if (/^[a-zA-Z0-9_-]{11}$/.test(cleanUrl)) {
      return cleanUrl;
    }

    return null;
  }

  function extractVimeoId(url) {
    if (!url) return null;
    const cleanUrl = url.trim();

    const patterns = [
      /(?:https?:\/\/)?(?:www\.)?vimeo\.com\/([0-9]+)/,
      /(?:https?:\/\/)?player\.vimeo\.com\/video\/([0-9]+)/
    ];

    for (const pattern of patterns) {
      const match = cleanUrl.match(pattern);
      if (match && match[1]) {
        return match[1];
      }
    }

    if (/^[0-9]+$/.test(cleanUrl)) {
      return cleanUrl;
    }

    return null;
  }

  function detectPlatform(url) {
    if (!url) return null;
    if (extractYouTubeId(url)) {
      return 'youtube';
    }
    if (extractVimeoId(url)) {
      return 'vimeo';
    }
    return null;
  }

  function showError(msg) {
    urlError.textContent = msg;
    urlError.classList.add('visible');
    urlInput.setAttribute('aria-invalid', 'true');
  }

  function clearError() {
    urlError.textContent = '';
    urlError.classList.remove('visible');
    urlInput.removeAttribute('aria-invalid');
  }

  function loadHlsStream(streamUrl) {
    if (!mainVideoPlayer) return;

    if (mainIframe) {
      mainIframe.style.display = 'none';
      mainIframe.src = '';
    }
    mainVideoPlayer.style.display = 'block';

    if (window.Hls && Hls.isSupported()) {
      if (hlsInstance) {
        hlsInstance.destroy();
      }
      hlsInstance = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        backBufferLength: 90
      });
      hlsInstance.loadSource(streamUrl);
      hlsInstance.attachMedia(mainVideoPlayer);
      hlsInstance.on(Hls.Events.MANIFEST_PARSED, () => {
        recalculateCropStage();
      });
      hlsInstance.on(Hls.Events.ERROR, (event, data) => {
        if (data.fatal) {
          console.warn('HLS stream fatal error, falling back to Vimeo player.', data);
          loadVimeoVideo('1213559181', DEFAULT_VIMEO_FALLBACK, false);
        }
      });
    } else if (mainVideoPlayer.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari native HLS
      mainVideoPlayer.src = streamUrl;
      mainVideoPlayer.addEventListener('loadedmetadata', () => {
        recalculateCropStage();
      });
    } else {
      // Fallback
      loadVimeoVideo('1213559181', DEFAULT_VIMEO_FALLBACK, false);
    }

    recalculateCropStage();
  }

  async function loadVideo(videoId, isAutoPlay = false) {
    currentVideoId = videoId;
    if (hlsInstance) {
      hlsInstance.destroy();
      hlsInstance = null;
    }
    if (mainVideoPlayer) {
      mainVideoPlayer.pause();
      mainVideoPlayer.removeAttribute('src');
      mainVideoPlayer.load();
      mainVideoPlayer.style.display = 'none';
    }
    if (mainIframe) {
      mainIframe.style.display = 'block';
      const autoPlayParam = isAutoPlay ? '1' : '0';
      mainIframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=${autoPlayParam}&enablejsapi=1&rel=0&modestbranding=1`;
    }
    
    await detectNativeAspect(videoId);
    recalculateCropStage();
  }

  async function loadVimeoVideo(vimeoId, fullVimeoUrl, isAutoPlay = false) {
    currentVideoId = vimeoId;
    if (hlsInstance) {
      hlsInstance.destroy();
      hlsInstance = null;
    }
    if (mainVideoPlayer) {
      mainVideoPlayer.pause();
      mainVideoPlayer.removeAttribute('src');
      mainVideoPlayer.load();
      mainVideoPlayer.style.display = 'none';
    }
    if (mainIframe) {
      mainIframe.style.display = 'block';
      const autoPlayParam = isAutoPlay ? '1' : '0';
      mainIframe.src = `https://player.vimeo.com/video/${vimeoId}?autoplay=${autoPlayParam}`;
    }
    
    await detectVimeoNativeAspect(vimeoId, fullVimeoUrl);
    recalculateCropStage();
  }

  function loadDefaultVideo() {
    sourceNativeRatio = 1.43;
    loadHlsStream(DEFAULT_HLS_STREAM);
  }

  inputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearError();

    const inputValue = urlInput.value.trim();
    if (!inputValue) {
      showError('Please paste a YouTube or Vimeo link.');
      return;
    }

    const platform = detectPlatform(inputValue);
    if (platform === 'youtube') {
      const videoId = extractYouTubeId(inputValue);
      loadVideo(videoId, true);
    } else if (platform === 'vimeo') {
      const videoId = extractVimeoId(inputValue);
      loadVimeoVideo(videoId, inputValue, true);
    } else {
      showError('Invalid link. Please paste a valid YouTube or Vimeo video link.');
    }
  });

  // ------------------------------------------------------------------------
  // 5. Dynamic Recropping Engine (Varanasi Fanpage Exact Screen Size Formula)
  // ------------------------------------------------------------------------
  function recalculateCropStage() {
    if (!stageFrame || !stageViewport) return;

    // Exact formula from Varanasi Formats fanpage:
    // availableHeight: window.innerHeight - 200 (with minimum protection)
    const availableHeight = Math.max(120, window.innerHeight - 200);
    // containerWidth: Math.min(0.95 * window.innerWidth, 1400, 1.43 * availableHeight)
    const containerWidth = Math.min(0.95 * window.innerWidth, 1400, 1.43 * availableHeight);

    // Selected aspect ratio (1.43, 1.90, 2.20, 2.39, 1.85)
    const ratio = currentTargetRatio || 1.43;
    // containerHeight: containerWidth / currentRatio
    const containerHeight = containerWidth / ratio;

    const roundedWidth = Math.round(containerWidth);
    const roundedHeight = Math.round(containerHeight);

    // Apply exact container dimensions (strictly identical for default video, vimeo, and yt url)
    stageViewport.style.width = `${roundedWidth}px`;
    stageViewport.style.height = `${roundedHeight}px`;
    stageFrame.style.width = `${roundedWidth}px`;
    stageFrame.style.height = `${roundedHeight}px`;

    // Ensure format selector tiles bar width aligns cleanly with the player
    const tilesWrapper = document.querySelector('.tiles-wrapper');
    if (tilesWrapper) {
      tilesWrapper.style.maxWidth = `${roundedWidth}px`;
    }

    // 1. Native HTML5 Video Element (Default Video)
    if (mainVideoPlayer) {
      mainVideoPlayer.style.width = '100%';
      mainVideoPlayer.style.height = '100%';
    }

    // 2. Embedded Iframe (YouTube or Vimeo)
    if (mainIframe) {
      const vRatio = sourceNativeRatio || (16 / 9);
      const masterHeight = containerWidth / vRatio;
      mainIframe.style.width = `${roundedWidth}px`;
      mainIframe.style.height = `${Math.round(masterHeight)}px`;
    }
  }

  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(recalculateCropStage, 30);
  });

  // ------------------------------------------------------------------------
  // 6. Format Selector Tiles Logic
  // ------------------------------------------------------------------------
  function setActiveTile(selectedTile) {
    formatTiles.forEach(tile => {
      const isActive = (tile === selectedTile);
      tile.classList.toggle('active', isActive);
      tile.setAttribute('aria-selected', isActive ? 'true' : 'false');
      tile.setAttribute('tabindex', isActive ? '0' : '-1');
    });

    const formatKey = selectedTile.getAttribute('data-format');
    if (FORMAT_RATIOS[formatKey]) {
      currentFormatKey = formatKey;
      currentTargetRatio = FORMAT_RATIOS[formatKey];
      recalculateCropStage();
    }
  }

  formatTiles.forEach(tile => {
    tile.addEventListener('click', () => {
      setActiveTile(tile);
    });

    tile.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setActiveTile(tile);
      }
    });
  });

  tilesGrid.addEventListener('keydown', (e) => {
    const tiles = Array.from(formatTiles);
    const currentIndex = tiles.findIndex(t => t === document.activeElement);
    if (currentIndex === -1) return;

    let nextIndex = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % tiles.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + tiles.length) % tiles.length;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      tiles[nextIndex].focus();
      setActiveTile(tiles[nextIndex]);
    }
  });

  // ------------------------------------------------------------------------
  // 7. Modal Dialogs (Privacy & Terms)
  // ------------------------------------------------------------------------
  function openModal(modal) {
    if (!modal) return;
    modal.classList.add('active');
    modal.setAttribute('aria-hidden', 'false');
    const closeBtn = modal.querySelector('.modal-close-btn');
    if (closeBtn) closeBtn.focus();
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
  }

  if (openPrivacyBtn) {
    openPrivacyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(privacyModal);
    });
  }

  if (openTermsBtn) {
    openTermsBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(termsModal);
    });
  }

  closeModalBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal-overlay');
      closeModal(modal);
    });
  });

  document.querySelectorAll('.modal-overlay').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        closeModal(modal);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (privacyModal && privacyModal.classList.contains('active')) closeModal(privacyModal);
      if (termsModal && termsModal.classList.contains('active')) closeModal(termsModal);
    }
  });

  // Initializations
  recalculateCropStage();
  loadDefaultVideo();
  loadCommunityFeed();
});
