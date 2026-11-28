(() => {
  'use strict';

  // Número oficial de WhatsApp de Albertux Barbershop
  const WHATSAPP_NUMBER = '18296891017';

  // Credenciales de la cuenta maestra
  const MASTER_ACCOUNT = {
    username: 'Alber123',
    password: 'admin123456789',
    fullName: 'Albert (Administrador)',
    phone: '(829) 689-1017',
    isAdmin: true
  };

  // Horarios base posibles en el día
  const BASE_TIME_SLOTS = [
    '09:00 AM', '10:00 AM', '11:00 AM', '12:00 PM',
    '01:30 PM', '02:30 PM', '03:30 PM', '04:30 PM',
    '05:30 PM', '06:30 PM', '07:30 PM', '08:15 PM'
  ];

  // Claves de almacenamiento local
  const STORAGE_KEYS = {
    SHOP_OPEN: 'albertux_shop_open',
    MAX_SLOTS: 'albertux_max_slots',
    BOOKINGS: 'albertux_bookings',
    USERS: 'albertux_users',
    SESSION: 'albertux_session'
  };

  function getTodayISO() {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    const local = new Date(now.getTime() - offset * 60 * 1000);
    return local.toISOString().split('T')[0];
  }

  function loadState() {
    const shopOpenRaw = localStorage.getItem(STORAGE_KEYS.SHOP_OPEN);
    const maxSlotsRaw = localStorage.getItem(STORAGE_KEYS.MAX_SLOTS);
    const bookingsRaw = localStorage.getItem(STORAGE_KEYS.BOOKINGS);
    const usersRaw = localStorage.getItem(STORAGE_KEYS.USERS);
    const sessionRaw = localStorage.getItem(STORAGE_KEYS.SESSION);

    return {
      shopOpen: shopOpenRaw === null ? true : JSON.parse(shopOpenRaw),
      maxSlots: maxSlotsRaw === null ? 10 : Math.max(0, Math.min(BASE_TIME_SLOTS.length, parseInt(maxSlotsRaw, 10) || 0)),
      bookings: bookingsRaw ? JSON.parse(bookingsRaw) : [],
      users: usersRaw ? JSON.parse(usersRaw) : [],
      session: sessionRaw ? JSON.parse(sessionRaw) : null
    };
  }

  let state = loadState();
  let selectedDate = getTodayISO();
  let selectedTime = '';
  let currentView = 'reservar';

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.SHOP_OPEN, JSON.stringify(state.shopOpen));
    localStorage.setItem(STORAGE_KEYS.MAX_SLOTS, JSON.stringify(state.maxSlots));
    localStorage.setItem(STORAGE_KEYS.BOOKINGS, JSON.stringify(state.bookings));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(state.users));
    if (state.session) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(state.session));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
  }

  function getActiveSlotsForDate(dateStr) {
    if (!state.shopOpen || state.maxSlots <= 0) return [];
    const activeTimes = BASE_TIME_SLOTS.slice(0, state.maxSlots);
    const dayBookings = state.bookings.filter((b) => b.date === dateStr);

    return activeTimes.map((time) => {
      const booking = dayBookings.find((b) => b.time === time);
      return {
        time,
        isBooked: Boolean(booking),
        booking: booking || null
      };
    });
  }

  function switchView(viewName) {
    if (viewName === 'admin' && (!state.session || !state.session.isAdmin)) {
      viewName = 'reservar';
    }
    currentView = viewName;

    document.querySelectorAll('.nav-tab, .cat-pill').forEach((btn) => {
      const isMatch = btn.dataset.view === viewName;
      btn.classList.toggle('active', isMatch);
      if (btn.hasAttribute('aria-selected')) {
        btn.setAttribute('aria-selected', String(isMatch));
      }
    });

    document.querySelectorAll('.view-section').forEach((section) => {
      section.classList.toggle('active', section.id === `view-${viewName}`);
    });

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function renderAll() {
    renderShopStatus();
    renderBookingSlots();
    renderAvailabilityBoard();
    renderSessionUI();
    renderAdminPanel();
  }

  function renderShopStatus() {
    const banner = document.getElementById('shopStatusBanner');
    const bannerText = document.getElementById('shopStatusText');
    const closedBox = document.getElementById('closedNoticeBox');
    const bookingWrapper = document.getElementById('bookingGridWrapper');

    const todaySlots = getActiveSlotsForDate(getTodayISO());
    const freeToday = todaySlots.filter((s) => !s.isBooked).length;

    document.getElementById('bookingQuotaDisplay').textContent = state.shopOpen ? freeToday : '0';

    if (state.shopOpen) {
      banner.classList.remove('is-closed');
      banner.classList.add('is-open');
      bannerText.textContent = `BARBERÍA ABIERTA — ${freeToday} turnos disponibles hoy · Confirmación directa al (829) 689-1017`;
      closedBox.classList.add('hidden');
      bookingWrapper.classList.remove('hidden');
    } else {
      banner.classList.remove('is-open');
      banner.classList.add('is-closed');
      bannerText.textContent = 'BARBERÍA CERRADA TEMPORALMENTE — No se están tomando turnos en este momento';
      closedBox.classList.remove('hidden');
      bookingWrapper.classList.add('hidden');
    }
  }

  function renderBookingSlots() {
    const container = document.getElementById('bookingTimeGrid');
    const timeInput = document.getElementById('selectedTimeInput');
    container.innerHTML = '';

    const slots = getActiveSlotsForDate(selectedDate);
    if (slots.length === 0) {
      container.innerHTML = '<p style="grid-column: 1/-1; color: var(--text-secondary); font-size: 0.88rem;">No hay turnos habilitados para esta fecha.</p>';
      selectedTime = '';
      timeInput.value = '';
      return;
    }

    const stillValid = slots.some((s) => s.time === selectedTime && !s.isBooked);
    if (!stillValid) {
      selectedTime = '';
      timeInput.value = '';
    }

    slots.forEach((slot) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'slot-btn';
      if (slot.time === selectedTime && !slot.isBooked) {
        btn.classList.add('selected');
      }
      btn.disabled = slot.isBooked;
      btn.innerHTML = `
        <span>${slot.time}</span>
        <small>${slot.isBooked ? 'Ocupado' : 'Disponible'}</small>
      `;

      if (!slot.isBooked) {
        btn.addEventListener('click', () => {
          selectedTime = slot.time;
          timeInput.value = slot.time;
          renderBookingSlots();
        });
      }

      container.appendChild(btn);
    });
  }

  function renderAvailabilityBoard() {
    const dateFilter = document.getElementById('availabilityDateFilter').value || getTodayISO();
    const statusFilter = document.getElementById('availabilityStatusFilter').value;
    const board = document.getElementById('availabilityBoard');

    const slots = getActiveSlotsForDate(dateFilter);
    const freeCount = slots.filter((s) => !s.isBooked).length;
    const bookedCount = slots.filter((s) => s.isBooked).length;

    document.getElementById('availShopState').textContent = state.shopOpen ? 'Abierto' : 'Cerrado';
    document.getElementById('availTotalConfigured').textContent = state.shopOpen ? state.maxSlots : '0';
    document.getElementById('availFreeCount').textContent = state.shopOpen ? freeCount : '0';
    document.getElementById('availBookedCount').textContent = bookedCount;

    board.innerHTML = '';

    if (!state.shopOpen) {
      board.innerHTML = '<div class="card" style="grid-column: 1/-1; text-align: center;">La barbería figura como <strong>Cerrada</strong> actualmente.</div>';
      return;
    }

    const filtered = slots.filter((slot) => {
      if (statusFilter === 'free') return !slot.isBooked;
      if (statusFilter === 'busy') return slot.isBooked;
      return true;
    });

    if (filtered.length === 0) {
      board.innerHTML = '<div class="card" style="grid-column: 1/-1; text-align: center;">No hay horarios que coincidan con el filtro seleccionado.</div>';
      return;
    }

    filtered.forEach((slot) => {
      const card = document.createElement('div');
      card.className = `board-card ${slot.isBooked ? 'is-busy' : 'is-free'}`;

      card.innerHTML = `
        <div class="board-card-top">
          <span class="board-time">${slot.time}</span>
          <span class="badge-state ${slot.isBooked ? 'busy' : 'free'}">
            ${slot.isBooked ? 'Reservado' : 'Disponible'}
          </span>
        </div>
        <p style="font-size: 0.83rem; color: var(--text-secondary);">
          ${slot.isBooked ? 'Cupo ocupado para esta hora.' : 'Turno libre listo para agendar.'}
        </p>
      `;

      if (!slot.isBooked) {
        const actionBtn = document.createElement('button');
        actionBtn.type = 'button';
        actionBtn.className = 'btn-outline-gold full-width';
        actionBtn.textContent = 'Tomar este turno';
        actionBtn.addEventListener('click', () => {
          selectedDate = dateFilter;
          selectedTime = slot.time;
          document.getElementById('bookingDate').value = selectedDate;
          document.getElementById('selectedTimeInput').value = selectedTime;
          renderBookingSlots();
          switchView('reservar');
        });
        card.appendChild(actionBtn);
      }

      board.appendChild(card);
    });
  }

  function renderSessionUI() {
    const badge = document.getElementById('userSessionBadge');
    const btnOpenAuth = document.getElementById('btnOpenAuth');
    const badgeName = document.getElementById('userBadgeName');
    const adminTag = document.getElementById('adminBadgeTag');
    const btnOpenAdmin = document.getElementById('btnOpenAdminView');

    if (state.session) {
      badge.classList.remove('hidden');
      btnOpenAuth.classList.add('hidden');
      badgeName.textContent = state.session.fullName || state.session.username;

      const nameInput = document.getElementById('clientName');
      const phoneInput = document.getElementById('clientPhone');
      if (!nameInput.value && state.session.fullName) nameInput.value = state.session.fullName;
      if (!phoneInput.value && state.session.phone) phoneInput.value = state.session.phone;

      if (state.session.isAdmin) {
        adminTag.classList.remove('hidden');
        btnOpenAdmin.classList.remove('hidden');
      } else {
        adminTag.classList.add('hidden');
        btnOpenAdmin.classList.add('hidden');
        if (currentView === 'admin') switchView('reservar');
      }
    } else {
      badge.classList.add('hidden');
      btnOpenAuth.classList.remove('hidden');
      adminTag.classList.add('hidden');
      btnOpenAdmin.classList.add('hidden');
      if (currentView === 'admin') switchView('reservar');
    }
  }

  function renderAdminPanel() {
    if (!state.session || !state.session.isAdmin) return;

    const toggle = document.getElementById('adminShopOpenToggle');
    const toggleLabel = document.getElementById('adminToggleLabel');
    const maxSlotsInput = document.getElementById('adminMaxSlotsInput');
    const regCount = document.getElementById('adminRegisteredUsersCount');
    const tbody = document.getElementById('adminBookingsTableBody');

    toggle.checked = state.shopOpen;
    toggleLabel.textContent = state.shopOpen ? 'Barbería Abierta' : 'Barbería Cerrada';
    toggleLabel.style.color = state.shopOpen ? '#86efac' : '#fca5a5';
    maxSlotsInput.value = state.maxSlots;
    regCount.textContent = state.users.length;

    tbody.innerHTML = '';
    if (state.bookings.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="color: var(--text-secondary); text-align: center;">Aún no hay turnos agendados.</td></tr>';
      return;
    }

    state.bookings.forEach((b) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${b.date}</td>
        <td><strong>${b.time}</strong></td>
        <td>${escapeHtml(b.clientName)}</td>
        <td>${escapeHtml(b.clientPhone)}</td>
        <td>${escapeHtml(b.service)}</td>
        <td><button type="button" class="btn-danger-outline" data-del-id="${b.id}">Liberar</button></td>
      `;
      tr.querySelector('[data-del-id]').addEventListener('click', () => {
        state.bookings = state.bookings.filter((item) => item.id !== b.id);
        saveState();
        renderAll();
      });
      tbody.appendChild(tr);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function handleBookingSubmit(e) {
    e.preventDefault();
    const feedback = document.getElementById('formFeedback');
    feedback.classList.add('hidden');

    if (!state.shopOpen) {
      showFeedback('La barbería se encuentra cerrada en este momento.', 'error');
      return;
    }

    const clientName = document.getElementById('clientName').value.trim();
    const clientPhone = document.getElementById('clientPhone').value.trim();
    const service = document.getElementById('serviceSelect').value;
    const date = document.getElementById('bookingDate').value;
    const time = document.getElementById('selectedTimeInput').value.trim();
    const notes = document.getElementById('bookingNotes').value.trim();

    if (!clientName || !clientPhone || !date || !time) {
      showFeedback('Por favor completa tu nombre, teléfono y selecciona una hora disponible.', 'error');
      return;
    }

    const alreadyTaken = state.bookings.some((b) => b.date === date && b.time === time);
    if (alreadyTaken) {
      showFeedback('Ese horario acaba de ser ocupado. Por favor elige otro.', 'error');
      renderBookingSlots();
      return;
    }

    const newBooking = {
      id: Date.now().toString(),
      clientName,
      clientPhone,
      service,
      date,
      time,
      notes
    };

    state.bookings.push(newBooking);
    saveState();

    const msgLines = [
      '*NUEVO TURNO - ALBERTUX BARBERSHOP*',
      '----------------------------------',
      `*Cliente:* ${clientName}`,
      `*Teléfono:* ${clientPhone}`,
      `*Fecha:* ${date}`,
      `*Hora:* ${time}`,
      `*Servicio:* ${service}`
    ];
    if (notes) {
      msgLines.push(`*Notas:* ${notes}`);
    }
    msgLines.push('----------------------------------');
    msgLines.push('Solicitado desde la web oficial de Albertux Barbershop.');

    const encodedText = encodeURIComponent(msgLines.join('\n'));
    const whatsappUrl = `https://api.whatsapp.com/send?phone=${WHATSAPP_NUMBER}&text=${encodedText}`;

    selectedTime = '';
    document.getElementById('selectedTimeInput').value = '';
    renderAll();

    showFeedback(
      `¡Turno registrado! Si WhatsApp no se abre solo, <a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" style="color:#ffffff;font-weight:700;text-decoration:underline;">toca aquí para abrir WhatsApp (829) 689-1017</a>.`,
      'success'
    );

    // Abrir o navegar directo evitando bloqueos de pop-up en navegadores/Vercel
    const newTab = window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    if (!newTab || newTab.closed || typeof newTab.closed === 'undefined') {
      window.location.href = whatsappUrl;
    }
  }

  function showFeedback(htmlMessage, type) {
    const el = document.getElementById('formFeedback');
    el.innerHTML = htmlMessage;
    el.className = `form-feedback ${type}`;
    el.classList.remove('hidden');
  }

  function openAuthModal(mode = 'login') {
    const modal = document.getElementById('authModal');
    modal.classList.remove('hidden');
    switchAuthMode(mode);
  }

  function closeAuthModal() {
    document.getElementById('authModal').classList.add('hidden');
    document.getElementById('loginError').classList.add('hidden');
    document.getElementById('registerError').classList.add('hidden');
  }

  function switchAuthMode(mode) {
    document.querySelectorAll('.auth-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.authMode === mode);
    });
    document.getElementById('loginForm').classList.toggle('hidden', mode !== 'login');
    document.getElementById('registerForm').classList.toggle('hidden', mode !== 'register');
  }

  function handleLoginSubmit(e) {
    e.preventDefault();
    const userVal = document.getElementById('loginUsername').value.trim();
    const passVal = document.getElementById('loginPassword').value;
    const errorEl = document.getElementById('loginError');
    errorEl.classList.add('hidden');

    if (userVal === MASTER_ACCOUNT.username && passVal === MASTER_ACCOUNT.password) {
      state.session = { ...MASTER_ACCOUNT };
      saveState();
      closeAuthModal();
      renderAll();
      switchView('admin');
      return;
    }

    const found = state.users.find(
      (u) => u.username.toLowerCase() === userVal.toLowerCase() && u.password === passVal
    );

    if (!found) {
      errorEl.textContent = 'Usuario o contraseña incorrectos.';
      errorEl.classList.remove('hidden');
      return;
    }

    state.session = {
      username: found.username,
      fullName: found.fullName,
      phone: found.phone,
      isAdmin: false
    };
    saveState();
    closeAuthModal();
    renderAll();
  }

  function handleRegisterSubmit(e) {
    e.preventDefault();
    const fullName = document.getElementById('regFullName').value.trim();
    const username = document.getElementById('regUsername').value.trim();
    const phone = document.getElementById('regPhone').value.trim();
    const password = document.getElementById('regPassword').value;
    const errorEl = document.getElementById('registerError');
    errorEl.classList.add('hidden');

    if (!fullName || !username || !phone || password.length < 6) {
      errorEl.textContent = 'Completa todos los campos (contraseña mínimo 6 caracteres).';
      errorEl.classList.remove('hidden');
      return;
    }

    if (
      username.toLowerCase() === MASTER_ACCOUNT.username.toLowerCase() ||
      state.users.some((u) => u.username.toLowerCase() === username.toLowerCase())
    ) {
      errorEl.textContent = 'Ese nombre de usuario ya está en uso. Elige otro.';
      errorEl.classList.remove('hidden');
      return;
    }

    const newUser = { fullName, username, phone, password };
    state.users.push(newUser);
    state.session = {
      username: newUser.username,
      fullName: newUser.fullName,
      phone: newUser.phone,
      isAdmin: false
    };
    saveState();
    closeAuthModal();
    renderAll();
  }

  function init() {
    const today = getTodayISO();
    const bookingDateInput = document.getElementById('bookingDate');
    const availDateInput = document.getElementById('availabilityDateFilter');

    bookingDateInput.value = today;
    bookingDateInput.min = today;
    availDateInput.value = today;
    availDateInput.min = today;

    document.querySelectorAll('.nav-tab, .cat-pill').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('brandHomeLink').addEventListener('click', (e) => {
      e.preventDefault();
      switchView('reservar');
    });

    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.jump));
    });

    bookingDateInput.addEventListener('change', (e) => {
      selectedDate = e.target.value || today;
      selectedTime = '';
      renderBookingSlots();
    });

    availDateInput.addEventListener('change', renderAvailabilityBoard);
    document.getElementById('availabilityStatusFilter').addEventListener('change', renderAvailabilityBoard);

    document.getElementById('bookingForm').addEventListener('submit', handleBookingSubmit);

    document.getElementById('btnOpenAuth').addEventListener('click', () => openAuthModal('login'));
    document.getElementById('btnCloseAuthModal').addEventListener('click', closeAuthModal);
    document.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchAuthMode(tab.dataset.authMode));
    });
    document.getElementById('loginForm').addEventListener('submit', handleLoginSubmit);
    document.getElementById('registerForm').addEventListener('submit', handleRegisterSubmit);

    document.getElementById('btnLogout').addEventListener('click', () => {
      state.session = null;
      saveState();
      renderAll();
      switchView('reservar');
    });

    document.getElementById('btnOpenAdminView').addEventListener('click', () => {
      switchView('admin');
    });

    document.getElementById('adminShopOpenToggle').addEventListener('change', (e) => {
      state.shopOpen = e.target.checked;
      saveState();
      renderAll();
    });

    document.getElementById('btnSaveSlotsConfig').addEventListener('click', () => {
      const val = parseInt(document.getElementById('adminMaxSlotsInput').value, 10);
      state.maxSlots = isNaN(val) ? 0 : Math.max(0, Math.min(BASE_TIME_SLOTS.length, val));
      saveState();
      renderAll();
      const msg = document.getElementById('adminSlotsSavedMsg');
      msg.classList.remove('hidden');
      setTimeout(() => msg.classList.add('hidden'), 2500);
    });

    document.getElementById('btnClearAllBookings').addEventListener('click', () => {
      state.bookings = [];
      saveState();
      renderAll();
    });

    renderAll();
    switchView('reservar');
  }

  document.addEventListener('DOMContentLoaded', init);
})();
