const SESSION_KEY = "ycumbinator-session-v1";
const API_BASE = (() => {
  const protocol = window.location.protocol;
  const host = window.location.hostname;
  const port = window.location.port;
  if (window.location.protocol === "file:") return "http://localhost:3000";
  if (host === "localhost" && !port) return "http://localhost:3000";
  if (port && port !== "3000") return `${protocol}//${host}:3000`;
  return "";
})();
const OFFLINE_STORE_KEY = "ycumbinator-offline-db-v1";
const PROX_POPUP_KEY = "ycumbinator-proximity-popup-v1";
const OFFLINE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const OFFLINE_IMAGE_TOTAL_MAX_BYTES = 20 * 1024 * 1024;

const PICKUP_LINES = [
  "Your traction looks strong. What milestone can we accelerate together?",
  "I swiped right for your vision. What is the next growth unlock?",
  "Love the product direction. Open to a diligence call this week?",
  "Your stack and market timing are compelling. What does your runway look like?",
  "This startup is exactly in my thesis. Where does strategic capital help most?",
  "I am interested. Show me the next 12 months of execution goals."
];

const state = {
  session: loadSession(),
  data: null,
  selectedThreadId: "",
  authMode: "signup",
  backendMode: "online",
  animatingSwipe: false,
  mapPicker: {
    role: null,
    map: null,
    marker: null,
    selectedLat: null,
    selectedLng: null
  },
  locationDraft: {
    startup: null,
    investor: null
  },
  investorPhotoDraft: "",
  proximity: {
    shownCount: 0,
    active: false
  },
  pollId: null,
  drag: {
    active: false,
    startX: 0,
    offsetX: 0
  },
  startupFormDirty: false,
  audio: {
    ctx: null
  }
};

const el = {
  authSection: document.getElementById("authSection"),
  startupSection: document.getElementById("startupSection"),
  angelSection: document.getElementById("angelSection"),
  investorSection: document.getElementById("investorSection"),
  chatSection: document.getElementById("chatSection"),
  sessionLabel: document.getElementById("sessionLabel"),
  logoutBtn: document.getElementById("logoutBtn"),

  notifBell: document.getElementById("notifBell"),
  notifCount: document.getElementById("notifCount"),
  notifPanel: document.getElementById("notifPanel"),
  notifList: document.getElementById("notifList"),
  markNotifReadBtn: document.getElementById("markNotifReadBtn"),

  startupForm: document.getElementById("startupForm"),
  startupName: document.getElementById("startupName"),
  startupDescription: document.getElementById("startupDescription"),
  startupStage: document.getElementById("startupStage"),
  startupFundingNeeded: document.getElementById("startupFundingNeeded"),
  startupLocationLabel: document.getElementById("startupLocationLabel"),
  startupMapBtn: document.getElementById("startupMapBtn"),
  startupImageFiles: document.getElementById("startupImageFiles"),
  startupMediaUrls: document.getElementById("startupMediaUrls"),
  startupTags: document.getElementById("startupTags"),
  foundersContainer: document.getElementById("foundersContainer"),
  addFounderBtn: document.getElementById("addFounderBtn"),
  startupPreview: document.getElementById("startupPreview"),
  incomingInvestments: document.getElementById("incomingInvestments"),
  openAngelDirectoryBtn: document.getElementById("openAngelDirectoryBtn"),
  angelDirectoryPanel: document.getElementById("angelDirectoryPanel"),
  angelAiHint: document.getElementById("angelAiHint"),
  angelInvestorSelect: document.getElementById("angelInvestorSelect"),
  angelInvestorPreview: document.getElementById("angelInvestorPreview"),
  startAngelChatBtn: document.getElementById("startAngelChatBtn"),

  investorForm: document.getElementById("investorForm"),
  investorName: document.getElementById("investorName"),
  investorFocusTags: document.getElementById("investorFocusTags"),
  investorLocationLabel: document.getElementById("investorLocationLabel"),
  investorMapBtn: document.getElementById("investorMapBtn"),
  investorProfileImageFile: document.getElementById("investorProfileImageFile"),
  investorProfileImagePreview: document.getElementById("investorProfileImagePreview"),
  investorAngelPublicToggle: document.getElementById("investorAngelPublicToggle"),
  swipeArea: document.getElementById("swipeArea"),
  startupCard: document.getElementById("startupCard"),
  swipeLeftBtn: document.getElementById("swipeLeftBtn"),
  swipeRightBtn: document.getElementById("swipeRightBtn"),
  superInterestBtn: document.getElementById("superInterestBtn"),
  askIntroBtn: document.getElementById("askIntroBtn"),
  swipeHint: document.getElementById("swipeHint"),
  swipeBadgeLeft: document.getElementById("swipeBadgeLeft"),
  swipeBadgeRight: document.getElementById("swipeBadgeRight"),

  chatThreadSelect: document.getElementById("chatThreadSelect"),
  chatCompanyInfo: document.getElementById("chatCompanyInfo"),
  pickupLineSelect: document.getElementById("pickupLineSelect"),
  sendPickupBtn: document.getElementById("sendPickupBtn"),
  chatMessages: document.getElementById("chatMessages"),
  chatForm: document.getElementById("chatForm"),
  chatInput: document.getElementById("chatInput"),
  investForm: document.getElementById("investForm"),
  investAmount: document.getElementById("investAmount"),

  proximityOverlay: document.getElementById("proximityOverlay"),
  proximityPopup: document.getElementById("proximityPopup"),
  proximityPopupText: document.getElementById("proximityPopupText"),
  proximityFounders: document.getElementById("proximityFounders"),
  closeProximityPopupBtn: document.getElementById("closeProximityPopupBtn"),

  mapModal: document.getElementById("mapModal"),
  mapModalTitle: document.getElementById("mapModalTitle"),
  mapPicker: document.getElementById("mapPicker"),
  mapCoords: document.getElementById("mapCoords"),
  closeMapModalBtn: document.getElementById("closeMapModalBtn"),
  saveMapLocationBtn: document.getElementById("saveMapLocationBtn"),

  matchOverlay: document.getElementById("matchOverlay"),
  matchConfettiCanvas: document.getElementById("matchConfettiCanvas"),

  mediaLightbox: document.getElementById("mediaLightbox"),
  mediaLightboxImage: document.getElementById("mediaLightboxImage"),
  closeMediaLightboxBtn: document.getElementById("closeMediaLightboxBtn")
};

init();

async function init() {
  wireEvents();
  buildPickupLineSelect();
  renderAuth();

  if (state.session?.userId) {
    await refreshState();
  } else {
    render();
  }
}

function wireEvents() {
  el.logoutBtn.addEventListener("click", handleLogout);
  el.startupForm.addEventListener("submit", saveStartupProfile);
  el.startupForm.addEventListener("input", () => {
    state.startupFormDirty = true;
  });
  el.startupForm.addEventListener("change", () => {
    state.startupFormDirty = true;
  });
  el.addFounderBtn.addEventListener("click", () => addFounderRow());
  el.investorForm.addEventListener("submit", saveInvestorProfile);
  el.investorProfileImageFile.addEventListener("change", onInvestorProfileImageChange);
  el.startupMapBtn.addEventListener("click", () => openMapModal("startup"));
  el.investorMapBtn.addEventListener("click", () => openMapModal("investor"));
  el.openAngelDirectoryBtn.addEventListener("click", toggleAngelDirectoryPanel);
  el.angelInvestorSelect.addEventListener("change", renderSelectedAngelPreview);
  el.startAngelChatBtn.addEventListener("click", startAngelInvestorChat);
  el.swipeLeftBtn.addEventListener("click", () => triggerSwipe("left"));
  el.swipeRightBtn.addEventListener("click", () => triggerSwipe("right"));
  el.superInterestBtn.addEventListener("click", sendSuperInterest);
  el.askIntroBtn.addEventListener("click", askForIntro);
  el.chatThreadSelect.addEventListener("change", () => {
    state.selectedThreadId = el.chatThreadSelect.value;
    renderChat();
  });
  el.sendPickupBtn.addEventListener("click", sendPickupLine);
  el.chatForm.addEventListener("submit", sendChatMessage);
  el.investForm.addEventListener("submit", submitInvestment);

  el.notifBell.addEventListener("click", () => {
    el.notifPanel.classList.toggle("hidden");
  });

  el.markNotifReadBtn.addEventListener("click", markNotificationsRead);
  el.closeProximityPopupBtn.addEventListener("click", dismissProximityPopup);
  el.closeMapModalBtn.addEventListener("click", closeMapModal);
  el.saveMapLocationBtn.addEventListener("click", applyMapLocation);
  el.closeMediaLightboxBtn.addEventListener("click", closeMediaLightbox);
  el.mediaLightbox.addEventListener("click", (event) => {
    if (event.target === el.mediaLightbox) {
      closeMediaLightbox();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !el.mediaLightbox.classList.contains("hidden")) {
      closeMediaLightbox();
    }
  });

  document.addEventListener("click", (event) => {
    if (!el.notifPanel.contains(event.target) && !el.notifBell.contains(event.target)) {
      el.notifPanel.classList.add("hidden");
    }
  });

  el.startupCard.addEventListener("pointerdown", onCardPointerDown);
  el.startupCard.addEventListener("click", onStartupCardImageClick);
}

function onCardPointerDown(event) {
  if (!isInvestorLoggedIn() || state.animatingSwipe) return;
  if (!state.data?.swipeDeck?.length) return;
  if (event.target.closest(".media-grid img")) return;

  state.drag.active = true;
  state.drag.startX = event.clientX;
  state.drag.offsetX = 0;
  el.startupCard.setPointerCapture(event.pointerId);

  el.startupCard.addEventListener("pointermove", onCardPointerMove);
  el.startupCard.addEventListener("pointerup", onCardPointerUp);
  el.startupCard.addEventListener("pointercancel", onCardPointerUp);
}

function onCardPointerMove(event) {
  if (!state.drag.active || state.animatingSwipe) return;
  state.drag.offsetX = event.clientX - state.drag.startX;

  const rotate = state.drag.offsetX / 20;
  el.startupCard.style.transform = `translateX(${state.drag.offsetX}px) rotate(${rotate}deg)`;

  if (state.drag.offsetX < -20) {
    el.swipeBadgeLeft.classList.remove("hidden");
    el.swipeBadgeRight.classList.add("hidden");
  } else if (state.drag.offsetX > 20) {
    el.swipeBadgeRight.classList.remove("hidden");
    el.swipeBadgeLeft.classList.add("hidden");
  } else {
    el.swipeBadgeLeft.classList.add("hidden");
    el.swipeBadgeRight.classList.add("hidden");
  }
}

function onCardPointerUp() {
  if (!state.drag.active || state.animatingSwipe) return;
  const offset = state.drag.offsetX;
  state.drag.active = false;

  el.startupCard.removeEventListener("pointermove", onCardPointerMove);
  el.startupCard.removeEventListener("pointerup", onCardPointerUp);
  el.startupCard.removeEventListener("pointercancel", onCardPointerUp);

  if (offset < -120) {
    triggerSwipe("left");
    return;
  }
  if (offset > 120) {
    triggerSwipe("right");
    return;
  }

  el.startupCard.style.transition = "transform 180ms ease";
  el.startupCard.style.transform = "translateX(0) rotate(0deg)";
  setTimeout(() => {
    el.startupCard.style.transition = "";
  }, 190);

  el.swipeBadgeLeft.classList.add("hidden");
  el.swipeBadgeRight.classList.add("hidden");
}

function onStartupCardImageClick(event) {
  const image = event.target.closest(".media-grid img");
  if (!image) return;
  openMediaLightbox(image.currentSrc || image.src, image.alt || "Startup media");
}

function openMediaLightbox(src, alt = "Startup media") {
  if (!src) return;
  el.mediaLightboxImage.src = src;
  el.mediaLightboxImage.alt = alt;
  el.mediaLightbox.classList.remove("hidden");
}

function closeMediaLightbox() {
  el.mediaLightbox.classList.add("hidden");
  el.mediaLightboxImage.src = "";
}

function loadSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(session) {
  if (!session) {
    localStorage.removeItem(SESSION_KEY);
    return;
  }
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function handleLogout() {
  state.session = null;
  state.data = null;
  state.startupFormDirty = false;
  state.selectedThreadId = "";
  state.locationDraft.startup = null;
  state.locationDraft.investor = null;
  hideProximityPopup();
  saveSession(null);
  stopPolling();
  renderAuth("signup");
  render();
}

function renderAuth(mode = state.authMode) {
  state.authMode = mode;
  el.authSection.innerHTML = "";
  const tpl = document.getElementById(mode === "login" ? "loginTemplate" : "authTemplate");
  el.authSection.appendChild(tpl.content.cloneNode(true));

  if (mode === "signup") {
    document.getElementById("showLoginBtn").addEventListener("click", () => renderAuth("login"));
    document.getElementById("authForm").addEventListener("submit", registerUser);
  } else {
    document.getElementById("showSignupBtn").addEventListener("click", () => renderAuth("signup"));
    document.getElementById("loginForm").addEventListener("submit", loginUser);
  }
}

async function registerUser(event) {
  event.preventDefault();
  try {
    const payload = {
      email: document.getElementById("authEmail").value.trim().toLowerCase(),
      password: document.getElementById("authPassword").value,
      role: document.getElementById("authRole").value
    };
    const data = await apiPost("/api/auth/register", payload);
    setAuthenticatedState(data);
  } catch (error) {
    showInlineMessage(el.authSection, error.message || "Failed to create account", "error");
  }
}

async function loginUser(event) {
  event.preventDefault();
  try {
    const payload = {
      email: document.getElementById("loginEmail").value.trim().toLowerCase(),
      password: document.getElementById("loginPassword").value
    };
    const data = await apiPost("/api/auth/login", payload);
    setAuthenticatedState(data);
  } catch (error) {
    showInlineMessage(el.authSection, error.message || "Failed to login", "error");
  }
}

function setAuthenticatedState(data) {
  state.data = data;
  state.startupFormDirty = false;
  state.session = { userId: data.user.id };
  saveSession(state.session);
  startPolling();
  render();
}

async function refreshState() {
  if (!state.session?.userId) return;
  try {
    const data = await apiGet(`/api/state?userId=${encodeURIComponent(state.session.userId)}`);
    state.data = data;
    render();
  } catch (error) {
    if (error.message.includes("User not found")) {
      handleLogout();
    }
  }
}

function startPolling() {
  stopPolling();
  state.pollId = setInterval(() => {
    refreshState();
  }, 5000);
}

function stopPolling() {
  if (state.pollId) {
    clearInterval(state.pollId);
    state.pollId = null;
  }
}

function render() {
  const user = state.data?.user || null;

  const loggedIn = Boolean(user);
  el.authSection.classList.toggle("hidden", loggedIn);
  el.startupSection.classList.add("hidden");
  el.angelSection.classList.add("hidden");
  el.investorSection.classList.add("hidden");
  el.chatSection.classList.add("hidden");
  el.logoutBtn.classList.toggle("hidden", !loggedIn);
  el.notifBell.classList.toggle("hidden", !loggedIn);

  if (!user) {
    el.sessionLabel.textContent = "Not signed in";
    hideProximityPopup();
    renderNotifications();
    return;
  }

  el.sessionLabel.textContent = `${user.email} (${user.role})`;

  if (user.role === "startup") {
    hideProximityPopup();
    renderStartupView();
    el.angelSection.classList.remove("hidden");
  }

  if (user.role === "investor") {
    renderInvestorView();
  }

  renderChatSection();
  renderNotifications();
}

function renderStartupView() {
  el.startupSection.classList.remove("hidden");
  const profile = state.data.startupProfile;

  if (profile) {
    if (!state.startupFormDirty) {
      el.startupName.value = profile.name || "";
      el.startupDescription.value = profile.description || "";
      el.startupStage.value = profile.stage || "";
      el.startupFundingNeeded.value = profile.fundingNeeded || "";
      el.startupTags.value = (profile.tags || []).join(", ");
      state.locationDraft.startup = profile.location || null;
      el.startupMediaUrls.value = "";
      renderFounders(profile.founders || []);
    } else if (!el.foundersContainer.children.length) {
      renderFounders(profile.founders || []);
    }
    el.startupLocationLabel.value = formatLocationLabel(state.locationDraft.startup);
    el.startupPreview.innerHTML = startupProfileHtml(profile);
  } else {
    if (state.locationDraft.startup) {
      el.startupLocationLabel.value = formatLocationLabel(state.locationDraft.startup);
    } else if (!el.startupLocationLabel.value) {
      el.startupLocationLabel.value = "";
    }
    if (!el.foundersContainer.children.length) {
      renderFounders([]);
    }
    el.startupPreview.innerHTML = "<p>No startup profile yet.</p>";
  }

  const offers = state.data.investments || [];
  const totalInvested = offers.reduce((sum, offer) => sum + Number(offer.amount || 0), 0);
  const requested = Number(profile?.fundingNeeded || 0);
  const progressMarkup = profile
    ? fundingProgressHtml(totalInvested, requested)
    : "<h3>Funding Progress</h3><p>Save your startup profile to track progress.</p>";

  if (!offers.length) {
    el.incomingInvestments.innerHTML = `
      ${progressMarkup}
      <h3>Investment Offers</h3>
      <p>No offers yet.</p>
    `;
  } else {
    el.incomingInvestments.innerHTML = `
      ${progressMarkup}
      <h3>Investment Offers</h3>
      <ul>
        ${offers
          .map(
            (offer) =>
              `<li><strong>$${Number(offer.amount).toLocaleString()}</strong> from ${escapeHtml(
                offer.investorName
              )} on ${new Date(offer.createdAt).toLocaleString()}</li>`
          )
          .join("")}
      </ul>
    `;
  }

  renderAngelDirectory();
}

function renderFounders(founders = []) {
  el.foundersContainer.innerHTML = "";
  const normalized = Array.isArray(founders) ? founders : [];
  if (!normalized.length) {
    addFounderRow();
    return;
  }
  for (const founder of normalized) {
    addFounderRow(founder);
  }
}

function addFounderRow(founder = {}) {
  const row = document.createElement("div");
  row.className = "founder-row";
  row.innerHTML = `
    <label>
      Founder Name
      <input class="founder-name" type="text" placeholder="Jane Doe" value="${escapeAttr(
        founder?.name || ""
      )}" />
    </label>
    <label>
      Founder Photo (optional)
      <input class="founder-photo-file" type="file" accept="image/*" />
    </label>
    <input class="founder-photo-url" type="hidden" value="${escapeAttr(founder?.photoUrl || "")}" />
    <img class="founder-photo-preview ${founder?.photoUrl ? "" : "hidden"}" alt="Founder photo preview" ${
      founder?.photoUrl ? `src="${escapeAttr(resolveMediaUrl(founder.photoUrl))}"` : ""
    } />
    <button class="ghost founder-remove-btn" type="button">Remove</button>
  `;

  const photoFileInput = row.querySelector(".founder-photo-file");
  const photoPreview = row.querySelector(".founder-photo-preview");
  const photoUrlField = row.querySelector(".founder-photo-url");
  photoFileInput.addEventListener("change", () => {
    const file = photoFileInput.files?.[0];
    if (!file) return;
    const localUrl = URL.createObjectURL(file);
    photoPreview.src = localUrl;
    photoPreview.classList.remove("hidden");
    photoUrlField.value = "";
  });

  const removeBtn = row.querySelector(".founder-remove-btn");
  removeBtn.addEventListener("click", () => {
    row.remove();
    if (!el.foundersContainer.children.length) {
      addFounderRow();
    }
  });

  el.foundersContainer.appendChild(row);
}

function fundingProgressHtml(totalInvested, requested) {
  const safeRequested = requested > 0 ? requested : 1;
  const rawPercent = (totalInvested / safeRequested) * 100;
  const displayPercent = Math.max(0, Math.round(rawPercent));
  const fillPercent = Math.min(100, Math.max(0, rawPercent));

  return `
    <div class="funding-progress">
      <h3>Funding Progress</h3>
      <p><strong>$${Number(totalInvested).toLocaleString()}</strong> raised of <strong>$${Number(
    requested
  ).toLocaleString()}</strong> target (${displayPercent}%)</p>
      <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(
        100,
        displayPercent
      )}">
        <div class="progress-fill" style="width:${fillPercent.toFixed(2)}%"></div>
      </div>
    </div>
  `;
}

function renderAngelDirectory() {
  const angels = state.data?.angelInvestors || [];
  if (!angels.length) {
    el.angelInvestorSelect.innerHTML = `<option value="">No public angel investors yet</option>`;
    el.angelInvestorPreview.classList.add("hidden");
    el.angelInvestorPreview.innerHTML = "";
    el.startAngelChatBtn.disabled = true;
    return;
  }

  el.startAngelChatBtn.disabled = false;
  el.angelInvestorSelect.innerHTML = angels
    .map((angel) => {
      const location = angel.location ? ` | ${formatLocationLabel(angel.location)}` : "";
      const focus = angel.focusTags?.length ? ` | ${angel.focusTags.join(", ")}` : "";
      return `<option value="${angel.userId}">${escapeHtml(angel.name || angel.email || "Angel Investor")}${escapeHtml(
        focus + location
      )}</option>`;
    })
    .join("");
  renderSelectedAngelPreview();
}

async function toggleAngelDirectoryPanel() {
  const willOpen = el.angelDirectoryPanel.classList.contains("hidden");
  el.angelDirectoryPanel.classList.toggle("hidden");
  if (!willOpen) {
    return;
  }

  if (state.data?.user?.role === "startup") {
    try {
      const result = await apiGet(`/api/angel-investors?userId=${encodeURIComponent(state.data.user.id)}`);
      state.data.angelInvestors = result.angels || [];
    } catch {
      // fallback to existing state data in offline mode or when endpoint is unavailable
    }
  }
  renderAngelDirectory();
}

function renderSelectedAngelPreview() {
  const angels = state.data?.angelInvestors || [];
  const selectedId = el.angelInvestorSelect.value;
  const angel = angels.find((a) => a.userId === selectedId) || angels[0];
  if (!angel) {
    el.angelInvestorPreview.classList.add("hidden");
    el.angelInvestorPreview.innerHTML = "";
    return;
  }

  if (!selectedId && angels[0]) {
    el.angelInvestorSelect.value = angels[0].userId;
  }

  const avatar = angel.profilePhotoUrl
    ? `<img src="${escapeAttr(resolveMediaUrl(angel.profilePhotoUrl))}" class="mini-avatar" alt="Angel investor profile" />`
    : `<div class="mini-avatar fallback">${escapeHtml((angel.name || "A").slice(0, 1).toUpperCase())}</div>`;

  el.angelInvestorPreview.classList.remove("hidden");
  el.angelInvestorPreview.innerHTML = `
    <div class="inline-identity">
      ${avatar}
      <div>
        <h3>${escapeHtml(angel.name || angel.email || "Angel Investor")}</h3>
        ${angel.location ? `<p><strong>Location:</strong> ${escapeHtml(formatLocationLabel(angel.location))}</p>` : ""}
        ${angel.focusTags?.length ? `<p><strong>Focus:</strong> ${escapeHtml(angel.focusTags.join(", "))}</p>` : ""}
      </div>
    </div>
  `;
}

async function startAngelInvestorChat() {
  if (el.angelAiHint) {
    el.angelAiHint.classList.remove("hidden");
  }
  const investorId = el.angelInvestorSelect.value;
  if (!investorId) return;

  try {
    const data = await apiPost("/api/chat/startup-initiate", {
      userId: state.data.user.id,
      investorId
    });
    state.data = data;
    const thread = (state.data.chats || []).find((chat) => chat.investorId === investorId);
    if (thread) {
      state.selectedThreadId = thread.id;
    }
    render();
    showInlineMessage(el.startupSection, "Angel investor chat opened.", "success");
  } catch (error) {
    showInlineMessage(el.startupSection, error.message || "Failed to start angel chat", "error");
  }
}

function renderInvestorView() {
  el.investorSection.classList.remove("hidden");
  const profile = state.data.investorProfile;

  if (profile) {
    el.investorName.value = profile.name || "";
    el.investorFocusTags.value = (profile.focusTags || []).join(", ");
    el.investorAngelPublicToggle.checked = Boolean(profile.isAngelPublic);
    state.investorPhotoDraft = profile.profilePhotoUrl || "";
    renderInvestorProfilePreview(state.investorPhotoDraft);
    state.locationDraft.investor = profile.location || null;
    el.investorLocationLabel.value = formatLocationLabel(state.locationDraft.investor);
    el.swipeArea.classList.remove("hidden");
    renderSwipeCard();
    maybeShowProximityPopup();
  } else {
    state.locationDraft.investor = null;
    state.investorPhotoDraft = "";
    renderInvestorProfilePreview("");
    el.investorAngelPublicToggle.checked = false;
    el.investorLocationLabel.value = "";
    hideProximityPopup();
    el.swipeArea.classList.add("hidden");
  }
}

function renderInvestorProfilePreview(url) {
  const resolved = resolveMediaUrl(url);
  if (!resolved) {
    el.investorProfileImagePreview.src = "";
    el.investorProfileImagePreview.classList.add("hidden");
    return;
  }
  el.investorProfileImagePreview.src = resolved;
  el.investorProfileImagePreview.classList.remove("hidden");
}

function onInvestorProfileImageChange() {
  const file = el.investorProfileImageFile.files?.[0];
  if (!file) {
    renderInvestorProfilePreview(state.investorPhotoDraft);
    return;
  }
  const localUrl = URL.createObjectURL(file);
  renderInvestorProfilePreview(localUrl);
}

function renderSwipeCard() {
  const current = state.data?.swipeDeck?.[0];

  el.startupCard.classList.remove("swipe-left", "swipe-right");
  el.startupCard.style.transform = "translateX(0) rotate(0deg)";
  el.swipeBadgeLeft.classList.add("hidden");
  el.swipeBadgeRight.classList.add("hidden");

  if (!current) {
    el.startupCard.innerHTML = "<h3>No startups left in your deck.</h3><p>Check back for new founders.</p>";
    el.swipeHint.textContent = "Deck complete.";
    el.swipeLeftBtn.disabled = true;
    el.swipeRightBtn.disabled = true;
    el.superInterestBtn.disabled = true;
    el.askIntroBtn.disabled = true;
    return;
  }

  el.swipeLeftBtn.disabled = false;
  el.swipeRightBtn.disabled = false;
  el.superInterestBtn.disabled = false;
  el.askIntroBtn.disabled = false;

  const overlap = current.tags.filter((tag) =>
    (state.data.investorProfile?.focusTags || []).includes(tag)
  );

  el.startupCard.innerHTML = `
    <h3>${escapeHtml(current.name)}</h3>
    <p>${escapeHtml(current.description)}</p>
    <p><strong>Stage:</strong> ${escapeHtml(current.stage)} | <strong>Need:</strong> $${Number(
      current.fundingNeeded
    ).toLocaleString()}</p>
    ${current.location ? `<p><strong>Location:</strong> ${escapeHtml(formatLocationLabel(current.location))}</p>` : ""}
    <div class="tag-row">${current.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
    ${renderFounderStrip(current.founders || [])}
    ${renderMediaGrid(current.mediaUrls)}
  `;

  el.swipeHint.textContent = overlap.length
    ? `Tag overlap: ${overlap.join(", ")}`
    : "No direct overlap tags. Judge based on market and execution.";
}

async function triggerSwipe(direction) {
  if (state.animatingSwipe) return;
  const current = state.data?.swipeDeck?.[0];
  if (!current) return;

  state.animatingSwipe = true;
  animateSwipeCard(direction);
  await delay(320);

  try {
    const preMatchKey = direction === "right" ? getMatchKeySet(state.data?.chats || []) : null;
    const data = await apiPost("/api/swipe", {
      userId: state.data.user.id,
      startupId: current.userId,
      direction
    });
    if (direction === "right" && isNewMatchCreated(preMatchKey, data?.chats || [], state.data.user.id, current.userId)) {
      playMatchCelebration();
    }
    state.data = data;
    if (!state.selectedThreadId && data.chats?.length) {
      state.selectedThreadId = data.chats[0].id;
    }
  } catch (error) {
    showInlineMessage(el.investorSection, error.message || "Swipe failed", "error");
  } finally {
    state.animatingSwipe = false;
    render();
  }
}

async function sendSuperInterest() {
  const current = state.data?.swipeDeck?.[0];
  if (!current || state.animatingSwipe) return;

  await triggerSwipe("right");
  await sendInvestorIntentMessage(
    current.userId,
    "Super Interest sent: strong conviction from investor. Prioritize this conversation."
  );
}

async function askForIntro() {
  const current = state.data?.swipeDeck?.[0];
  if (!current || state.animatingSwipe) return;

  await triggerSwipe("right");
  await sendInvestorIntentMessage(
    current.userId,
    "Intro request: investor wants a quick intro call and key traction metrics."
  );
}

async function sendInvestorIntentMessage(startupUserId, text) {
  try {
    const thread = (state.data?.chats || []).find(
      (chat) => chat.investorId === state.data?.user?.id && chat.startupId === startupUserId
    );
    if (!thread) return;
    const data = await apiPost("/api/chat/message", {
      userId: state.data.user.id,
      threadId: thread.id,
      text
    });
    state.data = data;
    state.selectedThreadId = thread.id;
    render();
    showInlineMessage(el.investorSection, "Intent sent in chat.", "success");
  } catch (error) {
    showInlineMessage(el.investorSection, error.message || "Failed to send intent", "error");
  }
}

function animateSwipeCard(direction) {
  if (direction === "left") {
    playSwipeLeftSound();
    el.swipeBadgeLeft.classList.remove("hidden");
    el.startupCard.classList.add("swipe-left");
  } else {
    el.swipeBadgeRight.classList.remove("hidden");
    el.startupCard.classList.add("swipe-right");
  }
}

async function saveStartupProfile(event) {
  event.preventDefault();

  try {
    const userId = state.data.user.id;
    const uploadResult = await uploadStartupFiles(userId, el.startupImageFiles.files);
    const mediaUrls = parseCsv(el.startupMediaUrls.value);
    const location = normalizeLocation(state.locationDraft.startup);
    if (!location) {
      throw new Error("Please set startup location using the map.");
    }
    const founderDrafts = Array.from(el.foundersContainer.querySelectorAll(".founder-row"))
      .map((row) => {
        const name = row.querySelector(".founder-name")?.value?.trim() || "";
        const file = row.querySelector(".founder-photo-file")?.files?.[0] || null;
        const existingPhotoUrl = row.querySelector(".founder-photo-url")?.value?.trim() || "";
        return { name, file, existingPhotoUrl };
      })
      .filter((f) => f.name);
    const founderUploadResult = await uploadFounderFiles(userId, founderDrafts);

    const payload = {
      userId,
      name: el.startupName.value.trim(),
      description: el.startupDescription.value.trim(),
      stage: el.startupStage.value,
      fundingNeeded: Number(el.startupFundingNeeded.value),
      tags: parseCsv(el.startupTags.value),
      location,
      founders: founderUploadResult.founders,
      mediaUrls: [...uploadResult.urls, ...mediaUrls]
    };

    const data = await apiPost("/api/startup/profile", payload);
    state.data = data;
    if (!state.data.startupProfile) {
      state.data.startupProfile = {
        ...payload,
        founders: founderUploadResult.founders,
        mediaUrls: [...uploadResult.urls, ...mediaUrls]
      };
    } else {
      const existingMedia = Array.isArray(state.data.startupProfile.mediaUrls) ? state.data.startupProfile.mediaUrls : [];
      state.data.startupProfile.mediaUrls = Array.from(new Set([...existingMedia, ...uploadResult.urls, ...mediaUrls]));
      if (founderUploadResult.founders.length) {
        state.data.startupProfile.founders = founderUploadResult.founders;
      }
    }
    state.startupFormDirty = false;
    el.startupImageFiles.value = "";
    el.startupMediaUrls.value = "";
    render();
    const warnings = [uploadResult.warning, founderUploadResult.warning].filter(Boolean);
    if (warnings.length) {
      showInlineMessage(el.startupSection, `Startup profile saved. ${warnings.join(" ")}`, "error");
    } else {
      showInlineMessage(el.startupSection, "Startup profile saved.", "success");
    }
  } catch (error) {
    showInlineMessage(el.startupSection, error.message || "Failed to save startup profile", "error");
  }
}

async function uploadStartupFiles(userId, files) {
  const urls = [];
  const selected = Array.from(files || []);
  if (!selected.length) return { urls, warning: "" };

  try {
    for (const file of selected) {
      const mediaUrl = await uploadImageFile("/api/startup/media/upload", userId, file);
      urls.push(mediaUrl);
    }
    state.backendMode = "online";
    return { urls, warning: "" };
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      state.backendMode = "offline";
      const offlineUrls = await filesToDataUrlsWithLimits(selected);
      return {
        urls: offlineUrls,
        warning:
          "Backend unavailable. Images were saved in offline mode for this browser and may not sync to server."
      };
    }
    throw error;
  }
}

async function filesToDataUrlsWithLimits(files) {
  const selected = Array.from(files || []);
  const totalBytes = selected.reduce((sum, file) => sum + Number(file?.size || 0), 0);
  if (totalBytes > OFFLINE_IMAGE_TOTAL_MAX_BYTES) {
    throw new Error(
      `Selected images are too large for offline storage. Keep total under ${formatBytes(
        OFFLINE_IMAGE_TOTAL_MAX_BYTES
      )}.`
    );
  }

  for (const file of selected) {
    if (Number(file?.size || 0) > OFFLINE_IMAGE_MAX_BYTES) {
      throw new Error(
        `Image "${file.name}" is too large for offline storage. Keep each image under ${formatBytes(
          OFFLINE_IMAGE_MAX_BYTES
        )}.`
      );
    }
  }

  const urls = [];
  for (const file of selected) {
    urls.push(await fileToDataUrl(file));
  }
  return urls;
}

function formatBytes(bytes) {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(mb >= 10 ? 0 : 1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

async function uploadFounderFiles(userId, founderDrafts) {
  const founders = [];
  const drafts = Array.isArray(founderDrafts) ? founderDrafts : [];
  if (!drafts.length) {
    return { founders, warning: "" };
  }

  try {
    for (const founder of drafts) {
      let photoUrl = founder.existingPhotoUrl || "";
      if (founder.file) {
        photoUrl = await uploadImageFile("/api/startup/founder-photo/upload", userId, founder.file);
      }
      founders.push({
        name: founder.name,
        photoUrl
      });
    }
    state.backendMode = "online";
    return { founders, warning: "" };
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      state.backendMode = "offline";
      for (const founder of drafts) {
        founders.push({
          name: founder.name,
          photoUrl: founder.existingPhotoUrl || ""
        });
      }
      const hadNewFiles = drafts.some((f) => Boolean(f.file));
      return {
        founders,
        warning: hadNewFiles
          ? "Backend unavailable. Founder photos were not uploaded in offline mode."
          : ""
      };
    }
    throw error;
  }
}

async function uploadImageFile(endpoint, userId, file) {
  const formData = new FormData();
  formData.append("userId", userId);
  formData.append("image", file);

  const response = await fetch(buildApiUrl(endpoint), {
    method: "POST",
    body: formData
  });
  const data = await parseUploadResponse(response);
  if (!response.ok) {
    throw new Error(data.error || "Image upload failed");
  }
  if (!data.mediaUrl) {
    throw new Error("Upload succeeded but no media URL was returned");
  }
  return data.mediaUrl;
}

async function parseUploadResponse(res) {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    if (!res.ok) {
      throw new Error(`Image upload failed (${res.status})`);
    }
    throw new Error(`Invalid upload response (${res.status})`);
  }
}

async function saveInvestorProfile(event) {
  event.preventDefault();
  try {
    const location = normalizeLocation(state.locationDraft.investor);
    if (!location) {
      throw new Error("Please set investor location using the map.");
    }
    let profilePhotoUrl = state.investorPhotoDraft || "";
    const selectedPhoto = el.investorProfileImageFile.files?.[0];
    let warning = "";
    if (selectedPhoto) {
      try {
        profilePhotoUrl = await uploadImageFile("/api/investor/profile-photo/upload", state.data.user.id, selectedPhoto);
        state.backendMode = "online";
      } catch (error) {
        if (shouldUseOfflineFallback(error)) {
          state.backendMode = "offline";
          warning = "Backend unavailable. Investor profile photo was not uploaded in offline mode.";
        } else {
          throw error;
        }
      }
    }
    const data = await apiPost("/api/investor/profile", {
      userId: state.data.user.id,
      name: el.investorName.value.trim(),
      focusTags: parseCsv(el.investorFocusTags.value),
      location,
      profilePhotoUrl,
      isAngelPublic: Boolean(el.investorAngelPublicToggle.checked)
    });
    state.data = data;
    state.investorPhotoDraft = profilePhotoUrl;
    el.investorProfileImageFile.value = "";
    render();
    if (warning) {
      showInlineMessage(el.investorSection, `Investor profile saved. ${warning}`, "error");
    } else {
      showInlineMessage(el.investorSection, "Investor profile saved.", "success");
    }
  } catch (error) {
    showInlineMessage(el.investorSection, error.message || "Failed to save investor profile", "error");
  }
}

function renderChatSection() {
  const chats = state.data?.chats || [];
  const me = state.data?.user;

  if (!me || chats.length === 0) {
    el.chatSection.classList.add("hidden");
    el.chatCompanyInfo.classList.add("hidden");
    el.chatCompanyInfo.innerHTML = "";
    return;
  }

  el.chatSection.classList.remove("hidden");
  if (!state.selectedThreadId || !chats.find((thread) => thread.id === state.selectedThreadId)) {
    state.selectedThreadId = chats[0].id;
  }

  el.chatThreadSelect.innerHTML = chats
    .map((thread) => {
      const label = me.role === "investor" ? thread.startupName : thread.investorName;
      return `<option value="${thread.id}">${escapeHtml(label)}</option>`;
    })
    .join("");

  el.chatThreadSelect.value = state.selectedThreadId;
  el.investForm.classList.toggle("hidden", me.role !== "investor");
  renderCompanyInfoForSelectedChat();
  renderChat();
}

function renderChat() {
  const chats = state.data?.chats || [];
  const thread = chats.find((c) => c.id === state.selectedThreadId);
  const me = state.data?.user;

  if (!thread || !me) {
    el.chatCompanyInfo.classList.add("hidden");
    el.chatCompanyInfo.innerHTML = "";
    el.chatMessages.innerHTML = "<p>No conversation selected.</p>";
    return;
  }

  const messagesHtml = thread.messages
    .map((msg) => {
      const mine = msg.senderId === me.id;
      const cssClass = mine ? "from-me" : "from-them";
      const label = msg.system ? "System" : mine ? "You" : me.role === "investor" ? "Startup" : "Investor";
      return `<div class="chat-message ${cssClass}"><strong>${label}:</strong> ${escapeHtml(msg.text)}</div>`;
    })
    .join("");

  el.chatMessages.innerHTML = messagesHtml || "<p>No messages yet.</p>";
  el.chatMessages.scrollTop = el.chatMessages.scrollHeight;
}

function renderCompanyInfoForSelectedChat() {
  const me = state.data?.user;
  const chats = state.data?.chats || [];
  const thread = chats.find((c) => c.id === state.selectedThreadId);

  if (!me || me.role !== "investor" || !thread) {
    el.chatCompanyInfo.classList.add("hidden");
    el.chatCompanyInfo.innerHTML = "";
    return;
  }

  const startup = findStartupSummary(thread.startupId);
  if (!startup) {
    el.chatCompanyInfo.classList.add("hidden");
    el.chatCompanyInfo.innerHTML = "";
    return;
  }

  el.chatCompanyInfo.classList.remove("hidden");
  el.chatCompanyInfo.innerHTML = `
    <h3>${escapeHtml(startup.name || thread.startupName || "Startup")}</h3>
    <p><strong>Funding Required:</strong> $${Number(startup.fundingNeeded || 0).toLocaleString()}</p>
    <p><strong>Stage:</strong> ${escapeHtml(startup.stage || "Unknown")}</p>
    ${startup.location ? `<p><strong>Location:</strong> ${escapeHtml(formatLocationLabel(startup.location))}</p>` : ""}
    ${
      startup.tags?.length
        ? `<p><strong>Tech Tags:</strong> ${escapeHtml(startup.tags.join(", "))}</p>`
        : ""
    }
  `;
}

function findStartupSummary(startupUserId) {
  const directory = state.data?.startupDirectory || [];
  const fromDirectory = directory.find((entry) => entry.userId === startupUserId);
  if (fromDirectory) return fromDirectory;

  const fromDeck = (state.data?.swipeDeck || []).find((entry) => entry.userId === startupUserId);
  if (fromDeck) return fromDeck;

  return null;
}

function buildPickupLineSelect() {
  el.pickupLineSelect.innerHTML = PICKUP_LINES.map((line) => `<option>${escapeHtml(line)}</option>`).join("");
}

async function sendPickupLine() {
  const threadId = state.selectedThreadId;
  if (!threadId) return;

  try {
    const data = await apiPost("/api/chat/message", {
      userId: state.data.user.id,
      threadId,
      text: el.pickupLineSelect.value
    });
    state.data = data;
    render();
  } catch (error) {
    showInlineMessage(el.chatSection, error.message || "Failed to send pickup line", "error");
  }
}

async function sendChatMessage(event) {
  event.preventDefault();
  const text = el.chatInput.value.trim();
  if (!text) return;

  try {
    const data = await apiPost("/api/chat/message", {
      userId: state.data.user.id,
      threadId: state.selectedThreadId,
      text
    });
    el.chatInput.value = "";
    state.data = data;
    render();
  } catch (error) {
    showInlineMessage(el.chatSection, error.message || "Failed to send message", "error");
  }
}

async function submitInvestment(event) {
  event.preventDefault();
  const amount = Number(el.investAmount.value);
  if (!amount || amount < 1000) return;

  try {
    const data = await apiPost("/api/investments", {
      userId: state.data.user.id,
      threadId: state.selectedThreadId,
      amount
    });
    el.investAmount.value = "";
    state.data = data;
    render();
  } catch (error) {
    showInlineMessage(el.chatSection, error.message || "Failed to submit investment", "error");
  }
}

function renderNotifications() {
  const notifications = state.data?.notifications;

  if (!notifications) {
    el.notifCount.textContent = "0";
    el.notifList.innerHTML = "<p>No notifications.</p>";
    return;
  }

  el.notifCount.textContent = String(notifications.unread);
  if (!notifications.items.length) {
    el.notifList.innerHTML = "<p>No notifications yet.</p>";
    return;
  }

  el.notifList.innerHTML = notifications.items
    .map((item) => {
      const title = item.payload?.title || item.type;
      const message = item.payload?.message || "";
      return `
        <div class="notif-item ${item.isRead ? "" : "unread"}">
          <strong>${escapeHtml(title)}</strong>
          <p>${escapeHtml(message)}</p>
          <p>${new Date(item.createdAt).toLocaleString()}</p>
        </div>
      `;
    })
    .join("");
}

async function markNotificationsRead() {
  if (!state.data?.user?.id) return;
  try {
    const data = await apiPost("/api/notifications/read-all", {
      userId: state.data.user.id
    });
    state.data = data;
    renderNotifications();
  } catch (error) {
    showInlineMessage(el.chatSection, error.message || "Failed to mark notifications", "error");
  }
}

function startupProfileHtml(profile) {
  const locationText = formatLocationLabel(profile.location);
  return `
    <h3>${escapeHtml(profile.name)}</h3>
    <p>${escapeHtml(profile.description)}</p>
    <p><strong>Stage:</strong> ${escapeHtml(profile.stage)} | <strong>Funding Needed:</strong> $${Number(
      profile.fundingNeeded
    ).toLocaleString()}</p>
    ${locationText ? `<p><strong>Location:</strong> ${escapeHtml(locationText)}</p>` : ""}
    <div class="tag-row">${(profile.tags || []).map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join("")}</div>
    ${renderFounderStrip(profile.founders || [])}
    ${renderMediaGrid(profile.mediaUrls || [])}
  `;
}

function renderMediaGrid(mediaUrls) {
  const list = Array.isArray(mediaUrls) ? mediaUrls.map((x) => String(x || "").trim()).filter(Boolean) : [];
  if (!list.length) return "";
  return `
    <div class="media-grid">
      ${list
        .slice(0, 9)
        .map(
          (url) =>
            `<img class="media-grid-image" src="${escapeAttr(resolveMediaUrl(url))}" alt="Startup project media" loading="lazy" />`
        )
        .join("")}
    </div>
  `;
}

function renderFounderStrip(founders) {
  if (!Array.isArray(founders) || !founders.length) return "";
  return `
    <div class="founder-strip">
      ${founders
        .slice(0, 4)
        .map((founder) => {
          const photo = founder.photoUrl
            ? `<img class="founder-avatar" src="${escapeAttr(resolveMediaUrl(founder.photoUrl))}" alt="${escapeAttr(
                founder.name || "Founder"
              )}" loading="lazy" />`
            : `<div class="founder-avatar founder-avatar-fallback">${escapeHtml((founder.name || "F").slice(0, 1).toUpperCase())}</div>`;
          return `
            <div class="founder-chip">
              ${photo}
              <span>${escapeHtml(founder.name || "Founder")}</span>
            </div>
          `;
        })
        .join("")}
    </div>
  `;
}

function openMapModal(role) {
  if (!window.L) {
    showInlineMessage(
      role === "startup" ? el.startupSection : el.investorSection,
      "Map library failed to load. Please check internet and retry.",
      "error"
    );
    return;
  }

  state.mapPicker.role = role;
  const existing = role === "startup" ? state.locationDraft.startup : state.locationDraft.investor;
  const fallback = existing || { lat: 37.7749, lng: -122.4194, label: "" };
  state.mapPicker.selectedLat = Number(fallback.lat);
  state.mapPicker.selectedLng = Number(fallback.lng);

  el.mapModalTitle.textContent = role === "startup" ? "Set Startup Location" : "Set Investor Location";
  el.mapModal.classList.remove("hidden");

  if (!state.mapPicker.map) {
    state.mapPicker.map = L.map(el.mapPicker).setView([fallback.lat, fallback.lng], 11);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(state.mapPicker.map);

    state.mapPicker.map.on("click", (event) => {
      state.mapPicker.selectedLat = Number(event.latlng.lat.toFixed(6));
      state.mapPicker.selectedLng = Number(event.latlng.lng.toFixed(6));
      setMapMarker(state.mapPicker.selectedLat, state.mapPicker.selectedLng);
      el.mapCoords.textContent = `Pinned at ${state.mapPicker.selectedLat}, ${state.mapPicker.selectedLng}`;
    });
  }

  setTimeout(() => {
    state.mapPicker.map.invalidateSize();
    state.mapPicker.map.setView([fallback.lat, fallback.lng], 11);
    setMapMarker(fallback.lat, fallback.lng);
    el.mapCoords.textContent = `Pinned at ${Number(fallback.lat).toFixed(6)}, ${Number(fallback.lng).toFixed(6)}`;
  }, 50);
}

function setMapMarker(lat, lng) {
  if (!state.mapPicker.map) return;
  if (!state.mapPicker.marker) {
    state.mapPicker.marker = L.marker([lat, lng]).addTo(state.mapPicker.map);
    return;
  }
  state.mapPicker.marker.setLatLng([lat, lng]);
}

function closeMapModal() {
  el.mapModal.classList.add("hidden");
}

function applyMapLocation() {
  if (!state.mapPicker.role) return;
  if (state.mapPicker.selectedLat == null || state.mapPicker.selectedLng == null) return;

  const location = {
    lat: Number(state.mapPicker.selectedLat),
    lng: Number(state.mapPicker.selectedLng),
    label: `Lat ${Number(state.mapPicker.selectedLat).toFixed(4)}, Lng ${Number(state.mapPicker.selectedLng).toFixed(4)}`
  };

  if (state.mapPicker.role === "startup") {
    state.locationDraft.startup = location;
    el.startupLocationLabel.value = formatLocationLabel(location);
  } else {
    state.locationDraft.investor = location;
    el.investorLocationLabel.value = formatLocationLabel(location);
  }

  closeMapModal();
}

function formatLocationLabel(location) {
  if (!location || location.lat == null || location.lng == null) return "";
  return location.label || `Lat ${Number(location.lat).toFixed(4)}, Lng ${Number(location.lng).toFixed(4)}`;
}

function normalizeLocation(location) {
  if (!location) return null;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    lat,
    lng,
    label: String(location.label || `Lat ${lat.toFixed(4)}, Lng ${lng.toFixed(4)}`)
  };
}

function maybeShowProximityPopup() {
  if (state.data?.user?.role !== "investor") {
    hideProximityPopup();
    return;
  }

  const investorLocation = state.data?.investorProfile?.location || state.locationDraft.investor;
  if (!investorLocation) {
    hideProximityPopup();
    return;
  }

  const startups = (state.data?.startupLocations && state.data.startupLocations.length)
    ? state.data.startupLocations
    : state.data?.swipeDeck || [];
  if (!startups.length) {
    hideProximityPopup();
    return;
  }

  let nearestKm = Infinity;
  for (const startup of startups) {
    if (!startup.location) continue;
    const km = haversineKm(
      investorLocation.lat,
      investorLocation.lng,
      startup.location.lat,
      startup.location.lng
    );
    if (km < nearestKm) nearestKm = km;
  }

  if (!Number.isFinite(nearestKm) || nearestKm > 50) {
    hideProximityPopup();
    return;
  }

  const closeCount = getPopupCloseCount(state.data.user.id);
  state.proximity.shownCount = closeCount;
  if (closeCount >= 3) {
    hideProximityPopup();
    return;
  }

  state.proximity.active = true;
  const rounded = Math.max(1, Math.round(nearestKm));
  const messages = [
    `Hot single startups ${Math.min(10, rounded)} km from your area. Behave.`,
    `Still there. Still hot. Nearby founders detected at about ${rounded} km.`,
    "Final interruption: startup butterflies nearby. Now go swipe."
  ];
  const index = Math.min(closeCount, messages.length - 1);
  el.proximityPopupText.textContent = messages[index];
  el.proximityOverlay.classList.remove("hidden");
}

function dismissProximityPopup() {
  if (!state.data?.user?.id) {
    hideProximityPopup();
    return;
  }

  const userId = state.data.user.id;
  const nextCount = getPopupCloseCount(userId) + 1;
  setPopupCloseCount(userId, nextCount);
  state.proximity.shownCount = nextCount;

  if (nextCount < 3) {
    maybeShowProximityPopup();
  } else {
    hideProximityPopup();
  }
}

function hideProximityPopup() {
  state.proximity.active = false;
  el.proximityOverlay.classList.add("hidden");
}

function getPopupCloseCount(userId) {
  if (!userId) return 0;
  try {
    const raw = localStorage.getItem(PROX_POPUP_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return Number(parsed[userId] || 0);
  } catch {
    return 0;
  }
}

function setPopupCloseCount(userId, count) {
  if (!userId) return;
  let parsed = {};
  try {
    parsed = JSON.parse(localStorage.getItem(PROX_POPUP_KEY) || "{}");
  } catch {
    parsed = {};
  }
  parsed[userId] = count;
  localStorage.setItem(PROX_POPUP_KEY, JSON.stringify(parsed));
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(Number(lat2) - Number(lat1));
  const dLon = toRad(Number(lon2) - Number(lon1));
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return 6371 * c;
}

function getMatchKeySet(chats) {
  return new Set((chats || []).map((chat) => `${chat.investorId}:${chat.startupId}`));
}

function isNewMatchCreated(previousKeys, nextChats, investorId, startupId) {
  if (!previousKeys) return false;
  const key = `${investorId}:${startupId}`;
  if (previousKeys.has(key)) return false;
  return (nextChats || []).some((chat) => `${chat.investorId}:${chat.startupId}` === key);
}

function playMatchCelebration() {
  el.matchOverlay.classList.remove("hidden");
  playMatchSparkleSound();
  runConfettiBurst(el.matchConfettiCanvas, 1400);
  setTimeout(() => {
    el.matchOverlay.classList.add("hidden");
  }, 1500);
}

function getAudioContext() {
  try {
    if (!state.audio.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      state.audio.ctx = new AudioCtx();
    }
    if (state.audio.ctx.state === "suspended") {
      state.audio.ctx.resume();
    }
    return state.audio.ctx;
  } catch {
    return null;
  }
}

function playTone({ freq = 440, type = "sine", start = 0, duration = 0.12, gain = 0.06 }) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  amp.gain.setValueAtTime(0.0001, ctx.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + start + 0.01);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(amp);
  amp.connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.02);
}

function playMatchSparkleSound() {
  playTone({ freq: 880, type: "triangle", start: 0.0, duration: 0.12, gain: 0.045 });
  playTone({ freq: 1174, type: "triangle", start: 0.07, duration: 0.11, gain: 0.045 });
  playTone({ freq: 1568, type: "triangle", start: 0.14, duration: 0.16, gain: 0.05 });
}

function playSwipeLeftSound() {
  playTone({ freq: 440, type: "sine", start: 0.0, duration: 0.12, gain: 0.035 });
  playTone({ freq: 330, type: "sine", start: 0.08, duration: 0.12, gain: 0.03 });
  playTone({ freq: 262, type: "sine", start: 0.15, duration: 0.16, gain: 0.025 });
}

function runConfettiBurst(canvas, durationMs) {
  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ["#fd267a", "#ff6036", "#ff4458", "#ffd166", "#ff85b3"];
  const particles = Array.from({ length: 140 }, () => ({
    x: Math.random() * width,
    y: -20 - Math.random() * height * 0.3,
    vx: -2 + Math.random() * 4,
    vy: 2 + Math.random() * 5,
    size: 3 + Math.random() * 5,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * Math.PI,
    vr: -0.2 + Math.random() * 0.4
  }));

  const start = performance.now();
  function tick(now) {
    const elapsed = now - start;
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.rot += p.vr;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.66);
      ctx.restore();
    }

    if (elapsed < durationMs) {
      requestAnimationFrame(tick);
    } else {
      ctx.clearRect(0, 0, width, height);
    }
  }
  requestAnimationFrame(tick);
}

async function apiGet(url) {
  try {
    const res = await fetch(buildApiUrl(url));
    const data = await parseApiResponse(res);
    if (!res.ok) {
      throw new Error(data.error || "Request failed");
    }
    state.backendMode = "online";
    return data;
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      state.backendMode = "offline";
      return offlineApiGet(url);
    }
    throw new Error(networkErrorMessage(error));
  }
}

async function apiPost(url, payload) {
  try {
    const res = await fetch(buildApiUrl(url), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await parseApiResponse(res);
    if (!res.ok) {
      throw new Error(data.error || "Request failed");
    }
    state.backendMode = "online";
    return data;
  } catch (error) {
    if (shouldUseOfflineFallback(error)) {
      state.backendMode = "offline";
      return offlineApiPost(url, payload);
    }
    throw new Error(networkErrorMessage(error));
  }
}

function parseCsv(text) {
  return String(text || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

function isInvestorLoggedIn() {
  return state.data?.user?.role === "investor";
}

function showInlineMessage(container, text, klass) {
  const old = container.querySelector(".error, .success");
  if (old) old.remove();
  const message = document.createElement("p");
  message.className = klass;
  message.textContent = text;
  container.prepend(message);
  setTimeout(() => message.remove(), 2300);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildApiUrl(path) {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  return `${API_BASE}${path}`;
}

function resolveMediaUrl(url) {
  if (!url) return "";
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  if (url.startsWith("/")) return `${API_BASE}${url}`;
  return url;
}

function networkErrorMessage(error) {
  if (shouldUseOfflineFallback(error)) {
    return "Backend is unavailable. The app switched to offline mode in this browser.";
  }
  return error.message || "Request failed";
}

function isQuotaExceededError(error) {
  if (!error) return false;
  const name = String(error.name || "");
  const message = String(error.message || "");
  return (
    name === "QuotaExceededError" ||
    name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    /quota/i.test(message) ||
    /storage/i.test(message)
  );
}

async function parseApiResponse(res) {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`Invalid server response (${res.status})`);
  }
}

function shouldUseOfflineFallback(error) {
  return error instanceof TypeError;
}

function defaultOfflineDb() {
  return {
    users: [],
    startups: [],
    investors: [],
    swipes: [],
    matches: [],
    chats: [],
    investments: [],
    notifications: []
  };
}

function loadOfflineDb() {
  try {
    const raw = localStorage.getItem(OFFLINE_STORE_KEY);
    if (!raw) return defaultOfflineDb();
    const parsed = JSON.parse(raw);
    return { ...defaultOfflineDb(), ...parsed };
  } catch {
    return defaultOfflineDb();
  }
}

function saveOfflineDb(db) {
  try {
    localStorage.setItem(OFFLINE_STORE_KEY, JSON.stringify(db));
  } catch (error) {
    if (isQuotaExceededError(error)) {
      const removed = stripEmbeddedOfflineMedia(db);
      if (removed > 0) {
        try {
          localStorage.setItem(OFFLINE_STORE_KEY, JSON.stringify(db));
          return;
        } catch {}
      }
      throw new Error(
        "Browser storage quota exceeded in offline mode. Start the backend server or clear this site's stored data."
      );
    }
    throw error;
  }
}

function stripEmbeddedOfflineMedia(db) {
  let removedCount = 0;
  for (const startup of db?.startups || []) {
    const media = Array.isArray(startup.mediaUrls) ? startup.mediaUrls : [];
    const filtered = media.filter((url) => !isEmbeddedDataImageUrl(url));
    removedCount += media.length - filtered.length;
    startup.mediaUrls = filtered;
  }
  return removedCount;
}

function isEmbeddedDataImageUrl(url) {
  return typeof url === "string" && url.startsWith("data:image/");
}

function buildOfflineState(userId) {
  const db = loadOfflineDb();
  const user = db.users.find((u) => u.id === userId);
  if (!user) {
    throw new Error("User not found");
  }

  const startupProfile = db.startups.find((s) => s.userId === userId) || null;
  const investorProfile = db.investors.find((i) => i.userId === userId) || null;

  const swipeDeck =
    user.role === "investor"
      ? db.startups.filter(
          (startup) => !db.swipes.some((swipe) => swipe.investorId === userId && swipe.startupId === startup.userId)
        )
      : [];
  const startupLocations =
    user.role === "investor"
      ? db.startups
          .filter((startup) => startup.location)
          .map((startup) => ({
            userId: startup.userId,
            name: startup.name,
            location: startup.location
          }))
      : [];
  const startupDirectory = user.role === "investor" ? db.startups.slice() : [];
  const angelInvestors =
    user.role === "startup"
      ? db.investors
          .filter((inv) => inv.isAngelPublic)
          .map((inv) => {
            const investorUser = db.users.find((u) => u.id === inv.userId);
            return {
              userId: inv.userId,
              name: inv.name,
              email: investorUser?.email || "",
              focusTags: inv.focusTags || [],
              location: inv.location || null,
              updatedAt: inv.updatedAt
            };
          })
      : [];

  const chats = db.chats
    .filter((c) => c.investorId === userId || c.startupId === userId)
    .map((thread) => {
      const startup = db.startups.find((s) => s.userId === thread.startupId);
      const investor = db.investors.find((i) => i.userId === thread.investorId);
      const investorUser = db.users.find((u) => u.id === thread.investorId);
      return {
        ...thread,
        startupName: startup?.name || "Startup",
        investorName: investor?.name || investorUser?.email || "Investor"
      };
    });

  const investments =
    user.role === "startup"
      ? db.investments
          .filter((i) => i.startupId === userId)
          .map((i) => {
            const investor = db.investors.find((p) => p.userId === i.investorId);
            const investorUser = db.users.find((u) => u.id === i.investorId);
            return {
              ...i,
              investorName: investor?.name || investorUser?.email || "Investor"
            };
          })
      : db.investments
          .filter((i) => i.investorId === userId)
          .map((i) => {
            const startup = db.startups.find((s) => s.userId === i.startupId);
            return {
              ...i,
              startupName: startup?.name || "Startup"
            };
          });

  const notifications = db.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  return {
    user,
    startupProfile,
    investorProfile,
    swipeDeck,
    startupLocations,
    startupDirectory,
    angelInvestors,
    chats,
    investments,
    notifications: {
      unread: notifications.filter((n) => !n.isRead).length,
      items: notifications
    }
  };
}

async function offlineApiGet(url) {
  if (url.startsWith("/api/state")) {
    const parsed = new URL(url, "http://local");
    const userId = parsed.searchParams.get("userId");
    if (!userId) throw new Error("Missing userId");
    return buildOfflineState(userId);
  }
  if (url.startsWith("/api/angel-investors")) {
    const parsed = new URL(url, "http://local");
    const userId = parsed.searchParams.get("userId");
    if (!userId) throw new Error("Missing userId");
    const stateView = buildOfflineState(userId);
    return { angels: stateView.angelInvestors || [] };
  }
  throw new Error("Offline mode: endpoint not implemented");
}

async function offlineApiPost(url, payload = {}) {
  const db = loadOfflineDb();

  if (url === "/api/auth/register") {
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");
    const role = payload.role;
    if (!email || !password || !["startup", "investor"].includes(role)) {
      throw new Error("Invalid signup data");
    }
    if (db.users.some((u) => u.email === email)) {
      throw new Error("Email already in use");
    }
    const user = {
      id: crypto.randomUUID(),
      email,
      password,
      role,
      createdAt: new Date().toISOString()
    };
    db.users.push(user);
    saveOfflineDb(db);
    return buildOfflineState(user.id);
  }

  if (url === "/api/auth/login") {
    const email = String(payload.email || "").trim().toLowerCase();
    const password = String(payload.password || "");
    const user = db.users.find((u) => u.email === email && u.password === password);
    if (!user) throw new Error("Invalid credentials");
    return buildOfflineState(user.id);
  }

  if (url === "/api/startup/profile") {
    const location = normalizeLocation(payload.location);
    const founders = Array.isArray(payload.founders)
      ? payload.founders
          .map((f) => ({
            name: String(f?.name || "").trim(),
            photoUrl: String(f?.photoUrl || "").trim()
          }))
          .filter((f) => f.name)
      : [];
    const profile = {
      userId: payload.userId,
      name: String(payload.name || "").trim(),
      description: String(payload.description || "").trim(),
      stage: String(payload.stage || "").trim(),
      fundingNeeded: Number(payload.fundingNeeded || 0),
      tags: Array.isArray(payload.tags) ? payload.tags : [],
      founders,
      mediaUrls: Array.isArray(payload.mediaUrls) ? payload.mediaUrls : [],
      location,
      updatedAt: new Date().toISOString()
    };
    if (!profile.userId || !profile.name || !profile.description || !profile.stage || !profile.tags.length || !profile.location) {
      throw new Error("Invalid startup profile data");
    }
    const existing = db.startups.find((s) => s.userId === profile.userId);
    if (existing) {
      const mergedMedia = Array.from(new Set([...(existing.mediaUrls || []), ...profile.mediaUrls]));
      Object.assign(existing, { ...profile, mediaUrls: mergedMedia, founders });
    } else {
      db.startups.push(profile);
    }
    saveOfflineDb(db);
    return buildOfflineState(profile.userId);
  }

  if (url === "/api/investor/profile") {
    const location = normalizeLocation(payload.location);
    const profile = {
      userId: payload.userId,
      name: String(payload.name || "").trim(),
      focusTags: Array.isArray(payload.focusTags) ? payload.focusTags : [],
      isAngelPublic: Boolean(payload.isAngelPublic),
      location,
      updatedAt: new Date().toISOString()
    };
    if (!profile.userId || !profile.name || !profile.focusTags.length || !profile.location) {
      throw new Error("Invalid investor profile data");
    }
    const existing = db.investors.find((i) => i.userId === profile.userId);
    if (existing) Object.assign(existing, profile);
    else db.investors.push(profile);
    saveOfflineDb(db);
    return buildOfflineState(profile.userId);
  }

  if (url === "/api/chat/startup-initiate") {
    const startupId = payload.userId;
    const investorId = payload.investorId;
    const startupUser = db.users.find((u) => u.id === startupId && u.role === "startup");
    const investorUser = db.users.find((u) => u.id === investorId && u.role === "investor");
    const investorProfile = db.investors.find((i) => i.userId === investorId);
    if (!startupUser || !investorUser || !investorProfile?.isAngelPublic) {
      throw new Error("Investor is not public as angel");
    }

    let chat = db.chats.find((c) => c.investorId === investorId && c.startupId === startupId);
    if (!chat) {
      chat = {
        id: crypto.randomUUID(),
        investorId,
        startupId,
        createdAt: new Date().toISOString(),
        messages: []
      };
      db.chats.push(chat);
      chat.messages.push({
        id: crypto.randomUUID(),
        senderId: startupId,
        text: "Startup initiated chat via AI (Angel Investors).",
        system: true,
        createdAt: new Date().toISOString()
      });
    }
    db.notifications.push({
      id: crypto.randomUUID(),
      userId: investorId,
      type: "startup_reachout",
      payload: {
        title: "Startup reached out",
        message: "A startup started a direct chat via AI (Angel Investors)."
      },
      isRead: false,
      createdAt: new Date().toISOString()
    });
    saveOfflineDb(db);
    return buildOfflineState(startupId);
  }

  if (url === "/api/swipe") {
    const investorId = payload.userId;
    const startupId = payload.startupId;
    const direction = payload.direction;
    if (!investorId || !startupId || !["left", "right"].includes(direction)) {
      throw new Error("Invalid swipe");
    }
    db.swipes.push({
      id: crypto.randomUUID(),
      investorId,
      startupId,
      direction,
      createdAt: new Date().toISOString()
    });

    if (direction === "right") {
      if (!db.matches.some((m) => m.investorId === investorId && m.startupId === startupId)) {
        db.matches.push({
          id: crypto.randomUUID(),
          investorId,
          startupId,
          createdAt: new Date().toISOString()
        });
      }
      let chat = db.chats.find((c) => c.investorId === investorId && c.startupId === startupId);
      if (!chat) {
        chat = {
          id: crypto.randomUUID(),
          investorId,
          startupId,
          createdAt: new Date().toISOString(),
          messages: []
        };
        db.chats.push(chat);
      }
      chat.messages.push({
        id: crypto.randomUUID(),
        senderId: startupId,
        text: "New match created. Open chat and use a pickup line to break the ice.",
        system: true,
        createdAt: new Date().toISOString()
      });

      const startup = db.startups.find((s) => s.userId === startupId);
      db.notifications.push({
        id: crypto.randomUUID(),
        userId: startupId,
        type: "right_swipe_received",
        payload: {
          title: "New investor interest",
          message: `An investor swiped right on ${startup?.name || "your startup"}.`
        },
        isRead: false,
        createdAt: new Date().toISOString()
      });
      db.notifications.push({
        id: crypto.randomUUID(),
        userId: investorId,
        type: "right_swipe_sent",
        payload: {
          title: "Right swipe sent",
          message: `You liked ${startup?.name || "a startup"}.`
        },
        isRead: false,
        createdAt: new Date().toISOString()
      });
    }
    saveOfflineDb(db);
    return buildOfflineState(investorId);
  }

  if (url === "/api/chat/message") {
    const userId = payload.userId;
    const threadId = payload.threadId;
    const text = String(payload.text || "").trim();
    const chat = db.chats.find((c) => c.id === threadId);
    if (!chat || (chat.investorId !== userId && chat.startupId !== userId) || !text) {
      throw new Error("Invalid message data");
    }
    chat.messages.push({
      id: crypto.randomUUID(),
      senderId: userId,
      text,
      system: false,
      createdAt: new Date().toISOString()
    });
    const receiverId = chat.investorId === userId ? chat.startupId : chat.investorId;
    db.notifications.push({
      id: crypto.randomUUID(),
      userId: receiverId,
      type: "chat_message",
      payload: { title: "New chat message", message: text.slice(0, 80) },
      isRead: false,
      createdAt: new Date().toISOString()
    });
    saveOfflineDb(db);
    return buildOfflineState(userId);
  }

  if (url === "/api/investments") {
    const investorId = payload.userId;
    const threadId = payload.threadId;
    const amount = Number(payload.amount || 0);
    const chat = db.chats.find((c) => c.id === threadId);
    if (!chat || chat.investorId !== investorId || amount < 1000) {
      throw new Error("Invalid investment data");
    }
    db.investments.push({
      id: crypto.randomUUID(),
      investorId,
      startupId: chat.startupId,
      amount,
      createdAt: new Date().toISOString()
    });
    chat.messages.push({
      id: crypto.randomUUID(),
      senderId: investorId,
      text: `Investment intent submitted: $${amount.toLocaleString()}`,
      system: false,
      createdAt: new Date().toISOString()
    });
    db.notifications.push({
      id: crypto.randomUUID(),
      userId: chat.startupId,
      type: "investment_offer",
      payload: {
        title: "New investment intent",
        message: `An investor submitted $${amount.toLocaleString()} investment intent.`
      },
      isRead: false,
      createdAt: new Date().toISOString()
    });
    saveOfflineDb(db);
    return buildOfflineState(investorId);
  }

  if (url === "/api/notifications/read-all") {
    const userId = payload.userId;
    db.notifications.forEach((n) => {
      if (n.userId === userId) n.isRead = true;
    });
    saveOfflineDb(db);
    return buildOfflineState(userId);
  }

  throw new Error("Offline mode: endpoint not implemented");
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image"));
    reader.readAsDataURL(file);
  });
}

function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(text) {
  return escapeHtml(text);
}
