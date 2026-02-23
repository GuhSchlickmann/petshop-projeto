/**
 * PET STORE GSM — Agendamento Online
 * script.js — Wizard de 3 passos (sem pagamento)
 */

'use strict';

// ==========================================
//  CONFIGURATION
// ==========================================
const CONFIG = {
    shopName: 'PET STORE GSM',
    ownerWhatsApp: '5547991031659',  // ← número do proprietário (somente dígitos)
    pixKey: 'petstore@gsm.com.br',

    timeSlots: [
        '08:00', '08:30', '09:00', '09:30', '10:00', '10:30',
        '11:00', '11:30', '13:00', '13:30', '14:00', '14:30',
        '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'
    ],

    // Horários já ocupados: 'YYYY-MM-DD': ['HH:MM', ...]
    bookedSlots: {},

    closedDays: [0], // 0 = Domingo fechado

    prices: {
        pequeno: { banho: 4000, tosa: 3000, banho_tosa: 6000 },
        medio: { banho: 6000, tosa: 4500, banho_tosa: 9000 },
        grande: { banho: 9000, tosa: 7000, banho_tosa: 13000 },
        gigante: { banho: 13000, tosa: 10000, banho_tosa: 18000 },
    },
};

// ==========================================
//  STATE
// ==========================================
const state = {
    step: 1,
    size: null, service: null, price: 0,
    date: null, time: null,
    name: '', phone: '', petName: '', petBreed: '', obs: '',
    calYear: new Date().getFullYear(),
    calMonth: new Date().getMonth(),
};

// ==========================================
//  UTILITY
// ==========================================
function fmt(cents) {
    return 'R$ ' + (cents / 100).toFixed(2).replace('.', ',');
}
function toISO(y, m, d) {
    return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = 'toast show ' + type;
    setTimeout(() => { t.className = 'toast'; }, 3000);
}

// ==========================================
//  FLOATING CTA BAR (mobile)
// ==========================================
function updateFloatingBar(step) {
    const backBtn = document.getElementById('float-back');
    const nextBtn = document.getElementById('float-next');
    if (!backBtn || !nextBtn) return;

    backBtn.style.display = step > 1 ? 'flex' : 'none';

    const labels = {
        1: '✨ Próximo → Data & Hora',
        2: '✨ Próximo → Seus Dados',
        3: '✅ Confirmar Agendamento',
        4: '',
    };
    nextBtn.textContent = labels[step] || '';
    nextBtn.style.display = step === 4 ? 'none' : 'flex';

    // Sync disabled state from desktop buttons
    const desktopMap = { 1: 'step1-next-footer', 2: 'step2-next-footer', 3: 'step3-next-footer' };
    const desktopId = desktopMap[step];
    if (desktopId) {
        const d = document.getElementById(desktopId);
        nextBtn.disabled = d ? d.disabled : false;
    } else {
        nextBtn.disabled = false;
    }
}

function floatNext() {
    const actions = {
        1: () => { if (!document.getElementById('step1-next-footer').disabled) goToStep(2); },
        2: () => { if (!document.getElementById('step2-next-footer').disabled) goToStep(3); },
        3: () => validateStep3(),
    };
    const fn = actions[state.step];
    if (fn) fn();
}

function floatBack() {
    if (state.step > 1) goToStep(state.step - 1);
}

// ==========================================
//  STEP NAVIGATION
// ==========================================
function goToStep(n) {
    document.getElementById(`step-${state.step}`).classList.remove('active');
    state.step = n;
    document.getElementById(`step-${n}`).classList.add('active');
    updateProgress(n);
    updateFloatingBar(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (n === 3) renderStep3Summary();
    if (n === 4) renderConfirmation();
}

function updateProgress(step) {
    // 3 steps → progress fills 0%, 33%, 66%, 100%
    const pct = ((step - 1) / 3) * 100;
    document.getElementById('progress-fill').style.width = pct + '%';
    document.querySelectorAll('.step-label').forEach(el => {
        const s = parseInt(el.dataset.step);
        el.classList.remove('active', 'done');
        if (s === step) el.classList.add('active');
        if (s < step) el.classList.add('done');
    });
}

// ==========================================
//  STEP 1 — SIZE & SERVICE
// ==========================================
function initStep1() {
    document.querySelectorAll('.size-card').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.size-card').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            state.size = btn.dataset.size;
            updatePriceDisplay();
            checkStep1();
        });
    });

    document.querySelectorAll('.service-card').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.service-card').forEach(b => b.classList.remove('selected'));
            btn.classList.add('selected');
            state.service = btn.dataset.service;
            updatePriceDisplay();
            checkStep1();
        });
    });
}

function updatePriceDisplay() {
    ['banho', 'tosa', 'banho_tosa'].forEach(svc => {
        const el = document.getElementById(`price-${svc}`);
        if (!el) return;
        el.textContent = state.size ? fmt(CONFIG.prices[state.size][svc]) : '—';
    });

    if (state.size && state.service) {
        state.price = CONFIG.prices[state.size][state.service];
        document.getElementById('price-summary').style.display = 'block';
        document.getElementById('price-display').textContent = fmt(state.price);
    }
}

function checkStep1() {
    const ok = !!(state.size && state.service);
    const d = document.getElementById('step1-next-footer');
    const f = document.getElementById('float-next');
    if (d) d.disabled = !ok;
    if (f) {
        f.disabled = !ok;
        f.textContent = ok ? '✨ Próximo → Data & Hora' : '✨ Agendar agora';
    }
}

// ==========================================
//  STEP 2 — CALENDAR
// ==========================================
function initCalendar() { renderCalendar(); }

function changeMonth(dir) {
    state.calMonth += dir;
    if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
    if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
    renderCalendar();
}

function renderCalendar() {
    const y = state.calYear, m = state.calMonth;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const months = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    document.getElementById('cal-title').textContent = `${months[m]} ${y}`;

    const grid = document.getElementById('cal-grid');
    grid.innerHTML = '';
    const firstDay = new Date(y, m, 1).getDay();
    const daysInMonth = new Date(y, m + 1, 0).getDate();

    for (let i = 0; i < firstDay; i++) {
        const el = document.createElement('div');
        el.className = 'cal-day empty';
        grid.appendChild(el);
    }

    for (let d = 1; d <= daysInMonth; d++) {
        const date = new Date(y, m, d);
        const iso = toISO(y, m, d);
        const el = document.createElement('div');
        el.className = 'cal-day';
        el.textContent = d;

        if (date.getTime() === today.getTime()) el.classList.add('today');
        if (state.date === iso) el.classList.add('selected');

        if (date < today || CONFIG.closedDays.includes(date.getDay())) {
            el.classList.add('disabled');
        } else {
            el.addEventListener('click', () => selectDate(iso, el));
        }
        grid.appendChild(el);
    }
}

function selectDate(iso, el) {
    document.querySelectorAll('.cal-day').forEach(d => d.classList.remove('selected'));
    el.classList.add('selected');
    state.date = iso;
    state.time = null;

    const d2 = document.getElementById('step2-next-footer');
    const f = document.getElementById('float-next');
    if (d2) d2.disabled = true;
    if (f) f.disabled = true;

    renderTimeSlots(iso);
    document.getElementById('time-field').style.display = 'block';
}

function renderTimeSlots(iso) {
    const grid = document.getElementById('slot-grid');
    grid.innerHTML = '';
    const booked = CONFIG.bookedSlots[iso] || [];

    CONFIG.timeSlots.forEach(slot => {
        const btn = document.createElement('button');
        btn.className = 'slot-btn';
        btn.textContent = slot;

        if (booked.includes(slot)) {
            btn.classList.add('booked');
            btn.disabled = true;
            btn.title = 'Horário indisponível';
        } else {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                state.time = slot;
                const d2 = document.getElementById('step2-next-footer');
                const f = document.getElementById('float-next');
                if (d2) d2.disabled = false;
                if (f) { f.disabled = false; f.textContent = '✨ Próximo → Seus Dados'; }
            });
        }
        grid.appendChild(btn);
    });
}

// ==========================================
//  STEP 3 — CUSTOMER INFO
// ==========================================
function renderStep3Summary() {
    const sizeMap = { pequeno: 'Pequeno (até 7kg)', medio: 'Médio (8–15kg)', grande: 'Grande (16–30kg)', gigante: 'Gigante (+30kg)' };
    const serviceMap = { banho: 'Banho', tosa: 'Tosa', banho_tosa: 'Banho + Tosa' };
    const [y, m, d] = state.date.split('-');

    document.getElementById('step3-summary').innerHTML = `
    <div class="summary-row"><span>Serviço</span><span>${serviceMap[state.service]}</span></div>
    <div class="summary-row"><span>Porte</span><span>${sizeMap[state.size]}</span></div>
    <div class="summary-row"><span>Data</span><span>${d}/${m}/${y}</span></div>
    <div class="summary-row"><span>Horário</span><span>${state.time}</span></div>
    <div class="summary-row highlight"><span>Valor estimado</span><span>${fmt(state.price)}</span></div>
  `;
}

function validateStep3() {
    const name = document.getElementById('customer-name').value.trim();
    const phone = document.getElementById('customer-phone').value.trim();
    const pet = document.getElementById('pet-name').value.trim();

    if (!name) { showToast('⚠️ Informe seu nome completo', 'error'); return; }
    if (!phone) { showToast('⚠️ Informe seu WhatsApp', 'error'); return; }
    if (!pet) { showToast('⚠️ Informe o nome do seu pet', 'error'); return; }

    state.name = name;
    state.phone = phone;
    state.petName = pet;
    state.petBreed = document.getElementById('pet-breed').value.trim();
    state.obs = document.getElementById('obs').value.trim();

    goToStep(4);
}

// ==========================================
//  STEP 4 — CONFIRMATION
// ==========================================
function renderConfirmation() {
    const sizeMap = { pequeno: 'Pequeno', medio: 'Médio', grande: 'Grande', gigante: 'Gigante' };
    const serviceMap = { banho: 'Banho', tosa: 'Tosa', banho_tosa: 'Banho + Tosa' };
    const [y, m, d] = state.date.split('-');

    document.getElementById('confirm-details').innerHTML = `
    <div class="summary-row"><span>👤 Cliente</span><span>${state.name}</span></div>
    <div class="summary-row"><span>📱 WhatsApp</span><span>${state.phone}</span></div>
    <div class="summary-row"><span>🐶 Pet</span><span>${state.petName}${state.petBreed ? ' (' + state.petBreed + ')' : ''}</span></div>
    <div class="summary-row"><span>📏 Porte</span><span>${sizeMap[state.size]}</span></div>
    <div class="summary-row"><span>✂️ Serviço</span><span>${serviceMap[state.service]}</span></div>
    <div class="summary-row"><span>📅 Data</span><span>${d}/${m}/${y}</span></div>
    <div class="summary-row"><span>⏰ Horário</span><span>${state.time}</span></div>
    <div class="summary-row highlight"><span>💰 Valor</span><span>${fmt(state.price)}</span></div>
  `;

    // Dispara WhatsApp automaticamente após breve delay
    setTimeout(() => sendWhatsApp(true), 800);
}

// ==========================================
//  WHATSAPP NOTIFICATION
// ==========================================
function sendWhatsApp(auto = false) {
    const sizeMap = { pequeno: 'Pequeno (até 7kg)', medio: 'Médio (8–15kg)', grande: 'Grande (16–30kg)', gigante: 'Gigante (+30kg)' };
    const serviceMap = { banho: 'Banho', tosa: 'Tosa', banho_tosa: 'Banho + Tosa' };
    const [y, m, d] = state.date.split('-');

    const msg =
        `🐾 *Novo Agendamento — ${CONFIG.shopName}*

👤 *Cliente:* ${state.name}
📱 *WhatsApp:* ${state.phone}
🐶 *Pet:* ${state.petName}${state.petBreed ? ' (' + state.petBreed + ')' : ''}
📏 *Porte:* ${sizeMap[state.size]}
✂️ *Serviço:* ${serviceMap[state.service]}
📅 *Data:* ${d}/${m}/${y}
⏰ *Horário:* ${state.time}
💰 *Valor:* ${fmt(state.price)}
${state.obs ? '📝 *Obs:* ' + state.obs : ''}

✅ *Agendamento confirmado!*`;

    window.open(`https://wa.me/${CONFIG.ownerWhatsApp}?text=${encodeURIComponent(msg)}`, '_blank');
    if (!auto) showToast('✅ Abrindo WhatsApp...', 'success');
}

// ==========================================
//  RESET / NEW BOOKING
// ==========================================
function newBooking() {
    state.step = 1;
    state.size = state.service = state.date = state.time = null;
    state.price = 0;
    state.name = state.phone = state.petName = state.petBreed = state.obs = '';
    state.calYear = new Date().getFullYear();
    state.calMonth = new Date().getMonth();

    document.querySelectorAll('.size-card,.service-card').forEach(b => b.classList.remove('selected'));
    ['banho', 'tosa', 'banho_tosa'].forEach(s => {
        const el = document.getElementById(`price-${s}`);
        if (el) el.textContent = '—';
    });
    document.getElementById('price-summary').style.display = 'none';
    document.getElementById('step1-next-footer').disabled = true;
    document.getElementById('time-field').style.display = 'none';
    document.getElementById('step2-next-footer').disabled = true;

    ['customer-name', 'customer-phone', 'pet-name', 'pet-breed', 'obs'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    document.querySelectorAll('.step').forEach(s => s.classList.remove('active'));
    document.getElementById('step-1').classList.add('active');
    updateProgress(1);
    updateFloatingBar(1);
    renderCalendar();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ==========================================
//  INIT
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    initStep1();
    initCalendar();
    updateProgress(1);
    updateFloatingBar(1);
});
