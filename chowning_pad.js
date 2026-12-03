// chowning_pad.js
// display e controllo XY del Chowning Spatializer (v8ui).
// disegna lo spazio d'ascolto del paper: confine D = 1, CH2/CH1 davanti a -45/+45 gradi,
// raggio logaritmico fino a D = 100. la traccia e' campionata a passo costante come il CRT
// del paper: punti piu' radi = sorgente piu' veloce.
// messaggi: azimuth, distance, width, radius, motion, direction, rate, sync_beats, unit_l, reverb, air (parametri);
// px, py, pitch (dal gen~). ad audio fermo l'orbita gira in anteprima (vedi PREVIEW_BPM)
// uscita: azimuth <gradi> e distance <L> trascinando, radius <L> trascinando con shift,
// doppio click = sorgente davanti a 2 L (la partenza della Fig. 1)
// nel device L si chiama Room Size e le distanze si leggono come multipli (x) della stanza

mgraphics.init();
mgraphics.relative_coords = 0;
mgraphics.autofill = 0;

inlets = 1;
outlets = 1;

// ---------------------------------------------------------------------------
// STATO
// ---------------------------------------------------------------------------

// scala radiale: D < 1 lineare dentro R_IN, poi logaritmica fino a DMAX sul bordo
const DMAX = 100;
const R_IN = 0.18;
const RINGS = [2, 5, 10, 20, 50];

// ultimi valori dei parametri
const p = {
	azimuth: 0, distance: 2, width: 0, radius: 2, motion: 0, direction: 0, rate: 0.5, sync_beats: 4,
	unit_l: 6.1, reverb: 50, air: 0
};

// orbita: la freccia viaggia ARROW_LEAD radianti davanti alla sorgente; sotto ARROW_MIN_PX di raggio
// sullo schermo la freccia gira su un cerchietto guida di quel raggio
const ARROW_LEAD = 0.6;
const ARROW_MIN_PX = 10;

// anteprima dell'orbita ad audio fermo (in Max): fase integrata come nel gen~, a tempo con PREVIEW_BPM
const PREVIEW_BPM = 120;
let simPhase = 0;
let simLast = 0;
const animTask = new Task(function () { mgraphics.redraw(); });

// macchie del riverbero: quante sono e quanto lentamente derivano (rad/s)
const BLOBS = 10;
const DRIFT = 0.2;

// velo dell'aria: anelli in cui si divide la scala radiale, opacita' massima del velo,
// taglio da cui l'assorbimento comincia a vedersi e taglio del velo pieno
const VEIL_STEPS = 32;
const VEIL_MAX = 0.3;
const FC_CLEAR = 16000;
const FC_DULL = 1500;

// posizione attuale (in unita' di L) e rapporto di pitch dal gen~
const cur = { x: 0, y: 2, pitch: 1 };

// istante dell'ultima posizione arrivata dal gen~: oltre STALE_MS l'audio e' fermo
// (snapshot~ non emette a DSP spento) e il display torna alla posizione dei parametri
const STALE_MS = 250;
let lastGen = 0;

// traccia a passo costante (un punto per ogni snapshot del gen~)
const TRACE_N = 40;
const trace = [];

// trascinamento: 0 = posizione / centro dell'orbita, 1 = raggio (shift)
let dragMode = 0;

// colori sul tema scuro di Live
const C = {
	bg: [0.12, 0.12, 0.12, 1],
	ring: [0.22, 0.22, 0.22, 1],
	border: [0.38, 0.38, 0.38, 1],
	label: [0.42, 0.42, 0.42, 1],
	text: [0.78, 0.78, 0.78, 1],
	spk: [0.72, 0.72, 0.72, 1],
	spkRear: [0.3, 0.3, 0.3, 1],
	accent: [1.0, 0.62, 0.15, 1],
	virt: [0.36, 0.78, 0.88, 1],
	orbit: [1.0, 0.62, 0.15, 0.3],
	orbitArrow: [1.0, 0.62, 0.15, 0.75],
	rev: [0.16, 0.42, 1.0],
	veil: [0.62, 0.58, 0.52],
	accentDull: [0.55, 0.4, 0.24, 1]
};

// ---------------------------------------------------------------------------
// GEOMETRIA
// ---------------------------------------------------------------------------

function geom() {
	const w = mgraphics.size[0];
	const h = mgraphics.size[1];
	// margine di 10 px: negli angoli restano liberi i valori (distanza, aria, azimut, Doppler)
	return { w: w, h: h, cx: w * 0.5, cy: h * 0.5, R: Math.min(w, h) * 0.5 - 10 };
}

// --- DISTANZA -> FRAZIONE DEL RAGGIO ---
function dToF(d) {
	if (d < 1) {
		return R_IN * Math.max(d, 0);
	}
	return R_IN + (1 - R_IN) * Math.log(Math.min(d, DMAX)) / Math.log(DMAX);
}

// --- FRAZIONE DEL RAGGIO -> DISTANZA (minimo 1, come il parametro) ---
function fToD(f) {
	if (f <= R_IN) {
		return 1;
	}
	return Math.min(DMAX, Math.exp((f - R_IN) / (1 - R_IN) * Math.log(DMAX)));
}

// --- CARTESIANE IN L (x destra, y davanti) -> SCHERMO ---
function toScreen(g, x, y) {
	const d = Math.hypot(x, y);
	if (d < 1e-9) {
		return [g.cx, g.cy];
	}
	const r = dToF(d) * g.R;
	return [g.cx + r * x / d, g.cy - r * y / d];
}

// --- POLARI (gradi, L) -> CARTESIANE ---
function polar(azDeg, d) {
	const a = azDeg * Math.PI / 180;
	return [d * Math.sin(a), d * Math.cos(a)];
}

// --- SCHERMO -> AZIMUT E DISTANZA ---
function fromScreen(g, sx, sy) {
	const dx = sx - g.cx;
	const dy = g.cy - sy;
	const az = Math.atan2(dx, dy) * 180 / Math.PI;
	return [az, fToD(Math.hypot(dx, dy) / g.R)];
}

// ---------------------------------------------------------------------------
// DISEGNO
// ---------------------------------------------------------------------------

function color(c) {
	mgraphics.set_source_rgba(c[0], c[1], c[2], c[3]);
}

function dot(x, y, r) {
	mgraphics.ellipse(x - r, y - r, r * 2, r * 2);
}

// --- METRI IN FORMA CORTA: 6.1 m, 12 m, 610 m, 2.0 km ---
function meters(m) {
	if (m < 10) {
		return m.toFixed(1) + " m";
	}
	if (m < 1000) {
		return m.toFixed(0) + " m";
	}
	return (m / 1000).toFixed(1) + " km";
}

// --- RIVERBERO: MACCHIE BLU SFOCATE ---
// grandezza e opacita' crescono con Reverb; la posizione segue la divisione del paper:
// quota globale (1/D) in una corona attorno all'ascoltatore, quota locale (1 - 1/D)
// in una nube attorno alla sorgente. vicino (D = 1) tutto globale, lontano quasi tutto locale
function reverbBlobs(g, x, y) {
	const r = p.reverb * 0.01;
	if (r < 0.005) {
		return;
	}
	// curva a radice: i livelli medi si vedono gia' bene, il massimo (100%) resta quello tarato
	const rv = Math.sqrt(r);
	const loc = 1 - 1 / Math.max(Math.hypot(x, y), 1);
	const src = toScreen(g, x, y);
	const t = Date.now() * 0.001 * DRIFT;
	for (let i = 0; i < BLOBS; i++) {
		// angolo di partenza a passo regolare, poi una deriva lenta diversa per ogni macchia
		const a = i / BLOBS * Math.PI * 2 + 0.4 * Math.sin(t * 1.1 + i * 1.3);

		// globale: corona larga attorno all'ascoltatore, fra circa 0.35 e 0.8 del raggio
		const rg = g.R * (0.58 + 0.22 * Math.sin(t * 0.8 + i * 2.1));
		const gx = g.cx + rg * Math.sin(a);
		const gy = g.cy - rg * Math.cos(a);

		// locale: nube attorno alla sorgente, piu' larga con piu' riverbero
		const rl = 10 + 22 * rv + 6 * Math.sin(t * 1.3 + i * 0.9);
		const lx = src[0] + rl * Math.sin(a);
		const ly = src[1] - rl * Math.cos(a);

		// miscela fra le due posizioni
		const bx = gx + (lx - gx) * loc;
		const by = gy + (ly - gy) * loc;

		// macchie grandi ma tenui: anche sovrapposte (Reverb 100%) lasciano leggere anelli e valori
		const rad = (14 + 34 * rv) * (0.75 + 0.25 * Math.sin(i * 2.7));
		const al = 0.05 + 0.17 * rv;

		// il radiale di mgraphics vuole i due raggi a 0 e il raggio vero come distanza fra i
		// due centri (la forma standard x, y, 0, x, y, r non disegna nulla: vedi CanvasExtension.js);
		// la tappa a meta' rende il bordo morbido come una gaussiana
		const pat = mgraphics.pattern_create_radial(bx, by, 0, bx, by + rad, 0);
		pat.add_color_stop_rgba(0, C.rev[0], C.rev[1], C.rev[2], al);
		pat.add_color_stop_rgba(0.5, C.rev[0], C.rev[1], C.rev[2], al * 0.45);
		pat.add_color_stop_rgba(1, C.rev[0], C.rev[1], C.rev[2], 0);
		mgraphics.set_source(pat);
		mgraphics.rectangle(bx - rad, by - rad, rad * 2, rad * 2);
		mgraphics.fill();
	}

}

// --- ARIA: TAGLIO DEL PASSA-BASSO ALLA DISTANZA D (in unita' di L), come nel gen~ ---
// fc = 55.4 kHz / sqrt(metri * Air%); dentro lo spazio d'ascolto il motore usa D = 1
function airCutoff(d) {
	const m = Math.max(d, 1) * p.unit_l * p.air * 0.01;
	return 55400 / Math.sqrt(Math.max(m, 1e-9));
}

// --- QUANTO E' OVATTATO: 0 sopra FC_CLEAR, 1 sotto FC_DULL, in mezzo in scala logaritmica ---
function dullness(fc) {
	const v = Math.log(FC_CLEAR / fc) / Math.log(FC_CLEAR / FC_DULL);
	return Math.min(Math.max(v, 0), 1);
}

// --- ARIA: VELO CHE SI INFITTISCE CON LA DISTANZA ---
// un solo gradiente radiale centrato sull'ascoltatore, con una tappa ogni 1/VEIL_STEPS del
// raggio: ogni tappa e' opaca quanto e' ovattata una sorgente a quella distanza (scala del
// display), quindi il velo comincia dove il taglio scende sotto FC_CLEAR e segue Room Size
function airVeil(g) {
	if (p.air < 0.5) {
		return;
	}
	const pat = mgraphics.pattern_create_radial(g.cx, g.cy, 0, g.cx, g.cy + g.R, 0);
	for (let k = 0; k <= VEIL_STEPS; k++) {
		const f = k / VEIL_STEPS;
		const a = (f < R_IN) ? 0 : VEIL_MAX * dullness(airCutoff(fToD(f)));
		pat.add_color_stop_rgba(f, C.veil[0], C.veil[1], C.veil[2], a);
	}
	mgraphics.set_source(pat);
	mgraphics.ellipse(g.cx - g.R, g.cy - g.R, g.R * 2, g.R * 2);
	mgraphics.fill();
}

// --- MASCHERA: fuori dal cerchio esterno torna il fondo, gli angoli coi valori restano puliti ---
// un anello spesso col colore di fondo, dal bordo del cerchio fino oltre gli angoli
function maskOutside(g) {
	const mw = Math.hypot(g.w, g.h) * 0.5 - g.R + 2;
	color(C.bg);
	mgraphics.set_line_width(mw);
	mgraphics.arc(g.cx, g.cy, g.R + mw * 0.5, 0, Math.PI * 2);
	mgraphics.stroke();
	mgraphics.set_line_width(1);
}

// --- ETICHETTA CON OMBRA: leggibile anche sopra le macchie del riverbero ---
function labelShadow(str, x, y, c) {
	const a = Math.min(p.reverb * 0.01, 1) * 0.8;
	if (a > 0.01) {
		mgraphics.set_source_rgba(0, 0, 0, a);
		mgraphics.move_to(x + 0.8, y + 0.8);
		mgraphics.show_text(str);
	}
	label(str, x, y, c);
}

// --- TAGLIO IN FORMA CORTA: 20+ kHz, 16 kHz, 7.1 kHz, 850 Hz ---
function hertz(f) {
	if (f >= 20000) {
		return "20+ kHz";
	}
	if (f >= 10000) {
		return (f / 1000).toFixed(0) + " kHz";
	}
	if (f >= 1000) {
		return (f / 1000).toFixed(1) + " kHz";
	}
	return f.toFixed(0) + " Hz";
}

function label(str, x, y, c) {
	color(c);
	mgraphics.move_to(x, y);
	mgraphics.show_text(str);
}

function paint() {
	const g = geom();

	// --- SFONDO ---
	color(C.bg);
	mgraphics.rectangle(0, 0, g.w, g.h);
	mgraphics.fill();

	// --- SORGENTE: dal gen~ se l'audio gira, altrimenti dai parametri ---
	// angolo dell'orbita come nel gen~: 0 = davanti al centro, positivo = orario
	const c = polar(p.azimuth, p.distance);
	const live = (Date.now() - lastGen) < STALE_MS;
	const orbiting = p.motion > 0 && p.radius > 0;
	const k = (p.direction > 0.5) ? -1 : 1;
	let ang = 0;

	// a audio fermo l'orbita gira in anteprima: libera a Rate Hz, a tempo un giro ogni
	// sync_beats beat a PREVIEW_BPM (con l'audio acceso comanda il gen~, transport compreso)
	if (orbiting && !live) {
		const now = Date.now();
		const dt = simLast ? Math.min((now - simLast) * 0.001, 0.1) : 0;
		simLast = now;
		const hz = (p.motion > 1.5) ? PREVIEW_BPM / 60 / p.sync_beats : p.rate;
		simPhase = (simPhase + hz * dt) % 1;
		ang = Math.PI * 2 * simPhase * k;
	}
	else {
		simLast = 0;
	}
	setPreview(orbiting && !live);

	const rNow = orbiting ? p.radius : 0;
	const xNow = live ? cur.x : c[0] + rNow * Math.sin(ang);
	const yNow = live ? cur.y : c[1] + rNow * Math.cos(ang);
	const pitchNow = live ? cur.pitch : 1;
	if (orbiting && live) {
		ang = Math.atan2(cur.x - c[0], cur.y - c[1]);
	}

	// --- RIVERBERO E ARIA: macchie blu e velo sotto gli anelli, poi angoli puliti ---
	// il velo copre anche le macchie lontane: nel motore l'aria filtra anche la mandata
	reverbBlobs(g, xNow, yNow);
	airVeil(g);
	maskOutside(g);

	// --- ANELLI DI DISTANZA (2, 5, 10, 20, 50 L) E BORDO (100 L) ---
	mgraphics.set_line_width(1);
	mgraphics.select_font_face("Ableton Sans Medium");
	mgraphics.set_font_size(8);
	RINGS.forEach(function (d) {
		const r = dToF(d) * g.R;
		color(C.ring);
		mgraphics.arc(g.cx, g.cy, r, 0, Math.PI * 2);
		mgraphics.stroke();
		labelShadow(String(d), g.cx + r * 0.7071 + 1, g.cy + r * 0.7071 + 7, C.label);
	});
	color(C.border);
	mgraphics.arc(g.cx, g.cy, g.R, 0, Math.PI * 2);
	mgraphics.stroke();

	// --- QUADRANTE FRONTALE: le due direzioni degli altoparlanti ---
	color(C.ring);
	[-45, 45].forEach(function (a) {
		const e = polar(a, DMAX);
		const s = toScreen(g, e[0], e[1]);
		mgraphics.move_to(g.cx, g.cy);
		mgraphics.line_to(s[0], s[1]);
		mgraphics.stroke();
	});

	// --- CONFINE D = 1 E ALTOPARLANTI (CH2, CH1 davanti; il retro e' ripiegato) ---
	const rIn = R_IN * g.R;
	color(C.border);
	mgraphics.arc(g.cx, g.cy, rIn, 0, Math.PI * 2);
	mgraphics.stroke();
	[[-45, C.spk], [45, C.spk], [-135, C.spkRear], [135, C.spkRear]].forEach(function (s) {
		const q = polar(s[0], 1);
		const sp = toScreen(g, q[0], q[1]);
		color(s[1]);
		mgraphics.rectangle(sp[0] - 2.5, sp[1] - 2.5, 5, 5);
		mgraphics.fill();
	});

	// --- ASCOLTATORE ---
	color(C.text);
	dot(g.cx, g.cy, 2);
	mgraphics.fill();

	// --- ORBITA PREVISTA ---
	if (orbiting) {
		color(C.orbit);
		for (let i = 0; i <= 96; i++) {
			const a = i / 96 * Math.PI * 2;
			const s = toScreen(g, c[0] + p.radius * Math.sin(a), c[1] + p.radius * Math.cos(a));
			if (i === 0) {
				mgraphics.move_to(s[0], s[1]);
			}
			else {
				mgraphics.line_to(s[0], s[1]);
			}
		}
		mgraphics.stroke();

		// --- VERSO E VELOCITA': freccia che viaggia lungo l'orbita davanti alla sorgente ---
		// orbita troppo piccola sullo schermo: la freccia gira su un cerchietto guida attorno al centro
		const sc0 = toScreen(g, c[0], c[1]);
		const sFront = toScreen(g, c[0], c[1] + p.radius);
		const small = Math.hypot(sFront[0] - sc0[0], sFront[1] - sc0[1]) < ARROW_MIN_PX;
		const orbitPt = function (a) {
			if (small) {
				return [sc0[0] + ARROW_MIN_PX * Math.sin(a), sc0[1] - ARROW_MIN_PX * Math.cos(a)];
			}
			return toScreen(g, c[0] + p.radius * Math.sin(a), c[1] + p.radius * Math.cos(a));
		};
		if (small) {
			color(C.orbit);
			mgraphics.arc(sc0[0], sc0[1], ARROW_MIN_PX, 0, Math.PI * 2);
			mgraphics.stroke();
		}

		// tangente misurata sullo schermo, cosi' segue la scala logaritmica
		const aA = ang + k * ARROW_LEAD;
		const da = 0.08;
		const sa = orbitPt(aA - k * da);
		const sb = orbitPt(aA + k * da);
		const s0 = orbitPt(aA);
		const tl = Math.hypot(sb[0] - sa[0], sb[1] - sa[1]);
		if (tl > 1e-6) {
			const tx = (sb[0] - sa[0]) / tl;
			const ty = (sb[1] - sa[1]) / tl;
			color(C.orbitArrow);
			mgraphics.move_to(s0[0] + tx * 4, s0[1] + ty * 4);
			mgraphics.line_to(s0[0] - tx * 2 - ty * 3, s0[1] - ty * 2 + tx * 3);
			mgraphics.line_to(s0[0] - tx * 2 + ty * 3, s0[1] - ty * 2 - tx * 3);
			mgraphics.close_path();
			mgraphics.fill();
		}
	}

	// --- TRACCIA A PASSO COSTANTE (solo con l'audio acceso) ---
	for (let i = 0; i < (live ? trace.length : 0); i++) {
		const t = trace[i];
		const s = toScreen(g, t[0], t[1]);
		const a = (i + 1) / trace.length;
		mgraphics.set_source_rgba(C.accent[0], C.accent[1], C.accent[2], 0.08 + 0.4 * a);
		dot(s[0], s[1], 1.3);
		mgraphics.fill();
	}

	// --- POSIZIONE MANUALE / CENTRO DELL'ORBITA ---
	const sc = toScreen(g, c[0], c[1]);
	color(C.text);
	dot(sc[0], sc[1], 3.5);
	mgraphics.stroke();

	// --- SORGENTI VIRTUALI L/R (width) E SORGENTE ---
	const dNow = Math.hypot(xNow, yNow);
	const azNow = Math.atan2(xNow, yNow) * 180 / Math.PI;
	if (p.width > 0.5) {
		[-0.5, 0.5].forEach(function (k) {
			const v = polar(azNow + k * p.width, dNow);
			const s = toScreen(g, v[0], v[1]);
			color(C.virt);
			dot(s[0], s[1], 2.5);
			mgraphics.fill();
		});
	}
	// la sorgente perde luce quanto e' ovattata dall'aria (arancio -> ambra spento)
	const dEff = Math.max(dNow, 1);
	const fcNow = airCutoff(dEff);
	const du = (p.air < 0.5) ? 0 : dullness(fcNow);
	const sn = toScreen(g, xNow, yNow);
	mgraphics.set_source_rgba(
		C.accent[0] + (C.accentDull[0] - C.accent[0]) * du,
		C.accent[1] + (C.accentDull[1] - C.accent[1]) * du,
		C.accent[2] + (C.accentDull[2] - C.accent[2]) * du,
		1);
	dot(sn[0], sn[1], 4);
	mgraphics.fill();

	// --- TESTO: distanza in metri (Distance x Room Size) e taglio dell'aria in alto, azimut e Doppler in basso ---
	// ogni valore sta su due righe corte nel suo angolo, fuori dal cerchio esterno
	const st = 12 * Math.log(Math.max(pitchNow, 1e-6)) / Math.LN2;
	mgraphics.set_font_size(8);
	label("Distance", 4, 9, C.label);
	mgraphics.set_font_size(9);
	label(meters(dEff * p.unit_l), 4, 19, C.text);
	if (p.air >= 0.5) {
		const fs = hertz(fcNow);
		mgraphics.set_font_size(8);
		label("Air", g.w - mgraphics.text_measure("Air")[0] - 4, 9, C.label);
		mgraphics.set_font_size(9);
		label(fs, g.w - mgraphics.text_measure(fs)[0] - 4, 19, du > 0 ? C.accentDull : C.text);
	}
	label((azNow >= 0 ? "+" : "") + azNow.toFixed(0) + "°", 4, g.h - 5, C.text);
	const ds = (st >= 0 ? "+" : "") + st.toFixed(2) + " st";
	label(ds, g.w - mgraphics.text_measure(ds)[0] - 4, g.h - 5, Math.abs(st) > 0.005 ? C.accent : C.text);
}

// ---------------------------------------------------------------------------
// MESSAGGI
// ---------------------------------------------------------------------------

function azimuth(v) { p.azimuth = v; mgraphics.redraw(); }
function distance(v) { p.distance = v; mgraphics.redraw(); }
function width(v) { p.width = v; mgraphics.redraw(); }
function radius(v) { p.radius = v; mgraphics.redraw(); }
function motion(v) { p.motion = v; mgraphics.redraw(); }
function rate(v) { p.rate = v; }
function sync_beats(v) { p.sync_beats = Math.max(v, 0.0625); }

// --- TIMER DELL'ANTEPRIMA: ridisegna a 30 fps solo ad audio fermo con l'orbita accesa ---
// si guarda lo stato vero del Task (running), non un flag: se il Task si ferma da solo
// riparte al primo ridisegno invece di restare bloccato
function setPreview(on) {
	if (on && !animTask.running) {
		animTask.interval = 33;
		animTask.repeat();
	}
	else if (!on && animTask.running) {
		animTask.cancel();
	}
}
function direction(v) { p.direction = v; mgraphics.redraw(); }
function reverb(v) { p.reverb = v; mgraphics.redraw(); }
function air(v) { p.air = v; mgraphics.redraw(); }
function unit_l(v) { p.unit_l = v; mgraphics.redraw(); }

function px(v) { cur.x = v; }
function pitch(v) { cur.pitch = v; }

// ridisegno quando le posizioni smettono di arrivare (audio spento)
const staleTask = new Task(function () { mgraphics.redraw(); });

// la y arriva per ultima nello stesso giro di snapshot: aggiunge il punto e ridisegna
function py(v) {
	lastGen = Date.now();
	staleTask.cancel();
	staleTask.schedule(STALE_MS + 20);
	cur.y = v;
	trace.push([cur.x, cur.y]);
	if (trace.length > TRACE_N) {
		trace.shift();
	}
	mgraphics.redraw();
}

function bang() { mgraphics.redraw(); }

// ---------------------------------------------------------------------------
// MOUSE
// ---------------------------------------------------------------------------

// --- DAL PUNTO DEL MOUSE AI PARAMETRI ---
function setFromMouse(x, y) {
	const g = geom();
	const pol = fromScreen(g, x, y);
	if (dragMode === 1) {
		const m = polar(pol[0], pol[1]);
		const c = polar(p.azimuth, p.distance);
		outlet(0, "radius", Math.min(50, Math.hypot(m[0] - c[0], m[1] - c[1])));
	}
	else {
		outlet(0, "azimuth", pol[0]);
		outlet(0, "distance", pol[1]);
	}
}

function onclick(x, y, but, cmd, shift) {
	dragMode = shift ? 1 : 0;
	setFromMouse(x, y);
}

function ondrag(x, y, but) {
	if (but) {
		setFromMouse(x, y);
	}
}

function ondblclick() {
	outlet(0, "azimuth", 0);
	outlet(0, "distance", 2);
}
