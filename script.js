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

  // Experience Form DOM
  const expForm = document.getElementById('experience-form');
  const expName = document.getElementById('exp-name');
  const expEmail = document.getElementById('exp-email');
  const expMessage = document.getElementById('exp-message');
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
  const DEFAULT_VIDEO_URL = 'https://vimeo.com/1213559181?fl=ip&fe=ec';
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

  /**
   * Render public community feed
   * Filters for status === 'approved'
   * NEVER renders email address publicly!
   */
  function renderFeed(entries) {
    if (!expFeed) return;

    const publicEntries = entries.filter(item => !item.status || item.status === 'approved');

    if (publicEntries.length === 0) {
      expFeed.innerHTML = '<div class="feed-empty">No community experiences shared yet. Be the first to share!</div>';
      return;
    }

    expFeed.innerHTML = '';
    publicEntries.forEach(item => {
      const card = document.createElement('div');
      card.className = 'feed-card';
      const timeAgo = formatTimeAgo(item.created_at);

      card.innerHTML = `
        <div class="feed-card-header">
          <span class="feed-author">${escapeHtml(item.name)}</span>
          <span class="feed-time">${timeAgo}</span>
        </div>
        <div class="feed-body">${escapeHtml(item.message)}</div>
      `;
      expFeed.appendChild(card);
    });
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/[&<>"']/g, (m) => {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
    });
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
      expStatus.style.display = 'none';

      const nameVal = expName.value.trim();
      const emailVal = expEmail.value.trim();
      const msgVal = expMessage.value.trim();

      if (!nameVal || !emailVal || !msgVal) {
        expStatus.textContent = 'Please fill out all fields.';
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

      if (supabaseClient) {
        try {
          await supabaseClient.from('experiences').insert([
            { name: nameVal, email: emailVal, message: msgVal, status: 'approved' }
          ]);
        } catch (err) {
          console.warn('Supabase insert fallback:', err);
        }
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

      setTimeout(() => {
        expStatus.style.display = 'none';
      }, 5000);
    });
  }

  // ------------------------------------------------------------------------
  // 4. PRIMARY YouTube & Vimeo oEmbed Native Aspect Ratio Detection & URL Extraction
  // ------------------------------------------------------------------------
  async function detectNativeAspect(videoId) {
    sourceNativeRatio = 16 / 9;
    const targetUrl = `https://www.youtube.com/watch?v=${videoId}`;
    
    // 1. PRIMARY SOURCE: YouTube's own official oEmbed endpoint
    try {
      const primaryEndpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`;
      const response = await fetch(primaryEndpoint);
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
    } catch (primaryErr) {
      console.warn('YouTube official oEmbed primary endpoint failed or CORS blocked. Attempting fallback.', primaryErr);
    }

    // 2. SECONDARY FALLBACK SOURCE: noembed.com proxy
    try {
      const fallbackEndpoint = `https://noembed.com/embed?url=${encodeURIComponent(targetUrl)}`;
      const response = await fetch(fallbackEndpoint);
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

  async function loadVideo(videoId, isAutoPlay = false) {
    currentVideoId = videoId;
    const autoPlayParam = isAutoPlay ? '1' : '0';
    mainIframe.src = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=${autoPlayParam}&enablejsapi=1&rel=0&modestbranding=1`;
    
    await detectNativeAspect(videoId);
  }

  async function loadVimeoVideo(vimeoId, fullVimeoUrl, isAutoPlay = false) {
    currentVideoId = vimeoId;
    const autoPlayParam = isAutoPlay ? '1' : '0';
    mainIframe.src = `https://player.vimeo.com/video/${vimeoId}?autoplay=${autoPlayParam}`;
    
    await detectVimeoNativeAspect(vimeoId, fullVimeoUrl);
  }

  async function loadDefaultVideo() {
    const platform = detectPlatform(DEFAULT_VIDEO_URL);
    if (platform === 'youtube') {
      const videoId = extractYouTubeId(DEFAULT_VIDEO_URL);
      await loadVideo(videoId, false);
    } else if (platform === 'vimeo') {
      const videoId = extractVimeoId(DEFAULT_VIDEO_URL);
      await loadVimeoVideo(videoId, DEFAULT_VIDEO_URL, false);
    }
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
  // 5. Dynamic Recropping Engine (Master Frame Principle & Varanasi Container Formula)
  // ------------------------------------------------------------------------
  // VYEWSCOPE CROP ARCHITECTURE — MASTER FRAME PRINCIPLE
  // IMAX 70mm is treated as the complete, unscaled master reference — its container
  // height is set to the video's own true native height at full width (masterHeight),
  // NOT forced to a literal 1.43:1 geometric box. This means:
  //   - Zero cropping, zero letterboxing, zero zoom for IMAX 70mm, regardless of the
  //     source video's actual native ratio.
  //   - The "1.43:1" label describes what the format represents theatrically, not a
  //     rigid shape enforced on every video — forcing that shape would require either
  //     cropping real picture or adding fake bars, both of which contradict the tool's
  //     purpose: showing complete, honest footage first.
  //   - Every other format (IMAX 1.90, 70mm 2.20, 35mm 2.39, Dolby 1.85, PLF 2.39)
  //     crops HEIGHT ONLY from this exact same unscaled master — width and zoom
  //     never change across any tile. Only the visible vertical window shrinks.
  // This is deliberate: Vyewscope's purpose is to show how much of the SAME real
  // video survives at each theatrical format, not to force every format into an
  // identical decorative container shape.
  function recalculateCropStage() {
    if (!stageFrame || !stageViewport || !mainIframe) return;

    // Varanasi's exact container-sizing formula
    const availableHeight = Math.max(100, window.innerHeight - 200);
    const maxWidthForTallestRatio = availableHeight * 1.43;
    const vw95 = window.innerWidth * 0.95;
    const containerWidth = Math.min(vw95, 1400, maxWidthForTallestRatio);

    // Master Height: true unscaled native video height at full container width
    const masterHeight = containerWidth / sourceNativeRatio;

    // Container height:
    // IMAX 70mm uses masterHeight (unscaled native master);
    // Other formats crop height from masterHeight using their theatrical target ratio.
    let containerHeight = masterHeight;
    if (currentFormatKey !== 'imax-70mm' && currentTargetRatio) {
      containerHeight = containerWidth / currentTargetRatio;
    }

    // Apply container sizing to stageViewport & stageFrame
    stageViewport.style.width = `${Math.round(containerWidth)}px`;
    stageViewport.style.height = `${Math.round(containerHeight)}px`;
    stageFrame.style.width = `${Math.round(containerWidth)}px`;

    // Video iframe matches full container width & unscaled master height
    mainIframe.style.width = `${Math.round(containerWidth)}px`;
    mainIframe.style.height = `${Math.round(masterHeight)}px`;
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
