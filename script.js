/**
 * VYEWSCOPE - Cinema Aspect Ratio Live Cropper & Community Feed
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
  const adminModal = document.getElementById('admin-modal');

  const openPrivacyBtn = document.getElementById('open-privacy');
  const openTermsBtn = document.getElementById('open-terms');
  const openAdminBtn = document.getElementById('open-admin');
  const closeModalBtns = document.querySelectorAll('.modal-close-btn');

  // Admin Moderation DOM
  const adminFeedList = document.getElementById('admin-feed-list');
  const adminFilterBtns = document.querySelectorAll('.admin-filter-btn');
  let currentAdminFilter = 'all';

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
  let currentVideoId = 'Way9Dexny3w';

  // ------------------------------------------------------------------------
  // 3. Supabase Integration & Moderation Storage (NO SEED DATA)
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

  /**
   * Get local entries — starts 100% empty (NO seed data)
   */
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
   * Render public community feed (shows approved/submitted entries)
   * IMPORTANT: Never renders email address publicly!
   */
  function renderFeed(entries) {
    if (!expFeed) return;

    // Filter strictly for approved entries
    const publicEntries = entries.filter(item => item.status === 'approved');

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

  // ------------------------------------------------------------------------
  // 4. Admin Moderation Panel (Approve / Reject / DELETE Controls)
  // ------------------------------------------------------------------------
  async function loadAdminFeed() {
    if (!adminFeedList) return;
    adminFeedList.innerHTML = '<div class="feed-loading">Loading moderation records...</div>';

    let entries = getLocalEntries();

    if (supabaseClient) {
      try {
        const { data, error } = await supabaseClient
          .from('experiences')
          .select('id, name, email, message, status, created_at')
          .order('created_at', { ascending: false });

        if (!error && data) {
          entries = data;
        }
      } catch (err) {
        console.warn('Supabase fetch failed in admin mode:', err);
      }
    }

    // Filter by currentAdminFilter tab
    let filtered = entries;
    if (currentAdminFilter !== 'all') {
      filtered = entries.filter(item => (item.status || 'pending') === currentAdminFilter);
    }

    if (filtered.length === 0) {
      adminFeedList.innerHTML = `<div class="feed-empty">No entries found for status "${currentAdminFilter}".</div>`;
      return;
    }

    adminFeedList.innerHTML = '';
    filtered.forEach(item => {
      const status = item.status || 'pending';
      const card = document.createElement('div');
      card.className = 'admin-entry-card';

      card.innerHTML = `
        <div class="admin-entry-header">
          <div class="admin-entry-author-box">
            <span class="admin-entry-author">${escapeHtml(item.name)}</span>
            <span class="admin-entry-email">(${escapeHtml(item.email || 'No email')})</span>
          </div>
          <span class="admin-status-badge status-${status}">${status.toUpperCase()}</span>
        </div>
        <div class="admin-entry-body">${escapeHtml(item.message)}</div>
        <div class="admin-entry-actions">
          <button class="admin-btn btn-approve" data-id="${item.id}" ${status === 'approved' ? 'disabled' : ''}>Approve</button>
          <button class="admin-btn btn-reject" data-id="${item.id}" ${status === 'rejected' ? 'disabled' : ''}>Reject</button>
          <button class="admin-btn btn-delete" data-id="${item.id}">Delete</button>
        </div>
      `;

      adminFeedList.appendChild(card);
    });

    // Attach Action Listeners: Approve, Reject, and DELETE
    adminFeedList.querySelectorAll('.btn-approve').forEach(btn => {
      btn.addEventListener('click', () => updateEntryStatus(btn.dataset.id, 'approved'));
    });

    adminFeedList.querySelectorAll('.btn-reject').forEach(btn => {
      btn.addEventListener('click', () => updateEntryStatus(btn.dataset.id, 'rejected'));
    });

    adminFeedList.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', () => deleteEntry(btn.dataset.id));
    });
  }

  async function updateEntryStatus(id, newStatus) {
    if (supabaseClient) {
      try {
        await supabaseClient
          .from('experiences')
          .update({ status: newStatus })
          .eq('id', id);
      } catch (err) {
        console.warn('Supabase status update failed:', err);
      }
    }

    // Local state fallback update
    const list = getLocalEntries();
    const target = list.find(item => String(item.id) === String(id));
    if (target) {
      target.status = newStatus;
      saveLocalEntries(list);
    }

    await loadAdminFeed();
    await loadCommunityFeed();
  }

  async function deleteEntry(id) {
    if (!confirm('Are you sure you want to permanently delete this experience entry?')) {
      return;
    }

    if (supabaseClient) {
      try {
        await supabaseClient
          .from('experiences')
          .delete()
          .eq('id', id);
      } catch (err) {
        console.warn('Supabase delete failed:', err);
      }
    }

    // Local state fallback update
    let list = getLocalEntries();
    list = list.filter(item => String(item.id) !== String(id));
    saveLocalEntries(list);

    await loadAdminFeed();
    await loadCommunityFeed();
  }

  // Admin filter tabs
  adminFilterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      adminFilterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentAdminFilter = btn.dataset.filter;
      loadAdminFeed();
    });
  });

  // Handle Form Submission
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

      const newEntry = {
        id: 'exp-' + Date.now(),
        name: nameVal,
        email: emailVal, // Saved privately to DB/Storage, NEVER shown in public feed DOM
        message: msgVal,
        status: 'pending', // Submissions enter moderation queue as pending
        created_at: new Date().toISOString()
      };

      if (supabaseClient) {
        try {
          await supabaseClient.from('experiences').insert([
            { name: nameVal, email: emailVal, message: msgVal, status: 'pending' }
          ]);
        } catch (err) {
          console.warn('Supabase insert fallback:', err);
        }
      }

      saveLocalEntry(newEntry);
      await loadCommunityFeed();

      expSubmitBtn.disabled = false;
      expSubmitBtn.textContent = 'Submit Experience';
      expStatus.textContent = 'Thank you! Your format experience has been shared.';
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
  // 5. PRIMARY YouTube oEmbed Native Aspect Ratio Detection & URL Extraction
  // ------------------------------------------------------------------------
  /**
   * Fetches native aspect ratio of the video via YouTube's official oEmbed API as PRIMARY,
   * falling back to noembed.com only if YouTube's own endpoint fails.
   * @param {string} videoId 
   */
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

  inputForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearError();

    const inputValue = urlInput.value.trim();
    if (!inputValue) {
      showError('Please paste a YouTube URL.');
      return;
    }

    const videoId = extractYouTubeId(inputValue);
    if (videoId) {
      loadVideo(videoId, true);
    } else {
      showError('Invalid YouTube link. Format must be youtube.com/watch?v=..., youtu.be/..., or /shorts/...');
    }
  });

  // ------------------------------------------------------------------------
  // 6. Dynamic Cover-Fit Recropping Engine
  // ------------------------------------------------------------------------
  function recalculateCropStage() {
    if (!stageFrame || !stageViewport || !mainIframe) return;

    const frameWidth = stageFrame.clientWidth - 24;
    if (frameWidth <= 0) return;

    let containerWidth = frameWidth;
    let containerHeight = containerWidth / currentTargetRatio;

    const maxHeight = Math.min(window.innerHeight * 0.65, 750);
    if (containerHeight > maxHeight) {
      containerHeight = maxHeight;
      containerWidth = containerHeight * currentTargetRatio;
    }

    stageViewport.style.width = `${Math.round(containerWidth)}px`;
    stageViewport.style.height = `${Math.round(containerHeight)}px`;

    let iframeW, iframeH;

    if (currentTargetRatio < sourceNativeRatio) {
      iframeH = containerHeight;
      iframeW = containerHeight * sourceNativeRatio;
    } else {
      iframeW = containerWidth;
      iframeH = containerWidth / sourceNativeRatio;
    }

    mainIframe.style.width = `${Math.round(iframeW)}px`;
    mainIframe.style.height = `${Math.round(iframeH)}px`;
  }

  let resizeTimeout;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(recalculateCropStage, 30);
  });

  // ------------------------------------------------------------------------
  // 7. Format Selector Tiles Logic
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
  // 8. Modal Dialogs (Privacy, Terms, Admin)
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

  if (openAdminBtn) {
    openAdminBtn.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(adminModal);
      loadAdminFeed();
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
      if (adminModal && adminModal.classList.contains('active')) closeModal(adminModal);
    }
  });

  // Initializations
  detectNativeAspect(currentVideoId);
  loadCommunityFeed();
});
