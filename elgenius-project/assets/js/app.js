(function (global) {
  'use strict';

  var E = (global.Elgenius = global.Elgenius || {});
  var currentSection = 'dashboard';

  function toast(type, text) {
    var box = document.getElementById('toast-container');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (type === 'success' ? 'toast-success' : 'toast-error');
    el.textContent = text;
    box.appendChild(el);
    setTimeout(function () { el.remove(); }, 3800);
  }

  function openModal(title, bodyHtml, onMount) {
    var modal = document.getElementById('app-modal');
    document.getElementById('modal-title').textContent = title;
    var body = document.getElementById('modal-body');
    body.innerHTML = bodyHtml;
    modal.classList.remove('hidden');
    if (onMount) onMount(modal);
  }

  function closeModal() {
    document.getElementById('app-modal').classList.add('hidden');
  }

  function confirmDialog(title, message, onConfirm) {
    var modal = document.getElementById('confirm-modal');
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    modal.classList.remove('hidden');

    var okBtn = document.getElementById('confirm-ok-btn');
    var cancelBtn = document.getElementById('confirm-cancel-btn');

    function cleanup() {
      modal.classList.add('hidden');
      okBtn.removeEventListener('click', onOk);
      cancelBtn.removeEventListener('click', cleanup);
    }
    function onOk() {
      cleanup();
      if (onConfirm) onConfirm();
    }
    okBtn.addEventListener('click', onOk);
    cancelBtn.addEventListener('click', cleanup);
  }

  function applySettings() {
    var s = E.db.settings || {};
    document.documentElement.setAttribute('data-theme', s.theme || 'default');
    document.documentElement.classList.toggle('animations-off', !s.animationsEnabled);
  }

  function renderCurrentSection() {
    var map = {
      dashboard: E.renderDashboard,
      tickets: E.renderTickets,
      rejected: E.renderRejected,
      tasks: E.renderTasks,
      warehouses: E.renderWarehouses,
      parts: E.renderParts,
      income: E.renderIncome,
      expenses: E.renderExpenses,
      advances: E.renderAdvances,
      inventory: E.renderInventory,
      settings: E.renderSettings,
      arcade: E.renderArcade
    };
    var el = document.getElementById('view-' + currentSection);
    if (el && map[currentSection]) {
      map[currentSection](el);
    }
  }

  function switchSection(section) {
    currentSection = section;
    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-section') === section);
    });
    document.querySelectorAll('.view-section').forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'view-' + section);
    });
    renderCurrentSection();
  }

  E.toast = toast;
  E.openModal = openModal;
  E.closeModal = closeModal;
  E.confirm = confirmDialog;
  E.applySettings = applySettings;
  E.switchSection = switchSection;
  E.renderCurrentSection = renderCurrentSection;

  document.addEventListener('DOMContentLoaded', function () {
    E.db = E.loadDB();
    applySettings();

    var dateEl = document.getElementById('header-date');
    if (dateEl) dateEl.textContent = E.formatArabicDate();

    E.initSplash(E.db.settings.animationsEnabled);
    E.initMouseBackground();

    document.querySelectorAll('.nav-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        switchSection(btn.getAttribute('data-section'));
      });
    });

    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('header-logo-btn').addEventListener('click', function () {
      document.getElementById('logo-modal').classList.remove('hidden');
    });
    document.getElementById('logo-modal-close').addEventListener('click', function () {
      document.getElementById('logo-modal').classList.add('hidden');
    });
    document.getElementById('logo-modal').addEventListener('click', function (e) {
      if (e.target.id === 'logo-modal') e.target.classList.add('hidden');
    });

    var brandEl = document.querySelector('.brand-name');
    if (brandEl) {
      var secretClicks = 0;
      var secretTimer = null;
      brandEl.style.userSelect = 'none';
      brandEl.addEventListener('click', function () {
        clearTimeout(secretTimer);
        secretClicks++;
        if (secretClicks >= 5) {
          secretClicks = 0;
          if (E.openSecretPinPrompt) E.openSecretPinPrompt();
          return;
        }
        secretTimer = setTimeout(function () { secretClicks = 0; }, 2500);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.altKey && String(e.key).toLowerCase() === 'g') {
        e.preventDefault();
        if (E.openSecretPinPrompt) E.openSecretPinPrompt();
      }
    });

    switchSection('dashboard');
  });
})(window);
