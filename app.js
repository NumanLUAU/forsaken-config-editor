'use strict';
//// app.js: the editor itself. the config text is the only thing that is stored (S.src), every edit
//// replaces one value in that text, then the text is read again & the form + previews are redrawn from it.
(function () {
	const L = window.LuauConfig;

	// >> state
	const SAVE_KEY = 'config-editor:src';
	const IMG_KEY = 'config-editor:images';

	const S = {
		src: '',
		P: null,
		E: null,
		tab: 'General',
		ptab: 'info',
		undo: [],
		redo: [],
		lastKey: null,
		lastT: 0,
		open: new Set(),
		card: { hp: 100, chase: false, dead: false, hurt: false },
		shopOwned: false,
		userImgs: {},
		thumbs: {},
		thumbFail: false,
	};

	try { S.userImgs = JSON.parse(localStorage.getItem(IMG_KEY) || '{}'); } catch (e) { S.userImgs = {}; }

	const $ = (sel, root) => (root || document).querySelector(sel);

	function h(tag, attrs, ...kids) {
		const el = document.createElement(tag);
		for (const [k, v] of Object.entries(attrs || {})) {
			if (v === false || v == null) continue;
			if (k === 'class') el.className = v;
			else if (k === 'style') el.style.cssText = v;
			else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
			else if (v === true) el.setAttribute(k, '');
			else el.setAttribute(k, v);
		}
		for (const c of kids.flat()) {
			if (c == null || c === false) continue;
			el.append(c.nodeType ? c : document.createTextNode(String(c)));
		}
		return el;
	}

	function toast(msg) {
		const t = $('#toast');
		t.textContent = msg;
		t.hidden = false;
		clearTimeout(toast.t);
		toast.t = setTimeout(() => { t.hidden = true; }, 1800);
	}

	// >> templates
	const TEMPLATES = {
		survivor: [
			'local survivorConfig = {',
			'',
			'\t--// stuff for the shop',
			'\tDisplayName = "New Survivor";',
			'\tQuote = "Say something memorable.";',
			'\tCredits = "Made By: you";',
			'\tClass = "Survivalist"; --// Sentinel | Support | Survivalist',
			'\tRenderImage = "rbxassetid://0";',
			'\tPrice = 0;',
			'',
			'\tExclusive = false; --// sold in the shop',
			'',
			'\t--// basic stuff',
			'\tHealth = 100;',
			'\tSpeed = 12;',
			'',
			'\t--// abilities',
			'\tAbilityOneCooldown = 30;',
			'\tAbilityOneDuration = 5;',
			'',
			'\t--// sound effects (asset ids)',
			'\tSounds = {',
			'\t\tAbilityOne = "rbxassetid://0";',
			'\t};',
			'',
			'\t--// sound effects that play whenever an ability is used (paste an id in; "" = no sound)',
			'\tAbilityUseSounds = {',
			'\t\t["AbilityOne"] = "";',
			'\t};',
			'',
			'\tAnimations = {',
			'\t\tIdle = "rbxassetid://0";',
			'\t\tWalk = "rbxassetid://0";',
			'\t\tRun = "rbxassetid://0";',
			'\t\tInjuredIdle = "rbxassetid://0"; --// below half health',
			'\t\tInjuredWalk = "rbxassetid://0";',
			'\t\tInjuredRun = "rbxassetid://0";',
			'\t\t["AbilityOne"] = "rbxassetid://0";',
			'\t};',
			'',
			'\t--// facial expressions',
			'\tExpressions = {',
			'\t\tHappy = "rbxassetid://0"; --// emote or when healed',
			'\t\tDefault = "rbxassetid://0"; --// idle',
			'\t\tHurt = "rbxassetid://0"; --// taking damage',
			'\t\tInjured = "rbxassetid://0"; --// health below 50%',
			'\t\tDead = "rbxassetid://0"; --// dead',
			'\t};',
			'',
			'\t--// card (survivors only): the survivor\'s card in the top left tray',
			'\tCard = {',
			'',
			'\t\t--// 1 = the normal framing. above 1 zooms out, below 1 zooms in.',
			'\t\tZoom = 1;',
			'',
			'\t\t--// the Half face & animation are used at or under this much health (0.5 = 50%).',
			'\t\tLowHealth = 0.5;',
			'',
			'\t\t--// how many seconds the Hurt face shows after taking damage.',
			'\t\tHurtTime = 0.75;',
			'',
			'\t\tFaces = {',
			'\t\t\tFull = "rbxassetid://0";',
			'\t\t\tHalf = "rbxassetid://0";',
			'\t\t\tHurt = "rbxassetid://0";',
			'\t\t\tChase = "rbxassetid://0";',
			'\t\t\tDead = "rbxassetid://0";',
			'\t\t};',
			'',
			'\t\tAnimations = {',
			'\t\t\tFull = "rbxassetid://0";',
			'\t\t\tHalf = "rbxassetid://0";',
			'\t\t\tHurt = "rbxassetid://0";',
			'\t\t\tChase = "rbxassetid://0";',
			'\t\t};',
			'\t};',
			'}',
			'',
			'--// interaction texts',
			'survivorConfig.TextInteractions = {',
			'\tThanks = {',
			'\t\tRegular = {',
			'\t\t\t`Thank you!`;',
			'\t\t\t`Thanks!`;',
			'\t\t}',
			'\t}',
			'}',
			'',
			'local survivorName = survivorConfig.DisplayName',
			'survivorConfig.Information = {',
			'\t{',
			'\t\tSeparator = "GENERAL INFO";',
			'\t};',
			'',
			'\t{',
			'\t\tHeader = "New Survivor";',
			'\t\tText = `Write a short description of the survivor here.\\n`',
			'\t};',
			'',
			'\t{',
			'\t\tHeader = "STATS";',
			'\t\tText = `Health: {survivorConfig.Health or 100}\\n`..',
			'\t\t\t`Regular Speed: {survivorConfig.Speed or 12}\\n`',
			'\t};',
			'',
			'\t{',
			'\t\tSeparator = "ABILITIES";',
			'\t};',
			'',
			'\t{',
			'\t\tImage = "rbxassetid://0";',
			'\t\tHeader = "Ability One";',
			'\t\tText = `Cooldown: {survivorConfig.AbilityOneCooldown}s\\n`..',
			'\t\t\t`{survivorName} does something for {survivorConfig.AbilityOneDuration}s.\\n`',
			'\t}',
			'}',
			'',
			'return survivorConfig',
			'',
		].join('\n'),

		killer: [
			'local killerConfig = {',
			'',
			'\t--// stuff for the shop',
			'\tDisplayName = "New Killer";',
			'\tQuote = "Say something threatening.";',
			'\tCredits = "Made By: you";',
			'\tRenderImage = "rbxassetid://0";',
			'\tPrice = 0;',
			'',
			'\t--// basic stuff',
			'\tHealth = 1250;',
			'\tSpeed = 10;',
			'',
			'\t--// optional',
			'\tSprintSpeed = 26;',
			'\tStaminaLoss = 10;',
			'\tStaminaGain = 20;',
			'\tMaxStamina = 100;',
			'',
			'\t--// M1',
			'\tSlashDamage = 25;',
			'\tSlashCooldown = 1.7;',
			'',
			'\tSounds = {',
			'\t\tSlash = "rbxassetid://0";',
			'\t};',
			'',
			'\tAnimations = {',
			'\t\tIdle = "rbxassetid://0";',
			'\t\tWalk = "rbxassetid://0";',
			'\t\tRun = "rbxassetid://0";',
			'\t\t["Slash"] = "rbxassetid://0";',
			'\t};',
			'}',
			'',
			'local killerName = killerConfig.DisplayName',
			'killerConfig.Information = {',
			'\t{',
			'\t\tSeparator = "GENERAL INFO";',
			'\t};',
			'',
			'\t{',
			'\t\tHeader = "New Killer";',
			'\t\tText = `Write a short description of the killer here.\\n`',
			'\t};',
			'',
			'\t{',
			'\t\tHeader = "STATS";',
			'\t\tText = `Health: {killerConfig.Health or 1000}\\n`..',
			'\t\t\t`Regular Speed: {killerConfig.Speed or 10}\\n`',
			'\t}',
			'}',
			'',
			'return killerConfig',
			'',
		].join('\n'),
	};

	// >> commit: the one way the text changes
	function commit(src, opts) {
		opts = opts || {};
		if (src === S.src && S.P) return;
		const now = performance.now();
		if (S.src && !(opts.key && opts.key === S.lastKey && now - S.lastT < 1200)) {
			S.undo.push(S.src);
			if (S.undo.length > 200) S.undo.shift();
		}
		if (!opts.noRedoClear) S.redo = [];
		S.lastKey = opts.key || null;
		S.lastT = now;
		setSource(src, opts.form !== false);
	}

	function setSource(src, redrawForm) {
		S.src = src;
		S.P = L.parseProgram(src);
		S.E = L.evaluate(S.P);
		try { localStorage.setItem(SAVE_KEY, src); } catch (e) { /* storage full or blocked */ }
		const before = S.tab;
		renderTabs();
		renderStatus();
		if (redrawForm || S.tab !== before) renderForm();
		renderPreview();
		updateUndoButtons();
	}

	function undo() { if (!S.undo.length) return; S.redo.push(S.src); S.lastKey = null; setSource(S.undo.pop(), true); }
	function redo() { if (!S.redo.length) return; S.undo.push(S.src); S.lastKey = null; setSource(S.redo.pop(), true); }
	function updateUndoButtons() { $('#btnUndo').disabled = !S.undo.length; $('#btnRedo').disabled = !S.redo.length; }

	function setValue(path, text, opts) {
		const en = L.resolve(S.P, path);
		if (!en) return;
		commit(L.splice(S.src, en.value.s, en.value.e, text), Object.assign({ form: false, key: 'v:' + path.join('/') }, opts));
	}

	function setPart(path, i, text) {
		const en = L.resolve(S.P, path);
		if (!en || !en.value.parts) return;
		const part = en.value.parts[i];
		commit(L.splice(S.src, part.s, part.e, text), { form: false, key: 'p:' + path.join('/') + ':' + i });
	}

	function tableAt(path) {
		if (!path.length) return S.P.main;
		const en = L.resolve(S.P, path);
		return en && en.value.type === 'table' ? en.value : null;
	}

	// >> tabs
	const GENERAL_KEYS = ['DisplayName', 'Quote', 'Credits', 'Class', 'RenderImage', 'Price', 'Exclusive', 'Description'];
	const STAT_KEYS = ['Health', 'Speed', 'SprintSpeed', 'MaxStamina', 'StaminaLoss', 'StaminaGain'];
	const TAB_LABELS = { TextInteractions: 'Interactions', Information: 'Info', AbilityUseSounds: 'Ability sounds' };

	function buildTabs() {
		const tabs = [];
		if (!S.P || !S.P.ok) return [{ id: 'Source', label: 'Source' }];
		const scalars = S.P.entries.filter(e => e.value.type !== 'table');
		const general = scalars.filter(e => GENERAL_KEYS.includes(e.key) || String(e.key).startsWith('IntroCard'));
		const stats = scalars.filter(e => STAT_KEYS.includes(e.key));
		const rest = scalars.filter(e => !general.includes(e) && !stats.includes(e));
		tabs.push({ id: 'General', label: 'General', entries: general });
		if (stats.length) tabs.push({ id: 'Stats', label: 'Stats', entries: stats });
		tabs.push({ id: 'Abilities', label: 'Abilities', entries: rest });
		for (const e of S.P.entries) {
			if (e.value.type === 'table') tabs.push({ id: String(e.key), label: TAB_LABELS[e.key] || String(e.key), table: e });
		}
		tabs.push({ id: 'Source', label: 'Source' });
		return tabs;
	}

	function renderTabs() {
		const tabs = buildTabs();
		S.tabs = tabs;
		if (!tabs.find(t => t.id === S.tab)) S.tab = tabs[0].id;
		const bar = $('#tabs');
		bar.replaceChildren(...tabs.map(t => h('button', { class: t.id === S.tab ? 'on' : '', onclick: () => { S.tab = t.id; renderTabs(); renderForm(); } }, t.label)));
	}

	function renderStatus() {
		const st = $('#status');
		if (S.P && S.P.ok) { st.hidden = true; return; }
		const line = S.P && S.P.pos != null && S.P.error ? ' (line ' + L.lineAt(S.src, S.P.pos) + ')' : '';
		st.textContent = "Couldn't read this config" + line + ': ' + (S.P ? S.P.error : 'empty') + '. Fix it in the Source tab.';
		st.hidden = false;
	}

	// >> form
	function renderForm() {
		const box = $('#form');
		const top = box.scrollTop;
		box.replaceChildren();
		const tab = (S.tabs || []).find(t => t.id === S.tab);
		if (!tab) return;
		if (tab.id === 'Source') {
			const ta = h('textarea', { id: 'source', spellcheck: 'false', placeholder: 'Paste a config here (the whole ModuleScript text)' });
			ta.value = S.src;
			ta.addEventListener('input', () => commit(ta.value, { form: false, key: 'src' }));
			ta.addEventListener('keydown', e => {
				if (e.key === 'Tab') {
					e.preventDefault();
					const a = ta.selectionStart;
					ta.setRangeText('\t', a, ta.selectionEnd, 'end');
					ta.dispatchEvent(new Event('input'));
				}
			});
			box.append(ta);
		} else if (tab.table) {
			const note = L.leadingNote(S.src, tab.table.s);
			if (note) box.append(h('p', { class: 'note' }, note));
			box.append(renderTableContent(tab.table.value, [tab.table.key]));
		} else if (tab.id === 'Abilities') {
			box.append(...renderAbilityGroups(tab.entries));
			box.append(addFieldControl([]));
		} else {
			box.append(h('div', { class: 'group' }, tab.entries.map(en => renderEntry(en, [en.key]))));
			if (!tab.entries.length) box.append(h('div', { class: 'empty' }, 'No fields here yet.'));
			if (tab.id === 'General') box.append(addFieldControl([]));
		}
		box.scrollTop = top;
		applyAllThumbs();
		autosizeAll();
	}

	//// text boxes grow to fit what is in them (boxes inside a closed entry are sized when it opens)
	function autosize(ta) {
		if (!ta.offsetParent || ta.id === 'source') return;
		ta.style.height = 'auto';
		ta.style.height = Math.min(ta.scrollHeight + 2, 420) + 'px';
	}
	function autosizeAll() { document.querySelectorAll('#form textarea').forEach(autosize); }
	document.addEventListener('input', e => { if (e.target.tagName === 'TEXTAREA') autosize(e.target); });

	function renderAbilityGroups(entries) {
		const groups = new Map();
		for (const en of entries) {
			const m = /^[A-Z][a-z0-9]*/.exec(String(en.key));
			const g = m ? m[0] : 'Other';
			if (!groups.has(g)) groups.set(g, []);
			groups.get(g).push(en);
		}
		const other = [];
		const out = [];
		for (const [g, list] of groups) {
			if (list.length < 2) { other.push(...list); continue; }
			out.push(h('div', { class: 'group' }, h('h3', {}, g), list.map(en => renderEntry(en, [en.key]))));
		}
		if (other.length) out.push(h('div', { class: 'group' }, h('h3', {}, 'Other'), other.map(en => renderEntry(en, [en.key]))));
		if (!out.length) out.push(h('div', { class: 'empty' }, 'No ability values here yet.'));
		return out;
	}

	function keyLabel(en) { return typeof en.key === 'number' ? '[' + en.key + ']' : String(en.key); }

	function renderEntry(en, path) {
		if (en.value.type === 'table') {
			const fs = h('fieldset', {}, h('legend', {}, keyLabel(en)));
			const note = L.leadingNote(S.src, en.s);
			if (note) fs.append(h('p', { class: 'note', title: note }, note.length > 220 ? note.slice(0, 220) + '…' : note));
			fs.append(renderTableContent(en.value, path));
			return fs;
		}
		return fieldRow(en, path);
	}

	function isStringish(en) { return en.value.type === 'str' || en.value.type === 'bt'; }

	function renderTableContent(t, path) {
		const items = t.entries.filter(e => e.kind === 'item');
		const named = t.entries.filter(e => e.kind === 'named');
		const box = h('div');
		if (items.length && !named.length) {
			if (items.every(isStringish)) box.append(renderStringList(t, path, items));
			else if (items.every(e => e.value.type === 'table')) box.append(renderCardList(t, path, items));
			else items.forEach((en, i) => box.append(fieldRow(en, path.concat(i), '#' + (i + 1))));
			return box;
		}
		if (!t.entries.length) {
			box.append(h('p', { class: 'note' }, 'Nothing in here yet.'));
			box.append(renderAddLine(path));
		}
		for (const en of named) box.append(renderEntry(en, path.concat(en.key)));
		box.append(addFieldControl(path));
		return box;
	}

	function renderStringList(t, path, items) {
		const box = h('div');
		items.forEach((en, i) => {
			const v = en.value;
			const val = v.type === 'bt' ? v.raw.slice(1, -1) : L.unquote(v.raw);
			const inp = h('input', { type: 'text', value: val });
			inp.addEventListener('input', () => {
				const text = v.type === 'bt' ? '`' + inp.value.replace(/(^|[^\\])`/g, '$1\\`') + '`' : L.quote(v.raw[0], inp.value);
				setValue(path.concat(i), text);
			});
			box.append(h('div', { class: 'listrow' }, inp, h('button', { class: 'btn small danger', title: 'Remove this line', onclick: () => removeAt(path.concat(i)) }, '✕')));
		});
		box.append(renderAddLine(path));
		return box;
	}

	function renderAddLine(path) {
		return h('div', { class: 'addrow' }, h('button', {
			class: 'btn small', onclick: () => {
				const t = tableAt(path);
				if (!t) return;
				const sibling = t.entries.find(e => e.kind === 'item' && isStringish(e));
				const quoteChar = sibling && sibling.value.type === 'str' ? sibling.value.raw[0] : '`';
				commit(L.insertEntry(S.src, t, quoteChar + 'New line' + quoteChar + ';'), { form: true });
			},
		}, '+ Add line'));
	}

	function removeAt(path) {
		const en = L.resolve(S.P, path);
		if (!en) return;
		commit(L.removeEntry(S.src, en), { form: true });
	}

	function summaryOf(en) {
		const ev = evalAt(en);
		if (ev && ev.Separator != null) return { title: String(ev.Separator), tag: 'Divider' };
		if (ev && ev.Header != null) return { title: String(ev.Header), tag: 'Entry' };
		return { title: 'Entry', tag: '' };
	}

	function evalAt(en) {
		try { return L.evalNode(en.value, S.E.scope); } catch (e) { return null; }
	}

	function renderCardList(t, path, items) {
		const isInfo = path[0] === 'Information' && path.length === 1;
		const box = h('div');
		items.forEach((en, i) => {
			const p = path.concat(i);
			const key = p.join('/');
			const sum = summaryOf(en);
			const open = S.open.has(key);
			const card = h('div', { class: 'card-entry', 'data-open': open ? '1' : '0' });
			const head = h('div', {
				class: 'head', onclick: (e) => {
					if (e.target.closest('button')) return;
					if (S.open.has(key)) S.open.delete(key); else S.open.add(key);
					card.dataset.open = S.open.has(key) ? '1' : '0';
					autosizeAll();
				},
			},
				h('span', { class: 'title' }, sum.title),
				h('span', { class: 'tag' }, sum.tag),
				h('button', { class: 'btn small', title: 'Move up', disabled: i === 0, onclick: () => moveItem(path, i, -1) }, '↑'),
				h('button', { class: 'btn small', title: 'Move down', disabled: i === items.length - 1, onclick: () => moveItem(path, i, 1) }, '↓'),
				h('button', { class: 'btn small danger', title: 'Remove', onclick: () => removeAt(p) }, '✕'));
			const inner = h('div', { class: 'inner' }, renderEntryBody(en.value, p, isInfo));
			card.append(head, inner);
			box.append(card);
		});
		const bar = h('div', { class: 'addrow' });
		if (isInfo) {
			bar.append(
				h('button', { class: 'btn small', onclick: () => addInfo('entry', path) }, '+ Add entry'),
				h('button', { class: 'btn small', onclick: () => addInfo('divider', path) }, '+ Add divider'));
		} else {
			bar.append(h('button', { class: 'btn small', onclick: () => addInfo('blank', path) }, '+ Add entry'));
		}
		box.append(bar);
		return box;
	}

	function renderEntryBody(t, path, isInfo) {
		const box = renderTableContent(t, path);
		if (!isInfo) return box;
		const have = new Set(t.entries.map(e => e.key));
		const missing = ['Header', 'Quote', 'Text', 'Image', 'Separator'].filter(k => !have.has(k));
		// the free-form "add field" row is replaced by a picker of the keys the info list understands
		const generic = box.lastElementChild;
		if (generic && generic.classList.contains('addrow')) generic.remove();
		if (missing.length) {
			const sel = h('select', {}, missing.map(k => h('option', { value: k }, k)));
			box.append(h('div', { class: 'addrow' }, sel, h('button', {
				class: 'btn small', onclick: () => {
					const tt = tableAt(path);
					if (!tt) return;
					const k = sel.value;
					const val = k === 'Text' ? '`Write the text here.\\n`' : k === 'Image' ? '"rbxassetid://0"' : '"' + k + '"';
					commit(L.insertEntry(S.src, tt, k + ' = ' + val + ';'), { form: true });
				},
			}, '+ Add field')));
		}
		return box;
	}

	function addInfo(kind, path) {
		const t = tableAt(path);
		if (!t) return;
		const text = kind === 'divider' ? '{\n\tSeparator = "NEW SECTION";\n};'
			: kind === 'blank' ? '{\n};'
				: '{\n\tHeader = "New entry";\n\tText = `Write the text here.\\n`\n};';
		S.open.add(path.concat(t.entries.length).join('/'));
		commit(L.insertEntry(S.src, t, text), { form: true });
	}

	function moveItem(path, i, dir) {
		const t = tableAt(path);
		if (!t) return;
		const items = t.entries.filter(e => e.kind === 'item');
		const a = items[dir < 0 ? i - 1 : i], b = items[dir < 0 ? i : i + 1];
		if (!a || !b) return;
		commit(L.swapEntries(S.src, a, b), { form: true });
	}

	function addFieldControl(path) {
		const key = h('input', { type: 'text', placeholder: 'New field name' });
		const val = h('input', { type: 'text', placeholder: 'Value', class: 'mono' });
		const go = () => {
			const t = tableAt(path);
			const k = key.value.trim();
			if (!t || !k) { key.focus(); return; }
			const raw = val.value.trim();
			let lit;
			if (/^-?\d+(\.\d+)?$/.test(raw) || raw === 'true' || raw === 'false') lit = raw;
			else lit = L.quote('"', val.value === '' ? 'rbxassetid://0' : val.value);
			const kt = /^[A-Za-z_][A-Za-z0-9_]*$/.test(k) ? k : '["' + k.replace(/"/g, '\\"') + '"]';
			commit(L.insertEntry(S.src, t, kt + ' = ' + lit + ';'), { form: true });
		};
		key.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
		val.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
		return h('div', { class: 'addrow' }, key, val, h('button', { class: 'btn small', onclick: go }, '+ Add field'));
	}

	// >> single values
	function fieldRow(en, path, labelOverride) {
		const trailing = L.trailingComment(S.src, en.sepE);
		const lead = L.leadingNote(S.src, en.s);
		const hint = [lead, trailing].filter(Boolean).join(' · ');
		const ctl = h('div', { style: 'display:flex;gap:6px;align-items:flex-start' }, h('div', { style: 'flex:1;min-width:0' }, valueControl(en, path)));
		if (en.kind === 'named') ctl.append(h('button', { class: 'btn small danger', title: 'Remove this field', onclick: () => removeAt(path) }, '✕'));
		return h('div', { class: 'row' },
			h('label', {}, labelOverride || keyLabel(en)),
			ctl,
			hint ? h('div', { class: 'hint', title: hint }, hint) : null);
	}

	function assetId(s) {
		const m = /(\d+)\s*$/.exec(String(s || ''));
		return m ? m[1] : '';
	}

	function valueControl(en, path) {
		const v = en.value;
		const key = en.key;
		switch (v.type) {
			case 'str': {
				const q = v.raw[0];
				const val = L.unquote(v.raw);
				if (key === 'Class') {
					const opts = ['Sentinel', 'Support', 'Survivalist'];
					if (!opts.includes(val)) opts.push(val);
					const sel = h('select', {}, opts.map(o => h('option', { value: o, selected: o === val }, o)));
					sel.addEventListener('change', () => setValue(path, L.quote(q, sel.value)));
					return sel;
				}
				if (/^rbxassetid:\/\//.test(val) || (/^\d{6,}$/.test(val))) {
					const inp = h('input', { type: 'text', class: 'mono', value: val });
					const img = thumb(val);
					inp.addEventListener('input', () => {
						setValue(path, L.quote(q, inp.value));
						img.dataset.asset = assetId(inp.value);
						applyThumb(img);
					});
					return h('div', { class: 'asset' }, img, inp);
				}
				if (val.includes('\n') || val.length > 80) {
					const ta = h('textarea', {}); ta.value = val;
					ta.addEventListener('input', () => setValue(path, L.quote(q, ta.value)));
					return ta;
				}
				const inp = h('input', { type: 'text', value: val });
				inp.addEventListener('input', () => setValue(path, L.quote(q, inp.value)));
				return inp;
			}
			case 'bt': {
				const ta = h('textarea', { rows: 3 }); ta.value = v.raw.slice(1, -1);
				ta.addEventListener('input', () => setValue(path, '`' + ta.value.replace(/(^|[^\\])`/g, '$1\\`') + '`'));
				return ta;
			}
			case 'concat': {
				const box = h('div');
				v.parts.forEach((part, i) => {
					if (part.type === 'str' || part.type === 'bt') {
						const ta = h('textarea', { rows: 2, class: 'concat-part' });
						ta.value = part.type === 'bt' ? part.raw.slice(1, -1) : L.unquote(part.raw);
						ta.addEventListener('input', () => {
							const text = part.type === 'bt' ? '`' + ta.value.replace(/(^|[^\\])`/g, '$1\\`') + '`' : L.quote(part.raw[0], ta.value);
							setPart(path, i, text);
						});
						box.append(ta);
					} else {
						const inp = h('input', { type: 'text', class: 'mono concat-part', value: part.raw });
						inp.addEventListener('input', () => setPart(path, i, inp.value));
						box.append(inp);
					}
				});
				return box;
			}
			case 'num': {
				const inp = h('input', { type: 'number', step: 'any', value: String(v.value) });
				inp.addEventListener('input', () => { if (inp.value !== '' && isFinite(+inp.value)) setValue(path, String(+inp.value)); });
				return inp;
			}
			case 'bool': {
				const cb = h('input', { type: 'checkbox' });
				cb.checked = v.value;
				cb.addEventListener('change', () => setValue(path, String(cb.checked)));
				return h('label', { class: 'checkbox' }, cb, 'on');
			}
			default: {
				const inp = h('input', { type: 'text', class: 'mono', value: v.raw });
				if (v.isLong) { inp.readOnly = true; inp.title = 'Long strings can only be edited in the Source tab'; }
				inp.addEventListener('input', () => setValue(path, inp.value.trim() === '' ? 'nil' : inp.value));
				return inp;
			}
		}
	}

	// >> images: roblox thumbnails when the browser allows it, otherwise a picture you add yourself
	const thumbQueue = new Set();
	let thumbTimer = null;

	function thumb(asset, cls) {
		const el = h('div', { class: 'img' + (cls ? ' ' + cls : ''), 'data-asset': assetId(asset), title: 'Click to use your own picture for this asset id' });
		applyThumb(el);
		return el;
	}

	function applyThumb(el) {
		const id = el.dataset.asset;
		const url = id && id !== '0' ? (S.userImgs[id] || S.thumbs[id]) : null;
		if (url) {
			el.style.backgroundImage = 'url("' + url + '")';
			el.classList.remove('noimg');
		} else {
			el.style.backgroundImage = '';
			el.classList.add('noimg');
			el.dataset.label = id && id !== '0' ? '#' + id.slice(-6) : 'no image';
			if (id && id !== '0' && !(id in S.thumbs) && !S.userImgs[id]) {
				thumbQueue.add(id);
				clearTimeout(thumbTimer);
				thumbTimer = setTimeout(flushThumbs, 80);
			}
		}
	}

	function applyAllThumbs() { document.querySelectorAll('.img[data-asset]').forEach(applyThumb); }

	async function flushThumbs() {
		const ids = [...thumbQueue].slice(0, 50);
		ids.forEach(id => thumbQueue.delete(id));
		if (!ids.length) return;
		ids.forEach(id => { S.thumbs[id] = null; });
		//// roblox.com blocks requests from other sites, so the same endpoint is asked through the roproxy mirror (it allows them), like the info editor does
		const query = '/v1/assets?assetIds=' + ids.join(',') + '&returnPolicy=PlaceHolder&size=420x420&format=png&isCircular=false';
		try {
			const r = await fetch('https://thumbnails.roproxy.com' + query);
			const j = await r.json();
			for (const d of j.data || []) if (d.state === 'Completed' && d.imageUrl) S.thumbs[String(d.targetId)] = d.imageUrl;
			S.thumbFail = false;
		} catch (e) {
			S.thumbFail = true;
		}
		applyAllThumbs();
		const foot = $('#previewFoot');
		if (foot) foot.textContent = S.thumbFail ? "Roblox's thumbnails couldn't be loaded from this page, so images show as boxes. Click a box to use your own picture for that asset id." : '';
		if (thumbQueue.size) flushThumbs();
	}

	function pickImage(id) {
		S.pendingAsset = id;
		$('#fileImg').click();
	}

	function shrinkImage(file, done) {
		const reader = new FileReader();
		reader.onload = () => {
			const img = new Image();
			img.onload = () => {
				const max = 360;
				const k = Math.min(1, max / Math.max(img.width, img.height));
				const c = document.createElement('canvas');
				c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
				c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
				done(c.toDataURL('image/png'));
			};
			img.src = reader.result;
		};
		reader.readAsDataURL(file);
	}

	// >> previews
	const OK_ASSET = v => typeof v === 'string' && v !== '' && !/^rbxassetid:\/\/0*$/.test(v);
	const firstOk = (...vs) => vs.find(OK_ASSET);

	function renderPreview() {
		document.querySelectorAll('#ptabs button').forEach(b => b.classList.toggle('on', b.dataset.p === S.ptab));
		const box = $('#preview');
		box.replaceChildren();
		if (!S.P || !S.P.ok) { box.append(h('div', { class: 'empty' }, 'Fix the config to see the preview.')); return; }
		const cfg = S.E.cfg;
		if (S.ptab === 'info') box.append(previewInfo(cfg));
		else if (S.ptab === 'card') box.append(previewCard(cfg));
		else box.append(previewShop(cfg));
		applyAllThumbs();
	}

	function previewInfo(cfg) {
		const list = Array.isArray(cfg.Information) ? cfg.Information : null;
		if (!list) return h('div', { class: 'empty' }, 'This config has no Information list yet.');
		const view = h('div', { class: 'info-view' });
		for (const e of list) {
			if (e == null || typeof e !== 'object') continue;
			if (e.Separator != null) { view.append(h('div', { class: 'info-sep' }, String(e.Separator))); continue; }
			const body = h('div', { style: 'min-width:0' },
				h('h4', {}, e.Header != null ? String(e.Header) : ''),
				e.Quote ? h('div', { class: 'quote' }, String(e.Quote)) : null,
				e.Text ? h('div', { class: 'text' }, String(e.Text).replace(/\n$/, '')) : null);
			view.append(h('div', { class: 'info-entry' }, OK_ASSET(e.Image) ? thumb(e.Image) : null, body));
		}
		return view;
	}

	function previewCard(cfg) {
		const C = cfg.Card || {}, F = C.Faces || {}, X = cfg.Expressions || {}, A = C.Animations || {}, MA = cfg.Animations || {};
		const low = (C.LowHealth != null ? C.LowHealth : 0.5) * 100;
		const st = S.card;
		let face, anim, mode;
		if (st.dead) { face = firstOk(F.Dead, X.Dead); anim = null; mode = 'Dead'; }
		else if (st.hurt) { face = firstOk(F.Hurt, X.Hurt); anim = firstOk(A.Hurt); mode = 'Hurt'; }
		else if (st.hp <= low) { face = firstOk(F.Half, X.Injured, F.Full, X.Default); anim = firstOk(A.Half, MA.InjuredIdle, A.Full, MA.Idle); mode = 'Low health'; }
		else if (st.chase && OK_ASSET(F.Chase)) { face = F.Chase; anim = firstOk(A.Chase, A.Full, MA.Idle); mode = 'Chase'; }
		else { face = firstOk(F.Full, X.Default); anim = firstOk(A.Full, MA.Idle); mode = 'Normal'; }

		const zoom = C.Zoom ? Number(C.Zoom) : 1;
		const faceEl = thumb(face || '', 'face');
		faceEl.style.transform = 'scale(' + (1 / (zoom || 1)) + ')';
		const card = h('div', { class: 'tcard' + (st.chase && !st.dead ? ' chase' : '') + (st.dead ? ' dead' : '') },
			faceEl,
			h('div', { class: 'hpbar' }, h('i', { style: 'width:' + (st.dead ? 0 : st.hp) + '%' })),
			h('div', { class: 'name' }, String(cfg.DisplayName || 'Survivor')));

		const redraw = () => { renderPreview(); };
		const tog = (label, key) => h('button', { class: 'btn tog' + (st[key] ? ' on' : ''), onclick: () => { st[key] = !st[key]; redraw(); } }, label);
		const slider = h('input', { type: 'range', min: 0, max: 100, value: st.hp });
		slider.addEventListener('input', () => { st.hp = +slider.value; redraw(); });
		const hurtBtn = h('button', {
			class: 'btn', onclick: () => {
				st.hurt = true; redraw();
				clearTimeout(previewCard.t);
				previewCard.t = setTimeout(() => { st.hurt = false; redraw(); }, Math.max(100, (C.HurtTime != null ? C.HurtTime : 0.75) * 1000));
			},
		}, 'Take damage');

		return h('div', { class: 'stage' }, h('div', { class: 'card-wrap' }, card, h('div', { class: 'card-ctrl' },
			h('div', {}, 'Health: ' + st.hp + '%', slider),
			h('div', { class: 'btns' }, tog('Chase', 'chase'), tog('Dead', 'dead'), hurtBtn),
			h('div', { class: 'kv' }, h('b', {}, 'Showing: '), mode),
			h('div', { class: 'kv' }, h('b', {}, 'Face: '), face || 'none set'),
			h('div', { class: 'kv' }, h('b', {}, 'Plays: '), anim || 'nothing'),
			h('div', { class: 'kv' }, h('b', {}, 'Low health at: '), Math.round(low) + '%  ·  ', h('b', {}, 'Hurt face for: '), (C.HurtTime != null ? C.HurtTime : 0.75) + 's  ·  ', h('b', {}, 'Zoom: '), String(zoom)),
			h('div', { class: 'kv' }, 'The game shows a 3D copy of the character here. The editor can only show the face picture.'))));
	}

	function previewShop(cfg) {
		const info = Array.isArray(cfg.Information) ? cfg.Information.filter(e => e && typeof e === 'object') : [];
		const name = String(cfg.DisplayName || '');
		const about = info.find(e => e.Header && String(e.Header).toLowerCase() === name.toLowerCase() && e.Text) || info.find(e => e.Header && e.Text && e.Separator == null);
		const abilities = info.filter(e => e.Header && e.Image && OK_ASSET(e.Image));
		const price = Number(cfg.Price) || 0;
		const exclusive = cfg.Exclusive === true;

		const stat = (label, val, max) => val == null ? null : h('div', { class: 'stat' }, label, h('div', { class: 'bar' }, h('i', { style: 'width:' + Math.min(100, (Number(val) / max) * 100) + '%' })), String(val));
		const buy = S.shopOwned ? h('button', { class: 'buy off' }, 'Owned')
			: exclusive ? h('button', { class: 'buy off' }, 'Not sold in the shop')
				: h('button', { class: 'buy' }, price === 0 ? 'Free' : '◎ ' + price);

		const right = h('div', { style: 'min-width:0' },
			cfg.Class ? h('span', { class: 'badge' }, String(cfg.Class)) : null,
			h('h2', {}, name || 'Unnamed'),
			cfg.Quote ? h('div', { class: 'q' }, String(cfg.Quote)) : null,
			h('div', { class: 'credits' }, cfg.Credits ? String(cfg.Credits) : 'No credits set'),
			stat('Health', cfg.Health, Math.max(150, Number(cfg.Health) || 0)),
			stat('Speed', cfg.Speed, Math.max(20, Number(cfg.Speed) || 0)),
			stat('Sprint', cfg.SprintSpeed, Math.max(40, Number(cfg.SprintSpeed) || 0)),
			about ? h('div', { class: 'desc' }, String(about.Text).replace(/\n$/, '')) : null,
			abilities.length ? h('div', { class: 'abil' }, abilities.map(a => h('div', { class: 'a' }, thumb(a.Image), String(a.Header)))) : null,
			buy,
			h('div', { style: 'margin-top:10px' }, h('button', { class: 'btn small', onclick: () => { S.shopOwned = !S.shopOwned; renderPreview(); } }, S.shopOwned ? 'Show as not owned' : 'Show as owned')));

		const render = thumb(cfg.RenderImage || '', 'render');
		return h('div', { class: 'shop' }, render, right);
	}

	// >> top bar
	function copyText(text) {
		if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
		return new Promise((res, rej) => {
			const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text;
			document.body.append(ta); ta.select();
			try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } finally { ta.remove(); }
		});
	}

	function newConfig(kind) {
		S.open.clear();
		S.tab = 'General';
		commit(TEMPLATES[kind], { form: true });
		toast('Started a new ' + kind + ' config');
	}

	function loadText(text) {
		S.open.clear();
		S.tab = 'General';
		commit(text, { form: true });
	}

	function wire() {
		$('#btnNew').addEventListener('click', e => { e.stopPropagation(); $('#newMenu').hidden = !$('#newMenu').hidden; });
		document.addEventListener('click', () => { $('#newMenu').hidden = true; });
		document.querySelectorAll('[data-new]').forEach(b => b.addEventListener('click', () => newConfig(b.dataset.new)));

		$('#btnPaste').addEventListener('click', async () => {
			try {
				const text = await navigator.clipboard.readText();
				if (!text.trim()) { toast('The clipboard is empty'); return; }
				loadText(text);
				toast('Config loaded from the clipboard');
			} catch (e) {
				S.tab = 'Source'; renderTabs(); renderForm();
				toast('The browser blocked the clipboard. Paste into the Source tab instead');
			}
		});
		$('#btnOpen').addEventListener('click', () => $('#fileLua').click());
		$('#fileLua').addEventListener('change', e => {
			const f = e.target.files[0];
			if (!f) return;
			f.text().then(loadText);
			e.target.value = '';
		});
		$('#btnUndo').addEventListener('click', undo);
		$('#btnRedo').addEventListener('click', redo);
		$('#btnCopy').addEventListener('click', () => copyText(S.src).then(() => toast('Config copied'), () => toast("Couldn't copy. Use the Source tab")));
		$('#btnDownload').addEventListener('click', () => {
			const name = (S.E && S.E.cfg && S.E.cfg.DisplayName ? String(S.E.cfg.DisplayName) : 'Config').replace(/[^\w.-]+/g, '_');
			const a = h('a', { href: URL.createObjectURL(new Blob([S.src], { type: 'text/plain' })), download: name + '.Config.lua' });
			document.body.append(a); a.click(); a.remove();
		});

		$('#ptabs').addEventListener('click', e => {
			const b = e.target.closest('button');
			if (!b) return;
			S.ptab = b.dataset.p;
			renderPreview();
		});

		document.addEventListener('click', e => {
			const img = e.target.closest('.img[data-asset]');
			if (img && img.dataset.asset && img.dataset.asset !== '0') pickImage(img.dataset.asset);
		});
		$('#fileImg').addEventListener('change', e => {
			const f = e.target.files[0];
			e.target.value = '';
			if (!f || !S.pendingAsset) return;
			const id = S.pendingAsset;
			shrinkImage(f, url => {
				S.userImgs[id] = url;
				try { localStorage.setItem(IMG_KEY, JSON.stringify(S.userImgs)); } catch (err) { toast('Picture kept for this visit only (storage is full)'); }
				applyAllThumbs();
			});
		});

		document.addEventListener('paste', e => {
			const t = e.target;
			if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
			const text = e.clipboardData && e.clipboardData.getData('text');
			if (text && text.includes('{')) { e.preventDefault(); loadText(text); toast('Config loaded'); }
		});
		document.addEventListener('keydown', e => {
			const t = e.target;
			if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
			else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
		});
		window.addEventListener('dragover', e => e.preventDefault());
		window.addEventListener('drop', e => {
			const f = e.dataTransfer && e.dataTransfer.files[0];
			if (!f) return;
			e.preventDefault();
			f.text().then(loadText);
		});
	}

	// >> start
	function start() {
		wire();
		let saved = null;
		try { saved = localStorage.getItem(SAVE_KEY); } catch (e) { saved = null; }
		S.undo = [];
		setSource(saved && saved.trim() ? saved : TEMPLATES.survivor, true);
		window.__editor = S;
	}

	start();
})();
