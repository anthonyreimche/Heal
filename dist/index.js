//#region src/rt.ts
var e, t;
function n(n) {
	t = n, e = n.react;
}
//#endregion
//#region src/heal-pyramid.ts
var r = class {
	widths = [];
	heights = [];
	levels = [];
	steps = /* @__PURE__ */ new Map();
	details = /* @__PURE__ */ new Map();
	constructor(e, t, n) {
		for (this.levels.push({
			w: t,
			h: n,
			data: e,
			stride: 4
		}), this.widths.push(t), this.heights.push(n);;) {
			let e = Math.floor(this.widths[this.widths.length - 1] / 2), t = Math.floor(this.heights[this.heights.length - 1] / 2);
			if (Math.min(e, t) < 1 || Math.max(e, t) < 32) break;
			this.widths.push(e), this.heights.push(t);
		}
	}
	get count() {
		return this.heights.length;
	}
	detail(e) {
		let t = this.details.get(e);
		if (t) return t;
		let n = [];
		for (let t = 0; t < e; t++) {
			let r = this.step(t);
			for (let n = t; n < e; n++) r = i(r, this.widths[n], this.widths[n + 1], this.heights[n + 1]);
			for (let e = 0; e < r.length; e++) r[e] = Math.log(r[e] + 9);
			n.push(r);
		}
		return this.details.set(e, n), n;
	}
	step(e) {
		let t = this.steps.get(e);
		if (t) return t;
		let { w: n, h: r, data: i, stride: a } = this.pixels(e), o = new Float32Array(n * r);
		for (let e = 0; e < n * r; e++) o[e] = (i[e * a] + i[e * a + 1] + i[e * a + 2]) / 3;
		let s = new Float32Array(n * r);
		for (let e = 0; e < r; e++) for (let t = 0; t < n; t++) {
			let i = e * n + t, a = n < 2 ? 0 : t + 1 < n ? o[i + 1] - o[i] : o[i] - o[i - 1], c = r < 2 ? 0 : e + 1 < r ? o[i + n] - o[i] : o[i] - o[i - n];
			s[i] = (a * a + c * c) / 2;
		}
		return this.steps.set(e, s), s;
	}
	pixels(e) {
		for (; this.levels.length <= e;) {
			let e = this.levels[this.levels.length - 1], t = this.widths[this.levels.length], n = this.heights[this.levels.length], r = new Float32Array(t * n * 3), i = e.stride;
			for (let a = 0; a < n; a++) for (let n = 0; n < t; n++) {
				let o = (2 * a * e.w + 2 * n) * i, s = o + e.w * i, c = (a * t + n) * 3;
				for (let t = 0; t < 3; t++) r[c + t] = (e.data[o + t] + e.data[o + i + t] + e.data[s + t] + e.data[s + i + t]) / 4;
			}
			this.levels.push({
				w: t,
				h: n,
				data: r,
				stride: 3
			});
		}
		return this.levels[e];
	}
};
function i(e, t, n, r) {
	let i = new Float32Array(n * r);
	for (let a = 0; a < r; a++) for (let r = 0; r < n; r++) {
		let o = 2 * a * t + 2 * r;
		i[a * n + r] = (e[o] + e[o + 1] + e[o + t] + e[o + t + 1]) / 4;
	}
	return i;
}
function a(e, t, n, r, i) {
	let a = Math.max(0, Math.floor(t)), o = Math.max(0, Math.floor(n)), s = Math.min(e.w - 1, Math.ceil(r)) - a + 1, c = Math.min(e.h - 1, Math.ceil(i)) - o + 1, l = Math.max(0, a - 2), u = Math.max(0, o - 2), d = Math.min(e.w - 1, a + s + 1) - l + 1, f = Math.min(e.h - 1, o + c + 1) - u + 1, p = new Float32Array(d * f);
	for (let t = 0; t < f; t++) for (let n = 0; n < d; n++) {
		let r = ((u + t) * e.w + l + n) * e.stride;
		p[t * d + n] = (e.data[r] + e.data[r + 1] + e.data[r + 2]) / 3;
	}
	let m = new Float32Array(d * f);
	for (let e = 0; e < f; e++) {
		let t = e * d;
		for (let e = 0; e < d; e++) m[t + e] = (p[t + Math.max(0, e - 1)] + 2 * p[t + e] + p[t + Math.min(d - 1, e + 1)]) / 4;
	}
	let h = new Float32Array(d * f);
	for (let e = 0; e < f; e++) {
		let t = Math.max(0, e - 1) * d, n = e * d, r = Math.min(f - 1, e + 1) * d;
		for (let e = 0; e < d; e++) h[n + e] = (m[t + e] + 2 * m[n + e] + m[r + e]) / 4;
	}
	let g = new Float32Array(s * c), _ = new Float32Array(s * c), v = new Float32Array(s * c), y = new Float32Array(s * c), b = new Float32Array(s * c);
	for (let t = 0; t < c; t++) {
		let n = o + t - u;
		for (let r = 0; r < s; r++) {
			let i = a + r - l, c = t * s + r, u = ((o + t) * e.w + a + r) * e.stride, p = e.data[u], m = e.data[u + 1], x = e.data[u + 2];
			g[c] = (p + m + x) / 3, _[c] = p - x, v[c] = (p + x) / 2 - m, y[c] = (h[n * d + Math.min(d - 1, i + 1)] - h[n * d + Math.max(0, i - 1)]) / 2, b[c] = (h[Math.min(f - 1, n + 1) * d + i] - h[Math.max(0, n - 1) * d + i]) / 2;
		}
	}
	return {
		x0: a,
		y0: o,
		w: s,
		h: c,
		L: g,
		A: _,
		B: v,
		gx: y,
		gy: b
	};
}
function o(e, t, n) {
	let r = e + n;
	return r <= 1e-9 ? {
		theta: 0,
		coherence: 0
	} : {
		theta: .5 * Math.atan2(2 * t, e - n),
		coherence: Math.sqrt((e - n) * (e - n) + 4 * t * t) / r
	};
}
//#endregion
//#region src/heal-region.ts
var s = .5, c = 3, l = 256, u = 128, d = 12, f = 96, p = 8, m = 0, h = 1, g = 2;
function _(e) {
	return e.shape === "brush" && e.dabs && e.dabs.length > 0 ? {
		kind: "brush",
		dabs: e.dabs
	} : {
		kind: "circle",
		x: e.dstX,
		y: e.dstY,
		radius: e.radius,
		feather: e.feather / 100
	};
}
var v = (e) => e.filter((e) => !e.erase), y = (e, t, n) => n - t >= 1 ? (1 - t - n) / 2 : Math.min(1 - n, Math.max(-t, e));
function b(e, t, n, r) {
	let i = _(e);
	if (i.kind === "circle") {
		let e = i.radius * (1 + i.feather);
		return {
			x: y(t, -e / r, e / r),
			y: y(n, -e, e)
		};
	}
	let a = v(i.dabs);
	if (a.length === 0) return {
		x: t,
		y: n
	};
	let o = Infinity, s = -Infinity, c = Infinity, l = -Infinity;
	for (let t of a) o = Math.min(o, t.x - e.dstX - t.radius / r), s = Math.max(s, t.x - e.dstX + t.radius / r), c = Math.min(c, t.y - e.dstY - t.radius), l = Math.max(l, t.y - e.dstY + t.radius);
	return {
		x: y(t, o, s),
		y: y(n, c, l)
	};
}
function x(e) {
	if (e.kind === "circle") return {
		x: e.x,
		y: e.y
	};
	let t = v(e.dabs), n = t.length > 0 ? t : e.dabs, r = 0, i = 0;
	for (let e of n) r += e.x, i += e.y;
	return {
		x: r / n.length,
		y: i / n.length
	};
}
function S(e) {
	if (e.kind === "circle") return e.radius;
	let t = 0;
	for (let n of v(e.dabs)) t = Math.max(t, n.radius);
	return t;
}
function C(e, t) {
	if (e.kind === "circle") return 2 * e.radius * (1 + e.feather);
	let n = v(e.dabs);
	if (n.length === 0) return 0;
	let r = Infinity;
	for (let e = 0; e < p; e++) {
		let i = e * Math.PI / p, a = Math.cos(i), o = Math.sin(i), s = Infinity, c = -Infinity;
		for (let e of n) {
			let n = e.x * t * a + e.y * o;
			s = Math.min(s, n - e.radius), c = Math.max(c, n + e.radius);
		}
		r = Math.min(r, c - s);
	}
	return r;
}
function w(e, t, n) {
	for (let r = 0; r < n.length; r++) if (e * n[r] <= d && t * n[r] <= f) return r;
	return n.length - 1;
}
function T(e, t, n, r, i, a, o) {
	let s = Math.max(0, Math.floor(e - i)), c = Math.max(0, Math.floor(t - i)), l = Math.min(a - 1, Math.ceil(n + i)), u = Math.min(o - 1, Math.ceil(r + i));
	if (l < s || u < c) return null;
	let d = l - s + 1, f = u - c + 1;
	return {
		x0: s,
		y0: c,
		w: d,
		h: f,
		margin: i,
		cls: new Uint8Array(d * f)
	};
}
function E(e, t, n) {
	let r = t - e.x0, i = n - e.y0;
	r >= 0 && i >= 0 && r < e.w && i < e.h && (e.cls[i * e.w + r] = g);
}
function ee(e, t, n, r) {
	let i = e.x * t - .5, a = e.y * n - .5, o = e.radius * n, s = o * (1 + e.feather), c = T(i - s, a - s, i + s, a + s, r + 2, t, n);
	if (!c) return null;
	let l = !1;
	for (let e = 0; e < c.h; e++) for (let t = 0; t < c.w; t++) {
		let n = Math.hypot(c.x0 + t - i, c.y0 + e - a), r = n < o ? g : n < s ? h : m;
		c.cls[e * c.w + t] = r, r === g && (l = !0);
	}
	return l || E(c, Math.round(i), Math.round(a)), c;
}
function te(e, t, n, r) {
	let i = Infinity, a = Infinity, o = -Infinity, c = -Infinity, l = 0;
	for (let r of v(e)) {
		let e = r.x * t - .5, s = r.y * n - .5, u = r.radius * n;
		i = Math.min(i, e - u), a = Math.min(a, s - u), o = Math.max(o, e + u), c = Math.max(c, s + u), l = Math.max(l, u);
	}
	if (o < i) return null;
	let u = T(i, a, o, c, l + r + 2, t, n);
	if (!u) return null;
	let d = new Float32Array(u.w * u.h);
	for (let r of e) {
		let e = r.x * t - .5, i = r.y * n - .5, a = r.radius * n;
		if (a <= 0) continue;
		let o = a * (1 - Math.max(0, Math.min(1, r.feather))), s = Math.max(0, Math.floor(e - a) - u.x0), c = Math.min(u.w - 1, Math.ceil(e + a) - u.x0), l = Math.max(0, Math.floor(i - a) - u.y0), f = Math.min(u.h - 1, Math.ceil(i + a) - u.y0);
		for (let t = l; t <= f; t++) for (let n = s; n <= c; n++) {
			let s = Math.hypot(u.x0 + n - e, u.y0 + t - i), c = s <= o ? 1 : s < a ? (a - s) / (a - o) : 0;
			if (c <= 0) continue;
			let l = t * u.w + n;
			d[l] = r.erase ? d[l] * (1 - c) : Math.max(d[l], c);
		}
	}
	let f = -1, p = 0;
	for (let e = 0; e < d.length; e++) {
		let t = d[e];
		u.cls[e] = t >= s ? g : t > 0 ? h : m, t > p && (p = t, f = e);
	}
	return p <= 0 ? null : (p < s && (u.cls[f] = g), u);
}
var ne = 0x56bc75e2d63100000;
function D(e) {
	let { w: t, h: n, cls: r } = e, i = new Float64Array(t * n);
	for (let e = 0; e < i.length; e++) i[e] = r[e] === g ? 0 : ne;
	let a = Math.max(t, n), o = new Float64Array(a), s = new Float64Array(a), c = new Float64Array(a + 1), l = new Int32Array(a);
	for (let e = 0; e < t; e++) {
		for (let r = 0; r < n; r++) o[r] = i[r * t + e];
		O(o, n, s, l, c);
		for (let r = 0; r < n; r++) i[r * t + e] = s[r];
	}
	for (let e = 0; e < n; e++) {
		for (let n = 0; n < t; n++) o[n] = i[e * t + n];
		O(o, t, s, l, c);
		for (let n = 0; n < t; n++) i[e * t + n] = s[n];
	}
	let u = new Float32Array(t * n);
	for (let e = 0; e < u.length; e++) u[e] = Math.sqrt(i[e]);
	return u;
}
function O(e, t, n, r, i) {
	let a = 0;
	r[0] = 0, i[0] = -Infinity, i[1] = Infinity;
	for (let n = 1; n < t; n++) {
		let t = (e[n] + n * n - (e[r[a]] + r[a] * r[a])) / (2 * (n - r[a]));
		for (; t <= i[a];) a--, t = (e[n] + n * n - (e[r[a]] + r[a] * r[a])) / (2 * (n - r[a]));
		a++, r[a] = n, i[a] = t, i[a + 1] = Infinity;
	}
	a = 0;
	for (let o = 0; o < t; o++) {
		for (; i[a + 1] < o;) a++;
		let t = o - r[a];
		n[o] = t * t + e[r[a]];
	}
}
function k(e, t, n, r) {
	if (n <= r) return !0;
	let i = Math.imul(e, 668265261) ^ Math.imul(t, 374761393);
	return i = Math.imul(i ^ i >>> 15, 2246822507), i ^= i >>> 13, (i >>> 0) / 4294967296 < r / n;
}
function A(e, t) {
	let n = new Int32Array(e.h + 1), r = [];
	for (let i = 0; i < e.h; i++) {
		n[i] = r.length;
		let a = i * e.w;
		for (let n = 0; n < e.w; n++) {
			if (e.cls[a + n] < t) continue;
			let i = n;
			for (; n + 1 < e.w && e.cls[a + n + 1] >= t;) n++;
			r.push(e.x0 + i, e.x0 + n);
		}
	}
	return n[e.h] = r.length, {
		y0: e.y0,
		h: e.h,
		start: n,
		xs: Int32Array.from(r)
	};
}
function j(e, t, n, r) {
	let i = Math.max(e.y0, t.y0 - r), a = Math.min(e.y0 + e.h, t.y0 + t.h - r);
	for (let o = i; o < a; o++) {
		let i = e.start[o - e.y0], a = e.start[o - e.y0 + 1], s = t.start[o + r - t.y0], c = t.start[o + r - t.y0 + 1];
		for (; i < a && s < c;) if (e.xs[i + 1] + n < t.xs[s]) i += 2;
		else if (t.xs[s + 1] < e.xs[i] + n) s += 2;
		else return !0;
	}
	return !1;
}
function M(e, t, n, r) {
	let i = Math.max(e.y0, t.y0 - r), a = Math.min(e.y0 + e.h, t.y0 + t.h - r), o = 0;
	for (let s = i; s < a; s++) {
		let i = e.start[s - e.y0], a = e.start[s - e.y0 + 1], c = t.start[s + r - t.y0], l = t.start[s + r - t.y0 + 1];
		for (; i < a && c < l;) {
			let r = Math.max(e.xs[i] + n, t.xs[c]), a = Math.min(e.xs[i + 1] + n, t.xs[c + 1]);
			a >= r && (o += a - r + 1), e.xs[i + 1] + n < t.xs[c + 1] ? i += 2 : c += 2;
		}
	}
	return o;
}
var N = () => ({
	minDx: Infinity,
	maxDx: -Infinity,
	minDy: Infinity,
	maxDy: -Infinity
});
function P(e, t, n) {
	e.minDx = Math.min(e.minDx, t), e.maxDx = Math.max(e.maxDx, t), e.minDy = Math.min(e.minDy, n), e.maxDy = Math.max(e.maxDy, n);
}
function re(e, t, n) {
	let r = Math.max(c, S(e) * n), i = e.kind === "circle" ? ee(e, t, n, r) : te(e.dabs, t, n, r);
	if (!i) return null;
	let a = D(i), o = 0, s = 0;
	for (let e = 0; e < i.cls.length; e++) i.cls[e] === g ? o++ : i.cls[e] === h && (s = Math.max(s, a[e]));
	if (o === 0) return null;
	let d = s + r, f = 0;
	for (let e = 0; e < i.cls.length; e++) i.cls[e] !== g && a[e] <= d && f++;
	if (f === 0) return null;
	let p = x(e), _ = p.x * t - .5, v = p.y * n - .5, y = [], b = [], C = [], w = [], T = N(), E = N(), ne = N(), O = 0, j = 0, M = 0;
	for (let e = 0; e < i.h; e++) for (let t = 0; t < i.w; t++) {
		let n = e * i.w + t, r = i.cls[n], s = r !== g && a[n] <= d;
		if (r === m && !s) continue;
		let c = i.x0 + t, p = i.y0 + e, h = c - _, x = p - v, S = Math.hypot(h, x);
		P(T, h, x), O = Math.max(O, S), r !== m && (w.push(c, p), P(E, h, x), j = Math.max(j, S)), r === g && (P(ne, h, x), M = Math.max(M, S), k(c, p, o, u) && y.push(c, p)), s && k(c, p, f, l) && (b.push(c, p), C.push(1 - a[n] / (d + 1)));
	}
	return y.length === 0 || b.length === 0 ? null : {
		ax: _,
		ay: v,
		bandPx: r,
		interior: Int32Array.from(y),
		band: Int32Array.from(b),
		bandWeight: Float32Array.from(C),
		copied: Int32Array.from(w),
		copiedRuns: A(i, h),
		interiorRuns: A(i, g),
		bounds: T,
		copiedBounds: E,
		interiorBounds: ne,
		reach: O,
		copiedReach: j,
		interiorReach: M,
		distToInterior: (e, t) => {
			let n = Math.round(e) - i.x0, r = Math.round(t) - i.y0;
			return n < 0 || r < 0 || n >= i.w || r >= i.h ? i.margin : a[r * i.w + n];
		}
	};
}
//#endregion
//#region src/heal-source.ts
var F = null, I = 0, L = 0, R = null, z = null;
function B(e, t, n) {
	F = e, I = t, L = n;
	let i = t > 0 && n > 0;
	R = i ? new r(V(e), t, n) : null, z = i ? new r(e, t, n) : null;
}
function V(e) {
	let t = /* @__PURE__ */ new Float64Array(256);
	for (let n = 0; n < e.length; n += 4) t[e[n]]++, t[e[n + 1]]++, t[e[n + 2]]++;
	let n = e.length / 4 * 3, r = /* @__PURE__ */ new Uint8ClampedArray(256), i = 0;
	for (let e = 0; e < 256; e++) r[e] = Math.round(255 * (i + t[e] / 2) / n), i += t[e];
	let a = new Uint8ClampedArray(e.length);
	for (let t = 0; t < e.length; t += 4) a[t] = r[e[t]], a[t + 1] = r[e[t + 1]], a[t + 2] = r[e[t + 2]], a[t + 3] = 255;
	return a;
}
function H(e, t) {
	let n = Math.min(I - 1, Math.max(0, e * I - .5)), r = Math.min(L - 1, Math.max(0, t * L - .5)), i = Math.floor(n), a = Math.floor(r), o = Math.min(I - 1, i + 1), s = Math.min(L - 1, a + 1), c = n - i, l = r - a, u = (a * I + i) * 4, d = (a * I + o) * 4, f = (s * I + i) * 4, p = (s * I + o) * 4, m = [
		0,
		0,
		0
	];
	for (let e = 0; e < 3; e++) {
		let t = F[u + e] + (F[d + e] - F[u + e]) * c, n = F[f + e] + (F[p + e] - F[f + e]) * c;
		m[e] = t + (n - t) * l;
	}
	return m;
}
function ie(e, t, n, r, i, a) {
	if (!F || I === 0 || L === 0) return {
		r: 0,
		g: 0,
		b: 0
	};
	let o = Math.max(i * 1.4, .01), s = 0, c = 0, l = 0, u = 0, d = 0, f = 0;
	for (let i = 0; i < 12; i++) {
		let p = i / 12 * Math.PI * 2, m = Math.cos(p) * o / a, h = Math.sin(p) * o, [g, _, v] = H(e + m, t + h), [y, b, x] = H(n + m, r + h);
		s += g, c += _, l += v, u += y, d += b, f += x;
	}
	let p = (e) => Math.max(-.5, Math.min(.5, e / 12 / 255));
	return {
		r: p(s - u),
		g: p(c - d),
		b: p(l - f)
	};
}
var ae = 16;
function U(e, t, n, r) {
	let i = e.filter((e) => !e.erase);
	if (!F || I === 0 || L === 0 || i.length === 0) return {
		r: 0,
		g: 0,
		b: 0
	};
	let a = (e, t) => i.some((n) => Math.hypot((e - n.x) * r, t - n.y) < n.radius), o = Math.max(1, Math.ceil(i.length / ae)), s = 0, c = 0, l = 0, u = 0, d = 0, f = 0, p = 0;
	for (let e = 0; e < i.length; e += o) {
		let o = i[e], m = Math.max(o.radius * 1.4, .01);
		for (let e = 0; e < 12; e++) {
			let i = e / 12 * Math.PI * 2, h = o.x + Math.cos(i) * m / r, g = o.y + Math.sin(i) * m;
			if (a(h, g)) continue;
			let [_, v, y] = H(h, g), [b, x, S] = H(h + t, g + n);
			c += _, l += v, u += y, d += b, f += x, p += S, s++;
		}
	}
	if (s === 0) return {
		r: 0,
		g: 0,
		b: 0
	};
	let m = (e) => Math.max(-.5, Math.min(.5, e / s / 255));
	return {
		r: m(c - d),
		g: m(l - f),
		b: m(u - p)
	};
}
var oe = () => I > 0 && L > 0 ? I / L : null, se = 2, ce = .5, le = 1, ue = 1, de = .005, fe = 2, pe = 2, me = {
	heal: .02,
	clone: 1.5
}, he = 9, W = 1.5, ge = Math.log(2), _e = 25, ve = 32, ye = 2.5, be = 12, xe = 4, Se = 4, Ce = 1.5, we = .2, Te = 2, Ee = .3, De = 2, Oe = .4, ke = 16, Ae = 32, G = 16, je = 8, Me = 10, Ne = 72, Pe = 64, Fe = 32, Ie = 16, Le = .25, Re = 3, ze = 32, Be = [
	[-1, -1],
	[0, -1],
	[1, -1],
	[-1, 0],
	[1, 0],
	[-1, 1],
	[0, 1],
	[1, 1]
], Ve = [
	.85,
	.92,
	1.09,
	1.18
], He = .3, Ue = [5, 2.5], We = Math.PI / 4, Ge = .85, Ke = [.5, .25], qe = 1e-6, K = /* @__PURE__ */ new Float64Array(8), q = /* @__PURE__ */ new Float64Array(2), Je = new Float64Array(je), Ye = /* @__PURE__ */ new Float64Array(24), Xe = /* @__PURE__ */ new Float64Array(24), J = /* @__PURE__ */ new Float64Array(6), Y = /* @__PURE__ */ new Float64Array(6), Ze = /* @__PURE__ */ new Float64Array(), Qe = /* @__PURE__ */ new Float64Array(), $e = /* @__PURE__ */ new Float64Array();
function et(e, t, n, r, i, a) {
	if (a) return e[i * t + r];
	let o = Math.min(t - 1, Math.max(0, r)), s = Math.min(n - 1, Math.max(0, i)), c = Math.floor(o), l = Math.floor(s), u = Math.min(t - 1, c + 1), d = Math.min(n - 1, l + 1), f = o - c, p = e[l * t + c] + (e[l * t + u] - e[l * t + c]) * f;
	return p + (e[d * t + c] + (e[d * t + u] - e[d * t + c]) * f - p) * (s - l);
}
function tt(e, t, n, r, i) {
	if (r) {
		let r = (n - e.y0) * e.w + (t - e.x0);
		K[0] = e.L[r], K[1] = e.A[r], K[2] = e.B[r], K[3] = e.gx[r], K[4] = e.gy[r], i && (K[5] = i.L[r], K[6] = i.A[r], K[7] = i.B[r]);
		return;
	}
	let a = Math.min(e.w - 1, Math.max(0, t - e.x0)), o = Math.min(e.h - 1, Math.max(0, n - e.y0)), s = Math.floor(a), c = Math.floor(o), l = Math.min(e.w - 1, s + 1), u = Math.min(e.h - 1, c + 1), d = a - s, f = o - c, p = c * e.w + s, m = c * e.w + l, h = u * e.w + s, g = u * e.w + l, _ = (1 - d) * (1 - f), v = d * (1 - f), y = (1 - d) * f, b = d * f, x = (e) => e[p] * _ + e[m] * v + e[h] * y + e[g] * b;
	K[0] = x(e.L), K[1] = x(e.A), K[2] = x(e.B), K[3] = x(e.gx), K[4] = x(e.gy), i && (K[5] = x(i.L), K[6] = x(i.A), K[7] = x(i.B));
}
function nt(e, t, n, r, i, a) {
	if (t.angle === 0 && t.scale === 1) {
		q[0] = i + t.tx, q[1] = a + t.ty;
		return;
	}
	let o = i - e.ax, s = a - e.ay, c = 1 / t.scale;
	q[0] = e.ax + t.tx + (n * o + r * s) * c, q[1] = e.ay + t.ty + (-r * o + n * s) * c;
}
function rt(e, t, n, r) {
	let { rr: i } = e, a = i.ax + t.tx, o = i.ay + t.ty, s = e.w - 1 + qe, c = e.h - 1 + qe;
	if (n) {
		let e = r ? i.copiedBounds : i.bounds;
		return a + e.minDx >= -1e-6 && a + e.maxDx <= s && o + e.minDy >= -1e-6 && o + e.maxDy <= c;
	}
	let l = (r ? i.copiedReach : i.reach) / t.scale;
	return a - l >= -1e-6 && a + l <= s && o - l >= -1e-6 && o + l <= c;
}
function it(e, t, n) {
	let { rr: r } = e;
	if (Math.hypot(t.tx, t.ty) > r.interiorReach + r.copiedReach / t.scale + 2) return !1;
	if (n) {
		let e = r.copiedBounds, n = r.interiorBounds;
		return t.tx + e.maxDx < n.minDx - 1 || t.tx + e.minDx > n.maxDx + 1 || t.ty + e.maxDy < n.minDy - 1 || t.ty + e.minDy > n.maxDy + 1 ? !1 : j(r.copiedRuns, r.interiorRuns, Math.round(t.tx), Math.round(t.ty));
	}
	let i = Math.cos(t.angle), a = Math.sin(t.angle), o = 1 + Math.SQRT1_2;
	for (let e = 0; e < r.copied.length; e += 2) if (nt(r, t, i, a, r.copied[e], r.copied[e + 1]), r.distToInterior(q[0], q[1]) < o) return !0;
	return !1;
}
function at(e, t, n) {
	return Math.max(0, Math.log((e + he) / (t + he)) - Math.log(n));
}
function ot(e, t, n, r) {
	let i = Math.max(0, (r - we) / .8), a = (Se / W) ** i;
	return at(e, t, W * a) + at(e, n, Ce * a);
}
function st(e, t, n, r, i) {
	let { rr: a, crop: o } = e, s = t.angle === 0 && t.scale === 1;
	if (!rt(e, t, s, i) || it(e, t, s)) return Infinity;
	let c = Math.cos(t.angle), l = Math.sin(t.angle), u = 1 / t.scale, d = e.w - 1, f = e.h - 1;
	Je.fill(0), Ye.fill(0), Xe.fill(0);
	let p = 0, m = 0, h = 0, g = 0, _ = 0, v = 0, y = 0, b = 0, x = 0, S = 0, C = 0, w = 0, T = 0, E = 0, ee = 0, te = 0, ne = 0, D = e.fine.length;
	Ze.length < D && (Ze = new Float64Array(D), Qe = new Float64Array(D), $e = new Float64Array(D)), Ze.fill(0), Qe.fill(0), $e.fill(0);
	let O = 0, k = a.band.length / 2;
	for (let r = 0; r < k; r += n) {
		let n = e.bandWeight[r];
		if (n === 0) continue;
		nt(a, t, c, l, a.band[2 * r], a.band[2 * r + 1]);
		let k = q[0], A = q[1];
		if (i && (k < 0 || A < 0 || k > d || A > f)) continue;
		tt(o, k, A, s, e.raw);
		for (let t = 0; t < D; t++) {
			let i = e.destFine[r * D + t], a = et(e.fine[t], e.w, e.h, k, A, s);
			Ze[t] += n * i, Qe[t] += n * a, O += n * Math.max(0, Math.abs(a - i) - ge);
		}
		let j = 8 * r, M = e.dest[j], N = e.dest[j + 1], P = e.dest[j + 2], re = e.dest[j + 3], F = e.dest[j + 4], I = K[0], L = K[1], R = K[2], z = (c * K[3] - l * K[4]) * u, B = (l * K[3] + c * K[4]) * u;
		p += n, v += n * M, y += n * N, b += n * P, x += n * I, S += n * L, C += n * R, w += n * e.dest[j + 5], T += n * e.dest[j + 6], E += n * e.dest[j + 7], ee += n * K[5], te += n * K[6], ne += n * K[7], _ += n * (I * I + L * L + R * R), m += n * (re * re + F * F), h += n * (z * z + B * B), g += n * (re * z + F * B);
		let V = e.sector[r];
		Je[V] += n, Ye[3 * V] += n * M, Ye[3 * V + 1] += n * N, Ye[3 * V + 2] += n * P, Xe[3 * V] += n * I, Xe[3 * V + 1] += n * L, Xe[3 * V + 2] += n * R;
	}
	if (p <= 0) return Infinity;
	J[0] = v / p, J[1] = y / p, J[2] = b / p, J[3] = x / p, J[4] = S / p, J[5] = C / p, Y[0] = w / p, Y[1] = T / p, Y[2] = E / p, Y[3] = ee / p, Y[4] = te / p, Y[5] = ne / p;
	let A = m / p, j = h / p, M = m > 1e-9 && h > 1e-9 ? g / Math.sqrt(m * h) : 0, N = A / (A + he) * (1 - M), P = 0, re = 0, F = 0;
	for (let e = 0; e < je; e++) {
		let t = Je[e];
		if (!(t <= 0)) {
			for (let n = 0; n < 3; n++) {
				let r = Ye[3 * e + n] / t - J[n], i = Xe[3 * e + n] / t - J[3 + n];
				P += t * r * r, re += t * (r - i) * (r - i);
			}
			F += t;
		}
	}
	let I = re / F / (P / F + _e), L = Y[0] - Y[3], R = Y[1] - Y[4], z = Y[2] - Y[5], B = Math.sqrt(L * L + R * R + z * z) / ve, V = Math.max(0, _ / p - (J[3] * J[3] + J[4] * J[4] + J[5] * J[5])), H = ye * Math.sqrt(V) + be, ie = 0, ae = 0, U = 0, oe = a.interior.length / 2;
	for (let n = 0; n < oe; n += r) {
		nt(a, t, c, l, a.interior[2 * n], a.interior[2 * n + 1]), tt(o, q[0], q[1], s);
		for (let t = 0; t < D; t++) $e[t] += et(e.fine[t], e.w, e.h, q[0], q[1], s);
		ie += (K[3] * K[3] + K[4] * K[4]) * u * u;
		let r = K[0] - J[3], i = K[1] - J[4], d = K[2] - J[5], f = Math.sqrt(r * r + i * i + d * d);
		f > H && (ae += (f - H) / H), U++;
	}
	let me = U > 0 ? ie / U : j, Se = Math.max(at(j, A, W), at(A, j, W)) + at(A, me, W), Ce = U > 0 ? xe * ae / U : 0, we = ot(me, j, A, M), Te = 0;
	if (D > 0) {
		let e = 0;
		for (let t = 0; t < D; t++) {
			let n = Math.max(Ze[t], Qe[t]) / p, r = U > 0 ? $e[t] / U : n;
			e += Math.max(0, r - n - Math.log(W));
		}
		Te = (O / p + e) / D;
	}
	let Ee = Math.hypot(t.tx, t.ty), De = Ee / a.bandPx, Oe = Math.max(0, Ee - e.escapePx) / e.h;
	return se * N + ce * Se + le * I + e.meanWeight * B + ue * (Ce + we) + de * De + fe * Oe + pe * Te;
}
var ct = (e, t, n) => {
	let r = (e, t) => Math.min(15, Math.max(0, Math.floor(e / t)));
	return (r(e, ke) * G + r(t + 256, Ae)) * G + r(n + 256, Ae);
};
function lt(e, t) {
	let n = Math.floor(t / 256), r = Math.floor(t / G) % G, i = t % G, a = 0;
	for (let t = -1; t <= 1; t++) for (let o = -1; o <= 1; o++) for (let s = -1; s <= 1; s++) {
		let c = n + t, l = r + o, u = i + s;
		c >= 0 && l >= 0 && u >= 0 && c < G && l < G && u < G && (a += e[(c * G + l) * G + u]);
	}
	return a;
}
function ut(e, t, n) {
	let r = e.band.length / 2, i = e.interior.length / 2, a = new Float64Array(256 * G), o = new Float64Array(256 * G);
	for (let n = 0; n < i; n++) tt(t, e.interior[2 * n], e.interior[2 * n + 1], !0), a[ct(K[0], K[1], K[2])] += 1 / i;
	let s = 0;
	for (let t = 0; t < r; t++) s += e.bandWeight[t];
	for (let t = 0; t < r; t++) o[ct(n[8 * t], n[8 * t + 1], n[8 * t + 2])] += e.bandWeight[t] / s;
	let c = new Uint8Array(a.length);
	for (let e = 0; e < a.length; e++) {
		let t = lt(a, e);
		if (t === 0) continue;
		let n = lt(o, e);
		n <= Ee && t >= Te * n && (c[e] = 1);
	}
	let l = (e, n) => {
		let r = e - t.x0, i = n - t.y0;
		if (r < 0 || i < 0 || r >= t.w || i >= t.h) return !1;
		let a = i * t.w + r;
		return c[ct(t.L[a], t.A[a], t.B[a])] === 1;
	}, u = Float32Array.from(e.bandWeight), d = s;
	for (let t = 0; t < r; t++) {
		let n = e.band[2 * t], r = e.band[2 * t + 1], i = !1;
		for (let e = -2; e <= De && !i; e++) for (let t = -2; t <= De && !i; t++) i = l(n + t, r + e);
		i && (d -= u[t], u[t] = 0);
	}
	return d < Oe * s ? e.bandWeight : u;
}
function dt(e, t, n, r, i, a, o, s, c, l) {
	let u = e.band.length / 2, d = new Float32Array(8 * u), f = new Float32Array(u * l.length), p = new Uint8Array(u);
	for (let i = 0; i < u; i++) {
		let a = e.band[2 * i], o = e.band[2 * i + 1];
		tt(t, a, o, !0, n), d.set(K, 8 * i);
		for (let e = 0; e < l.length; e++) f[i * l.length + e] = l[e][o * r + a];
		let s = (Math.atan2(o - e.ay, a - e.ax) + Math.PI) / (2 * Math.PI);
		p[i] = Math.min(7, Math.floor(s * je));
	}
	let m = ut(e, t, d), h = ht(e, t, m, r, i, 0, 0, !1);
	return {
		rr: e,
		crop: t,
		raw: n,
		w: r,
		h: i,
		window: a,
		escapePx: o,
		meanWeight: me[s],
		rotatable: c,
		dest: d,
		sector: p,
		bandWeight: m,
		fine: l,
		destFine: f,
		destTheta: h.theta,
		destCoherence: h.coherence
	};
}
function ft(e, t, n, r) {
	let i = st(t, n, 1, 1, r);
	return i < e.cost ? {
		...n,
		cost: i
	} : e;
}
function pt(e, t, n, r = 1) {
	let i = {
		...t,
		cost: st(e, t, 1, 1, n)
	};
	for (let t = 0; t < ze; t++) {
		let t = i;
		for (let [a, o] of Be) {
			let s = i.tx + a * r, c = i.ty + o * r;
			s * s + c * c > e.window * e.window || (t = ft(t, e, {
				tx: s,
				ty: c,
				angle: i.angle,
				scale: i.scale
			}, n));
		}
		if (t === i) break;
		i = t;
	}
	return i;
}
var mt = (e) => Math.atan2(Math.sin(e), Math.cos(e));
function ht(e, t, n, r, i, a, s, c) {
	let l = 0, u = 0, d = 0;
	for (let o = 0; o < e.band.length / 2; o++) {
		let f = e.band[2 * o] + a, p = e.band[2 * o + 1] + s;
		if (c && (f < 0 || p < 0 || f > r - 1 || p > i - 1)) continue;
		tt(t, f, p, !0);
		let m = n[o];
		l += m * K[3] * K[3], u += m * K[3] * K[4], d += m * K[4] * K[4];
	}
	return o(l, u, d);
}
function gt(e, t, n) {
	let r = ht(e.rr, e.crop, e.bandWeight, e.w, e.h, t.tx, t.ty, n);
	if (e.destCoherence < He || r.coherence < He) return t;
	let i = e.destTheta - r.theta, a = [i, i + Math.PI].map((e) => ({
		tx: t.tx,
		ty: t.ty,
		angle: mt(e),
		scale: 1
	})).filter((e) => Math.abs(e.angle) <= We);
	if (a.length === 0) return t;
	let o = a.map((t) => st(e, t, 1, 1, n)), s = (o.every((e) => e === Infinity) ? a : [a[o.indexOf(Math.min(...o))]]).map((t) => pt(e, t, n)).reduce((e, t) => t.cost < e.cost ? t : e);
	for (let t of Ue) {
		let r = s.angle;
		for (let i of [-t, t]) {
			let t = mt(r + i * Math.PI / 180);
			Math.abs(t) <= We && (s = ft(s, e, {
				tx: s.tx,
				ty: s.ty,
				angle: t,
				scale: 1
			}, n));
		}
	}
	return s = pt(e, s, n), s.cost > Ge * t.cost ? t : s.angle === 0 ? s : _t(e, s, n);
}
function _t(e, t, n) {
	let r = t;
	for (let t of Ke) r = pt(e, r, n, t);
	return r;
}
function vt(e, t, n) {
	let r = t;
	for (let i of Ve) r = ft(r, e, {
		tx: t.tx,
		ty: t.ty,
		angle: t.angle,
		scale: i
	}, n);
	return r === t ? t : (r = pt(e, r, n), r.cost <= Ge * t.cost ? r : t);
}
function yt(e, t, n) {
	return e.destCoherence < He ? t : vt(e, gt(e, t, n), n);
}
function bt(e, t) {
	let { rr: n, window: r } = e, i = Math.max(1, Math.round(n.bandPx / 3), Math.ceil(2 * r / Ne)), a = Math.max(1, Math.floor(n.band.length / 2 / Pe)), o = Math.max(1, Math.floor(n.interior.length / 2 / Fe)), s = Math.floor(r / i) * i, c = [];
	for (let n = -s; n <= s; n += i) for (let l = -s; l <= s; l += i) {
		if (l * l + n * n > r * r) continue;
		let i = {
			tx: l,
			ty: n,
			angle: 0,
			scale: 1
		}, s = st(e, i, a, o, t);
		s < Infinity && c.push({
			...i,
			cost: s
		});
	}
	return c.sort((e, t) => e.cost - t.cost);
}
function xt(e, t, n) {
	let { rr: r } = e, i = [];
	for (let e of t) if (i.every((t) => Math.hypot(t.tx - e.tx, t.ty - e.ty) >= r.bandPx) && i.push(e), i.length === Ie) break;
	let a = null, o = /* @__PURE__ */ new Set();
	for (let t of i) {
		let r = pt(e, t, n), i = `${r.tx},${r.ty}`;
		if (o.has(i)) continue;
		o.add(i);
		let s = e.rotatable ? yt(e, r, n) : r;
		(!a || s.cost < a.cost) && (a = s);
	}
	return a;
}
function St(e, t, n) {
	let r = M(e.interiorRuns, e.interiorRuns, 0, 0);
	return M(e.interiorRuns, e.interiorRuns, Math.round(n.tx - t.tx), Math.round(n.ty - t.ty)) <= Le * r;
}
function Ct(e, t, n, r, i) {
	let a = [n], o = 0;
	for (let n of t) {
		if (a.length >= r || o >= Re * r) break;
		if (!a.every((t) => St(e.rr, t, n))) continue;
		o++;
		let t = pt(e, n, i), s = e.rotatable ? yt(e, t, i) : t;
		a.every((t) => St(e.rr, t, s)) && a.push(s);
	}
	return [n, ...a.slice(1).sort((e, t) => e.cost - t.cost)];
}
function wt(e, t, n) {
	return [
		e + n / 3 + t / 2,
		e - 2 * n / 3,
		e + n / 3 - t / 2
	];
}
function Tt(e, t, n) {
	st(e, t, 1, 1, n);
	let r = wt(Y[0], Y[1], Y[2]), i = wt(Y[3], Y[4], Y[5]), a = (e) => Math.max(-.5, Math.min(.5, (r[e] - i[e]) / 255));
	return {
		x: (e.rr.ax + t.tx + .5) / e.w,
		y: (e.rr.ay + t.ty + .5) / e.h,
		angle: t.angle,
		scale: t.scale,
		r: a(0),
		g: a(1),
		b: a(2)
	};
}
function Et(e, t) {
	return Dt(e, t, 1)[0] ?? null;
}
function Dt(e, t, n) {
	if (!R || !z) return [];
	let r = C(e, R.widths[0] / R.heights[0]), i = w(S(e), r, R.heights), o = R.widths[i], s = R.heights[i], c = re(e, o, s);
	if (!c) return [];
	let l = r * s + Me * c.bandPx, u = e.kind === "circle" ? c.reach / Ve[0] : 0, d = c.bounds, f = (e) => a(e.pixels(i), c.ax + Math.min(d.minDx, -u) - l - 2, c.ay + Math.min(d.minDy, -u) - l - 2, c.ax + Math.max(d.maxDx, u) + l + 2, c.ay + Math.max(d.maxDy, u) + l + 2), p = dt(c, f(R), f(z), o, s, l, r * s, t, e.kind === "circle", R.detail(i)), m = !1, h = bt(p, m), g = xt(p, h, m);
	return g ||= (m = !0, h = bt(p, m), xt(p, h, m)), g ? (n > 1 ? Ct(p, h, g, n, m) : [g]).map((e) => Tt(p, e, m)) : [];
}
//#endregion
//#region src/stages.ts
var Ot = "safelight.heal.retouch", kt = (e) => e === 1 ? "clamp(textureLod(uImage, sUv, 0.0).rgb + corr, 0.0, 1.0);" : "textureLod(uImage, sUv, 0.0).rgb + corr;\n    // A display-encoded source holds nothing outside [0, 1], and its decode\n    // (srgbToLinear) is undefined below -0.055, which the correction can reach.\n    if (!uLinear) srcCol = clamp(srcCol, 0.0, 1.0);", At = (e) => `// ---- Retouch: spot heal / clone -------------------------------------------
// Closed-form gradient-domain (membrane) correction for a heal spot. Samples the
// boundary mismatch (destination - source) just outside the disc and interpolates
// it across the interior with inverse-distance (Shepard) weights — a smooth
// low-frequency field that makes the copied source meet its surroundings
// seamlessly even across a tone gradient. This is the per-pixel generalisation of
// the single mean-colour offset carried in uSpotTint. Both terms sample uImage so
// the correction stays in source space (it is added to the source patch, then the
// whole patched image is developed downstream — matching the flat-tint path).
vec3 membraneCorrection(vec2 dst, vec2 src, vec4 tc, float radius, vec2 uv) {
  vec2 q = vec2((uv.x - dst.x) * uImageAspect, uv.y - dst.y); // pixel in aspect space
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  const int N = 16;
  for (int k = 0; k < N; k++) {
    float a = (float(k) + 0.5) / float(N) * 6.2831853;
    vec2 e = vec2(cos(a), sin(a)) * radius * 1.04;       // boundary point (aspect space)
    vec2 dUv = clamp(dst + vec2(e.x / uImageAspect, e.y), 0.0, 1.0);
    // Same inverse rotate+scale the patch fetch uses, so the source boundary point
    // corresponds to the same place in the copied texture.
    float rx = (tc.x * e.x + tc.y * e.y) * tc.z;
    float ry = (-tc.y * e.x + tc.x * e.y) * tc.z;
    vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
    // Explicit LOD: this runs in divergent control flow (inside the per-spot
    // branch), where auto-LOD derivatives are undefined and sample wrong mips.
    vec3 delta = textureLod(uImage, dUv, 0.0).rgb - textureLod(uImage, sUv, 0.0).rgb;
    float dist = length(q - e) + 1e-3;
    float w = 1.0 / (dist * dist);                        // mean-value-style weighting
    acc += delta * w;
    wsum += w;
  }
  return acc / max(wsum, 1e-4);
}

vec3 applyRetouch(vec2 uv, vec3 base) {
  vec3 c = base;
  for (int i = 0; i < MAX_SPOTS; i++) {
    if (i >= uSpotCount) break;
    vec4 a = uSpotA[i];
    vec4 b = uSpotB[i];
    vec2 dst = a.xy;
    vec2 src = a.zw;                  // source-patch centre
    vec4 tc = uSpotC[i];             // cosA, sinA, 1/scale
    float radius = max(b.x, 1e-4);
    float feather = b.y;
    float opacity = b.z;
    // Offset from the spot centre in image-height units (aspect-corrected so the
    // disc stays round on screen).
    float dx = (uv.x - dst.x) * uImageAspect;
    float dy = uv.y - dst.y;
    float dist = length(vec2(dx, dy));
    // The marked radius is fully replaced, so the blemish is removed outright;
    // feather softens the seam by fading out *beyond* the radius rather than
    // carving into the core (which only made the blemish go lighter, not gone).
    // feather=0 -> hard edge; feather=1 -> blend out to 2x the radius.
    float edge = radius * (1.0 + feather);
    if (dist >= edge) continue;
    float w = opacity * (1.0 - smoothstep(radius, edge, dist));
    if (w <= 0.0) continue;
    // Fetch the source with the inverse rotation+scale, so the patch lands
    // rotated by +angle and scaled by +scale to match the surrounding texture.
    float rx = (tc.x * dx + tc.y * dy) * tc.z;
    float ry = (-tc.y * dx + tc.x * dy) * tc.z;
    vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
    // Recolour toward the destination's surroundings so the seam disappears. Heal
    // spots (b.w > 0.5) use the per-pixel gradient-domain membrane; clone spots —
    // and the membrane A/B toggle when off — fall back to the flat mean offset.
    vec3 corr = (uMembraneHeal && b.w > 0.5)
      ? membraneCorrection(dst, src, tc, radius, uv)
      : uSpotTint[i].rgb;
    vec3 srcCol = ${kt(e)}
    c = mix(c, srcCol, w);
  }
  // Brush-shaped retouch: painted coverage from the atlas, one source offset each.
  if (uRetouchCount > 0) {
    vec4 rcov = texture(uRetouchTex, uv);
    for (int i = 0; i < MAX_RBRUSH; i++) {
      if (i >= uRetouchCount) break;
      int ch = uRetouchCh[i];
      float cov = ch == 0 ? rcov.r : (ch == 1 ? rcov.g : (ch == 2 ? rcov.b : rcov.a));
      vec4 rd = uRetouchData[i];
      float w = cov * rd.z;
      if (w <= 0.0) continue;
      vec2 sUv = clamp(uv + rd.xy, 0.0, 1.0);
      vec3 srcCol = texture(uImage, sUv).rgb;
      c = mix(c, srcCol, w);
    }
  }
  return c;
}`, X = {
	points: 16,
	ring: 1.15,
	spread: .08,
	soften: .5,
	taps: [
		[0, 0],
		[1, 1],
		[1, -1],
		[-1, 1],
		[-1, -1]
	]
}, jt = X.taps.map(([e, t]) => `vec2(${e.toFixed(1)}, ${t.toFixed(1)})`).join(", "), Mt = () => `// ---- Retouch: spot heal / clone -------------------------------------------
const int kHealRingPoints = ${X.points};
const int kHealTaps = ${X.taps.length};
const vec2 kHealTap[kHealTaps] = vec2[kHealTaps](${jt});

// A heal's recoloured source. The correction may darken a channel to black but
// not past it, where a linear source holds nothing; a display-encoded source
// holds nothing outside [0, 1], and its decode is undefined below -0.055.
vec3 healRecolour(vec3 s, vec3 corr) {
  vec3 r = max(s + corr, min(s, vec3(0.0)));
  return uLinear ? r : clamp(r, 0.0, 1.0);
}

// The sRGB curve and its inverse, floored at black.
vec3 healEncode(vec3 v) {
  vec3 c = max(v, vec3(0.0));
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
vec3 healDecode(vec3 e) {
  vec3 c = max(e, vec3(0.0));
  return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(vec3(0.04045), c));
}

// A heal's source under a flat recolour. The search measured it on the 8-bit
// sRGB search image, so a linear source takes it on that encoding: added to
// linear values, a shadow took the whole offset and went black or grey.
vec3 healShift(vec3 s, vec3 corr) {
  return uLinear ? healDecode(healEncode(s) + corr) : clamp(s + corr, 0.0, 1.0);
}

// Closed-form gradient-domain (membrane) correction for a heal spot: the
// boundary mismatch (destination - source) round the disc, interpolated across
// it with softened inverse-distance weights. Both terms sample uImage, so the
// correction stays in source space.
vec3 membraneCorrection(vec2 dst, vec2 src, vec4 tc, float radius, vec2 uv) {
  vec2 q = vec2((uv.x - dst.x) * uImageAspect, uv.y - dst.y);
  float spread = max(radius * ${X.spread.toFixed(2)}, 1.5 / float(textureSize(uImage, 0).y));
  // Every tap stays outside the disc, however few texels the spot spans.
  float ring = max(radius * ${X.ring.toFixed(2)}, radius + spread * 1.5);
  float soften2 = radius * radius * ${(X.soften * X.soften).toFixed(4)};
  vec3 acc = vec3(0.0);
  float wsum = 0.0;
  for (int k = 0; k < kHealRingPoints; k++) {
    float a = (float(k) + 0.5) / float(kHealRingPoints) * 6.2831853;
    vec2 e = vec2(cos(a), sin(a)) * ring;
    vec3 delta = vec3(0.0);
    for (int t = 0; t < kHealTaps; t++) {
      vec2 p = e + kHealTap[t] * spread;
      vec2 dUv = clamp(dst + vec2(p.x / uImageAspect, p.y), 0.0, 1.0);
      // The patch fetch's inverse rotate and scale, so the source tap is the
      // same place in the copied texture.
      float rx = (tc.x * p.x + tc.y * p.y) * tc.z;
      float ry = (-tc.y * p.x + tc.x * p.y) * tc.z;
      vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
      // Explicit LOD: divergent control flow leaves auto-LOD derivatives undefined.
      delta += textureLod(uImage, dUv, 0.0).rgb - textureLod(uImage, sUv, 0.0).rgb;
    }
    vec2 d = q - e;
    float w = 1.0 / (dot(d, d) + soften2);
    acc += delta * (w / float(kHealTaps));
    wsum += w;
  }
  return acc / max(wsum, 1e-8);
}

vec3 applyRetouch(vec2 uv, vec3 base) {
  vec3 c = base;
  for (int i = 0; i < MAX_SPOTS; i++) {
    if (i >= uSpotCount) break;
    vec4 a = uSpotA[i];
    vec4 b = uSpotB[i];
    vec2 dst = a.xy;
    vec2 src = a.zw;
    vec4 tc = uSpotC[i];             // cosA, sinA, 1/scale
    float radius = max(b.x, 1e-4);
    float feather = b.y;
    float opacity = b.z;
    // Aspect-corrected, so the disc stays round on screen.
    float dx = (uv.x - dst.x) * uImageAspect;
    float dy = uv.y - dst.y;
    float dist = length(vec2(dx, dy));
    // The marked radius is replaced outright; feather fades out beyond it, to
    // twice the radius at feather 1.
    float edge = radius * (1.0 + feather);
    if (dist >= edge) continue;
    float w = opacity * (1.0 - smoothstep(radius, edge, dist));
    if (w <= 0.0) continue;
    float rx = (tc.x * dx + tc.y * dy) * tc.z;
    float ry = (-tc.y * dx + tc.x * dy) * tc.z;
    vec2 sUv = clamp(src + vec2(rx / uImageAspect, ry), 0.0, 1.0);
    // Heal spots (b.w > 0.5) take the membrane; clones, and heals with the
    // membrane toggled off, the flat mean offset (zero for a clone).
    vec3 tapped = textureLod(uImage, sUv, 0.0).rgb;
    vec3 healed = (uMembraneHeal && b.w > 0.5)
      ? healRecolour(tapped, membraneCorrection(dst, src, tc, radius, uv))
      : healShift(tapped, uSpotTint[i].rgb);
    c = mix(c, healed, w);
  }
  // Brush strokes: painted coverage from the atlas, one source offset and one
  // flat recolour each (zero for a clone).
  if (uRetouchCount > 0) {
    vec4 rcov = texture(uRetouchTex, uv);
    for (int i = 0; i < MAX_RBRUSH; i++) {
      if (i >= uRetouchCount) break;
      int ch = uRetouchCh[i];
      float cov = ch == 0 ? rcov.r : (ch == 1 ? rcov.g : (ch == 2 ? rcov.b : rcov.a));
      vec4 rd = uRetouchData[i];
      float w = cov * rd.z;
      if (w <= 0.0) continue;
      vec2 sUv = clamp(uv + rd.xy, 0.0, 1.0);
      vec3 tapped = textureLod(uImage, sUv, 0.0).rgb;
      c = mix(c, healShift(tapped, uRetouchTint[i].rgb), w);
    }
  }
  return c;
}`, Nt = (e) => e === 3 ? Mt() : At(e), Pt = (e, t, n) => ({
	key: e,
	glslType: "vec4",
	length: n,
	size: t,
	default: Array(n * 4).fill(0)
}), Ft = (e, t) => [...e.flat(), ...Array((t - e.length) * 4).fill(0)], It = (e) => ({
	id: Ot,
	name: "Heal",
	phase: "geometry",
	anchor: "retouch",
	glsl: "",
	helpers: Nt(e),
	defines: {
		MAX_SPOTS: 32,
		MAX_RBRUSH: 4
	},
	uniforms: [
		{
			key: "uSpotCount",
			glslType: "int",
			default: 0
		},
		Pt("uSpotA", "MAX_SPOTS", 32),
		Pt("uSpotB", "MAX_SPOTS", 32),
		Pt("uSpotC", "MAX_SPOTS", 32),
		Pt("uSpotTint", "MAX_SPOTS", 32),
		{
			key: "uRetouchCount",
			glslType: "int",
			default: 0
		},
		{
			key: "uRetouchCh",
			glslType: "int",
			length: 4,
			size: "MAX_RBRUSH",
			default: [
				0,
				0,
				0,
				0
			]
		},
		Pt("uRetouchData", "MAX_RBRUSH", 4),
		{
			key: "uMembraneHeal",
			glslType: "bool",
			default: !0
		},
		...e === 3 ? [Pt("uRetouchTint", "MAX_RBRUSH", 4)] : []
	],
	textures: [{
		key: "uRetouchTex",
		kind: "atlas"
	}],
	patch: { active: ["uSpotCount", "uRetouchCount"] },
	derive: ({ retouch: t }) => {
		let n = t.filter((e) => e.visible !== !1), r = n.filter((e) => e.shape !== "brush").slice(0, 32), i = n.flatMap((e) => e.shape === "brush" && e.dabs && e.dabs.length > 0 ? [{
			...e,
			dabs: e.dabs
		}] : []).slice(0, 4), a = (e, t) => e.mode === "clone" ? 0 : t ?? 0;
		return {
			uSpotCount: r.length,
			uSpotA: Ft(r.map((e) => [
				e.dstX,
				e.dstY,
				e.srcX,
				e.srcY
			]), 32),
			uSpotB: Ft(r.map((e) => [
				e.radius,
				e.feather / 100,
				e.opacity / 100,
				e.mode === "clone" ? 0 : 1
			]), 32),
			uSpotC: Ft(r.map((e) => [
				Math.cos(e.angle ?? 0),
				Math.sin(e.angle ?? 0),
				1 / (e.scale || 1),
				0
			]), 32),
			uSpotTint: Ft(r.map((e) => [
				a(e, e.recolorR),
				a(e, e.recolorG),
				a(e, e.recolorB),
				0
			]), 32),
			uRetouchCount: i.length,
			uRetouchCh: [
				0,
				1,
				2,
				3
			],
			uRetouchData: Ft(i.map((e) => [
				e.srcX - e.dstX,
				e.srcY - e.dstY,
				e.opacity / 100,
				0
			]), 4),
			uRetouchTex: i.map((e) => ({
				id: e.id,
				dabs: e.dabs
			})),
			...e === 3 && { uRetouchTint: Ft(i.map((e) => [
				a(e, e.recolorR),
				a(e, e.recolorG),
				a(e, e.recolorB),
				0
			]), 4) }
		};
	}
}), Lt = .5, Rt = .25;
function zt(e, t, n) {
	let r = [];
	return e.forEach((i, a) => {
		let o = a > 0 ? e[a - 1] : null;
		if (o && !i.strokeStart && o.erase === i.erase) {
			let e = Math.hypot((i.x - o.x) * n, i.y - o.y);
			if (e > Lt * t) {
				let n = Math.ceil(e / (Rt * t) - 1e-9);
				for (let e = 1; e < n; e++) {
					let a = e / n, s = {
						...o,
						radius: t,
						x: o.x + (i.x - o.x) * a,
						y: o.y + (i.y - o.y) * a
					};
					delete s.strokeStart, r.push(s);
				}
			}
		}
		r.push({
			...i,
			radius: t
		});
	}), r;
}
//#endregion
//#region src/state.ts
function Bt() {
	let e = t.develop.brush.defaults;
	return {
		size: e.size,
		feather: Math.round(e.feather * 100),
		opacity: Math.round(e.opacity * 100),
		mode: "heal",
		selectedSpotId: null,
		preview: !1
	};
}
var Vt, Ht = /* @__PURE__ */ new Set(), Ut = () => Vt;
function Z(e) {
	Vt = {
		...Vt,
		...e
	};
	for (let e of Ht) e();
}
var Wt = () => Z(Bt()), Gt = (e) => (Ht.add(e), () => void Ht.delete(e)), Kt = () => e.useSyncExternalStore(Gt, Ut), qt = () => t.stores.useDevelopStore.getState().params.retouch, Jt = (e) => t.stores.useDevelopStore.getState().setParam("retouch", e);
function Yt(e) {
	qt().length >= 32 || (Jt([...qt(), e]), Z({ selectedSpotId: e.id }));
}
function Q(e, t) {
	Jt(qt().map((n) => n.id === e ? {
		...n,
		...t
	} : n));
}
function Xt(e) {
	Jt(qt().filter((t) => t.id !== e)), Vt.selectedSpotId === e && Z({ selectedSpotId: null });
}
var Zt = () => qt().find((e) => e.id === Vt.selectedSpotId) ?? null;
function Qt(e, t) {
	let n = e === "size" ? Math.round(t * 100) / 100 : Math.round(t), r = Zt();
	if (!r) {
		Z({ [e]: n });
		return;
	}
	let i = r.shape === "brush" ? r.dabs : void 0;
	e === "size" ? Q(r.id, {
		radius: n,
		...i && { dabs: zt(i, n, oe() ?? 1) }
	}) : e === "feather" ? Q(r.id, {
		feather: n,
		...i && { dabs: i.map((e) => ({
			...e,
			feather: n / 100
		})) }
	}) : Q(r.id, { opacity: n });
}
//#endregion
//#region src/new-source.ts
var $t = "safelight.heal.new-source", en = 8, tn = 1e-6;
function nn(e, t) {
	let n = x(_(e));
	return {
		srcX: e.dstX + (t.x - n.x),
		srcY: e.dstY + (t.y - n.y),
		angle: t.angle,
		scale: t.scale,
		recolorR: t.r,
		recolorG: t.g,
		recolorB: t.b
	};
}
var rn = null;
function an(e) {
	let n = _(e), r = JSON.stringify([n, e.mode]), i = t.develop.sourcePixels();
	return (rn?.key !== r || rn.image !== i) && (rn = {
		key: r,
		image: i,
		sources: Dt(n, e.mode, en)
	}), rn.sources;
}
function on() {
	let e = Zt();
	if (!e || t.stores.useUIStore.getState().activeModule !== "develop") return;
	let n = an(e).map((t) => nn(e, t)), r = n.findIndex((t) => Math.abs((t.srcX ?? 0) - e.srcX) < tn && Math.abs((t.srcY ?? 0) - e.srcY) < tn);
	n.length === 0 || n.length === 1 && r === 0 ? t.ui.notify({
		message: "No other source fits this spot.",
		tone: "info"
	}) : (Q(e.id, n[(r + 1) % n.length]), t.stores.useDevelopStore.getState().commitEdit("New Source"));
}
//#endregion
//#region src/HealCanvas.tsx
var sn = 0, cn = (e) => `${e}-${Date.now().toString(36)}-${sn++}`;
function ln(e, t = 4, n = (e, t) => ({
	x: e,
	y: t
})) {
	if (e.length === 0) return "";
	let r = Infinity, i = Infinity, a = -Infinity, o = -Infinity;
	for (let t of e) r = Math.min(r, t.x - t.r), i = Math.min(i, t.y - t.r), a = Math.max(a, t.x + t.r), o = Math.max(o, t.y + t.r);
	r -= t, i -= t, a += t, o += t;
	let s = Math.max(1, Math.ceil((a - r) / t)), c = Math.max(1, Math.ceil((o - i) / t)), l = (n, a) => {
		let o = r + n * t, s = i + a * t, c = -Infinity;
		for (let t of e) {
			let e = o - t.x, n = s - t.y, r = t.r * t.r - (e * e + n * n);
			r > c && (c = r);
		}
		return c;
	}, u = "", d = new Float64Array(s + 1);
	for (let e = 0; e <= s; e++) d[e] = l(e, 0);
	for (let e = 0; e < c; e++) {
		let a = new Float64Array(s + 1);
		for (let t = 0; t <= s; t++) a[t] = l(t, e + 1);
		let o = i + e * t, c = o + t;
		for (let e = 0; e < s; e++) {
			let i = d[e], s = d[e + 1], l = a[e], f = a[e + 1], p = i >= 0 | (s >= 0 ? 2 : 0) | (f >= 0 ? 4 : 0) | (l >= 0 ? 8 : 0);
			if (p === 0 || p === 15) continue;
			let m = r + e * t, h = m + t, g = () => [m + i / (i - s) * t, o], _ = () => [h, o + s / (s - f) * t], v = () => [m + l / (l - f) * t, c], y = () => [m, o + i / (i - l) * t], b = (e, t) => {
				let r = n(e[0], e[1]), i = n(t[0], t[1]);
				u += `M${r.x.toFixed(1)} ${r.y.toFixed(1)}L${i.x.toFixed(1)} ${i.y.toFixed(1)}`;
			};
			switch (p) {
				case 1:
				case 14:
					b(y(), g());
					break;
				case 2:
				case 13:
					b(g(), _());
					break;
				case 3:
				case 12:
					b(y(), _());
					break;
				case 4:
				case 11:
					b(_(), v());
					break;
				case 6:
				case 9:
					b(g(), v());
					break;
				case 7:
				case 8:
					b(y(), v());
					break;
				case 5:
					b(y(), g()), b(_(), v());
					break;
				case 10: b(g(), _()), b(v(), y());
			}
		}
		d = a;
	}
	return u;
}
function un(e, t, n, r, i) {
	let a = e(t, n), o = e(t + r / i, n), s = e(t, n + r), c = o.x - a.x, l = s.x - a.x, u = o.y - a.y, d = s.y - a.y, f = (c + d) / 2, p = (c - d) / 2, m = (u + l) / 2, h = (u - l) / 2, g = Math.hypot(f, h), _ = Math.hypot(p, m), v = (Math.atan2(m, p) + Math.atan2(h, f)) / 2 * (180 / Math.PI);
	return {
		x: a.x,
		y: a.y,
		rx: g + _,
		ry: Math.abs(g - _),
		angle: v
	};
}
var dn = (e, t, n, r, i) => ({
	cx: e,
	cy: t,
	rx: n,
	ry: r,
	transform: `rotate(${i} ${e} ${t})`
}), fn = /* @__PURE__ */ new WeakMap(), pn = 13;
function mn() {
	let e = {
		at: null,
		dragging: !1
	}, t = /* @__PURE__ */ new Set();
	return {
		get: () => e,
		set(n) {
			e = {
				...e,
				...n
			};
			for (let e of t) e();
		},
		subscribe(e) {
			return t.add(e), () => void t.delete(e);
		}
	};
}
function hn(e) {
	return t.stores.useDevelopStore.getState().params.retouch.filter((t) => t.id !== e && t.shape === "brush" && t.dabs && t.dabs.length > 0).length >= 4;
}
function gn({ pointer: n }) {
	let { at: r, dragging: i } = e.useSyncExternalStore(n.subscribe, n.get), { size: a, feather: o, preview: s } = Kt(), { BrushCursor: c } = t.develop;
	return /* @__PURE__ */ e.createElement(e.Fragment, null, r && !i && /* @__PURE__ */ e.createElement(c, {
		at: r,
		size: a,
		feather: o / 100
	}), s && /* @__PURE__ */ e.createElement(c, {
		at: "centre",
		size: a,
		feather: o / 100
	}));
}
function _n(n) {
	let r = t.stores.useDevelopStore, i = r((e) => e.params.retouch), { toScreen: a, toImage: o, imageAspect: s } = t.develop.useDevelopOverlay(), c = Kt(), [l] = e.useState(mn), u = e.useRef(null), [d, f] = e.useState(!1), p = (e) => t.develop.framePoint(e.currentTarget, e.clientX, e.clientY), m = () => r.getState().params;
	function h(e, t, n) {
		let r = n(e, t), a = n(e + pn, t), o = n(e, t + pn), c = Math.max(Math.hypot((a.x - r.x) * s, a.y - r.y), Math.hypot((o.x - r.x) * s, o.y - r.y)), l = (e, t, n) => Math.hypot((r.x - e) * s, r.y - t) <= Math.max(n, c);
		for (let e = i.length - 1; e >= 0; e--) {
			let t = i[e];
			if (t.shape === "brush" && t.dabs) {
				let e = t.srcX - t.dstX, n = t.srcY - t.dstY;
				if (t.dabs.some((t) => l(t.x + e, t.y + n, t.radius))) return {
					kind: "spot-src",
					id: t.id
				};
			} else if (l(t.srcX, t.srcY, t.radius)) return {
				kind: "spot-src",
				id: t.id
			};
			if (t.shape === "brush" && t.dabs) {
				if (t.dabs.some((e) => l(e.x, e.y, e.radius))) return {
					kind: "spot-dst",
					id: t.id
				};
			} else if (l(t.dstX, t.dstY, t.radius)) return {
				kind: "spot-dst",
				id: t.id
			};
		}
		return null;
	}
	let g = (e) => {
		if (e.button !== 0 || !a || !o) return;
		let { x: t, y: n } = p(e);
		e.currentTarget.setPointerCapture(e.pointerId);
		let r = o(t, n);
		l.set({ dragging: !0 });
		let i = h(t, n, o);
		if (i) {
			Z({ selectedSpotId: i.id }), u.current = {
				kind: i.kind,
				id: i.id,
				downSrc: r
			};
			return;
		}
		let c = Ut(), d = cn("spot"), f = Math.max(.04, c.size * 1.5), m = {
			x: r.x,
			y: r.y,
			radius: c.size,
			erase: !1,
			feather: c.feather / 100
		};
		Yt({
			id: d,
			shape: "brush",
			mode: c.mode,
			visible: !0,
			dstX: r.x,
			dstY: r.y,
			srcX: r.x - f / s,
			srcY: r.y - f,
			radius: c.size,
			feather: c.feather,
			opacity: c.opacity,
			angle: 0,
			scale: 1,
			recolorR: 0,
			recolorG: 0,
			recolorB: 0,
			dabs: [m]
		}), u.current = {
			kind: "paint",
			id: d,
			downSrc: r,
			lastDab: r,
			dabs: [m]
		};
	}, v = (e) => {
		let { x: n, y: r } = p(e);
		l.set({ at: {
			x: n,
			y: r
		} });
		let i = u.current;
		if (!i) {
			f(!!a && !!o && h(n, r, o) !== null);
			return;
		}
		if (!o) return;
		let c = o(n, r);
		switch (i.kind) {
			case "paint": {
				let e = Ut(), n = i.lastDab ?? i.downSrc;
				if (Math.hypot((c.x - n.x) * s, c.y - n.y) >= e.size * .25 && i.dabs) {
					if (i.dabs.length === 1 && hn(i.id)) {
						u.current = null, l.set({ dragging: !1 }), Xt(i.id), t.ui.notify({
							message: "Heal draws up to 4 brush strokes on a photo. Delete one to paint another.",
							tone: "info"
						});
						break;
					}
					i.dabs.push({
						x: c.x,
						y: c.y,
						radius: e.size,
						erase: !1,
						feather: e.feather / 100
					}), Q(i.id, { dabs: [...i.dabs] }), i.lastDab = c;
				}
				break;
			}
			case "spot-dst": {
				let e = m().retouch.find((e) => e.id === i.id);
				if (e) {
					let t = x(_(e)), n = Math.min(1 - t.x, Math.max(-t.x, c.x - i.downSrc.x)), r = Math.min(1 - t.y, Math.max(-t.y, c.y - i.downSrc.y)), a = b(e, e.srcX + n, e.srcY + r, s), o = {
						dstX: e.dstX + n,
						dstY: e.dstY + r,
						srcX: a.x,
						srcY: a.y
					};
					e.dabs && (o.dabs = e.dabs.map((e) => ({
						...e,
						x: e.x + n,
						y: e.y + r
					}))), Q(i.id, o), i.downSrc = {
						x: i.downSrc.x + n,
						y: i.downSrc.y + r
					};
				}
				break;
			}
			case "spot-src": {
				let e = m().retouch.find((e) => e.id === i.id);
				if (e) {
					let t = b(e, e.srcX + c.x - i.downSrc.x, e.srcY + c.y - i.downSrc.y, s), n = t.x, r = t.y, a = e.shape === "brush" && e.dabs ? U(e.dabs, n - e.dstX, r - e.dstY, s) : ie(e.dstX, e.dstY, n, r, e.radius, s);
					Q(i.id, {
						srcX: n,
						srcY: r,
						angle: 0,
						scale: 1,
						recolorR: a.r,
						recolorG: a.g,
						recolorB: a.b
					}), i.downSrc = c;
				}
				break;
			}
		}
	};
	function y(e) {
		let t = m().retouch.find((t) => t.id === e);
		if (!t) return;
		let n = _(t), r = Et(n, t.mode);
		if (r) {
			Q(e, nn(t, r));
			return;
		}
		let i = t.radius;
		if (n.kind === "brush") {
			let e = x(n);
			i = 0;
			for (let t of n.dabs) i = Math.max(i, Math.hypot((t.x - e.x) * s, t.y - e.y) + t.radius);
		}
		let a = Math.max(.04, i * 2.2), o = b(t, t.dstX - a / s, t.dstY - a, s);
		Q(e, {
			srcX: o.x,
			srcY: o.y
		});
	}
	let S = () => {
		let e = u.current;
		u.current = null, l.set({ dragging: !1 }), e && (e.kind === "paint" && (e.dabs && e.dabs.length <= 1 && Q(e.id, {
			shape: "circle",
			dabs: void 0
		}), y(e.id)), r.getState().commitEdit("Retouch"));
	}, C = bn();
	return /* @__PURE__ */ e.createElement("div", {
		"data-heal-canvas": "",
		style: {
			position: "absolute",
			inset: 0,
			cursor: t.cursors.resolve(d ? "crop-move" : "crosshair"),
			touchAction: "none"
		},
		onPointerDown: g,
		onPointerMove: v,
		onPointerUp: S,
		onPointerCancel: S,
		onPointerLeave: () => {
			l.set({ at: null }), f(!1);
		}
	}, a && /* @__PURE__ */ e.createElement("svg", { style: {
		position: "absolute",
		inset: 0,
		width: "100%",
		height: "100%",
		pointerEvents: "none"
	} }, /* @__PURE__ */ e.createElement(C, {
		spots: i,
		selectedSpotId: c.selectedSpotId,
		toScreen: a,
		imageAspect: s
	})), /* @__PURE__ */ e.createElement(gn, { pointer: l }));
}
function vn({ spots: t, selectedSpotId: n, toScreen: r, imageAspect: i }) {
	let a = (e, t) => {
		let n = fn.get(e);
		if (n?.map === r) return n.path;
		let a = t.map((e) => ({
			x: e.x * i,
			y: e.y,
			r: e.radius
		})), o = un(r, t[0].x, t[0].y, t[0].radius, i), s = ln(a, 4 / (Math.max(o.rx, o.ry) / t[0].radius), (e, t) => r(e / i, t));
		return fn.set(e, {
			map: r,
			path: s
		}), s;
	};
	return /* @__PURE__ */ e.createElement(e.Fragment, null, t.map((t) => {
		let o = r(t.srcX, t.srcY), s = r(t.dstX, t.dstY), c = t.id === n, l = "#e0e0e0";
		if (t.shape === "brush" && t.dabs && t.dabs.length > 0) {
			let n = a(t, t.dabs), r = o.x - s.x, i = o.y - s.y;
			return /* @__PURE__ */ e.createElement("g", {
				key: t.id,
				"data-spot": t.id
			}, /* @__PURE__ */ e.createElement("line", {
				x1: o.x,
				y1: o.y,
				x2: s.x,
				y2: s.y,
				stroke: l,
				strokeWidth: 1,
				strokeDasharray: "3 3",
				opacity: .7
			}), /* @__PURE__ */ e.createElement("path", {
				d: n,
				fill: "none",
				stroke: l,
				strokeWidth: 1,
				strokeDasharray: "2 2",
				strokeLinecap: "round",
				strokeLinejoin: "round",
				opacity: .8,
				transform: `translate(${r} ${i})`
			}), /* @__PURE__ */ e.createElement("path", {
				d: n,
				fill: "none",
				stroke: l,
				strokeWidth: c ? 2 : 1.2,
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}));
		}
		let u = un(r, t.srcX, t.srcY, t.radius, i), d = un(r, t.dstX, t.dstY, t.radius, i);
		return /* @__PURE__ */ e.createElement("g", {
			key: t.id,
			"data-spot": t.id
		}, /* @__PURE__ */ e.createElement("line", {
			x1: o.x,
			y1: o.y,
			x2: s.x,
			y2: s.y,
			stroke: l,
			strokeWidth: 1,
			strokeDasharray: "3 3",
			opacity: .7
		}), /* @__PURE__ */ e.createElement("ellipse", {
			...dn(o.x, o.y, u.rx, u.ry, u.angle),
			fill: "none",
			stroke: l,
			strokeWidth: 1,
			strokeDasharray: "2 2"
		}), /* @__PURE__ */ e.createElement("ellipse", {
			...dn(s.x, s.y, d.rx, d.ry, d.angle),
			fill: "none",
			stroke: l,
			strokeWidth: c ? 2 : 1.2
		}));
	}));
}
var yn = null, bn = () => yn ??= e.memo(vn), xn = {
	size: "Spot Size",
	feather: "Spot Feather",
	opacity: "Spot Opacity"
};
function Sn(e, n) {
	let r = Zt(), i = Ut(), a = r ? {
		size: r.radius,
		feather: r.feather / 100,
		opacity: r.opacity / 100
	} : {
		size: i.size,
		feather: i.feather / 100,
		opacity: i.opacity / 100
	}, o = t.develop.brush.step(e, a);
	return !o || o.key === "flow" ? !1 : (n && (Qt(o.key, o.key === "size" ? o.value : o.value * 100), r && t.stores.useDevelopStore.getState().commitEdit(xn[o.key])), !0);
}
var Cn = "mask.delete";
function wn(e) {
	let n = Zt();
	return e && n && (Xt(n.id), t.stores.useDevelopStore.getState().commitEdit("Delete Spot")), !0;
}
var Tn = (e, t) => e === Cn ? wn(t) : Sn(e, t), En = {
	overlay: _n,
	zoomable: !0,
	onEscape: () => Z({ selectedSpotId: null }),
	onAction: (e) => Tn(e, !0),
	wants: (e) => Tn(e, !1)
}, Dn = "safelight-heal", $ = {
	panel: `${Dn}-panel`,
	head: `${Dn}-head`,
	count: `${Dn}-count`,
	defaults: `${Dn}-defaults`
}, On = (e, t) => `color-mix(in srgb, ${e} ${t}%, transparent)`;
function kn(e) {
	return `
:where(.${$.panel} > :not(:last-child)) { margin-block: 0 0.5rem; }
:where(.${$.head}) { display: flex; align-items: center; justify-content: space-between; }
:where(.${$.count}) { font-size: 10px; color: ${e.textMuted}; }
:where(.${$.defaults}) { border-radius: 0.25rem; background-color: ${On(e.surface2, 50)}; padding: 0.375rem; }
html.sl-larger-text .${$.count} { font-size: 12px !important; }
`;
}
//#endregion
//#region src/HealPanel.tsx
var An = [{
	value: "heal",
	label: "Heal"
}, {
	value: "clone",
	label: "Clone"
}];
function jn() {
	let { Panel: n, Slider: r } = t.components, { Button: i, List: a, ListRow: o, Section: s, SegmentedControl: c, Stack: l } = t.ui, u = t.stores.useDevelopStore, d = u((e) => e.params.retouch), f = u((e) => e.commitEdit), p = t.develop.useCanvasToolHeld(), m = Kt(), h = t.develop.brush.defaults, g = d.find((e) => e.id === m.selectedSpotId) ?? null, _ = Math.round((g ? g.radius : m.size) * 100), v = g ? g.feather : m.feather, y = g ? g.opacity : m.opacity, b = g ? g.mode : m.mode, x = (e) => {
		Z({ preview: !0 }), Qt("size", e / 100);
	}, S = (e) => {
		Z({ preview: !0 }), Qt("feather", e);
	}, C = (e) => Qt("opacity", e), w = (e) => {
		g ? (Q(g.id, { mode: e }), f("Spot Mode")) : Z({ mode: e });
	}, T = (e) => () => {
		Z({ preview: !1 }), g && f(e);
	}, E = t.keybindings.getBinding($t), ee = (e, t) => {
		Q(e, { visible: !t }), f("Spot Visibility");
	};
	return /* @__PURE__ */ e.createElement(n, {
		title: "Heal",
		defaultOpen: !0
	}, /* @__PURE__ */ e.createElement("div", { className: $.panel }, /* @__PURE__ */ e.createElement("div", { className: $.head }, /* @__PURE__ */ e.createElement(i, {
		size: "sm",
		active: p,
		title: "Click or drag · drag the source ring to resample",
		onClick: () => {
			p ? (t.develop.setCanvasTool(null), Z({ selectedSpotId: null })) : t.develop.setCanvasTool(En);
		}
	}, p ? "Done" : "Heal"), /* @__PURE__ */ e.createElement("span", {
		className: $.count,
		title: "At most 32 spots, 4 of them brush strokes"
	}, `${d.length}/32 spots`)), /* @__PURE__ */ e.createElement("div", { className: $.defaults }, /* @__PURE__ */ e.createElement(s, {
		title: g ? "Editing spot" : "New spot defaults",
		right: g && /* @__PURE__ */ e.createElement(i, {
			size: "sm",
			title: `Try another source for this spot${E ? ` (${E})` : ""}`,
			onClick: on
		}, "New source")
	}, /* @__PURE__ */ e.createElement(l, { gap: 2 }, /* @__PURE__ */ e.createElement(c, {
		size: "sm",
		value: b,
		onChange: (e) => {
			let t = An.find((t) => t.value === e);
			t && w(t.value);
		},
		options: [...An]
	}), /* @__PURE__ */ e.createElement(r, {
		label: "Size",
		value: _,
		min: 1,
		max: 50,
		step: 1,
		defaultValue: Math.round(h.size * 100),
		onChange: x,
		onCommit: T("Spot Size")
	}), /* @__PURE__ */ e.createElement(r, {
		label: "Feather",
		value: v,
		min: 0,
		max: 100,
		step: 1,
		defaultValue: Math.round(h.feather * 100),
		onChange: S,
		onCommit: T("Spot Feather")
	}), /* @__PURE__ */ e.createElement(r, {
		label: "Opacity",
		value: y,
		min: 0,
		max: 100,
		step: 1,
		defaultValue: Math.round(h.opacity * 100),
		onChange: C,
		onCommit: () => {
			g && f("Spot Opacity");
		}
	})))), d.length > 0 && /* @__PURE__ */ e.createElement(a, { ariaLabel: "Spots" }, d.map((n, r) => {
		let i = n.visible !== !1, a = `${n.mode === "clone" ? "Clone" : "Heal"} ${r + 1}`;
		return /* @__PURE__ */ e.createElement(o, {
			key: n.id,
			label: a,
			selected: n.id === m.selectedSpotId,
			visible: i,
			onToggleVisible: () => ee(n.id, i),
			onClick: () => {
				Z({ selectedSpotId: n.id }), t.develop.setCanvasTool(En);
			},
			onRemove: () => {
				Xt(n.id), f("Delete Spot");
			},
			removeLabel: `Delete ${a}`
		});
	}))));
}
//#endregion
//#region src/index.tsx
var Mn = "core.retouch", Nn = "safelight.heal.styles", Pn = 3, Fn = [];
function In(e) {
	n(e), Wt(), e.registerStylesheet({
		id: Nn,
		css: kn(e.ui.tokens)
	}), e.registerProcessingStage(It(3)), e.registerPanel({
		id: Mn,
		title: "Heal",
		component: jn,
		defaultDock: {
			module: "develop",
			direction: "left",
			order: 1,
			width: 240,
			height: 160
		},
		modules: ["develop"],
		onReset: () => {
			Z({ selectedSpotId: null }), e.stores.useDevelopStore.getState().resetParams(["retouch"], "Reset Heal");
		}
	}), e.registerKeybinding({
		id: $t,
		label: "New heal source",
		category: "Develop",
		defaultCombo: "/",
		handler: on
	});
	for (let e of Fn) e();
	let t = e.develop.sourcePixels();
	t && B(t.data, t.width, t.height), Fn = [e.develop.onSourcePixels((e) => B(e.data, e.width, e.height)), e.stores.useDevelopStore.subscribe((t, n) => {
		t.photoId !== n.photoId && (Z({ selectedSpotId: null }), e.develop.setCanvasTool(null));
	})];
}
function Ln() {
	for (let e of Fn) e();
	Fn = [], Wt();
}
//#endregion
export { Pn as LINE, Mn as PANEL_ID, Nn as STYLESHEET_ID, In as activate, Ln as deactivate };

//# sourceMappingURL=index.js.map