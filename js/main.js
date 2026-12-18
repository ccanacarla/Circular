const $ = id => document.getElementById(id);
async function init() {
  const raw = await loadData(), N = raw.N;
  $('loading').textContent = 'Calculando a curva de Hilbert, a ordem angular e os diâmetros…';
  await new Promise(r => setTimeout(r, 20));
  const D = sampleFrames(raw, 1, 'original'), { T, x: X, y: Y, speed: V, cx: CX, cy: CY } = D;
  const motion = motionOrder(raw), deciles = speedDeciles(V), A = deformableData(D, deciles), lut = bivariateLUT();
  const motionInv = new Uint8Array(N * T);
  for (let t = 0; t < T; t++)for (let r = 0; r < N; r++)motionInv[t * N + motion[t * N + r]] = r;
  let frame = 0, wrap = 0, selected = -1, queued = false, dirty = true, variable = true, contrast = true, hover = null, tankTransform = null, sceneMode = 'proposal', cameraMode = 'global', expanded = false;
  const step = 1, mode = 'original', motionBitmap = document.createElement('canvas'), proposalBitmap = document.createElement('canvas');
  function put(c, rgba) { const ctx = c.getContext('2d'), image = ctx.createImageData(c.width, c.height); image.data.set(rgba); ctx.putImageData(image, 0, 0) }
  motionBitmap.width = T; motionBitmap.height = N; proposalBitmap.width = T; proposalBitmap.height = RUG_HEIGHT;
  put(motionBitmap, rugPixels(D, motion, deciles));
  $('frame').max = T - 1;
  for (const e of document.querySelectorAll('.tickmarks')) e.innerHTML = [0, 1, 2, 3, 4].map(i => '<span>' + ((D.sourceFrames[T - 1] / raw.fps) * i / 4).toFixed(0) + ' s</span>').join('');
  const motionCSS = v => 'rgb(' + ORIGINAL_PALETTE[speedBin(v, deciles)].join(',') + ')';
  const bicolor = (p, level = null) => { const l = level === null ? (contrast ? A.contrast[p] : A.level[p]) : level, k = (A.direction[p] * 256 + l) * 3; return 'rgb(' + lut[k] + ',' + lut[k + 1] + ',' + lut[k + 2] + ')' };
  function groupCSS(g, l) { let k = (g * 256 + l) * 3; return 'rgb(' + lut[k] + ',' + lut[k + 1] + ',' + lut[k + 2] + ')' }
  $('ramp').style.background = 'linear-gradient(to right,' + ORIGINAL_PALETTE.map((c, i) => 'rgb(' + c.join(',') + ') ' + i * 10 + '%,rgb(' + c.join(',') + ') ' + (i + 1) * 10 + '%').join(',') + ')';
  function drawLegend() {
    const e = $('directionLegend'); e.innerHTML = '';
    for (let g = 0; g < (A.direction.includes(4) ? 5 : 4); g++) {
      const key = document.createElement('div'); key.className = 'direction-key';
      const name = document.createElement('span'); name.textContent = DIRECTION_NAMES[g]; const ramp = document.createElement('div'); ramp.className = 'ramp'; ramp.style.background = 'linear-gradient(to right,' + Array.from({ length: 11 }, (_, i) => groupCSS(g, Math.round(i * 25.5))).join(',') + ')'; key.append(name, ramp); e.append(key)
    }
    const cap = document.createElement('div'); cap.className = 'legend-caption'; cap.innerHTML = '<span>Velocidade baixa (escura)</span><span>Velocidade alta (clara)</span>'; e.append(cap)
  }
  drawLegend();
  $('wrap').max = N - 1;
  function ctxFor(c) { const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return null; const d = Math.min(window.devicePixelRatio || 1, 2); if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d) } const ctx = c.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, w, h); return { ctx, w, h } }
  const geometry = c => ({ left: 35, w: Math.max(1, c.clientWidth - 39), h: c.clientHeight });
  const temporalX = (g, t) => g.left + (t + .5) * g.w / T;
  function displayedCol(t, g) { const q = columnGeometry(A, t, variable); return { top: q.top * g.h / RUG_HEIGHT, height: q.height * g.h / RUG_HEIGHT } }
  function selectOutline(ctx, x, y) { ctx.strokeStyle = '#172033'; ctx.lineWidth = 3.1; ctx.strokeRect(x - 4, y - 3, 8, 6); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.15; ctx.strokeRect(x - 4, y - 3, 8, 6) }
  function drawRug(isProposal) {
    const c = $(isProposal ? 'proposal' : 'motion'), cc = ctxFor(c); if (!cc) return;
    const { ctx } = cc, g = geometry(c), { left, w, h } = g, bmp = isProposal ? proposalBitmap : motionBitmap;
    ctx.imageSmoothingEnabled = false; ctx.drawImage(bmp, left, 0, w, h);
    ctx.fillStyle = '#64748b'; ctx.font = '10px system-ui'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    if (isProposal) { ctx.save(); ctx.translate(13, h / 2); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'center'; ctx.fillText('Ordem circular', 0, 0); ctx.restore() }
    else { for (const [y, s] of [[7, '1'], [h / 2, String(Math.round(N / 2))], [h - 7, String(N)]]) ctx.fillText(s, left - 5, y); ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = .6; ctx.strokeRect(left, 0, w, h) }
    const column = isProposal ? displayedCol(frame, g) : { top: 0, height: h }, xx = temporalX(g, frame);
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(xx, column.top); ctx.lineTo(xx, column.top + column.height); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke();
    if (selected >= 0) { const rank = isProposal ? displayedRank(A, D, frame, selected, wrap) : motionInv[frame * N + selected], y = column.top + (rank + .5) * column.height / N; selectOutline(ctx, xx, y) }
    if (!isProposal) { const p = hover && !hover.proposal ? hover : null, id = p ? p.id : selected, t = p ? p.t : frame; $('motionInfo').textContent = id >= 0 ? 'Peixe ' + D.ids[id] + ' · v ' + V[t * N + id].toFixed(2) : 'Ordem espacial' }
  }
  // Constant scene domain includes the diameter circle for every frame.
  let xmin = D.bounds[0], xmax = D.bounds[1], ymin = D.bounds[2], ymax = D.bounds[3];
  for (let t = 0; t < T; t++) { const r = A.diameter[t] / 2; xmin = Math.min(xmin, CX[t] - r); xmax = Math.max(xmax, CX[t] + r); ymin = Math.min(ymin, CY[t] - r); ymax = Math.max(ymax, CY[t] + r) }
  const rad = a => a * Math.PI / 180;
  function drawTank() {
    const cc = ctxFor($('tank')); if (!cc) return; const { ctx, w, h } = cc, pad = 20, proposal = sceneMode === 'proposal', showCircle = proposal && $('circle').checked, showOrder = $('showOrder').checked;
    let tx, ty, scale;
    if (cameraMode === 'centered') {
      // Camera pan only, constant global scale: deformation remains directly comparable.
      scale = Math.max(.001, Math.min(w - 2 * pad, h - 2 * pad) / A.maxDiameter);
      tx = x => w / 2 + (x - CX[frame]) * scale; ty = y => h / 2 + (y - CY[frame]) * scale;
    } else {
      const b = (showCircle || proposal && showOrder) ? [xmin, xmax, ymin, ymax] : raw.bounds;
      const [x0, x1, y0, y1] = b; scale = Math.max(.001, Math.min((w - 2 * pad) / (x1 - x0), (h - 2 * pad) / (y1 - y0)));
      tx = x => (w - (x1 - x0) * scale) / 2 + (x - x0) * scale; ty = y => (h - (y1 - y0) * scale) / 2 + (y - y0) * scale;
      const [bx0, bx1, by0, by1] = D.bounds; ctx.fillStyle = '#f6f8fa'; ctx.fillRect(tx(bx0), ty(by0), (bx1 - bx0) * scale, (by1 - by0) * scale); ctx.strokeStyle = '#d1dae3'; ctx.lineWidth = .8; ctx.strokeRect(tx(bx0), ty(by0), (bx1 - bx0) * scale, (by1 - by0) * scale);
    }
    tankTransform = { tx, ty };
    const f = frame * N, cx = tx(CX[frame]), cy = ty(CY[frame]), r = A.diameter[frame] / 2 * scale, cut = rad(cutAzimuth(A, D, frame, wrap));
    if (proposal && (showCircle || showOrder)) {
      if (showCircle) { ctx.strokeStyle = '#087d83'; ctx.lineWidth = 1.35; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]) }
      if (showOrder) for (let i = 0; i < N; i++) { const a = rad(A.azimuth[f + i]), ux = Math.sin(a), uy = -Math.cos(a); ctx.strokeStyle = bicolor(f + i); ctx.lineWidth = i === selected ? 3 : 1.5; ctx.beginPath(); ctx.moveTo(cx + (r - 3) * ux, cy + (r - 3) * uy); ctx.lineTo(cx + (r + 3) * ux, cy + (r + 3) * uy); ctx.stroke() }
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 1.7; ctx.beginPath(); const inner = showOrder ? 0 : Math.max(0, r - 13); ctx.moveTo(cx + inner * Math.sin(cut), cy - inner * Math.cos(cut)); ctx.lineTo(cx + (r + 5) * Math.sin(cut), cy - (r + 5) * Math.cos(cut)); ctx.stroke();
    }
    if (!proposal && showOrder) {
      ctx.strokeStyle = 'rgba(71,85,105,.32)'; ctx.lineWidth = 1; ctx.beginPath(); for (let rank = 0; rank < N; rank++) { const p = f + motion[f + rank]; if (rank === 0) ctx.moveTo(tx(X[p]), ty(Y[p])); else ctx.lineTo(tx(X[p]), ty(Y[p])) } ctx.stroke();
    }
    if (selected >= 0 && $('trail').checked) { ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let t = Math.max(0, frame - Math.ceil(D.fps)); t <= frame; t++) { const i = t * N + selected; if (t === Math.max(0, frame - Math.ceil(D.fps))) ctx.moveTo(tx(X[i]), ty(Y[i])); else ctx.lineTo(tx(X[i]), ty(Y[i])) } ctx.stroke() }
    const glyph = Math.max(3.5, Math.min(6.5, Math.min(w, h) / 65));
    for (let i = 0; i < N; i++) {
      const p = f + i, x = tx(X[p]), y = ty(Y[p]); ctx.save(); ctx.translate(x, y); ctx.fillStyle = proposal ? bicolor(p) : motionCSS(V[p]); const sz = selected === i ? glyph + 1.8 : glyph;
      if (!proposal) { ctx.beginPath(); ctx.arc(0, 0, Math.max(2.1, sz * .66), 0, 2 * Math.PI); ctx.fill() }
      else if (A.direction[p] === 4) { ctx.rotate(Math.PI / 4); ctx.fillRect(-2.4, -2.4, 4.8, 4.8) }
      else { ctx.rotate(rad(A.heading[p] - 90)); ctx.beginPath(); ctx.moveTo(sz + 1.6, 0); ctx.lineTo(-sz, -sz * .57); ctx.lineTo(-sz * .6, 0); ctx.lineTo(-sz, sz * .57); ctx.closePath(); ctx.fill() }
      ctx.restore(); if (i === selected) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, sz + 3, 0, Math.PI * 2); ctx.stroke(); ctx.strokeStyle = '#111827'; ctx.lineWidth = 1.4; ctx.stroke() }
    }
    if (proposal && (showCircle || showOrder)) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(cx - 5, cy); ctx.lineTo(cx + 5, cy); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 5); ctx.stroke(); ctx.strokeStyle = '#087d83'; ctx.lineWidth = 1.8; ctx.stroke() }
    if (selected >= 0 && proposal && showOrder) { const a = rad(A.azimuth[f + selected]); ctx.strokeStyle = '#172033'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * Math.sin(a), cy - r * Math.cos(a)); ctx.stroke() }
    $('centInfo').textContent = CX[frame].toFixed(1) + ', ' + CY[frame].toFixed(1); $('diamInfo').textContent = A.diameter[frame].toFixed(1); $('meanInfo').textContent = A.meanSpeed[frame].toFixed(2); $('rmsInfo').textContent = A.rms[frame].toFixed(2);
    $('sceneDescription').textContent = proposal ? 'Setas · direção e velocidade' : 'Pontos · velocidade'; $('circleKey').hidden = !showCircle; $('cutKey').hidden = !(proposal && (showCircle || showOrder));
    if (selected >= 0) { const p = f + selected; $('fishInfo').textContent = proposal ? 'Peixe ' + D.ids[selected] + ' · ' + DIRECTION_NAMES[A.direction[p]] + (A.directionStatus[p] === 1 ? ' (mantida)' : A.directionStatus[p] === 2 ? ' (inicial inferida)' : '') + ' · v ' + V[p].toFixed(2) + ' · az. ' + A.azimuth[p].toFixed(1) + '°' : 'Peixe ' + D.ids[selected] + ' · v ' + V[p].toFixed(2) + ' · rank ' + (motionInv[p] + 1); $('fishInfo').title = $('fishInfo').textContent }
    else { $('fishInfo').textContent = 'Nenhum peixe selecionado'; $('fishInfo').title = '' }
  }
  function render() {
    queued = false; if (dirty) { put(proposalBitmap, proposalPixels(D, A, lut, wrap, variable, contrast)); dirty = false }
    $('frame').value = frame; $('status').textContent = 'Frame ' + D.sourceFrames[frame] + ' · ' + (D.sourceFrames[frame] / raw.fps).toFixed(2).replace('.', ',') + ' s'; $('wrap').value = wrap; $('wrapLabel').textContent = 'Deslocamento ' + wrap + ' / ' + N; $('cutInfo').textContent = 'Corte no frame: ' + cutAzimuth(A, D, frame, wrap).toFixed(1) + '°'; drawRug(false); drawRug(true); drawTank()
  }
  function schedule() { if (!queued) { queued = true; requestAnimationFrame(render) } }
  function seek(t) { frame = Math.max(0, Math.min(T - 1, Math.round(t))); schedule() }
  function setWrap(n) { const next = mod(Math.round(n), N); if (next === wrap) return; wrap = next; dirty = true; hover = null; schedule() }
  const clock = playback({ getData: () => D, $, getFrame: () => frame, seek, onStart: () => { hover = null } }), { play, pause, isPlaying } = clock;
  $('play').onclick = play; $('back').onclick = () => { pause(); seek(frame - 1) }; $('next').onclick = () => { pause(); seek(frame + 1) }; $('frame').oninput = e => seek(+e.target.value);
  $('wrap').oninput = e => setWrap(+e.target.value); $('up').onclick = () => setWrap(wrap - 1); $('down').onclick = () => setWrap(wrap + 1); $('reset').onclick = () => setWrap(0);
  $('variable').onchange = e => { variable = e.target.checked; dirty = true; schedule() }; $('scale').onchange = e => { contrast = e.target.value === 'contrast'; dirty = true; schedule() };
  function setSceneMode(next) { sceneMode = next; $('sceneMotion').setAttribute?.('aria-pressed', String(next === 'motion')); $('sceneProposal').setAttribute?.('aria-pressed', String(next === 'proposal')); $('circleControl').hidden = next !== 'proposal'; schedule() }
  $('sceneMotion').onclick = () => setSceneMode('motion'); $('sceneProposal').onclick = () => setSceneMode('proposal');
  $('cameraMode').onchange = e => { cameraMode = e.target.value; schedule() };
  $('expandAnimation').onclick = () => { expanded = !expanded; document.body?.classList.toggle('animation-expanded', expanded); $('expandAnimation').textContent = expanded ? '↙ Comparar rugs' : '⛶ Ampliar'; $('expandAnimation').setAttribute?.('aria-pressed', String(expanded)); schedule() };
  $('showOrder').onchange = schedule; $('circle').onchange = schedule; $('trail').onchange = schedule; $('clear').onclick = () => { selected = -1; hover = null; schedule() };
  function exportPNG(bitmap, name) { const a = document.createElement('a'); a.download = name; a.href = bitmap.toDataURL('image/png'); a.click() }
  $('saveMotion').onclick = () => exportPNG(motionBitmap, 'MotionRug_Hilbert_original.png');
  $('saveProposal').onclick = () => { if (dirty) render(); exportPNG(proposalBitmap, 'DeformableRug_' + (variable ? 'variavel' : 'fixa') + '_' + (contrast ? 'decis' : 'linear') + '_wrap' + wrap + '.png') };
  function cellAt(c, e, isProposal) { const r = c.getBoundingClientRect(), g = geometry(c), x = e.clientX - r.left, y = e.clientY - r.top; if (x < g.left || x >= g.left + g.w || y < 0 || y >= g.h) return null; const t = Math.floor((x - g.left) * T / g.w), q = isProposal ? displayedCol(t, g) : { top: 0, height: g.h }; if (y < q.top || y >= q.top + q.height || q.height <= 0) return { t, id: -1, proposal: isProposal }; const rank = Math.min(N - 1, Math.floor((y - q.top) * N / q.height)); return { t, id: isProposal ? frameOrder(A, D, t, wrap, rank) : motion[t * N + rank], proposal: isProposal } }
  for (const [id, isProposal] of [['motion', false], ['proposal', true]]) {
    const c = $(id); let drag = null, wheelCarry = 0;
    c.addEventListener('pointerdown', e => { if (e.button !== 0) return; const p = cellAt(c, e, isProposal); const g = geometry(c); drag = { y: e.clientY, wrap, moved: false, step: Math.max(1, (p ? displayedCol(p.t, g).height : g.h) / N) }; c.setPointerCapture(e.pointerId) });
    c.addEventListener('pointermove', e => { if (drag) { if (isProposal) { let dy = e.clientY - drag.y; if (Math.abs(dy) > 3) drag.moved = true; if (drag.moved) setWrap(drag.wrap - Math.round(dy / drag.step)) } return } const p = cellAt(c, e, isProposal); hover = p; if (p && !isPlaying() && $('hoverSeek').checked) seek(p.t); else schedule() });
    c.addEventListener('pointerup', e => { if (!drag) return; const moved = drag.moved; drag = null; if (!moved) { const p = cellAt(c, e, isProposal); if (p) { pause(); seek(p.t); if (p.id >= 0) selected = p.id; schedule() } } if (c.hasPointerCapture(e.pointerId)) c.releasePointerCapture(e.pointerId) });
    c.addEventListener('pointercancel', () => { drag = null; hover = null; schedule() }); c.addEventListener('pointerleave', () => { if (!drag) { hover = null; schedule() } });
    if (isProposal) c.addEventListener('wheel', e => { e.preventDefault(); const delta = e.deltaMode === 1 ? e.deltaY * 24 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY; wheelCarry += delta; const step = Math.trunc(wheelCarry / 24); if (step) { wheelCarry -= step * 24; setWrap(wrap + step) } }, { passive: false });
  }
  $('tank').addEventListener('click', e => { if (!tankTransform) return; const r = e.currentTarget.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = 144, iBest = -1; for (let i = 0; i < N; i++) { let p = frame * N + i, d = (x - tankTransform.tx(X[p])) ** 2 + (y - tankTransform.ty(Y[p])) ** 2; if (d < best) { best = d; iBest = i } } if (iBest >= 0) { selected = iBest; schedule() } });
  window.addEventListener('resize', schedule); document.addEventListener('keydown', e => { if (/INPUT|SELECT|BUTTON/.test(e.target.tagName)) return; if (e.code === 'Space') { e.preventDefault(); play() } if (e.key === 'ArrowLeft') { e.preventDefault(); pause(); seek(frame - 1) } if (e.key === 'ArrowRight') { e.preventDefault(); pause(); seek(frame + 1) } if (e.key === 'ArrowUp') { e.preventDefault(); setWrap(wrap - 1) } if (e.key === 'ArrowDown') { e.preventDefault(); setWrap(wrap + 1) } });
  $('loading').hidden = true; render(); if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(schedule); for (const c of [$('tank'), $('motion'), $('proposal')]) ro.observe(c) }
  window.rugDiagnostics = () => ({ frame, sourceFrame: D.sourceFrames[frame], step, mode, sceneMode, cameraMode, expanded, wrap, variable, contrast, selected, diameter: A.diameter[frame], cut: cutAzimuth(A, D, frame, wrap), ordered: Array.from({ length: N }, (_, r) => frameOrder(A, D, frame, wrap, r)), geometry: columnGeometry(A, frame, variable), N, T, undefinedCount: A.direction.filter(x => x === 4).length, retainedCount: A.directionStatus.filter(x => x === 1).length, selectedDirection: selected < 0 ? null : A.heading[frame * N + selected], selectedSpeed: selected < 0 ? null : V[frame * N + selected] });
}
setTimeout(() => init().catch(err => { console.error(err); $('loading').hidden = false; $('loading').classList.add('error'); $('loading').textContent = 'Erro ao iniciar: ' + err.message + ' Consulte o Console (F12).' }), 0);
