'use strict';
//// core.js: reads a Luau config file into a tree that remembers where every value sits in the text,
//// so an edit replaces just that value & comments / spacing everywhere else stay as they were.
//// it also evaluates the tree (backtick strings, .. joins, `or` defaults) so the previews can show the final text.
(function (root) {

	// >> text helpers
	const ESC = { n: '\n', t: '\t', r: '', a: '\x07', b: '\b', f: '\f', v: '\v' };

	function escChar(c) {
		if (c[0] === 'x' && c.length === 3) return String.fromCharCode(parseInt(c.slice(1), 16));
		if (c[0] === 'u' && c[1] === '{') return String.fromCodePoint(parseInt(c.slice(2, -1), 16));
		if (/^\d+$/.test(c)) return String.fromCharCode(parseInt(c, 10));
		if (c[0] === 'z') return '';
		return c in ESC ? ESC[c] : c;
	}

	const ESC_RE = /\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|\d{1,3}|z\s*|[\s\S])/g;

	//// the text a quoted string stands for (raw has its quotes)
	function unquote(raw) {
		if (raw[0] === '[') return raw.replace(/^\[=*\[\n?/, '').replace(/\]=*\]$/, '');
		return raw.slice(1, -1).replace(ESC_RE, (_, c) => escChar(c));
	}

	//// text -> a quoted literal that reads back as the same text
	function quote(q, text) {
		const body = text.replace(/\\/g, '\\\\').replace(/\r/g, '').replace(/\n/g, '\\n').replace(/\t/g, '\\t');
		return q + body.split(q).join('\\' + q) + q;
	}

	function luaTruthy(v) { return v !== undefined && v !== null && v !== false; }

	function numToString(n) { return Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(14))); }

	function toLuaString(v) {
		if (v === undefined || v === null) return 'nil';
		if (typeof v === 'number') return numToString(v);
		if (typeof v === 'object') return '[table]';
		return String(v);
	}

	// >> tokenizer
	const OPS = ['...', '..', '==', '~=', '<=', '>=', '//', '+=', '-=', '*=', '/=', '::', '->'];

	function tokenize(src) {
		const toks = [];
		const n = src.length;
		let i = 0;
		while (i < n) {
			const c = src[i];
			if (/\s/.test(c)) { i++; continue; }

			if (c === '-' && src[i + 1] === '-') {
				const m = /^\[(=*)\[/.exec(src.slice(i + 2, i + 40));
				if (m) {
					const close = ']' + m[1] + ']';
					let e = src.indexOf(close, i + 2 + m[0].length);
					e = e < 0 ? n : e + close.length;
					toks.push({ t: 'comment', s: i, e, v: src.slice(i, e) });
					i = e;
				} else {
					let e = src.indexOf('\n', i);
					if (e < 0) e = n;
					toks.push({ t: 'comment', s: i, e, v: src.slice(i, e) });
					i = e;
				}
				continue;
			}

			if (c === '"' || c === "'" || c === '`') {
				let j = i + 1;
				while (j < n && src[j] !== c) {
					if (src[j] === '\\') j++;
					j++;
				}
				if (j >= n) throw { msg: 'String is never closed', pos: i };
				toks.push({ t: c === '`' ? 'bt' : 'str', s: i, e: j + 1, v: src.slice(i, j + 1) });
				i = j + 1;
				continue;
			}

			if (c === '[') {
				const m = /^\[(=*)\[/.exec(src.slice(i, i + 40));
				if (m) {
					const close = ']' + m[1] + ']';
					let e = src.indexOf(close, i + m[0].length);
					if (e < 0) throw { msg: 'Long string is never closed', pos: i };
					e += close.length;
					toks.push({ t: 'long', s: i, e, v: src.slice(i, e) });
					i = e;
					continue;
				}
			}

			const num = /^(?:0[xX][0-9a-fA-F_]+|(?:\d[\d_]*(?:\.(?!\.)[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?)/.exec(src.slice(i, i + 60));
			if (num && (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || '')))) {
				toks.push({ t: 'num', s: i, e: i + num[0].length, v: num[0] });
				i += num[0].length;
				continue;
			}

			const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i, i + 80));
			if (id) {
				toks.push({ t: 'id', s: i, e: i + id[0].length, v: id[0] });
				i += id[0].length;
				continue;
			}

			let op = OPS.find(o => src.startsWith(o, i));
			if (!op) op = c;
			toks.push({ t: 'op', s: i, e: i + op.length, v: op });
			i += op.length;
		}
		return toks;
	}

	// >> parser
	const BINOPS = new Set(['..', 'or', 'and', '+', '-', '*', '/', '%', '//', '^', '==', '~=', '<', '>', '<=', '>=']);

	function parseProgram(src) {
		let T;
		try { T = tokenize(src).filter(t => t.t !== 'comment'); }
		catch (e) { return { ok: false, error: e.msg, pos: e.pos, src }; }

		let p = 0;
		const isOp = (t, v) => !!t && (t.t === 'op' || t.t === 'id') && t.v === v;
		const fail = (msg, pos) => { throw { msg, pos: pos == null ? (T[p] ? T[p].s : src.length) : pos }; };

		function node(type, s, e, extra) { return Object.assign({ type, s, e, raw: src.slice(s, e) }, extra); }

		function parseTable() {
			const open = T[p++];
			const entries = [];
			for (; ;) {
				const t = T[p];
				if (!t) fail('This table is never closed (missing a closing brace)', open.s);
				if (isOp(t, '}') && t.t === 'op') {
					p++;
					return { type: 'table', s: open.s, e: t.e, closeS: t.s, entries, raw: src.slice(open.s, t.e) };
				}
				if (t.t === 'op' && (t.v === ',' || t.v === ';')) { p++; continue; }

				let key = null, bracket = false, value;
				const start = t.s;
				if (t.t === 'id' && T[p + 1] && T[p + 1].t === 'op' && T[p + 1].v === '=') {
					key = t.v;
					p += 2;
					value = parseExpr();
				} else if (t.t === 'op' && t.v === '[') {
					p++;
					const kx = parseExpr();
					if (!(T[p] && T[p].v === ']' && T[p + 1] && T[p + 1].v === '=')) fail('Expected ]= after a bracketed key');
					p += 2;
					key = kx.type === 'str' ? unquote(kx.raw) : kx.type === 'num' ? kx.value : kx.raw;
					bracket = true;
					value = parseExpr();
				} else {
					value = parseExpr();
				}
				let sepE = value.e;
				const nt = T[p];
				if (nt && nt.t === 'op' && (nt.v === ',' || nt.v === ';')) { sepE = nt.e; p++; }
				entries.push({ kind: key === null ? 'item' : 'named', key, bracket, value, s: start, e: value.e, sepE });
			}
		}

		function parsePrimary() {
			const t = T[p];
			if (!t) fail('The file ends in the middle of a value');
			if (t.t === 'op' && t.v === '{') return parseTable();
			if (t.t === 'str') { p++; return node('str', t.s, t.e); }
			if (t.t === 'bt') { p++; return node('bt', t.s, t.e); }
			if (t.t === 'long') { p++; return node('expr', t.s, t.e, { isLong: true }); }
			if (t.t === 'num') { p++; return node('num', t.s, t.e, { value: Number(t.v.replace(/_/g, '')) }); }
			if (t.t === 'id') {
				if (t.v === 'true' || t.v === 'false') { p++; return node('bool', t.s, t.e, { value: t.v === 'true' }); }
				if (t.v === 'nil') { p++; return node('nil', t.s, t.e); }
				if (t.v === 'function') fail('Functions are not supported in the editor', t.s);
				p++;
				return node('expr', t.s, t.e, { simple: true });
			}
			if (t.t === 'op' && t.v === '(') {
				p++;
				parseExpr();
				if (!isOp(T[p], ')')) fail('Expected a closing )');
				const e = T[p++].e;
				return node('expr', t.s, e);
			}
			return fail('Did not expect "' + t.v + '" here', t.s);
		}

		function parsePostfix() {
			let n0 = parsePrimary();
			let changed = false;
			let last = n0;
			for (; ;) {
				const t = T[p];
				if (!t || t.t !== 'op') break;
				if (t.v === '.' || t.v === ':') {
					const nm = T[p + 1];
					if (!nm || nm.t !== 'id') fail('Expected a name after "' + t.v + '"');
					p += 2;
					last = { e: nm.e };
					changed = true;
				} else if (t.v === '[' && n0.type === 'expr') {
					p++;
					parseExpr();
					if (!isOp(T[p], ']')) fail('Expected a closing ]');
					last = { e: T[p++].e };
					changed = true;
				} else if (t.v === '(' && n0.type === 'expr') {
					p++;
					if (!isOp(T[p], ')')) {
						for (; ;) {
							parseExpr();
							if (T[p] && T[p].v === ',') { p++; continue; }
							break;
						}
					}
					if (!isOp(T[p], ')')) fail('Expected a closing )');
					last = { e: T[p++].e };
					changed = true;
				} else break;
			}
			return changed ? node('expr', n0.s, last.e) : n0;
		}

		function parseUnary() {
			const t = T[p];
			if (t && t.t === 'op' && t.v === '-') {
				p++;
				const inner = parseUnary();
				if (inner.type === 'num') return node('num', t.s, inner.e, { value: -inner.value });
				return node('expr', t.s, inner.e);
			}
			if (t && ((t.t === 'id' && t.v === 'not') || (t.t === 'op' && t.v === '#'))) {
				p++;
				const inner = parseUnary();
				return node('expr', t.s, inner.e);
			}
			return parsePostfix();
		}

		function parseExpr() {
			const first = parseUnary();
			const operands = [first];
			const ops = [];
			for (; ;) {
				const t = T[p];
				if (!t || !(t.t === 'op' || t.t === 'id') || !BINOPS.has(t.v)) break;
				p++;
				ops.push(t.v);
				operands.push(parseUnary());
			}
			if (!ops.length) return first;
			const s = first.s, e = operands[operands.length - 1].e;
			if (ops.every(o => o === '..')) return node('concat', s, e, { parts: operands });
			return node('expr', s, e);
		}

		const vars = {};
		const assigns = [];
		let mainName = null, retName = null;
		let error = null;

		try {
			while (p < T.length) {
				const t = T[p];
				if (t.t === 'id' && t.v === 'local') {
					p++;
					const nm = T[p];
					if (nm && nm.t === 'id' && nm.v === 'function') fail('Functions are not supported in the editor', nm.s);
					if (nm && nm.t === 'id' && T[p + 1] && T[p + 1].v === '=') {
						p += 2;
						const v = parseExpr();
						vars[nm.v] = { node: v, s: t.s };
						if (!mainName && v.type === 'table') mainName = nm.v;
						continue;
					}
					continue;
				}
				if (t.t === 'id' && t.v === 'return') {
					const nm = T[p + 1];
					if (nm && nm.t === 'id') retName = nm.v;
					break;
				}
				if (t.t === 'id') {
					const path = [t.v];
					let q = p + 1;
					while (T[q] && T[q].t === 'op' && T[q].v === '.' && T[q + 1] && T[q + 1].t === 'id') { path.push(T[q + 1].v); q += 2; }
					if (T[q] && T[q].t === 'op' && T[q].v === '=') {
						p = q + 1;
						const v = parseExpr();
						assigns.push({ path, value: v, s: t.s, e: v.e });
						continue;
					}
				}
				p++;
			}
		} catch (e) {
			error = e;
		}

		if (retName && vars[retName] && vars[retName].node.type === 'table') mainName = retName;
		const main = mainName ? vars[mainName].node : null;

		const out = { ok: !error && !!main, src, vars, assigns, mainName, main, error: null, pos: 0 };
		if (error) { out.error = error.msg; out.pos = error.pos; }
		else if (!main) { out.error = 'Could not find the config table (expected "local something = { ... }")'; }
		if (main) out.entries = rootEntries(out);
		return out;
	}

	//// the config's fields: everything in the main table, plus "config.Field = value" lines under it
	function rootEntries(P) {
		const list = P.main.entries.filter(e => e.kind === 'named');
		for (const a of P.assigns) {
			if (a.path[0] === P.mainName && a.path.length === 2) {
				list.push({ kind: 'named', key: a.path[1], value: a.value, s: a.s, e: a.e, sepE: a.e, virtual: true });
			}
		}
		return list;
	}

	//// follows ['Card', 'Faces', 'Full'] (or numbers for list items) to an entry
	function resolve(P, path) {
		let entries = P.entries;
		let found = null;
		for (let i = 0; i < path.length; i++) {
			const k = path[i];
			if (typeof k === 'number') {
				found = entries.filter(e => e.kind === 'item')[k];
			} else {
				found = entries.find(e => e.kind === 'named' && String(e.key) === String(k));
			}
			if (!found) return null;
			if (i < path.length - 1) {
				if (found.value.type !== 'table') return null;
				entries = found.value.entries;
			}
		}
		return found;
	}

	// >> evaluator
	const PREC = { or: 1, and: 2, '<': 3, '>': 3, '<=': 3, '>=': 3, '~=': 3, '==': 3, '..': 5, '+': 6, '-': 6, '*': 7, '/': 7, '%': 7, '//': 7, '^': 9 };

	function interpolate(raw, scope) {
		const body = raw.slice(1, -1);
		let out = '';
		for (let i = 0; i < body.length; i++) {
			const c = body[i];
			if (c === '\\') {
				const m = /^\\(x[0-9a-fA-F]{2}|u\{[0-9a-fA-F]+\}|\d{1,3}|z\s*|[\s\S])/.exec(body.slice(i));
				if (m) { out += escChar(m[1]); i += m[0].length - 1; }
			} else if (c === '{') {
				let d = 1, j = i + 1;
				while (j < body.length && d > 0) {
					if (body[j] === '{') d++;
					else if (body[j] === '}') d--;
					j++;
				}
				const inner = body.slice(i + 1, j - 1);
				const v = evalExprText(inner, scope);
				out += v === undefined ? '{?' + inner.trim() + '}' : toLuaString(v);
				i = j - 1;
			} else out += c;
		}
		return out;
	}

	function evalExprText(text, scope) {
		let toks;
		try { toks = tokenize(text).filter(t => t.t !== 'comment'); } catch (e) { return undefined; }
		let p = 0;
		const peek = () => toks[p];
		const next = () => toks[p++];

		function primary() {
			const t = next();
			if (!t) throw 0;
			if (t.t === 'num') return Number(t.v.replace(/_/g, ''));
			if (t.t === 'str') return unquote(t.v);
			if (t.t === 'long') return unquote(t.v);
			if (t.t === 'bt') return interpolate(t.v, scope);
			if (t.t === 'op' && t.v === '(') { const v = expr(0); next(); return v; }
			if (t.t === 'op' && t.v === '{') throw 0;
			if (t.t === 'id') {
				if (t.v === 'true') return true;
				if (t.v === 'false') return false;
				if (t.v === 'nil') return undefined;
				let v = scope[t.v];
				for (; ;) {
					const q = peek();
					if (!q || q.t !== 'op') break;
					if (q.v === '.') { next(); const nm = next(); v = v == null ? undefined : v[nm.v]; }
					else if (q.v === '[') { next(); const k = expr(0); next(); v = v == null ? undefined : v[k]; }
					else if (q.v === '(') {
						next();
						const args = [];
						if (!(peek() && peek().v === ')')) {
							for (; ;) { args.push(expr(0)); if (peek() && peek().v === ',') { next(); continue; } break; }
						}
						next();
						v = typeof v === 'function' ? v(...args) : undefined;
					} else break;
				}
				return v;
			}
			throw 0;
		}

		function unary() {
			const t = peek();
			if (t && t.t === 'op' && t.v === '-') { next(); return -Number(unary()); }
			if (t && t.t === 'id' && t.v === 'not') { next(); return !luaTruthy(unary()); }
			if (t && t.t === 'op' && t.v === '#') { next(); const v = unary(); return v == null ? 0 : v.length; }
			return primary();
		}

		function expr(minp) {
			let left = unary();
			for (; ;) {
				const t = peek();
				if (!t || !(t.t === 'op' || t.t === 'id')) break;
				const pr = PREC[t.v];
				if (pr === undefined || pr < minp) break;
				next();
				const right = expr(t.v === '..' || t.v === '^' ? pr : pr + 1);
				switch (t.v) {
					case 'or': left = luaTruthy(left) ? left : right; break;
					case 'and': left = luaTruthy(left) ? right : left; break;
					case '..': left = toLuaString(left) + toLuaString(right); break;
					case '+': left = Number(left) + Number(right); break;
					case '-': left = Number(left) - Number(right); break;
					case '*': left = Number(left) * Number(right); break;
					case '/': left = Number(left) / Number(right); break;
					case '%': left = Number(left) % Number(right); break;
					case '//': left = Math.floor(Number(left) / Number(right)); break;
					case '^': left = Math.pow(Number(left), Number(right)); break;
					case '==': left = left === right; break;
					case '~=': left = left !== right; break;
					case '<': left = left < right; break;
					case '>': left = left > right; break;
					case '<=': left = left <= right; break;
					case '>=': left = left >= right; break;
				}
			}
			return left;
		}

		try {
			const v = expr(0);
			if (p < toks.length) return undefined;
			return v;
		} catch (e) { return undefined; }
	}

	function evalNode(n, scope) {
		switch (n.type) {
			case 'str': return unquote(n.raw);
			case 'bt': return interpolate(n.raw, scope);
			case 'num': return n.value;
			case 'bool': return n.value;
			case 'nil': return undefined;
			case 'concat': return n.parts.map(part => toLuaString(evalNode(part, scope))).join('');
			case 'table': return evalTable(n, scope, false);
			default: return evalExprText(n.raw, scope);
		}
	}

	function evalTable(t, scope, lazy) {
		const items = t.entries.filter(e => e.kind === 'item');
		const named = t.entries.filter(e => e.kind === 'named');
		if (!named.length) return items.map(e => evalNode(e.value, scope));
		const obj = {};
		for (const e of named) defineLazy(obj, e.key, () => evalNode(e.value, scope));
		if (items.length) obj._items = items.map(e => evalNode(e.value, scope));
		return obj;
	}

	function defineLazy(obj, key, get) {
		let done = false, val, busy = false;
		Object.defineProperty(obj, key, {
			enumerable: true, configurable: true,
			get() {
				if (!done) {
					if (busy) return undefined;
					busy = true;
					try { val = get(); } finally { busy = false; }
					done = true;
				}
				return val;
			},
		});
	}

	//// everything the previews read: the config as plain values, with the file's own variables available to the expressions
	function evaluate(P) {
		if (!P.ok) return { cfg: {}, scope: {} };
		const scope = Object.create(null);
		Object.assign(scope, {
			math: { floor: Math.floor, ceil: Math.ceil, max: Math.max, min: Math.min, abs: Math.abs, round: Math.round, sqrt: Math.sqrt },
			string: { rep: (s, n) => String(s).repeat(n), upper: s => String(s).toUpperCase(), lower: s => String(s).toLowerCase() },
			tostring: toLuaString,
			tonumber: v => { const n = Number(v); return isNaN(n) ? undefined : n; },
		});
		for (const name of Object.keys(P.vars)) {
			if (name === P.mainName) continue;
			defineLazy(scope, name, () => evalNode(P.vars[name].node, scope));
		}
		const cfg = {};
		for (const e of P.entries) defineLazy(cfg, e.key, () => evalNode(e.value, scope));
		scope[P.mainName] = cfg;
		return { cfg, scope };
	}

	// >> text edits
	function splice(src, s, e, text) { return src.slice(0, s) + text + src.slice(e); }

	//// the comment on the same line after a field
	function trailingComment(src, pos) {
		const eol = src.indexOf('\n', pos);
		const line = src.slice(pos, eol < 0 ? src.length : eol);
		const m = /^[ \t]*--(?!\[)-*\s*\/*\s*(.*)$/.exec(line);
		return m ? m[1].trim() : '';
	}

	//// the comment lines right above a field
	function leadingNote(src, pos) {
		const ls = src.lastIndexOf('\n', pos - 1) + 1;
		if (src.slice(ls, pos).trim() !== '') return '';
		const lines = [];
		let end = ls;
		while (end > 0) {
			const prevStart = end - 2 < 0 ? 0 : src.lastIndexOf('\n', end - 2) + 1;
			const line = src.slice(prevStart, end - 1);
			const m = /^\s*--(?!\[)-*\s*\/*\s*(.*)$/.exec(line);
			if (!m) break;
			lines.unshift(m[1].trim());
			end = prevStart;
			if (end === 0) break;
		}
		return lines.join(' ').trim();
	}

	//// adds a field / list item as the last thing in a table
	function insertEntry(src, table, text) {
		const edits = [];
		const last = table.entries[table.entries.length - 1];
		if (last && last.sepE === last.e) edits.push({ pos: last.e, text: ';' });
		const closeLineStart = src.lastIndexOf('\n', table.closeS - 1) + 1;
		const beforeClose = src.slice(closeLineStart, table.closeS);
		if (beforeClose.trim() === '') {
			const indent = beforeClose + '\t';
			edits.push({ pos: closeLineStart, text: text.split('\n').map(l => indent + l).join('\n') + '\n' });
		} else {
			edits.push({ pos: table.closeS, text: ' ' + text.replace(/\n\s*/g, ' ') + ' ' });
		}
		edits.sort((a, b) => b.pos - a.pos);
		let out = src;
		for (const ed of edits) out = splice(out, ed.pos, ed.pos, ed.text);
		return out;
	}

	function removeEntry(src, en) {
		const a = en.s, b = en.sepE;
		const ls = src.lastIndexOf('\n', a - 1) + 1;
		const eolIdx = src.indexOf('\n', b);
		const le = eolIdx < 0 ? src.length : eolIdx;
		const before = src.slice(ls, a), after = src.slice(b, le);
		if (before.trim() === '' && (after.trim() === '' || /^\s*--/.test(after))) return src.slice(0, ls) + src.slice(Math.min(le + 1, src.length));
		return src.slice(0, a) + src.slice(b);
	}

	//// swaps two neighbouring list items (a comes before b)
	function swapEntries(src, a, b) {
		const fix = (en) => {
			let t = src.slice(en.s, en.sepE);
			if (en.sepE === en.e) t += ';';
			return t;
		};
		const between = src.slice(a.sepE, b.s);
		return src.slice(0, a.s) + fix(b) + between + fix(a) + src.slice(b.sepE);
	}

	function lineAt(src, pos) {
		let line = 1;
		for (let i = 0; i < pos && i < src.length; i++) if (src[i] === '\n') line++;
		return line;
	}

	root.LuauConfig = {
		tokenize, parseProgram, resolve, evaluate, evalNode, evalExprText, interpolate, unquote, quote,
		splice, trailingComment, leadingNote, insertEntry, removeEntry, swapEntries, lineAt, toLuaString,
	};
	if (typeof module !== 'undefined') module.exports = root.LuauConfig;
})(typeof window !== 'undefined' ? window : globalThis);
