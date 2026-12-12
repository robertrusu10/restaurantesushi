/* =========================================================
   KINTSUGI · JS compartido (sin dependencias)
   - Cabecera con efecto cristal al hacer scroll
   - Menú móvil
   - Animaciones de entrada (IntersectionObserver)
   - Modal de reserva compartido
   - Filtros de la carta
   ========================================================= */
(function () {
    'use strict';

    var root = document.documentElement;
    root.classList.add('js');

    var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    /* ---------- Cabecera ---------- */
    var header = document.querySelector('[data-header]');
    if (header) {
        var ticking = false;
        var updateHeader = function () {
            header.classList.toggle('is-scrolled', window.scrollY > 24);
            ticking = false;
        };
        window.addEventListener('scroll', function () {
            if (!ticking) { window.requestAnimationFrame(updateHeader); ticking = true; }
        }, { passive: true });
        updateHeader();
    }

    /* ---------- Menú móvil ---------- */
    var toggle = document.querySelector('[data-nav-toggle]');
    var mobileNav = document.getElementById('mobile-nav');

    function setNav(open) {
        if (!toggle || !mobileNav) return;
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
        mobileNav.classList.toggle('is-open', open);
        mobileNav.inert = !open;
        root.classList.toggle('nav-open', open);
        if (header) header.classList.toggle('is-scrolled', open || window.scrollY > 24);
    }

    if (toggle && mobileNav) {
        mobileNav.inert = true;
        toggle.addEventListener('click', function () {
            setNav(toggle.getAttribute('aria-expanded') !== 'true');
        });
        mobileNav.addEventListener('click', function (e) {
            if (e.target.closest('a, [data-reserva]')) setNav(false);
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && mobileNav.classList.contains('is-open')) {
                setNav(false);
                toggle.focus();
            }
        });
        window.matchMedia('(min-width: 961px)').addEventListener('change', function (mq) {
            if (mq.matches) setNav(false);
        });
    }

    /* ---------- Año del footer ---------- */
    document.querySelectorAll('[data-year]').forEach(function (el) {
        el.textContent = new Date().getFullYear();
    });

    /* ---------- Animaciones de entrada ---------- */
    var revealEls = document.querySelectorAll('[data-reveal]');
    if (reduceMotion.matches || !('IntersectionObserver' in window)) {
        revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    } else {
        var io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    io.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
        revealEls.forEach(function (el) { io.observe(el); });
    }

    /* =========================================================
       MODAL DE RESERVA
       ========================================================= */
    var CONFIG = {
        mesa: {
            label: 'Mesa a la carta',
            times: ['13:30', '14:00', '14:30', '15:00', '20:00', '20:30', '21:00', '21:30', '22:00'],
            max: 8
        },
        omakase: {
            label: 'Barra Omakase',
            times: ['19:30', '22:00'],
            max: 4
        }
    };
    var OPEN_DAYS = [2, 3, 4, 5, 6]; // martes a sábado
    var DAYS_SHOWN = 20;

    var icon = {
        close: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M1 1l16 16M17 1L1 17"/></svg>',
        arrow: '<svg class="arrow" viewBox="0 0 18 10" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true"><path d="M0 5h17M13 1l4 4-4 4"/></svg>',
        check: '<svg viewBox="0 0 26 26" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M5 13.5l5.5 5.5L21 7"/></svg>'
    };

    var modalHTML =
        '<dialog class="modal" id="reserva-modal" aria-labelledby="reserva-title">' +
        '  <div class="modal-overlay" data-modal-close></div>' +
        '  <div class="modal-panel theme-paper">' +
        '    <button type="button" class="modal-close" data-modal-close aria-label="Cerrar reserva">' + icon.close + '</button>' +
        '    <div class="modal-inner">' +
        '      <div class="modal-view" data-view="form">' +
        '        <header class="modal-head">' +
        '          <p class="eyebrow"><span class="num">予約</span><span class="rule"></span>Reserva</p>' +
        '          <h2 class="h2" id="reserva-title" tabindex="-1">Reservar mesa</h2>' +
        '        </header>' +
        '        <form class="rform" novalidate>' +
        '          <fieldset class="rfield">' +
        '            <legend>Experiencia</legend>' +
        '            <div class="seg">' +
        '              <label><input type="radio" name="tipo" value="mesa" checked><span class="opt"><strong>Mesa a la carta</strong><small>Sala · hasta 8 personas</small></span></label>' +
        '              <label><input type="radio" name="tipo" value="omakase"><span class="opt"><strong>Barra Omakase</strong><small>15 pases · 160 € p.p.</small></span></label>' +
        '            </div>' +
        '          </fieldset>' +
        '          <fieldset class="rfield">' +
        '            <legend>Fecha <span class="hint">Martes a sábado</span></legend>' +
        '            <div class="chips chips-days" data-days></div>' +
        '          </fieldset>' +
        '          <fieldset class="rfield">' +
        '            <legend>Hora <span class="hint" data-time-hint></span></legend>' +
        '            <div class="chips chips-times" data-times></div>' +
        '          </fieldset>' +
        '          <div class="rfield">' +
        '            <span class="rlabel" id="personas-label">Personas</span>' +
        '            <div class="people-row">' +
        '              <div class="stepper" role="group" aria-labelledby="personas-label">' +
        '                <button type="button" data-step="-1" aria-label="Una persona menos">−</button>' +
        '                <output data-people aria-live="polite">2</output>' +
        '                <button type="button" data-step="1" aria-label="Una persona más">+</button>' +
        '              </div>' +
        '              <span class="hint" data-people-hint></span>' +
        '            </div>' +
        '          </div>' +
        '          <div class="rgrid">' +
        '            <label class="rinput"><span class="rlabel">Nombre</span><input type="text" name="nombre" autocomplete="name" required></label>' +
        '            <label class="rinput"><span class="rlabel">Teléfono</span><input type="tel" name="telefono" autocomplete="tel" inputmode="tel" required></label>' +
        '            <label class="rinput span-2"><span class="rlabel">Email <span class="hint">Opcional</span></span><input type="email" name="email" autocomplete="email"></label>' +
        '            <label class="rinput span-2"><span class="rlabel">Alergias u observaciones <span class="hint">Opcional</span></span><textarea name="notas" rows="2"></textarea></label>' +
        '          </div>' +
        '          <p class="form-error" role="alert" data-error></p>' +
        '          <div class="modal-foot">' +
        '            <p class="modal-summary" data-summary aria-live="polite"></p>' +
        '            <button type="submit" class="btn btn-ink">Confirmar reserva ' + icon.arrow + '</button>' +
        '          </div>' +
        '        </form>' +
        '      </div>' +
        '      <div class="modal-view" data-view="done" hidden>' +
        '        <div class="confirm">' +
        '          <span class="confirm-mark">' + icon.check + '</span>' +
        '          <p class="eyebrow"><span class="num">済</span><span class="rule"></span>Solicitud recibida</p>' +
        '          <h2 class="h2" data-done-title tabindex="-1">Le esperamos.</h2>' +
        '          <dl class="facts" data-done-facts></dl>' +
        '          <p class="demo-note">Web demo: no se ha realizado ninguna reserva real ni se han enviado sus datos.</p>' +
        '          <button type="button" class="btn btn-ink" data-modal-close>Cerrar</button>' +
        '        </div>' +
        '      </div>' +
        '    </div>' +
        '  </div>' +
        '</dialog>';

    var modal = null;
    var state = { tipo: 'mesa', fecha: null, hora: null, personas: 2 };
    var lastTrigger = null;
    var closeTimer = null;

    var fmtChip = {
        dow: new Intl.DateTimeFormat('es-ES', { weekday: 'short' }),
        mon: new Intl.DateTimeFormat('es-ES', { month: 'short' })
    };
    var fmtLong = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

    function isoDate(d) {
        var m = String(d.getMonth() + 1).padStart(2, '0');
        var day = String(d.getDate()).padStart(2, '0');
        return d.getFullYear() + '-' + m + '-' + day;
    }
    function parseIso(s) {
        var p = s.split('-');
        return new Date(+p[0], +p[1] - 1, +p[2]);
    }
    function clean(s) { return s.replace('.', ''); }
    function escapeHTML(s) {
        return String(s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }

    function openDays() {
        var days = [];
        var d = new Date();
        d.setHours(0, 0, 0, 0);
        while (days.length < DAYS_SHOWN) {
            if (OPEN_DAYS.indexOf(d.getDay()) !== -1) days.push(new Date(d));
            d.setDate(d.getDate() + 1);
        }
        return days;
    }

    /* Ocupación simulada y determinista por fecha/hora, para que la demo sea creíble */
    function isFull(fecha, hora, tipo) {
        var seed = 0;
        var key = fecha + hora + tipo;
        for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 9973;
        return seed % (tipo === 'omakase' ? 4 : 6) === 0;
    }

    function isPast(fecha, hora) {
        var t = hora.split(':');
        var d = parseIso(fecha);
        d.setHours(+t[0], +t[1], 0, 0);
        return d.getTime() - Date.now() < 60 * 60 * 1000; // al menos 1 h de antelación
    }

    function renderDays() {
        var wrap = modal.querySelector('[data-days]');
        var days = openDays();
        if (!state.fecha) state.fecha = isoDate(days[0]);
        wrap.innerHTML = days.map(function (d) {
            var iso = isoDate(d);
            return '<label class="chip"><input type="radio" name="fecha" value="' + iso + '"' +
                (iso === state.fecha ? ' checked' : '') + ' aria-label="' + fmtLong.format(d) + '">' +
                '<span><span class="dow">' + clean(fmtChip.dow.format(d)) + '</span>' +
                '<span class="day">' + d.getDate() + '</span>' +
                '<span class="mon">' + clean(fmtChip.mon.format(d)) + '</span></span></label>';
        }).join('');
    }

    function renderTimes() {
        var wrap = modal.querySelector('[data-times]');
        var conf = CONFIG[state.tipo];
        var available = 0;
        wrap.innerHTML = conf.times.map(function (h) {
            var disabled = isPast(state.fecha, h) || isFull(state.fecha, h, state.tipo);
            if (!disabled) available++;
            if (disabled && state.hora === h) state.hora = null;
            return '<label class="chip"><input type="radio" name="hora" value="' + h + '"' +
                (disabled ? ' disabled' : '') + (state.hora === h ? ' checked' : '') +
                ' aria-label="' + h + (disabled ? ', completo' : '') + '"><span>' + h + '</span></label>';
        }).join('');
        if (state.hora && conf.times.indexOf(state.hora) === -1) state.hora = null;
        modal.querySelector('[data-time-hint]').textContent = available
            ? (state.tipo === 'omakase' ? 'Dos turnos en barra' : 'Comida y cena')
            : 'Completo este día · pruebe otra fecha';
    }

    function renderPeople() {
        var max = CONFIG[state.tipo].max;
        if (state.personas > max) state.personas = max;
        modal.querySelector('[data-people]').textContent = state.personas;
        modal.querySelector('[data-step="-1"]').disabled = state.personas <= 1;
        modal.querySelector('[data-step="1"]').disabled = state.personas >= max;
        modal.querySelector('[data-people-hint]').textContent = state.tipo === 'omakase'
            ? 'Máximo 4 en barra.'
            : 'Grupos de más de 8: indíquelo en observaciones.';
    }

    function renderSummary() {
        var s = modal.querySelector('[data-summary]');
        var parts = [];
        parts.push('<strong>' + CONFIG[state.tipo].label + '</strong>');
        if (state.fecha) parts.push(fmtLong.format(parseIso(state.fecha)));
        parts.push(state.hora ? state.hora + ' h' : 'elija hora');
        parts.push(state.personas + (state.personas === 1 ? ' persona' : ' personas'));
        s.innerHTML = parts.join(' · ');
    }

    function renderAll() {
        renderTimes();
        renderPeople();
        renderSummary();
    }

    function showView(name) {
        modal.querySelectorAll('.modal-view').forEach(function (v) {
            var on = v.getAttribute('data-view') === name;
            v.hidden = !on;
            v.classList.toggle('is-entering', on && name === 'done');
        });
        modal.querySelector('.modal-panel').scrollTop = 0;
    }

    function buildModal() {
        document.body.insertAdjacentHTML('beforeend', modalHTML);
        modal = document.getElementById('reserva-modal');
        var form = modal.querySelector('form');
        var errorEl = modal.querySelector('[data-error]');

        form.addEventListener('change', function (e) {
            var t = e.target;
            if (t.name === 'tipo') {
                state.tipo = t.value;
                state.hora = null;
                modal.querySelector('#reserva-title').textContent = state.tipo === 'omakase' ? 'Reservar barra' : 'Reservar mesa';
                renderAll();
            } else if (t.name === 'fecha') {
                state.fecha = t.value;
                renderAll();
            } else if (t.name === 'hora') {
                state.hora = t.value;
                renderSummary();
            }
            errorEl.textContent = '';
        });

        form.addEventListener('input', function (e) {
            if (e.target.getAttribute('aria-invalid') === 'true') e.target.removeAttribute('aria-invalid');
        });

        modal.querySelectorAll('[data-step]').forEach(function (btn) {
            btn.addEventListener('click', function () {
                state.personas += Number(btn.getAttribute('data-step'));
                state.personas = Math.max(1, Math.min(CONFIG[state.tipo].max, state.personas));
                renderPeople();
                renderSummary();
            });
        });

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            var nombre = form.elements.nombre;
            var tel = form.elements.telefono;
            var email = form.elements.email;
            var msg = '';
            var firstBad = null;

            [nombre, tel, email].forEach(function (f) { f.removeAttribute('aria-invalid'); });

            if (!state.hora) {
                msg = 'Elija una hora disponible.';
                firstBad = modal.querySelector('[data-times] input:not(:disabled)') || modal.querySelector('[data-days] input:checked');
            } else if (nombre.value.trim().length < 2) {
                msg = 'Indique su nombre.';
                firstBad = nombre;
            } else if (tel.value.replace(/[^\d]/g, '').length < 9) {
                msg = 'Indique un teléfono válido (mínimo 9 dígitos).';
                firstBad = tel;
            } else if (email.value.trim() && !email.checkValidity()) {
                msg = 'Revise el formato del email.';
                firstBad = email;
            }

            if (msg) {
                errorEl.textContent = msg;
                if (firstBad) {
                    if (firstBad.tagName === 'INPUT' && firstBad.type !== 'radio') firstBad.setAttribute('aria-invalid', 'true');
                    firstBad.focus();
                }
                return;
            }

            var ref = 'KT-' + Math.random().toString(36).slice(2, 6).toUpperCase();
            var rows = [
                ['Experiencia', CONFIG[state.tipo].label],
                ['Fecha', fmtLong.format(parseIso(state.fecha))],
                ['Hora', state.hora + ' h'],
                ['Personas', String(state.personas)],
                ['A nombre de', nombre.value.trim()],
                ['Localizador', '<span class="ref">' + ref + '</span>']
            ];
            modal.querySelector('[data-done-facts]').innerHTML = rows.map(function (r) {
                var val = r[0] === 'Localizador' ? r[1] : escapeHTML(r[1]);
                return '<div><dt>' + r[0] + '</dt><dd>' + val + '</dd></div>';
            }).join('');
            modal.querySelector('[data-done-title]').textContent =
                'Le esperamos, ' + nombre.value.trim().split(' ')[0] + '.';
            showView('done');
            modal.querySelector('[data-done-title]').focus();
        });

        modal.addEventListener('click', function (e) {
            if (e.target.closest('[data-modal-close]')) closeModal();
        });

        modal.addEventListener('cancel', function (e) {
            e.preventDefault();
            closeModal();
        });
    }

    function resetForm() {
        var form = modal.querySelector('form');
        form.reset();
        form.querySelectorAll('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
        modal.querySelector('[data-error]').textContent = '';
        state = { tipo: 'mesa', fecha: null, hora: null, personas: 2 };
    }

    function openModal(opts) {
        if (!modal) buildModal();
        clearTimeout(closeTimer);

        if (modal.querySelector('[data-view="done"]').hidden === false || !modal.open) resetForm();
        showView('form');

        state.tipo = opts.tipo === 'omakase' ? 'omakase' : 'mesa';
        if (opts.hora && CONFIG[state.tipo].times.indexOf(opts.hora) !== -1) state.hora = opts.hora;
        modal.querySelector('input[name="tipo"][value="' + state.tipo + '"]').checked = true;
        modal.querySelector('#reserva-title').textContent = state.tipo === 'omakase' ? 'Reservar barra' : 'Reservar mesa';

        renderDays();
        renderAll();

        // Si la hora preseleccionada no está libre ese día, avanzar al primer día con hueco
        if (opts.hora && !state.hora) {
            var dayInputs = modal.querySelectorAll('[data-days] input');
            for (var i = 0; i < dayInputs.length; i++) {
                var f = dayInputs[i].value;
                if (!isPast(f, opts.hora) && !isFull(f, opts.hora, state.tipo)) {
                    state.fecha = f;
                    state.hora = opts.hora;
                    dayInputs[i].checked = true;
                    break;
                }
            }
            renderAll();
        }

        if (!modal.open) {
            if (typeof modal.showModal === 'function') modal.showModal();
            else modal.setAttribute('open', '');
        }
        root.classList.add('modal-open');
        // Forzar el estado inicial antes de animar
        void modal.offsetWidth;
        modal.classList.add('is-open');

        var checkedDay = modal.querySelector('[data-days] input:checked');
        if (checkedDay) {
            var chip = checkedDay.closest('.chip');
            var strip = chip.parentElement;
            strip.scrollLeft = chip.offsetLeft - strip.offsetLeft - 8;
        }
        var focusTarget = modal.querySelector('#reserva-title');
        if (focusTarget) focusTarget.focus({ preventScroll: true });
    }

    function closeModal() {
        if (!modal || !modal.open) return;
        modal.classList.remove('is-open');
        var finish = function () {
            if (typeof modal.close === 'function') modal.close();
            else modal.removeAttribute('open');
            root.classList.remove('modal-open');
            if (lastTrigger && document.contains(lastTrigger)) lastTrigger.focus({ preventScroll: true });
        };
        closeTimer = setTimeout(finish, reduceMotion.matches ? 0 : 450);
    }

    document.addEventListener('click', function (e) {
        var trigger = e.target.closest('[data-reserva]');
        if (!trigger) return;
        e.preventDefault();
        lastTrigger = trigger;
        openModal({
            tipo: trigger.getAttribute('data-reserva'),
            hora: trigger.getAttribute('data-hora')
        });
    });

    // Permite abrir el modal con un enlace directo: cualquier-pagina.html#reservar
    if (location.hash === '#reservar') {
        openModal({ tipo: 'mesa' });
    }

    /* =========================================================
       FILTROS DE LA CARTA
       ========================================================= */
    var filterWrap = document.querySelector('[data-filters]');
    if (filterWrap) {
        var buttons = filterWrap.querySelectorAll('[data-filter]');
        var cats = document.querySelectorAll('[data-category]');
        var status = document.querySelector('[data-filter-status]');
        var menuTop = document.getElementById('menu');

        // Contador de platos por categoría
        var total = 0;
        var counts = {};
        cats.forEach(function (c) {
            var n = c.querySelectorAll('.menu-row').length;
            counts[c.getAttribute('data-category')] = n;
            total += n;
        });
        buttons.forEach(function (b) {
            var f = b.getAttribute('data-filter');
            var n = f === 'todo' ? total : counts[f];
            if (n) b.insertAdjacentHTML('beforeend', '<span class="count">' + n + '</span>');
        });

        var applyFilter = function (filter, scroll) {
            if (filter !== 'todo' && !counts[filter]) filter = 'todo';
            buttons.forEach(function (b) {
                b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === filter));
            });
            cats.forEach(function (c) {
                var show = filter === 'todo' || c.getAttribute('data-category') === filter;
                var wasHidden = c.hidden;
                c.hidden = !show;
                c.classList.remove('is-entering');
                if (show && (wasHidden || scroll)) {
                    void c.offsetWidth;
                    c.classList.add('is-entering');
                }
            });
            if (status) {
                var n = filter === 'todo' ? total : counts[filter];
                status.textContent = n + (n === 1 ? ' elaboración' : ' elaboraciones');
            }
            if (scroll && menuTop) {
                var y = menuTop.getBoundingClientRect().top + window.scrollY - 140;
                if (window.scrollY > y) {
                    window.scrollTo({ top: y, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
                }
            }
        };

        buttons.forEach(function (b) {
            b.addEventListener('click', function () {
                var f = b.getAttribute('data-filter');
                applyFilter(f, true);
                history.replaceState(null, '', f === 'todo' ? location.pathname : '#' + f);
                b.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: reduceMotion.matches ? 'auto' : 'smooth' });
            });
        });

        var initial = location.hash.replace('#', '');
        applyFilter(initial && counts[initial] ? initial : 'todo', false);
    }
})();
