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
		re(o, n, s, l, c);
		for (let r = 0; r < n; r++) i[r * t + e] = s[r];
	}
	for (let e = 0; e < n; e++) {
		for (let n = 0; n < t; n++) o[n] = i[e * t + n];
		re(o, t, s, l, c);
		for (let n = 0; n < t; n++) i[e * t + n] = s[n];
	}
	let u = new Float32Array(t * n);
	for (let e = 0; e < u.length; e++) u[e] = Math.sqrt(i[e]);
	return u;
}
function re(e, t, n, r, i) {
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
function O(e, t, n, r) {
	if (n <= r) return !0;
	let i = Math.imul(e, 668265261) ^ Math.imul(t, 374761393);
	return i = Math.imul(i ^ i >>> 15, 2246822507), i ^= i >>> 13, (i >>> 0) / 4294967296 < r / n;
}
function k(e, t) {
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
function A(e, t, n, r) {
	let i = Math.max(e.y0, t.y0 - r), a = Math.min(e.y0 + e.h, t.y0 + t.h - r);
	for (let o = i; o < a; o++) {
		let i = e.start[o - e.y0], a = e.start[o - e.y0 + 1], s = t.start[o + r - t.y0], c = t.start[o + r - t.y0 + 1];
		for (; i < a && s < c;) if (e.xs[i + 1] + n < t.xs[s]) i += 2;
		else if (t.xs[s + 1] < e.xs[i] + n) s += 2;
		else return !0;
	}
	return !1;
}
function j(e, t, n, r) {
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
var ie = () => ({
	minDx: Infinity,
	maxDx: -Infinity,
	minDy: Infinity,
	maxDy: -Infinity
});
function M(e, t, n) {
	e.minDx = Math.min(e.minDx, t), e.maxDx = Math.max(e.maxDx, t), e.minDy = Math.min(e.minDy, n), e.maxDy = Math.max(e.maxDy, n);
}
function N(e, t, n) {
	let r = Math.max(c, S(e) * n), i = e.kind === "circle" ? ee(e, t, n, r) : te(e.dabs, t, n, r);
	if (!i) return null;
	let a = D(i), o = 0, s = 0;
	for (let e = 0; e < i.cls.length; e++) i.cls[e] === g ? o++ : i.cls[e] === h && (s = Math.max(s, a[e]));
	if (o === 0) return null;
	let d = s + r, f = 0;
	for (let e = 0; e < i.cls.length; e++) i.cls[e] !== g && a[e] <= d && f++;
	if (f === 0) return null;
	let p = x(e), _ = p.x * t - .5, v = p.y * n - .5, y = [], b = [], C = [], w = [], T = ie(), E = ie(), ne = ie(), re = 0, A = 0, j = 0;
	for (let e = 0; e < i.h; e++) for (let t = 0; t < i.w; t++) {
		let n = e * i.w + t, r = i.cls[n], s = r !== g && a[n] <= d;
		if (r === m && !s) continue;
		let c = i.x0 + t, p = i.y0 + e, h = c - _, x = p - v, S = Math.hypot(h, x);
		M(T, h, x), re = Math.max(re, S), r !== m && (w.push(c, p), M(E, h, x), A = Math.max(A, S)), r === g && (M(ne, h, x), j = Math.max(j, S), O(c, p, o, u) && y.push(c, p)), s && O(c, p, f, l) && (b.push(c, p), C.push(1 - a[n] / (d + 1)));
	}
	return y.length === 0 || b.length === 0 ? null : {
		ax: _,
		ay: v,
		bandPx: r,
		interior: Int32Array.from(y),
		band: Int32Array.from(b),
		bandWeight: Float32Array.from(C),
		copied: Int32Array.from(w),
		copiedRuns: k(i, h),
		interiorRuns: k(i, g),
		bounds: T,
		copiedBounds: E,
		interiorBounds: ne,
		reach: re,
		copiedReach: A,
		interiorReach: j,
		distToInterior: (e, t) => {
			let n = Math.round(e) - i.x0, r = Math.round(t) - i.y0;
			return n < 0 || r < 0 || n >= i.w || r >= i.h ? i.margin : a[r * i.w + n];
		}
	};
}
//#endregion
//#region src/heal-source.ts
var P = null, F = 0, I = 0, L = null, R = null;
function ae(e, t, n) {
	P = e, F = t, I = n;
	let i = t > 0 && n > 0;
	L = i ? new r(z(e), t, n) : null, R = i ? new r(e, t, n) : null;
}
function z(e) {
	let t = /* @__PURE__ */ new Float64Array(256);
	for (let n = 0; n < e.length; n += 4) t[e[n]]++, t[e[n + 1]]++, t[e[n + 2]]++;
	let n = e.length / 4 * 3, r = /* @__PURE__ */ new Uint8ClampedArray(256), i = 0;
	for (let e = 0; e < 256; e++) r[e] = Math.round(255 * (i + t[e] / 2) / n), i += t[e];
	let a = new Uint8ClampedArray(e.length);
	for (let t = 0; t < e.length; t += 4) a[t] = r[e[t]], a[t + 1] = r[e[t + 1]], a[t + 2] = r[e[t + 2]], a[t + 3] = 255;
	return a;
}
function B(e, t) {
	let n = Math.min(F - 1, Math.max(0, e * F - .5)), r = Math.min(I - 1, Math.max(0, t * I - .5)), i = Math.floor(n), a = Math.floor(r), o = Math.min(F - 1, i + 1), s = Math.min(I - 1, a + 1), c = n - i, l = r - a, u = (a * F + i) * 4, d = (a * F + o) * 4, f = (s * F + i) * 4, p = (s * F + o) * 4, m = [
		0,
		0,
		0
	];
	for (let e = 0; e < 3; e++) {
		let t = P[u + e] + (P[d + e] - P[u + e]) * c, n = P[f + e] + (P[p + e] - P[f + e]) * c;
		m[e] = t + (n - t) * l;
	}
	return m;
}
function oe(e, t, n, r, i, a) {
	if (!P || F === 0 || I === 0) return {
		r: 0,
		g: 0,
		b: 0
	};
	let o = Math.max(i * 1.4, .01), s = 0, c = 0, l = 0, u = 0, d = 0, f = 0;
	for (let i = 0; i < 12; i++) {
		let p = i / 12 * Math.PI * 2, m = Math.cos(p) * o / a, h = Math.sin(p) * o, [g, _, v] = B(e + m, t + h), [y, b, x] = B(n + m, r + h);
		s += g, c += _, l += v, u += y, d += b, f += x;
	}
	let p = (e) => Math.max(-.5, Math.min(.5, e / 12 / 255));
	return {
		r: p(s - u),
		g: p(c - d),
		b: p(l - f)
	};
}
var se = 16;
function V(e, t, n, r) {
	let i = e.filter((e) => !e.erase);
	if (!P || F === 0 || I === 0 || i.length === 0) return {
		r: 0,
		g: 0,
		b: 0
	};
	let a = (e, t) => i.some((n) => Math.hypot((e - n.x) * r, t - n.y) < n.radius), o = Math.max(1, Math.ceil(i.length / se)), s = 0, c = 0, l = 0, u = 0, d = 0, f = 0, p = 0;
	for (let e = 0; e < i.length; e += o) {
		let o = i[e], m = Math.max(o.radius * 1.4, .01);
		for (let e = 0; e < 12; e++) {
			let i = e / 12 * Math.PI * 2, h = o.x + Math.cos(i) * m / r, g = o.y + Math.sin(i) * m;
			if (a(h, g)) continue;
			let [_, v, y] = B(h, g), [b, x, S] = B(h + t, g + n);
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
var ce = () => L && R ? {
	levelled: L,
	raw: R
} : null, le = () => F > 0 && I > 0 ? F / I : null, ue = 2, de = .5, fe = 1, pe = 1, me = .005, he = 2, ge = 2, _e = {
	heal: .02,
	clone: 1.5
}, ve = 9, ye = 1.5, be = Math.log(2), xe = 25, Se = 32, Ce = 2.5, we = 12, Te = 4, Ee = 4, De = 1.5, Oe = .2, ke = 2, Ae = .3, je = 2, Me = .4, Ne = 16, Pe = 32, H = 16, Fe = 8, Ie = 10, Le = 72, Re = 64, ze = 32, Be = 16, Ve = .25, He = 3, Ue = 32, We = [
	[-1, -1],
	[0, -1],
	[1, -1],
	[-1, 0],
	[1, 0],
	[-1, 1],
	[0, 1],
	[1, 1]
], Ge = [
	.85,
	.92,
	1.09,
	1.18
], Ke = .3, qe = [5, 2.5], Je = Math.PI / 4, Ye = .85, Xe = [.5, .25], Ze = 1e-6, U = /* @__PURE__ */ new Float64Array(8), W = /* @__PURE__ */ new Float64Array(2), Qe = new Float64Array(Fe), $e = /* @__PURE__ */ new Float64Array(24), et = /* @__PURE__ */ new Float64Array(24), G = /* @__PURE__ */ new Float64Array(6), K = /* @__PURE__ */ new Float64Array(6), tt = /* @__PURE__ */ new Float64Array(), nt = /* @__PURE__ */ new Float64Array(), rt = /* @__PURE__ */ new Float64Array();
function it(e, t, n, r, i, a) {
	if (a) return e[i * t + r];
	let o = Math.min(t - 1, Math.max(0, r)), s = Math.min(n - 1, Math.max(0, i)), c = Math.floor(o), l = Math.floor(s), u = Math.min(t - 1, c + 1), d = Math.min(n - 1, l + 1), f = o - c, p = e[l * t + c] + (e[l * t + u] - e[l * t + c]) * f;
	return p + (e[d * t + c] + (e[d * t + u] - e[d * t + c]) * f - p) * (s - l);
}
function at(e, t, n, r, i) {
	if (r) {
		let r = (n - e.y0) * e.w + (t - e.x0);
		U[0] = e.L[r], U[1] = e.A[r], U[2] = e.B[r], U[3] = e.gx[r], U[4] = e.gy[r], i && (U[5] = i.L[r], U[6] = i.A[r], U[7] = i.B[r]);
		return;
	}
	let a = Math.min(e.w - 1, Math.max(0, t - e.x0)), o = Math.min(e.h - 1, Math.max(0, n - e.y0)), s = Math.floor(a), c = Math.floor(o), l = Math.min(e.w - 1, s + 1), u = Math.min(e.h - 1, c + 1), d = a - s, f = o - c, p = c * e.w + s, m = c * e.w + l, h = u * e.w + s, g = u * e.w + l, _ = (1 - d) * (1 - f), v = d * (1 - f), y = (1 - d) * f, b = d * f, x = (e) => e[p] * _ + e[m] * v + e[h] * y + e[g] * b;
	U[0] = x(e.L), U[1] = x(e.A), U[2] = x(e.B), U[3] = x(e.gx), U[4] = x(e.gy), i && (U[5] = x(i.L), U[6] = x(i.A), U[7] = x(i.B));
}
function ot(e, t, n, r, i, a) {
	if (t.angle === 0 && t.scale === 1) {
		W[0] = i + t.tx, W[1] = a + t.ty;
		return;
	}
	let o = i - e.ax, s = a - e.ay, c = 1 / t.scale;
	W[0] = e.ax + t.tx + (n * o + r * s) * c, W[1] = e.ay + t.ty + (-r * o + n * s) * c;
}
function st(e, t, n, r) {
	let { rr: i } = e, a = i.ax + t.tx, o = i.ay + t.ty, s = e.w - 1 + Ze, c = e.h - 1 + Ze;
	if (n) {
		let e = r ? i.copiedBounds : i.bounds;
		return a + e.minDx >= -1e-6 && a + e.maxDx <= s && o + e.minDy >= -1e-6 && o + e.maxDy <= c;
	}
	let l = (r ? i.copiedReach : i.reach) / t.scale;
	return a - l >= -1e-6 && a + l <= s && o - l >= -1e-6 && o + l <= c;
}
function ct(e, t, n) {
	let { rr: r } = e;
	if (Math.hypot(t.tx, t.ty) > r.interiorReach + r.copiedReach / t.scale + 2) return !1;
	if (n) {
		let e = r.copiedBounds, n = r.interiorBounds;
		return t.tx + e.maxDx < n.minDx - 1 || t.tx + e.minDx > n.maxDx + 1 || t.ty + e.maxDy < n.minDy - 1 || t.ty + e.minDy > n.maxDy + 1 ? !1 : A(r.copiedRuns, r.interiorRuns, Math.round(t.tx), Math.round(t.ty));
	}
	let i = Math.cos(t.angle), a = Math.sin(t.angle), o = 1 + Math.SQRT1_2;
	for (let e = 0; e < r.copied.length; e += 2) if (ot(r, t, i, a, r.copied[e], r.copied[e + 1]), r.distToInterior(W[0], W[1]) < o) return !0;
	return !1;
}
function lt(e, t, n) {
	return Math.max(0, Math.log((e + ve) / (t + ve)) - Math.log(n));
}
function ut(e, t, n, r) {
	let i = Math.max(0, (r - Oe) / .8), a = (Ee / ye) ** i;
	return lt(e, t, ye * a) + lt(e, n, De * a);
}
function dt(e, t, n, r, i) {
	let { rr: a, crop: o } = e, s = t.angle === 0 && t.scale === 1;
	if (!st(e, t, s, i) || ct(e, t, s)) return Infinity;
	let c = Math.cos(t.angle), l = Math.sin(t.angle), u = 1 / t.scale, d = e.w - 1, f = e.h - 1;
	Qe.fill(0), $e.fill(0), et.fill(0);
	let p = 0, m = 0, h = 0, g = 0, _ = 0, v = 0, y = 0, b = 0, x = 0, S = 0, C = 0, w = 0, T = 0, E = 0, ee = 0, te = 0, ne = 0, D = e.fine.length;
	tt.length < D && (tt = new Float64Array(D), nt = new Float64Array(D), rt = new Float64Array(D)), tt.fill(0), nt.fill(0), rt.fill(0);
	let re = 0, O = a.band.length / 2;
	for (let r = 0; r < O; r += n) {
		let n = e.bandWeight[r];
		if (n === 0) continue;
		ot(a, t, c, l, a.band[2 * r], a.band[2 * r + 1]);
		let O = W[0], k = W[1];
		if (i && (O < 0 || k < 0 || O > d || k > f)) continue;
		at(o, O, k, s, e.raw);
		for (let t = 0; t < D; t++) {
			let i = e.destFine[r * D + t], a = it(e.fine[t], e.w, e.h, O, k, s);
			tt[t] += n * i, nt[t] += n * a, re += n * Math.max(0, Math.abs(a - i) - be);
		}
		let A = 8 * r, j = e.dest[A], ie = e.dest[A + 1], M = e.dest[A + 2], N = e.dest[A + 3], P = e.dest[A + 4], F = U[0], I = U[1], L = U[2], R = (c * U[3] - l * U[4]) * u, ae = (l * U[3] + c * U[4]) * u;
		p += n, v += n * j, y += n * ie, b += n * M, x += n * F, S += n * I, C += n * L, w += n * e.dest[A + 5], T += n * e.dest[A + 6], E += n * e.dest[A + 7], ee += n * U[5], te += n * U[6], ne += n * U[7], _ += n * (F * F + I * I + L * L), m += n * (N * N + P * P), h += n * (R * R + ae * ae), g += n * (N * R + P * ae);
		let z = e.sector[r];
		Qe[z] += n, $e[3 * z] += n * j, $e[3 * z + 1] += n * ie, $e[3 * z + 2] += n * M, et[3 * z] += n * F, et[3 * z + 1] += n * I, et[3 * z + 2] += n * L;
	}
	if (p <= 0) return Infinity;
	G[0] = v / p, G[1] = y / p, G[2] = b / p, G[3] = x / p, G[4] = S / p, G[5] = C / p, K[0] = w / p, K[1] = T / p, K[2] = E / p, K[3] = ee / p, K[4] = te / p, K[5] = ne / p;
	let k = m / p, A = h / p, j = m > 1e-9 && h > 1e-9 ? g / Math.sqrt(m * h) : 0, ie = k / (k + ve) * (1 - j), M = 0, N = 0, P = 0;
	for (let e = 0; e < Fe; e++) {
		let t = Qe[e];
		if (!(t <= 0)) {
			for (let n = 0; n < 3; n++) {
				let r = $e[3 * e + n] / t - G[n], i = et[3 * e + n] / t - G[3 + n];
				M += t * r * r, N += t * (r - i) * (r - i);
			}
			P += t;
		}
	}
	let F = N / P / (M / P + xe), I = K[0] - K[3], L = K[1] - K[4], R = K[2] - K[5], ae = Math.sqrt(I * I + L * L + R * R) / Se, z = Math.max(0, _ / p - (G[3] * G[3] + G[4] * G[4] + G[5] * G[5])), B = Ce * Math.sqrt(z) + we, oe = 0, se = 0, V = 0, ce = a.interior.length / 2;
	for (let n = 0; n < ce; n += r) {
		ot(a, t, c, l, a.interior[2 * n], a.interior[2 * n + 1]), at(o, W[0], W[1], s);
		for (let t = 0; t < D; t++) rt[t] += it(e.fine[t], e.w, e.h, W[0], W[1], s);
		oe += (U[3] * U[3] + U[4] * U[4]) * u * u;
		let r = U[0] - G[3], i = U[1] - G[4], d = U[2] - G[5], f = Math.sqrt(r * r + i * i + d * d);
		f > B && (se += (f - B) / B), V++;
	}
	let le = V > 0 ? oe / V : A, _e = Math.max(lt(A, k, ye), lt(k, A, ye)) + lt(k, le, ye), Ee = V > 0 ? Te * se / V : 0, De = ut(le, A, k, j), Oe = 0;
	if (D > 0) {
		let e = 0;
		for (let t = 0; t < D; t++) {
			let n = Math.max(tt[t], nt[t]) / p, r = V > 0 ? rt[t] / V : n;
			e += Math.max(0, r - n - Math.log(ye));
		}
		Oe = (re / p + e) / D;
	}
	let ke = Math.hypot(t.tx, t.ty), Ae = ke / a.bandPx, je = Math.max(0, ke - e.escapePx) / e.h;
	return ue * ie + de * _e + fe * F + e.meanWeight * ae + pe * (Ee + De) + me * Ae + he * je + ge * Oe;
}
var ft = (e, t, n) => {
	let r = (e, t) => Math.min(15, Math.max(0, Math.floor(e / t)));
	return (r(e, Ne) * H + r(t + 256, Pe)) * H + r(n + 256, Pe);
};
function pt(e, t) {
	let n = Math.floor(t / 256), r = Math.floor(t / H) % H, i = t % H, a = 0;
	for (let t = -1; t <= 1; t++) for (let o = -1; o <= 1; o++) for (let s = -1; s <= 1; s++) {
		let c = n + t, l = r + o, u = i + s;
		c >= 0 && l >= 0 && u >= 0 && c < H && l < H && u < H && (a += e[(c * H + l) * H + u]);
	}
	return a;
}
function mt(e, t, n) {
	let r = e.band.length / 2, i = e.interior.length / 2, a = new Float64Array(256 * H), o = new Float64Array(256 * H);
	for (let n = 0; n < i; n++) at(t, e.interior[2 * n], e.interior[2 * n + 1], !0), a[ft(U[0], U[1], U[2])] += 1 / i;
	let s = 0;
	for (let t = 0; t < r; t++) s += e.bandWeight[t];
	for (let t = 0; t < r; t++) o[ft(n[8 * t], n[8 * t + 1], n[8 * t + 2])] += e.bandWeight[t] / s;
	let c = new Uint8Array(a.length);
	for (let e = 0; e < a.length; e++) {
		let t = pt(a, e);
		if (t === 0) continue;
		let n = pt(o, e);
		n <= Ae && t >= ke * n && (c[e] = 1);
	}
	let l = (e, n) => {
		let r = e - t.x0, i = n - t.y0;
		if (r < 0 || i < 0 || r >= t.w || i >= t.h) return !1;
		let a = i * t.w + r;
		return c[ft(t.L[a], t.A[a], t.B[a])] === 1;
	}, u = Float32Array.from(e.bandWeight), d = s;
	for (let t = 0; t < r; t++) {
		let n = e.band[2 * t], r = e.band[2 * t + 1], i = !1;
		for (let e = -2; e <= je && !i; e++) for (let t = -2; t <= je && !i; t++) i = l(n + t, r + e);
		i && (d -= u[t], u[t] = 0);
	}
	return d < Me * s ? e.bandWeight : u;
}
function ht(e, t, n, r, i, a, o, s, c, l) {
	let u = e.band.length / 2, d = new Float32Array(8 * u), f = new Float32Array(u * l.length), p = new Uint8Array(u);
	for (let i = 0; i < u; i++) {
		let a = e.band[2 * i], o = e.band[2 * i + 1];
		at(t, a, o, !0, n), d.set(U, 8 * i);
		for (let e = 0; e < l.length; e++) f[i * l.length + e] = l[e][o * r + a];
		let s = (Math.atan2(o - e.ay, a - e.ax) + Math.PI) / (2 * Math.PI);
		p[i] = Math.min(7, Math.floor(s * Fe));
	}
	let m = mt(e, t, d), h = yt(e, t, m, r, i, 0, 0, !1);
	return {
		rr: e,
		crop: t,
		raw: n,
		w: r,
		h: i,
		window: a,
		escapePx: o,
		meanWeight: _e[s],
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
function gt(e, t, n, r) {
	let i = dt(t, n, 1, 1, r);
	return i < e.cost ? {
		...n,
		cost: i
	} : e;
}
function _t(e, t, n, r = 1) {
	let i = {
		...t,
		cost: dt(e, t, 1, 1, n)
	};
	for (let t = 0; t < Ue; t++) {
		let t = i;
		for (let [a, o] of We) {
			let s = i.tx + a * r, c = i.ty + o * r;
			s * s + c * c > e.window * e.window || (t = gt(t, e, {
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
var vt = (e) => Math.atan2(Math.sin(e), Math.cos(e));
function yt(e, t, n, r, i, a, s, c) {
	let l = 0, u = 0, d = 0;
	for (let o = 0; o < e.band.length / 2; o++) {
		let f = e.band[2 * o] + a, p = e.band[2 * o + 1] + s;
		if (c && (f < 0 || p < 0 || f > r - 1 || p > i - 1)) continue;
		at(t, f, p, !0);
		let m = n[o];
		l += m * U[3] * U[3], u += m * U[3] * U[4], d += m * U[4] * U[4];
	}
	return o(l, u, d);
}
function bt(e, t, n) {
	let r = yt(e.rr, e.crop, e.bandWeight, e.w, e.h, t.tx, t.ty, n);
	if (e.destCoherence < Ke || r.coherence < Ke) return t;
	let i = e.destTheta - r.theta, a = [i, i + Math.PI].map((e) => ({
		tx: t.tx,
		ty: t.ty,
		angle: vt(e),
		scale: 1
	})).filter((e) => Math.abs(e.angle) <= Je);
	if (a.length === 0) return t;
	let o = a.map((t) => dt(e, t, 1, 1, n)), s = (o.every((e) => e === Infinity) ? a : [a[o.indexOf(Math.min(...o))]]).map((t) => _t(e, t, n)).reduce((e, t) => t.cost < e.cost ? t : e);
	for (let t of qe) {
		let r = s.angle;
		for (let i of [-t, t]) {
			let t = vt(r + i * Math.PI / 180);
			Math.abs(t) <= Je && (s = gt(s, e, {
				tx: s.tx,
				ty: s.ty,
				angle: t,
				scale: 1
			}, n));
		}
	}
	return s = _t(e, s, n), s.cost > Ye * t.cost ? t : s.angle === 0 ? s : xt(e, s, n);
}
function xt(e, t, n) {
	let r = t;
	for (let t of Xe) r = _t(e, r, n, t);
	return r;
}
function St(e, t, n) {
	let r = t;
	for (let i of Ge) r = gt(r, e, {
		tx: t.tx,
		ty: t.ty,
		angle: t.angle,
		scale: i
	}, n);
	return r === t ? t : (r = _t(e, r, n), r.cost <= Ye * t.cost ? r : t);
}
function Ct(e, t, n) {
	return e.destCoherence < Ke ? t : St(e, bt(e, t, n), n);
}
function wt(e, t) {
	let { rr: n, window: r } = e, i = Math.max(1, Math.round(n.bandPx / 3), Math.ceil(2 * r / Le)), a = Math.max(1, Math.floor(n.band.length / 2 / Re)), o = Math.max(1, Math.floor(n.interior.length / 2 / ze)), s = Math.floor(r / i) * i, c = [];
	for (let n = -s; n <= s; n += i) for (let l = -s; l <= s; l += i) {
		if (l * l + n * n > r * r) continue;
		let i = {
			tx: l,
			ty: n,
			angle: 0,
			scale: 1
		}, s = dt(e, i, a, o, t);
		s < Infinity && c.push({
			...i,
			cost: s
		});
	}
	return c.sort((e, t) => e.cost - t.cost);
}
function Tt(e, t, n) {
	let { rr: r } = e, i = [];
	for (let e of t) if (i.every((t) => Math.hypot(t.tx - e.tx, t.ty - e.ty) >= r.bandPx) && i.push(e), i.length === Be) break;
	let a = null, o = /* @__PURE__ */ new Set();
	for (let t of i) {
		let r = _t(e, t, n), i = `${r.tx},${r.ty}`;
		if (o.has(i)) continue;
		o.add(i);
		let s = e.rotatable ? Ct(e, r, n) : r;
		(!a || s.cost < a.cost) && (a = s);
	}
	return a;
}
function Et(e, t, n) {
	let r = j(e.interiorRuns, e.interiorRuns, 0, 0);
	return j(e.interiorRuns, e.interiorRuns, Math.round(n.tx - t.tx), Math.round(n.ty - t.ty)) <= Ve * r;
}
function Dt(e, t, n, r, i) {
	let a = [n], o = 0;
	for (let n of t) {
		if (a.length >= r || o >= He * r) break;
		if (!a.every((t) => Et(e.rr, t, n))) continue;
		o++;
		let t = _t(e, n, i), s = e.rotatable ? Ct(e, t, i) : t;
		a.every((t) => Et(e.rr, t, s)) && a.push(s);
	}
	return [n, ...a.slice(1).sort((e, t) => e.cost - t.cost)];
}
function Ot(e, t, n) {
	return [
		e + n / 3 + t / 2,
		e - 2 * n / 3,
		e + n / 3 - t / 2
	];
}
function kt(e, t, n) {
	dt(e, t, 1, 1, n);
	let r = Ot(K[0], K[1], K[2]), i = Ot(K[3], K[4], K[5]), a = (e) => Math.max(-.5, Math.min(.5, (r[e] - i[e]) / 255));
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
function At(e, t) {
	return jt(e, t, 1)[0] ?? null;
}
function jt(e, t, n) {
	if (!L || !R) return [];
	let r = C(e, L.widths[0] / L.heights[0]), i = w(S(e), r, L.heights), o = L.widths[i], s = L.heights[i], c = N(e, o, s);
	if (!c) return [];
	let l = r * s + Ie * c.bandPx, u = e.kind === "circle" ? c.reach / Ge[0] : 0, d = c.bounds, f = (e) => a(e.pixels(i), c.ax + Math.min(d.minDx, -u) - l - 2, c.ay + Math.min(d.minDy, -u) - l - 2, c.ax + Math.max(d.maxDx, u) + l + 2, c.ay + Math.max(d.maxDy, u) + l + 2), p = ht(c, f(L), f(R), o, s, l, r * s, t, e.kind === "circle", L.detail(i)), m = !1, h = wt(p, m), g = Tt(p, h, m);
	return g ||= (m = !0, h = wt(p, m), Tt(p, h, m)), g ? (n > 1 ? Dt(p, h, g, n, m) : [g]).map((e) => kt(p, e, m)) : [];
}
//#endregion
//#region src/fill-completion.ts
var q = 2, Mt = 3, Nt = 6, Pt = 6, Ft = 3, It = 3, Lt = .75, Rt = 1;
function zt(e, t = 0) {
	let n = [e];
	for (; n.length < Nt;) {
		let e = n[n.length - 1];
		if (Bt(e) <= Mt || e.w < 20 || e.h < 20) break;
		n.push(Vt(e));
	}
	let r = n.length - 1, i = qt(n[r], r + t * 7919), a = Ht(n[r]);
	for (;;) {
		let e = n[r], o = r === n.length - 1 ? Pt : Ft;
		for (let n = 0; n < o; n++) {
			for (let o = 0; o < It; o++) Yt(e, a, i, t * 7919 + r * 97 + n * 13 + o);
			a = Xt(e, i);
		}
		if (r === 0) return {
			image: a,
			source: Qt(e, i)
		};
		r--, i = Zt(n[r], i, n[r + 1], t), a = Xt(n[r], i);
	}
}
function Bt(e) {
	let t = new Int32Array(e.w * e.h).fill(-1), n = [];
	for (let r = 0; r < t.length; r++) e.hole[r] || (t[r] = 0, n.push(r));
	let r = 0;
	for (let i = 0; i < n.length; i++) {
		let a = n[i], o = a % e.w, s = Math.floor(a / e.w);
		for (let [i, c] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1]
		]) {
			let l = o + i, u = s + c;
			l < 0 || u < 0 || l >= e.w || u >= e.h || t[u * e.w + l] >= 0 || (t[u * e.w + l] = t[a] + 1, r = Math.max(r, t[a] + 1), n.push(u * e.w + l));
		}
	}
	return r;
}
function Vt(e) {
	let t = Math.floor(e.w / 2), n = Math.floor(e.h / 2), r = new Float32Array(t * n * 3), i = new Uint8Array(t * n);
	for (let a = 0; a < n; a++) for (let n = 0; n < t; n++) {
		let o = a * t + n, s = 0;
		for (let t = 0; t < 2; t++) for (let i = 0; i < 2; i++) {
			let c = (2 * a + t) * e.w + 2 * n + i;
			s |= e.hole[c];
			for (let t = 0; t < 3; t++) r[o * 3 + t] += e.rgb[c * 3 + t] / 4;
		}
		i[o] = s;
	}
	return {
		w: t,
		h: n,
		rgb: r,
		hole: i
	};
}
function Ht(e) {
	let t = Float32Array.from(e.rgb), n = Uint8Array.from(e.hole, (e) => +!e), r = [];
	for (let t = q; t < e.h - q; t++) for (let n = q; n < e.w - q; n++) Ut(e, n, t) && r.push(n, t);
	if (r.length === 0) return t;
	for (;;) {
		let i = [];
		for (let t = 0; t < e.h; t++) for (let r = 0; r < e.w; r++) {
			if (n[t * e.w + r]) continue;
			let a = !1;
			for (let i = -1; i <= 1 && !a; i++) for (let o = -1; o <= 1 && !a; o++) {
				let s = r + o, c = t + i;
				a = s >= 0 && c >= 0 && s < e.w && c < e.h && n[c * e.w + s] === 1;
			}
			a && i.push(r, t);
		}
		if (i.length === 0) return t;
		let a = [];
		for (let o = 0; o < i.length; o += 2) {
			let s = i[o], c = i[o + 1], l = -1, u = Infinity;
			for (let i = 0; i < r.length; i += 2) {
				let a = 0, o = 0;
				for (let l = -2; l <= q; l++) {
					let u = c + l;
					if (!(u < 0 || u >= e.h)) for (let c = -2; c <= q; c++) {
						let d = s + c;
						if (d < 0 || d >= e.w || !n[u * e.w + d]) continue;
						let f = (u * e.w + d) * 3, p = ((r[i + 1] + l) * e.w + r[i] + c) * 3;
						for (let n = 0; n < 3; n++) a += (t[f + n] - e.rgb[p + n]) ** 2;
						o++;
					}
				}
				o > 0 && a / o < u && (u = a / o, l = i);
			}
			a.push(l);
		}
		for (let o = 0; o < i.length; o += 2) {
			let s = i[o + 1] * e.w + i[o], c = a[o / 2];
			if (c >= 0) for (let n = 0; n < 3; n++) t[s * 3 + n] = e.rgb[(r[c + 1] * e.w + r[c]) * 3 + n];
			n[s] = 1;
		}
	}
}
function Ut(e, t, n) {
	if (t < q || n < q || t >= e.w - q || n >= e.h - q) return !1;
	for (let r = -2; r <= q; r++) for (let i = -2; i <= q; i++) if (e.hole[(n + r) * e.w + t + i]) return !1;
	return !0;
}
function Wt(e) {
	let t = [];
	for (let n = 0; n < e.h; n++) for (let r = 0; r < e.w; r++) {
		let i = !1;
		for (let t = -2; t <= q && !i; t++) for (let a = -2; a <= q && !i; a++) {
			let o = r + a, s = n + t;
			i = o >= 0 && s >= 0 && o < e.w && s < e.h && e.hole[s * e.w + o] === 1;
		}
		(i || e.place?.[n * e.w + r]) && t.push(r, n);
	}
	return Int32Array.from(t);
}
function Gt(e) {
	let t = new Uint8Array(e.w * e.h);
	for (let n = 0; n < e.h; n++) for (let r = 0; r < e.w; r++) t[n * e.w + r] = +!!Ut(e, r, n);
	return t;
}
function Kt(e, t, n) {
	let r = Math.imul(e, 668265261) ^ Math.imul(t, 374761393) ^ Math.imul(n, 2246822507);
	return r = Math.imul(r ^ r >>> 15, 739982445), r ^= r >>> 12, (r >>> 0) / 4294967296;
}
function qt(e, t) {
	let n = Wt(e), r = Gt(e), i = [];
	for (let e = 0; e < r.length; e++) r[e] && i.push(e);
	let a = n.length / 2, o = new Int32Array(n.length);
	for (let n = 0; n < a; n++) {
		let r = i.length === 0 ? 0 : i[Math.floor(Kt(n, t, 7) * i.length)];
		o[2 * n] = r % e.w, o[2 * n + 1] = Math.floor(r / e.w);
	}
	return {
		im: e,
		at: n,
		src: o,
		cost: new Float64Array(a).fill(Infinity),
		valid: r
	};
}
function Jt(e, t, n, r, i, a, o) {
	let s = 0;
	for (let c = -2; c <= q; c++) {
		let l = r + c;
		if (!(l < 0 || l >= e.h)) {
			for (let r = -2; r <= q; r++) {
				let o = n + r;
				if (o < 0 || o >= e.w) continue;
				let u = (l * e.w + o) * 3, d = ((a + c) * e.w + i + r) * 3, f = t[u] - e.rgb[d], p = t[u + 1] - e.rgb[d + 1], m = t[u + 2] - e.rgb[d + 2];
				s += f * f + p * p + m * m;
			}
			if (s >= o) return s;
		}
	}
	return s;
}
function Yt(e, t, n, r) {
	let i = n.at.length / 2, a = new Int32Array(e.w * e.h).fill(-1);
	for (let t = 0; t < i; t++) a[n.at[2 * t + 1] * e.w + n.at[2 * t]] = t;
	for (let r = 0; r < i; r++) n.cost[r] = n.valid[n.src[2 * r + 1] * e.w + n.src[2 * r]] ? Jt(e, t, n.at[2 * r], n.at[2 * r + 1], n.src[2 * r], n.src[2 * r + 1], Infinity) : Infinity;
	let o = r % 2 == 0, s = (r, i, a) => {
		if (i < 0 || a < 0 || i >= e.w || a >= e.h || !n.valid[a * e.w + i]) return;
		let o = Jt(e, t, n.at[2 * r], n.at[2 * r + 1], i, a, n.cost[r]);
		o < n.cost[r] && (n.cost[r] = o, n.src[2 * r] = i, n.src[2 * r + 1] = a);
	}, c = o ? 1 : -1;
	for (let t = 0; t < i; t++) {
		let l = o ? t : i - 1 - t, u = n.at[2 * l], d = n.at[2 * l + 1];
		for (let [t, r] of [[-c, 0], [0, -c]]) {
			let i = u + t, o = d + r;
			if (i < 0 || o < 0 || i >= e.w || o >= e.h) continue;
			let c = a[o * e.w + i];
			c < 0 || s(l, n.src[2 * c] - t, n.src[2 * c + 1] - r);
		}
		s(l, u, d);
		let f = Math.max(e.w, e.h), p = 0;
		for (; f >= Rt;) {
			let e = Math.round((Kt(l, r, p * 2) * 2 - 1) * f), t = Math.round((Kt(l, r, p * 2 + 1) * 2 - 1) * f);
			s(l, n.src[2 * l] + e, n.src[2 * l + 1] + t), f /= 2, p++;
		}
	}
}
function Xt(e, t) {
	let n = Float32Array.from(e.rgb), r = new Float64Array(e.w * e.h * 3), i = new Float64Array(e.w * e.h), a = t.at.length / 2, o = Array.from(t.cost).filter(Number.isFinite).sort((e, t) => e - t), s = Math.max(1, o.length === 0 ? 1 : o[Math.floor(o.length * Lt)]);
	for (let n = 0; n < a; n++) {
		let a = Number.isFinite(t.cost[n]) ? Math.exp(-t.cost[n] / (2 * s)) : 1e-6, o = t.at[2 * n], c = t.at[2 * n + 1], l = t.src[2 * n], u = t.src[2 * n + 1];
		if (t.valid[u * e.w + l]) for (let t = -2; t <= q; t++) for (let n = -2; n <= q; n++) {
			let s = o + n, d = c + t;
			if (s < 0 || d < 0 || s >= e.w || d >= e.h) continue;
			let f = d * e.w + s;
			if (!e.hole[f]) continue;
			let p = ((u + t) * e.w + l + n) * 3;
			for (let t = 0; t < 3; t++) r[f * 3 + t] += a * e.rgb[p + t];
			i[f] += a;
		}
	}
	for (let t = 0; t < i.length; t++) if (e.hole[t] && i[t] !== 0) for (let e = 0; e < 3; e++) n[t * 3 + e] = r[t * 3 + e] / i[t];
	return n;
}
function Zt(e, t, n, r) {
	let i = qt(e, 991 + r * 7919), a = new Int32Array(n.w * n.h).fill(-1);
	for (let e = 0; e < t.at.length / 2; e++) a[t.at[2 * e + 1] * n.w + t.at[2 * e]] = e;
	for (let r = 0; r < i.at.length / 2; r++) {
		let o = i.at[2 * r], s = i.at[2 * r + 1], c = Math.min(n.w - 1, o >> 1), l = Math.min(n.h - 1, s >> 1), u = a[l * n.w + c];
		if (u < 0) continue;
		let d = 2 * t.src[2 * u] + (o - 2 * c), f = 2 * t.src[2 * u + 1] + (s - 2 * l);
		d >= 0 && f >= 0 && d < e.w && f < e.h && i.valid[f * e.w + d] && (i.src[2 * r] = d, i.src[2 * r + 1] = f);
	}
	return i;
}
function Qt(e, t) {
	let n = new Int32Array(e.w * e.h * 2).fill(-1);
	for (let r = 0; r < t.at.length / 2; r++) {
		let i = t.at[2 * r + 1] * e.w + t.at[2 * r];
		t.valid[t.src[2 * r + 1] * e.w + t.src[2 * r]] && (n[2 * i] = t.src[2 * r], n[2 * i + 1] = t.src[2 * r + 1]);
	}
	return n;
}
//#endregion
//#region src/heal-fill.ts
var $t = .25, en = 25600, tn = 24, nn = 64;
function rn(e) {
	let t = [];
	for (let n = 0; n < 4; n++) {
		let r = an(e, { seed: n });
		r && t.push(r);
	}
	return t.sort((e, t) => e.cost - t.cost || e.seed - t.seed);
}
function an(e, t = {}) {
	let n = ce();
	if (!n) return null;
	let r = sn(e, n.levelled.widths, n.levelled.heights), i = n.levelled.widths[r], a = n.levelled.heights[r], o = N(e, i, a), s = cn(e, i, a);
	if (!o || !s) return null;
	let c = un(e, o, i, a), l = Math.ceil(C(e, i / a) * a + tn), u = {
		x0: Math.max(0, s.x0 - l),
		y0: Math.max(0, s.y0 - l),
		x1: Math.min(i - 1, s.x1 + l),
		y1: Math.min(a - 1, s.y1 + l)
	}, d = u.x1 - u.x0 + 1, f = u.y1 - u.y0 + 1, p = n.raw.pixels(r), m = new Float32Array(d * f * 3), h = new Uint8Array(d * f), g = new Uint8Array(d * f);
	for (let e = 0; e < f; e++) for (let t = 0; t < d; t++) {
		let n = u.x0 + t, r = u.y0 + e, i = e * d + t, a = (r * p.w + n) * p.stride;
		for (let e = 0; e < 3; e++) m[i * 3 + e] = 255 * Math.sqrt(p.data[a + e] / 255);
		h[i] = +(o.distToInterior(n, r) === 0), g[i] = +(n >= s.x0 && n <= s.x1 && r >= s.y0 && r <= s.y1);
	}
	let _ = t.seed ?? 0, v = zt({
		w: d,
		h: f,
		rgb: m,
		hole: h,
		place: g
	}, _), y = s.x1 - s.x0 + 1, b = s.y1 - s.y0 + 1, x = new Int16Array(y * b * 2), S = new Uint8Array(y * b);
	for (let e = 0; e < b; e++) for (let t = 0; t < y; t++) {
		let n = s.x0 - u.x0 + t, r = s.y0 - u.y0 + e, i = r * d + n;
		if (v.source[2 * i] < 0) continue;
		let a = e * y + t;
		x[2 * a] = v.source[2 * i] - n, x[2 * a + 1] = v.source[2 * i + 1] - r, S[a] = 1;
	}
	if (!dn(x, S, y, b)) return null;
	let w = Math.ceil(y / 4), T = Math.ceil(b / 4), E = {
		levelW: i,
		levelH: a,
		mapX: s.x0,
		mapY: s.y0,
		mapW: y,
		mapH: b,
		offsets: x,
		shadeCols: w,
		shadeRows: T,
		shades: new Float32Array(w * T * 3),
		seed: _,
		cost: 0
	};
	return fn(E, v.image, u, d, p, c), E.cost = on(E, m, u, d, c), E;
}
function on(e, t, n, r, i) {
	let a = t.length / 3 / r, o = (t, i, o) => {
		let s = Math.min(r - 1, Math.max(0, t + e.offsets[o] - n.x0));
		return (Math.min(a - 1, Math.max(0, i + e.offsets[o + 1] - n.y0)) * r + s) * 3;
	}, s = 0, c = 0;
	for (let n = 0; n < e.mapH; n++) for (let r = 0; r < e.mapW; r++) {
		let a = e.mapX + r, l = e.mapY + n;
		if (!i(a, l)) continue;
		c++;
		let u = (n * e.mapW + r) * 2;
		for (let [c, d] of [[1, 0], [0, 1]]) {
			if (r + c >= e.mapW || n + d >= e.mapH || !i(a + c, l + d)) continue;
			let f = ((n + d) * e.mapW + r + c) * 2;
			if (e.offsets[u] !== e.offsets[f] || e.offsets[u + 1] !== e.offsets[f + 1]) for (let [e, n] of [[a, l], [a + c, l + d]]) {
				let r = o(e, n, u), i = o(e, n, f);
				for (let e = 0; e < 3; e++) s += (t[r + e] - t[i + e]) ** 2;
			}
		}
	}
	return c === 0 ? 0 : s / c;
}
function sn(e, t, n) {
	for (let r = 0; r < n.length; r++) {
		let i = cn(e, t[r], n[r]);
		if (i && (i.x1 - i.x0 + 1) * (i.y1 - i.y0 + 1) <= en) return r;
	}
	return n.length - 1;
}
function cn(e, t, n) {
	let r = Infinity, i = Infinity, a = -Infinity, o = -Infinity, s = (e, s, c) => {
		r = Math.min(r, (e - c * n / t) * t - .5), a = Math.max(a, (e + c * n / t) * t - .5), i = Math.min(i, (s - c) * n - .5), o = Math.max(o, (s + c) * n - .5);
	};
	if (e.kind === "circle") s(e.x, e.y, e.radius * (1 + e.feather));
	else for (let t of e.dabs) t.erase || s(t.x, t.y, t.radius);
	if (!Number.isFinite(r)) return null;
	let c = {
		x0: Math.max(0, Math.floor(r) - 1),
		y0: Math.max(0, Math.floor(i) - 1),
		x1: Math.min(t - 1, Math.ceil(a) + 1),
		y1: Math.min(n - 1, Math.ceil(o) + 1)
	};
	return c.x1 < c.x0 || c.y1 < c.y0 ? null : c;
}
function ln(e, t, n) {
	let r = n - e.y0;
	if (r < 0 || r >= e.h) return !1;
	for (let n = e.start[r]; n < e.start[r + 1]; n += 2) if (t >= e.xs[n] && t <= e.xs[n + 1]) return !0;
	return !1;
}
function un(e, t, n, r) {
	if (e.kind === "circle") {
		let t = e.x * n - .5, i = e.y * r - .5, a = e.radius * r * (1 + e.feather) + 1;
		return (e, n) => Math.hypot(e - t, n - i) <= a;
	}
	return (e, n) => ln(t.copiedRuns, e, n);
}
function dn(e, t, n, r) {
	let i = [];
	if (t.forEach((e, t) => {
		e === 1 && i.push(t);
	}), i.length === 0) return !1;
	for (let a = 0; a < i.length; a++) {
		let o = i[a], s = o % n, c = Math.floor(o / n);
		for (let [a, l] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1]
		]) {
			let u = s + a, d = c + l;
			if (u < 0 || d < 0 || u >= n || d >= r || t[d * n + u]) continue;
			let f = d * n + u;
			e[2 * f] = e[2 * o], e[2 * f + 1] = e[2 * o + 1], t[f] = 1, i.push(f);
		}
	}
	return !0;
}
function fn(e, t, n, r, i, a) {
	let { shadeCols: o, shadeRows: s, shades: c } = e, l = new Uint8Array(o * s);
	for (let u = 0; u < s; u++) for (let s = 0; s < o; s++) {
		let d = [
			0,
			0,
			0
		], f = 0;
		for (let o = u * 4; o < Math.min(e.mapH, (u + 1) * 4); o++) for (let c = s * 4; c < Math.min(e.mapW, (s + 1) * 4); c++) {
			let s = e.mapX + c, l = e.mapY + o;
			if (!a(s, l)) continue;
			let u = (o * e.mapW + c) * 2, p = ((l - n.y0) * r + (s - n.x0)) * 3, m = ((l + e.offsets[u + 1]) * i.w + s + e.offsets[u]) * i.stride;
			for (let e = 0; e < 3; e++) d[e] += t[p + e] * t[p + e] / 255 - i.data[m + e];
			f++;
		}
		if (f !== 0) {
			l[u * o + s] = 1;
			for (let e = 0; e < 3; e++) c[(u * o + s) * 3 + e] = d[e] / f / 255;
		}
	}
	for (let e = 0; e < nn; e++) for (let e = 0; e < o * s; e++) {
		if (l[e]) continue;
		let t = e % o, n = Math.floor(e / o), r = [
			0,
			0,
			0
		], i = 0;
		for (let [e, a] of [
			[1, 0],
			[-1, 0],
			[0, 1],
			[0, -1]
		]) {
			let l = t + e, u = n + a;
			if (!(l < 0 || u < 0 || l >= o || u >= s)) {
				for (let e = 0; e < 3; e++) r[e] += c[(u * o + l) * 3 + e];
				i++;
			}
		}
		for (let t = 0; t < 3; t++) c[e * 3 + t] = r[t] / i;
	}
	for (let e = 0; e < c.length; e++) c[e] = Math.max(-.25, Math.min($t, c[e]));
}
//#endregion
//#region src/fill-data.ts
var pn = 1024, mn = 1, hn = 127, gn = 2047, _n = 8, vn = 2, yn = (e) => {
	let t = "";
	for (let n = 0; n < e.length; n += 32768) t += String.fromCharCode(...e.subarray(n, n + 32768));
	return btoa(t);
}, bn = (e) => Uint8Array.from(atob(e), (e) => e.charCodeAt(0));
function xn(e) {
	let t = 2166136261;
	for (let n = 0; n < e.length; n++) t = Math.imul(t ^ e.charCodeAt(n), 16777619);
	return t >>> 0;
}
function Sn(e) {
	let t = xn(e);
	return [1 + t % gn, 1 + Math.floor(t / gn) % gn];
}
function Cn(e) {
	let [t, n] = Sn(e);
	return {
		data: Float32Array.of(t, n, 0, 1),
		width: 1,
		height: 1,
		format: "rgba16f",
		version: 1
	};
}
function wn(e, t, n) {
	let r = /* @__PURE__ */ new Float64Array(64), i = /* @__PURE__ */ new Float64Array(64);
	for (let a = 0; a < n; a += 2) {
		let o = Math.floor(a * _n / n) * _n;
		for (let n = 0; n < t; n += 2) {
			let s = (a * t + n) * 4, c = o + Math.floor(n * _n / t);
			r[c] += (e[s] + e[s + 1] + e[s + 2]) / 3, i[c]++;
		}
	}
	return yn(Uint8Array.from(r, (e, t) => i[t] > 0 ? Math.round(e / i[t]) : 0));
}
function Tn(e, t) {
	if (e === t) return !0;
	let n, r;
	try {
		n = bn(e), r = bn(t);
	} catch {
		return !1;
	}
	if (n.length !== 64 || r.length !== n.length) return !1;
	let i = 0;
	for (let e = 0; e < n.length; e++) i += Math.abs(n[e] - r[e]);
	return i / n.length <= vn;
}
var En = (e, t) => ({
	x: t.dstX * e.levelW - .5,
	y: t.dstY * e.levelH - .5
});
function Dn(e, t, n) {
	let r = [], i = e.mapW * e.mapH;
	for (let t = 0; t < i;) {
		let n = e.offsets[2 * t], a = e.offsets[2 * t + 1], o = 1;
		for (; t + o < i && o < 32767 && e.offsets[2 * (t + o)] === n && e.offsets[2 * (t + o) + 1] === a;) o++;
		r.push(o, n, a), t += o;
	}
	let a = Int8Array.from(e.shades, (e) => Math.max(-127, Math.min(hn, Math.round(e / $t * hn)))), o = En(e, t);
	return {
		v: mn,
		level: [e.levelW, e.levelH],
		at: [e.mapX - o.x, e.mapY - o.y],
		size: [e.mapW, e.mapH],
		offsets: yn(new Uint8Array(Int16Array.from(r).buffer)),
		shades: yn(new Uint8Array(a.buffer)),
		seed: e.seed,
		photo: n.photo,
		look: n.look,
		cover: n.cover
	};
}
var On = (e) => Array.isArray(e) && e.length === 2 && e.every((e) => typeof e == "number" && Number.isFinite(e)), kn = /* @__PURE__ */ new WeakMap();
function An(e) {
	return typeof e != "object" || !e ? null : (kn.has(e) || kn.set(e, jn(e)), kn.get(e) ?? null);
}
function jn(e) {
	if (e.v !== mn || !On(e.level) || !On(e.at) || !On(e.size) || typeof e.offsets != "string" || typeof e.shades != "string") return null;
	let [t, n] = e.level, [r, i] = e.size;
	if (![
		t,
		n,
		r,
		i
	].every((e) => Number.isInteger(e) && e > 0 && e < 2048)) return null;
	let a, o;
	try {
		let t = bn(e.offsets);
		a = new Int16Array(t.buffer, 0, Math.floor(t.length / 2)), o = new Int8Array(bn(e.shades).buffer);
	} catch {
		return null;
	}
	let s = new Int16Array(r * i * 2), c = 0;
	for (let e = 0; e + 2 < a.length; e += 3) {
		let t = a[e];
		if (t < 1 || c + t > r * i) return null;
		for (let n = 0; n < t; n++, c++) s[2 * c] = a[e + 1], s[2 * c + 1] = a[e + 2];
	}
	let l = Math.ceil(r / 4), u = Math.ceil(i / 4), d = typeof e.photo == "string" && typeof e.look == "string" && typeof e.cover == "string" ? {
		photo: e.photo,
		look: e.look,
		cover: e.cover
	} : null;
	return c !== r * i || o.length !== l * u * 3 ? null : {
		levelW: t,
		levelH: n,
		mapW: r,
		mapH: i,
		at: [e.at[0], e.at[1]],
		offsets: s,
		shadeCols: l,
		shadeRows: u,
		shades: Float32Array.from(o, (e) => e / hn * $t),
		seed: typeof e.seed == "number" ? e.seed : 0,
		stamp: d,
		owner: d ? Sn(d.photo) : [0, 0]
	};
}
function Mn(e, t) {
	let n = An(e);
	if (!n) return null;
	let r = En(n, t);
	return {
		levelW: n.levelW,
		levelH: n.levelH,
		mapX: r.x + n.at[0],
		mapY: r.y + n.at[1],
		mapW: n.mapW,
		mapH: n.mapH,
		offsets: n.offsets,
		shadeCols: n.shadeCols,
		shadeRows: n.shadeRows,
		shades: n.shades,
		seed: n.seed,
		cost: 0
	};
}
var Nn = {
	data: /* @__PURE__ */ new Float32Array(4),
	width: 1,
	height: 1,
	format: "rgba16f",
	version: 0
}, Pn = null;
function Fn(e, t) {
	for (let n = 0; n < t.length; n++) e = Math.imul(e ^ (Math.round(t[n] * 4096) | 0), 16777619);
	return e;
}
function In(e) {
	if (Pn && Pn.blocks.length === e.length && Pn.blocks.every((t, n) => t === e[n])) return Pn.built;
	let t = [], n = 0;
	for (let r of e) r ? (t.push(n + 1), n += 3 + Math.ceil(r.mapW * r.mapH / 2) + r.shadeCols * r.shadeRows) : t.push(0);
	let r;
	if (n === 0) r = {
		texture: Nn,
		starts: t
	};
	else {
		let i = Math.ceil(n / pn), a = new Float32Array(pn * i * 4), o = 2166136261;
		e.forEach((e, n) => {
			if (!e) return;
			let r = (t[n] - 1) * 4, [i, s] = e.at, c = Math.floor(i), l = Math.floor(s);
			a.set([
				e.mapW,
				e.mapH,
				e.levelW,
				e.levelH,
				e.shadeCols,
				e.shadeRows,
				...e.owner,
				c,
				l,
				i - c,
				s - l
			], r), a.set(e.offsets, r + 12);
			let u = r + (3 + Math.ceil(e.mapW * e.mapH / 2)) * 4;
			for (let t = 0; t < e.shadeCols * e.shadeRows; t++) a.set(e.shades.subarray(t * 3, t * 3 + 3), u + t * 4);
			o = Fn(Fn(Fn(Fn(o, e.offsets), e.shades), e.at), e.owner);
		}), r = {
			texture: {
				data: a,
				width: pn,
				height: i,
				format: "rgba16f",
				version: (o >>> 0) + 1
			},
			starts: t
		};
	}
	return Pn = {
		blocks: e,
		built: r
	}, r;
}
//#endregion
//#region src/stages.ts
var Ln = "safelight.heal.retouch", Rn = `${Ln}.fill`, zn = "uFillOwner", Bn = (e) => e === 1 ? "clamp(textureLod(uImage, sUv, 0.0).rgb + corr, 0.0, 1.0);" : "textureLod(uImage, sUv, 0.0).rgb + corr;\n    // A display-encoded source holds nothing outside [0, 1], and its decode\n    // (srgbToLinear) is undefined below -0.055, which the correction can reach.\n    if (!uLinear) srcCol = clamp(srcCol, 0.0, 1.0);", Vn = (e) => `// ---- Retouch: spot heal / clone -------------------------------------------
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
    vec3 srcCol = ${Bn(e)}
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
}`, J = {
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
}, Hn = J.taps.map(([e, t]) => `vec2(${e.toFixed(1)}, ${t.toFixed(1)})`).join(", "), Un = () => `// ---- Retouch: spot heal / clone -------------------------------------------
const int kHealRingPoints = ${J.points};
const int kHealTaps = ${J.taps.length};
const vec2 kHealTap[kHealTaps] = vec2[kHealTaps](${Hn});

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

// ---- Fill from surroundings (heal-fill.ts, laid out as fill-data.ts) --------
// A spot whose fill starts at a block of uFillTex draws from it: per pixel of
// a map laid over the spot, the offset its copy comes from (blended between
// the four map pixels about it, a place two share read once), and a colour
// shift blended between coarse cells. It draws only on the photo it was
// worked out for, whose owner key uFillOwner holds; elsewhere the spot heals
// from its one source.
const highp int kFillTexWidth = ${pn};
const highp int kFillHead = 3;
const float kFillShadeCell = ${4 .toFixed(1)};

vec4 fillTexel(highp int i) {
  return texelFetch(uFillTex, ivec2(i - (i / kFillTexWidth) * kFillTexWidth, i / kFillTexWidth), 0);
}

// Map pixel (x, y), clamped to the map: its copy's offset, level pixels.
vec2 fillOffset(highp int base, highp int w, highp int h, highp int x, highp int y) {
  highp int i = clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1);
  vec4 t = fillTexel(base + kFillHead + i / 2);
  return i - (i / 2) * 2 == 0 ? t.xy : t.zw;
}

vec3 fillTap(vec2 uv, vec2 offset, vec2 level) {
  return textureLod(uImage, clamp(uv + offset / level, 0.0, 1.0), 0.0).rgb;
}

vec2 fillOwner() {
  return texelFetch(uFillOwner, ivec2(0), 0).xy;
}

// The fill whose block starts at base, drawn at uv for a spot anchored at
// anchor, alpha 1; alpha 0 when the photo doesn't own it.
vec4 fillDraw(highp int base, vec2 anchor, vec2 uv) {
  vec4 cells = fillTexel(base + 1);
  if (any(greaterThan(abs(cells.zw - fillOwner()), vec2(0.5)))) return vec4(0.0);
  vec4 size = fillTexel(base);
  vec4 at = fillTexel(base + 2);
  highp int w = int(size.x);
  highp int h = int(size.y);
  vec2 m = (uv - anchor) * size.zw - (at.xy + at.zw);
  vec2 i0 = floor(m);
  vec2 f = m - i0;
  highp int x = int(i0.x);
  highp int y = int(i0.y);
  vec2 o00 = fillOffset(base, w, h, x, y);
  vec2 o10 = fillOffset(base, w, h, x + 1, y);
  vec2 o01 = fillOffset(base, w, h, x, y + 1);
  vec2 o11 = fillOffset(base, w, h, x + 1, y + 1);
  float w00 = (1.0 - f.x) * (1.0 - f.y);
  float w10 = f.x * (1.0 - f.y);
  float w01 = (1.0 - f.x) * f.y;
  float w11 = f.x * f.y;
  if (o10 == o00) { w00 += w10; w10 = 0.0; }
  if (o01 == o00) { w00 += w01; w01 = 0.0; } else if (o01 == o10) { w10 += w01; w01 = 0.0; }
  if (o11 == o00) { w00 += w11; w11 = 0.0; }
  else if (o11 == o10) { w10 += w11; w11 = 0.0; }
  else if (o11 == o01) { w01 += w11; w11 = 0.0; }
  vec3 copy = vec3(0.0);
  if (w00 > 0.0) copy += w00 * fillTap(uv, o00, size.zw);
  if (w10 > 0.0) copy += w10 * fillTap(uv, o10, size.zw);
  if (w01 > 0.0) copy += w01 * fillTap(uv, o01, size.zw);
  if (w11 > 0.0) copy += w11 * fillTap(uv, o11, size.zw);
  // The shade cells, one texel each after the offsets, bilinear between centres.
  highp int shades = base + kFillHead + (w * h + 1) / 2;
  highp int cols = int(cells.x);
  highp int rows = int(cells.y);
  vec2 g = (m - (kFillShadeCell - 1.0) * 0.5) / kFillShadeCell;
  vec2 g0 = floor(g);
  vec2 gf = g - g0;
  highp int cx0 = clamp(int(g0.x), 0, cols - 1);
  highp int cx1 = clamp(int(g0.x) + 1, 0, cols - 1);
  highp int cy0 = clamp(int(g0.y), 0, rows - 1);
  highp int cy1 = clamp(int(g0.y) + 1, 0, rows - 1);
  vec3 shade = mix(
    mix(fillTexel(shades + cy0 * cols + cx0).rgb, fillTexel(shades + cy0 * cols + cx1).rgb, gf.x),
    mix(fillTexel(shades + cy1 * cols + cx0).rgb, fillTexel(shades + cy1 * cols + cx1).rgb, gf.x),
    gf.y);
  return vec4(healShift(copy, shade), 1.0);
}

// Closed-form gradient-domain (membrane) correction for a heal spot: the
// boundary mismatch (destination - source) round the disc, interpolated across
// it with softened inverse-distance weights. Both terms sample uImage, so the
// correction stays in source space.
vec3 membraneCorrection(vec2 dst, vec2 src, vec4 tc, float radius, vec2 uv) {
  vec2 q = vec2((uv.x - dst.x) * uImageAspect, uv.y - dst.y);
  float spread = max(radius * ${J.spread.toFixed(2)}, 1.5 / float(textureSize(uImage, 0).y));
  // Every tap stays outside the disc, however few texels the spot spans.
  float ring = max(radius * ${J.ring.toFixed(2)}, radius + spread * 1.5);
  float soften2 = radius * radius * ${(J.soften * J.soften).toFixed(4)};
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
    highp int fill = int(tc.w) - 1;
    if (fill >= 0) {
      vec4 filled = fillDraw(fill, dst, uv);
      if (filled.a > 0.5) {
        c = mix(c, filled.rgb, w);
        continue;
      }
    }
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
      vec4 rf = uRetouchFill[i];
      highp int fill = int(rf.x) - 1;
      if (fill >= 0) {
        vec4 filled = fillDraw(fill, rf.yz, uv);
        if (filled.a > 0.5) {
          c = mix(c, filled.rgb, w);
          continue;
        }
      }
      vec2 sUv = clamp(uv + rd.xy, 0.0, 1.0);
      vec3 tapped = textureLod(uImage, sUv, 0.0).rgb;
      c = mix(c, healShift(tapped, uRetouchTint[i].rgb), w);
    }
  }
  return c;
}`, Wn = (e) => e === 3 ? Un() : Vn(e), Gn = (e, t, n) => ({
	key: e,
	glslType: "vec4",
	length: n,
	size: t,
	default: Array(n * 4).fill(0)
}), Kn = (e, t) => [...e.flat(), ...Array((t - e.length) * 4).fill(0)], qn = (e) => ({
	id: Ln,
	name: "Heal",
	phase: "geometry",
	anchor: "retouch",
	glsl: "",
	helpers: Wn(e),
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
		Gn("uSpotA", "MAX_SPOTS", 32),
		Gn("uSpotB", "MAX_SPOTS", 32),
		Gn("uSpotC", "MAX_SPOTS", 32),
		Gn("uSpotTint", "MAX_SPOTS", 32),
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
		Gn("uRetouchData", "MAX_RBRUSH", 4),
		{
			key: "uMembraneHeal",
			glslType: "bool",
			default: !0
		},
		...e === 3 ? [
			Gn("uRetouchTint", "MAX_RBRUSH", 4),
			Gn("uRetouchFill", "MAX_RBRUSH", 4),
			{
				key: "uFillVersion",
				glslType: "float",
				default: 0
			}
		] : []
	],
	textures: [{
		key: "uRetouchTex",
		kind: "atlas"
	}, ...e === 3 ? [{
		key: "uFillTex",
		kind: "photo"
	}, {
		key: zn,
		kind: "dynamic",
		perPhoto: !0,
		format: "rgba16f"
	}] : []],
	patch: { active: ["uSpotCount", "uRetouchCount"] },
	derive: ({ retouch: t }) => {
		let n = t.filter((e) => e.visible !== !1), r = n.filter((e) => e.shape !== "brush").slice(0, 32), i = n.flatMap((e) => e.shape === "brush" && e.dabs && e.dabs.length > 0 ? [{
			...e,
			dabs: e.dabs
		}] : []).slice(0, 4), a = (e, t) => e.mode === "clone" ? 0 : t ?? 0, o = e === 3 ? In([...r, ...i].map((e) => An(e.bag?.[Rn]))) : null, s = (e) => o?.starts[e] ?? 0;
		return {
			uSpotCount: r.length,
			uSpotA: Kn(r.map((e) => [
				e.dstX,
				e.dstY,
				e.srcX,
				e.srcY
			]), 32),
			uSpotB: Kn(r.map((e) => [
				e.radius,
				e.feather / 100,
				e.opacity / 100,
				e.mode === "clone" ? 0 : 1
			]), 32),
			uSpotC: Kn(r.map((e, t) => [
				Math.cos(e.angle ?? 0),
				Math.sin(e.angle ?? 0),
				1 / (e.scale || 1),
				s(t)
			]), 32),
			uSpotTint: Kn(r.map((e) => [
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
			uRetouchData: Kn(i.map((e) => [
				e.srcX - e.dstX,
				e.srcY - e.dstY,
				e.opacity / 100,
				0
			]), 4),
			uRetouchTex: i.map((e) => ({
				id: e.id,
				dabs: e.dabs
			})),
			...o && {
				uRetouchTint: Kn(i.map((e) => [
					a(e, e.recolorR),
					a(e, e.recolorG),
					a(e, e.recolorB),
					0
				]), 4),
				uRetouchFill: Kn(i.map((e, t) => [
					s(r.length + t),
					e.dstX,
					e.dstY,
					0
				]), 4),
				uFillVersion: o.texture.version % 16777216,
				uFillTex: o.texture
			}
		};
	}
}), Jn = .5, Yn = .25;
function Xn(e, t, n) {
	let r = [];
	return e.forEach((i, a) => {
		let o = a > 0 ? e[a - 1] : null;
		if (o && !i.strokeStart && o.erase === i.erase) {
			let e = Math.hypot((i.x - o.x) * n, i.y - o.y);
			if (e > Jn * t) {
				let n = Math.ceil(e / (Yn * t) - 1e-9);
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
function Zn() {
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
var Qn, $n = /* @__PURE__ */ new Set(), er = () => Qn;
function Y(e) {
	Qn = {
		...Qn,
		...e
	};
	for (let e of $n) e();
}
var tr = () => Y(Zn()), nr = (e) => ($n.add(e), () => void $n.delete(e)), rr = () => e.useSyncExternalStore(nr, er), ir = () => t.stores.useDevelopStore.getState().params.retouch, ar = (e) => t.stores.useDevelopStore.getState().setParam("retouch", e);
function or(e) {
	ir().length >= 32 || (ar([...ir(), e]), Y({ selectedSpotId: e.id }));
}
function X(e, t) {
	ar(ir().map((n) => n.id === e ? {
		...n,
		...t
	} : n));
}
function sr(e) {
	ar(ir().filter((t) => t.id !== e)), Qn.selectedSpotId === e && Y({ selectedSpotId: null });
}
var cr = () => ir().find((e) => e.id === Qn.selectedSpotId) ?? null;
function lr(e, t) {
	let n = e === "size" ? Math.round(t * 100) / 100 : Math.round(t), r = cr();
	if (!r) {
		Y({ [e]: n });
		return;
	}
	let i = r.shape === "brush" ? r.dabs : void 0;
	e === "size" ? X(r.id, {
		radius: n,
		...i && { dabs: Xn(i, n, le() ?? 1) }
	}) : e === "feather" ? X(r.id, {
		feather: n,
		...i && { dabs: i.map((e) => ({
			...e,
			feather: n / 100
		})) }
	}) : X(r.id, { opacity: n });
}
//#endregion
//#region src/fill-worker.ts?worker&inline
var ur = "(function(){function e(e,i=0){let a=[e];for(;a.length<6;){let e=a[a.length-1];if(t(e)<=3||e.w<20||e.h<20)break;a.push(n(e))}let o=a.length-1,s=c(a[o],o+i*7919),l=r(a[o]);for(;;){let e=a[o],t=o===a.length-1?6:3;for(let n=0;n<t;n++){for(let t=0;t<3;t++)u(e,l,s,i*7919+o*97+n*13+t);l=d(e,s)}if(o===0)return{image:l,source:p(e,s)};o--,s=f(a[o],s,a[o+1],i),l=d(a[o],s)}}function t(e){let t=new Int32Array(e.w*e.h).fill(-1),n=[];for(let r=0;r<t.length;r++)e.hole[r]||(t[r]=0,n.push(r));let r=0;for(let i=0;i<n.length;i++){let a=n[i],o=a%e.w,s=Math.floor(a/e.w);for(let[i,c]of[[1,0],[-1,0],[0,1],[0,-1]]){let l=o+i,u=s+c;l<0||u<0||l>=e.w||u>=e.h||t[u*e.w+l]>=0||(t[u*e.w+l]=t[a]+1,r=Math.max(r,t[a]+1),n.push(u*e.w+l))}}return r}function n(e){let t=Math.floor(e.w/2),n=Math.floor(e.h/2),r=new Float32Array(t*n*3),i=new Uint8Array(t*n);for(let a=0;a<n;a++)for(let n=0;n<t;n++){let o=a*t+n,s=0;for(let t=0;t<2;t++)for(let i=0;i<2;i++){let c=(2*a+t)*e.w+2*n+i;s|=e.hole[c];for(let t=0;t<3;t++)r[o*3+t]+=e.rgb[c*3+t]/4}i[o]=s}return{w:t,h:n,rgb:r,hole:i}}function r(e){let t=Float32Array.from(e.rgb),n=Uint8Array.from(e.hole,e=>+!e),r=[];for(let t=2;t<e.h-2;t++)for(let n=2;n<e.w-2;n++)i(e,n,t)&&r.push(n,t);if(r.length===0)return t;for(;;){let i=[];for(let t=0;t<e.h;t++)for(let r=0;r<e.w;r++){if(n[t*e.w+r])continue;let a=!1;for(let i=-1;i<=1&&!a;i++)for(let o=-1;o<=1&&!a;o++){let s=r+o,c=t+i;a=s>=0&&c>=0&&s<e.w&&c<e.h&&n[c*e.w+s]===1}a&&i.push(r,t)}if(i.length===0)return t;let a=[];for(let o=0;o<i.length;o+=2){let s=i[o],c=i[o+1],l=-1,u=1/0;for(let i=0;i<r.length;i+=2){let a=0,o=0;for(let l=-2;l<=2;l++){let u=c+l;if(!(u<0||u>=e.h))for(let c=-2;c<=2;c++){let d=s+c;if(d<0||d>=e.w||!n[u*e.w+d])continue;let f=(u*e.w+d)*3,p=((r[i+1]+l)*e.w+r[i]+c)*3;for(let n=0;n<3;n++)a+=(t[f+n]-e.rgb[p+n])**2;o++}}o>0&&a/o<u&&(u=a/o,l=i)}a.push(l)}for(let o=0;o<i.length;o+=2){let s=i[o+1]*e.w+i[o],c=a[o/2];if(c>=0)for(let n=0;n<3;n++)t[s*3+n]=e.rgb[(r[c+1]*e.w+r[c])*3+n];n[s]=1}}}function i(e,t,n){if(t<2||n<2||t>=e.w-2||n>=e.h-2)return!1;for(let r=-2;r<=2;r++)for(let i=-2;i<=2;i++)if(e.hole[(n+r)*e.w+t+i])return!1;return!0}function a(e){let t=[];for(let n=0;n<e.h;n++)for(let r=0;r<e.w;r++){let i=!1;for(let t=-2;t<=2&&!i;t++)for(let a=-2;a<=2&&!i;a++){let o=r+a,s=n+t;i=o>=0&&s>=0&&o<e.w&&s<e.h&&e.hole[s*e.w+o]===1}(i||e.place?.[n*e.w+r])&&t.push(r,n)}return Int32Array.from(t)}function o(e){let t=new Uint8Array(e.w*e.h);for(let n=0;n<e.h;n++)for(let r=0;r<e.w;r++)t[n*e.w+r]=+!!i(e,r,n);return t}function s(e,t,n){let r=Math.imul(e,668265261)^Math.imul(t,374761393)^Math.imul(n,2246822507);return r=Math.imul(r^r>>>15,739982445),r^=r>>>12,(r>>>0)/4294967296}function c(e,t){let n=a(e),r=o(e),i=[];for(let e=0;e<r.length;e++)r[e]&&i.push(e);let c=n.length/2,l=new Int32Array(n.length);for(let n=0;n<c;n++){let r=i.length===0?0:i[Math.floor(s(n,t,7)*i.length)];l[2*n]=r%e.w,l[2*n+1]=Math.floor(r/e.w)}return{im:e,at:n,src:l,cost:new Float64Array(c).fill(1/0),valid:r}}function l(e,t,n,r,i,a,o){let s=0;for(let c=-2;c<=2;c++){let l=r+c;if(!(l<0||l>=e.h)){for(let r=-2;r<=2;r++){let o=n+r;if(o<0||o>=e.w)continue;let u=(l*e.w+o)*3,d=((a+c)*e.w+i+r)*3,f=t[u]-e.rgb[d],p=t[u+1]-e.rgb[d+1],m=t[u+2]-e.rgb[d+2];s+=f*f+p*p+m*m}if(s>=o)return s}}return s}function u(e,t,n,r){let i=n.at.length/2,a=new Int32Array(e.w*e.h).fill(-1);for(let t=0;t<i;t++)a[n.at[2*t+1]*e.w+n.at[2*t]]=t;for(let r=0;r<i;r++)n.cost[r]=n.valid[n.src[2*r+1]*e.w+n.src[2*r]]?l(e,t,n.at[2*r],n.at[2*r+1],n.src[2*r],n.src[2*r+1],1/0):1/0;let o=r%2==0,c=(r,i,a)=>{if(i<0||a<0||i>=e.w||a>=e.h||!n.valid[a*e.w+i])return;let o=l(e,t,n.at[2*r],n.at[2*r+1],i,a,n.cost[r]);o<n.cost[r]&&(n.cost[r]=o,n.src[2*r]=i,n.src[2*r+1]=a)},u=o?1:-1;for(let t=0;t<i;t++){let l=o?t:i-1-t,d=n.at[2*l],f=n.at[2*l+1];for(let[t,r]of[[-u,0],[0,-u]]){let i=d+t,o=f+r;if(i<0||o<0||i>=e.w||o>=e.h)continue;let s=a[o*e.w+i];s<0||c(l,n.src[2*s]-t,n.src[2*s+1]-r)}c(l,d,f);let p=Math.max(e.w,e.h),m=0;for(;p>=1;){let e=Math.round((s(l,r,m*2)*2-1)*p),t=Math.round((s(l,r,m*2+1)*2-1)*p);c(l,n.src[2*l]+e,n.src[2*l+1]+t),p/=2,m++}}}function d(e,t){let n=Float32Array.from(e.rgb),r=new Float64Array(e.w*e.h*3),i=new Float64Array(e.w*e.h),a=t.at.length/2,o=Array.from(t.cost).filter(Number.isFinite).sort((e,t)=>e-t),s=Math.max(1,o.length===0?1:o[Math.floor(o.length*.75)]);for(let n=0;n<a;n++){let a=Number.isFinite(t.cost[n])?Math.exp(-t.cost[n]/(2*s)):1e-6,o=t.at[2*n],c=t.at[2*n+1],l=t.src[2*n],u=t.src[2*n+1];if(t.valid[u*e.w+l])for(let t=-2;t<=2;t++)for(let n=-2;n<=2;n++){let s=o+n,d=c+t;if(s<0||d<0||s>=e.w||d>=e.h)continue;let f=d*e.w+s;if(!e.hole[f])continue;let p=((u+t)*e.w+l+n)*3;for(let t=0;t<3;t++)r[f*3+t]+=a*e.rgb[p+t];i[f]+=a}}for(let t=0;t<i.length;t++)if(e.hole[t]&&i[t]!==0)for(let e=0;e<3;e++)n[t*3+e]=r[t*3+e]/i[t];return n}function f(e,t,n,r){let i=c(e,991+r*7919),a=new Int32Array(n.w*n.h).fill(-1);for(let e=0;e<t.at.length/2;e++)a[t.at[2*e+1]*n.w+t.at[2*e]]=e;for(let r=0;r<i.at.length/2;r++){let o=i.at[2*r],s=i.at[2*r+1],c=Math.min(n.w-1,o>>1),l=Math.min(n.h-1,s>>1),u=a[l*n.w+c];if(u<0)continue;let d=2*t.src[2*u]+(o-2*c),f=2*t.src[2*u+1]+(s-2*l);d>=0&&f>=0&&d<e.w&&f<e.h&&i.valid[f*e.w+d]&&(i.src[2*r]=d,i.src[2*r+1]=f)}return i}function p(e,t){let n=new Int32Array(e.w*e.h*2).fill(-1);for(let r=0;r<t.at.length/2;r++){let i=t.at[2*r+1]*e.w+t.at[2*r];t.valid[t.src[2*r+1]*e.w+t.src[2*r]]&&(n[2*i]=t.src[2*r],n[2*i+1]=t.src[2*r+1])}return n}var m=class{widths=[];heights=[];levels=[];steps=/* @__PURE__ */ new Map;details=/* @__PURE__ */ new Map;constructor(e,t,n){for(this.levels.push({w:t,h:n,data:e,stride:4}),this.widths.push(t),this.heights.push(n);;){let e=Math.floor(this.widths[this.widths.length-1]/2),t=Math.floor(this.heights[this.heights.length-1]/2);if(Math.min(e,t)<1||Math.max(e,t)<32)break;this.widths.push(e),this.heights.push(t)}}get count(){return this.heights.length}detail(e){let t=this.details.get(e);if(t)return t;let n=[];for(let t=0;t<e;t++){let r=this.step(t);for(let n=t;n<e;n++)r=h(r,this.widths[n],this.widths[n+1],this.heights[n+1]);for(let e=0;e<r.length;e++)r[e]=Math.log(r[e]+9);n.push(r)}return this.details.set(e,n),n}step(e){let t=this.steps.get(e);if(t)return t;let{w:n,h:r,data:i,stride:a}=this.pixels(e),o=new Float32Array(n*r);for(let e=0;e<n*r;e++)o[e]=(i[e*a]+i[e*a+1]+i[e*a+2])/3;let s=new Float32Array(n*r);for(let e=0;e<r;e++)for(let t=0;t<n;t++){let i=e*n+t,a=n<2?0:t+1<n?o[i+1]-o[i]:o[i]-o[i-1],c=r<2?0:e+1<r?o[i+n]-o[i]:o[i]-o[i-n];s[i]=(a*a+c*c)/2}return this.steps.set(e,s),s}pixels(e){for(;this.levels.length<=e;){let e=this.levels[this.levels.length-1],t=this.widths[this.levels.length],n=this.heights[this.levels.length],r=new Float32Array(t*n*3),i=e.stride;for(let a=0;a<n;a++)for(let n=0;n<t;n++){let o=(2*a*e.w+2*n)*i,s=o+e.w*i,c=(a*t+n)*3;for(let t=0;t<3;t++)r[c+t]=(e.data[o+t]+e.data[o+i+t]+e.data[s+t]+e.data[s+i+t])/4}this.levels.push({w:t,h:n,data:r,stride:3})}return this.levels[e]}};function h(e,t,n,r){let i=new Float32Array(n*r);for(let a=0;a<r;a++)for(let r=0;r<n;r++){let o=2*a*t+2*r;i[a*n+r]=(e[o]+e[o+1]+e[o+t]+e[o+t+1])/4}return i}let g=.5,_=e=>e.filter(e=>!e.erase);function v(e){if(e.kind===`circle`)return{x:e.x,y:e.y};let t=_(e.dabs),n=t.length>0?t:e.dabs,r=0,i=0;for(let e of n)r+=e.x,i+=e.y;return{x:r/n.length,y:i/n.length}}function y(e){if(e.kind===`circle`)return e.radius;let t=0;for(let n of _(e.dabs))t=Math.max(t,n.radius);return t}function b(e,t){if(e.kind===`circle`)return 2*e.radius*(1+e.feather);let n=_(e.dabs);if(n.length===0)return 0;let r=1/0;for(let e=0;e<8;e++){let i=e*Math.PI/8,a=Math.cos(i),o=Math.sin(i),s=1/0,c=-1/0;for(let e of n){let n=e.x*t*a+e.y*o;s=Math.min(s,n-e.radius),c=Math.max(c,n+e.radius)}r=Math.min(r,c-s)}return r}function x(e,t,n,r,i,a,o){let s=Math.max(0,Math.floor(e-i)),c=Math.max(0,Math.floor(t-i)),l=Math.min(a-1,Math.ceil(n+i)),u=Math.min(o-1,Math.ceil(r+i));if(l<s||u<c)return null;let d=l-s+1,f=u-c+1;return{x0:s,y0:c,w:d,h:f,margin:i,cls:new Uint8Array(d*f)}}function S(e,t,n){let r=t-e.x0,i=n-e.y0;r>=0&&i>=0&&r<e.w&&i<e.h&&(e.cls[i*e.w+r]=2)}function C(e,t,n,r){let i=e.x*t-.5,a=e.y*n-.5,o=e.radius*n,s=o*(1+e.feather),c=x(i-s,a-s,i+s,a+s,r+2,t,n);if(!c)return null;let l=!1;for(let e=0;e<c.h;e++)for(let t=0;t<c.w;t++){let n=Math.hypot(c.x0+t-i,c.y0+e-a),r=n<o?2:+(n<s);c.cls[e*c.w+t]=r,r===2&&(l=!0)}return l||S(c,Math.round(i),Math.round(a)),c}function w(e,t,n,r){let i=1/0,a=1/0,o=-1/0,s=-1/0,c=0;for(let r of _(e)){let e=r.x*t-.5,l=r.y*n-.5,u=r.radius*n;i=Math.min(i,e-u),a=Math.min(a,l-u),o=Math.max(o,e+u),s=Math.max(s,l+u),c=Math.max(c,u)}if(o<i)return null;let l=x(i,a,o,s,c+r+2,t,n);if(!l)return null;let u=new Float32Array(l.w*l.h);for(let r of e){let e=r.x*t-.5,i=r.y*n-.5,a=r.radius*n;if(a<=0)continue;let o=a*(1-Math.max(0,Math.min(1,r.feather))),s=Math.max(0,Math.floor(e-a)-l.x0),c=Math.min(l.w-1,Math.ceil(e+a)-l.x0),d=Math.max(0,Math.floor(i-a)-l.y0),f=Math.min(l.h-1,Math.ceil(i+a)-l.y0);for(let t=d;t<=f;t++)for(let n=s;n<=c;n++){let s=Math.hypot(l.x0+n-e,l.y0+t-i),c=s<=o?1:s<a?(a-s)/(a-o):0;if(c<=0)continue;let d=t*l.w+n;u[d]=r.erase?u[d]*(1-c):Math.max(u[d],c)}}let d=-1,f=0;for(let e=0;e<u.length;e++){let t=u[e];l.cls[e]=t>=g?2:+(t>0),t>f&&(f=t,d=e)}return f<=0?null:(f<g&&(l.cls[d]=2),l)}function T(e){let{w:t,h:n,cls:r}=e,i=new Float64Array(t*n);for(let e=0;e<i.length;e++)i[e]=r[e]===2?0:0x56bc75e2d63100000;let a=Math.max(t,n),o=new Float64Array(a),s=new Float64Array(a),c=new Float64Array(a+1),l=new Int32Array(a);for(let e=0;e<t;e++){for(let r=0;r<n;r++)o[r]=i[r*t+e];E(o,n,s,l,c);for(let r=0;r<n;r++)i[r*t+e]=s[r]}for(let e=0;e<n;e++){for(let n=0;n<t;n++)o[n]=i[e*t+n];E(o,t,s,l,c);for(let n=0;n<t;n++)i[e*t+n]=s[n]}let u=new Float32Array(t*n);for(let e=0;e<u.length;e++)u[e]=Math.sqrt(i[e]);return u}function E(e,t,n,r,i){let a=0;r[0]=0,i[0]=-1/0,i[1]=1/0;for(let n=1;n<t;n++){let t=(e[n]+n*n-(e[r[a]]+r[a]*r[a]))/(2*(n-r[a]));for(;t<=i[a];)a--,t=(e[n]+n*n-(e[r[a]]+r[a]*r[a]))/(2*(n-r[a]));a++,r[a]=n,i[a]=t,i[a+1]=1/0}a=0;for(let o=0;o<t;o++){for(;i[a+1]<o;)a++;let t=o-r[a];n[o]=t*t+e[r[a]]}}function D(e,t,n,r){if(n<=r)return!0;let i=Math.imul(e,668265261)^Math.imul(t,374761393);return i=Math.imul(i^i>>>15,2246822507),i^=i>>>13,(i>>>0)/4294967296<r/n}function O(e,t){let n=new Int32Array(e.h+1),r=[];for(let i=0;i<e.h;i++){n[i]=r.length;let a=i*e.w;for(let n=0;n<e.w;n++){if(e.cls[a+n]<t)continue;let i=n;for(;n+1<e.w&&e.cls[a+n+1]>=t;)n++;r.push(e.x0+i,e.x0+n)}}return n[e.h]=r.length,{y0:e.y0,h:e.h,start:n,xs:Int32Array.from(r)}}let k=()=>({minDx:1/0,maxDx:-1/0,minDy:1/0,maxDy:-1/0});function A(e,t,n){e.minDx=Math.min(e.minDx,t),e.maxDx=Math.max(e.maxDx,t),e.minDy=Math.min(e.minDy,n),e.maxDy=Math.max(e.maxDy,n)}function j(e,t,n){let r=Math.max(3,y(e)*n),i=e.kind===`circle`?C(e,t,n,r):w(e.dabs,t,n,r);if(!i)return null;let a=T(i),o=0,s=0;for(let e=0;e<i.cls.length;e++)i.cls[e]===2?o++:i.cls[e]===1&&(s=Math.max(s,a[e]));if(o===0)return null;let c=s+r,l=0;for(let e=0;e<i.cls.length;e++)i.cls[e]!==2&&a[e]<=c&&l++;if(l===0)return null;let u=v(e),d=u.x*t-.5,f=u.y*n-.5,p=[],m=[],h=[],g=[],_=k(),b=k(),x=k(),S=0,E=0,j=0;for(let e=0;e<i.h;e++)for(let t=0;t<i.w;t++){let n=e*i.w+t,r=i.cls[n],s=r!==2&&a[n]<=c;if(r===0&&!s)continue;let u=i.x0+t,v=i.y0+e,y=u-d,C=v-f,w=Math.hypot(y,C);A(_,y,C),S=Math.max(S,w),r!==0&&(g.push(u,v),A(b,y,C),E=Math.max(E,w)),r===2&&(A(x,y,C),j=Math.max(j,w),D(u,v,o,128)&&p.push(u,v)),s&&D(u,v,l,256)&&(m.push(u,v),h.push(1-a[n]/(c+1)))}return p.length===0||m.length===0?null:{ax:d,ay:f,bandPx:r,interior:Int32Array.from(p),band:Int32Array.from(m),bandWeight:Float32Array.from(h),copied:Int32Array.from(g),copiedRuns:O(i,1),interiorRuns:O(i,2),bounds:_,copiedBounds:b,interiorBounds:x,reach:S,copiedReach:E,interiorReach:j,distToInterior:(e,t)=>{let n=Math.round(e)-i.x0,r=Math.round(t)-i.y0;return n<0||r<0||n>=i.w||r>=i.h?i.margin:a[r*i.w+n]}}}let M=null,N=null;function P(e,t,n){let r=t>0&&n>0;M=r?new m(F(e),t,n):null,N=r?new m(e,t,n):null}function F(e){let t=/* @__PURE__ */ new Float64Array(256);for(let n=0;n<e.length;n+=4)t[e[n]]++,t[e[n+1]]++,t[e[n+2]]++;let n=e.length/4*3,r=/* @__PURE__ */ new Uint8ClampedArray(256),i=0;for(let e=0;e<256;e++)r[e]=Math.round(255*(i+t[e]/2)/n),i+=t[e];let a=new Uint8ClampedArray(e.length);for(let t=0;t<e.length;t+=4)a[t]=r[e[t]],a[t+1]=r[e[t+1]],a[t+2]=r[e[t+2]],a[t+3]=255;return a}let I=()=>M&&N?{levelled:M,raw:N}:null;function L(e){let t=[];for(let n=0;n<4;n++){let r=R(e,{seed:n});r&&t.push(r)}return t.sort((e,t)=>e.cost-t.cost||e.seed-t.seed)}function R(t,n={}){let r=I();if(!r)return null;let i=B(t,r.levelled.widths,r.levelled.heights),a=r.levelled.widths[i],o=r.levelled.heights[i],s=j(t,a,o),c=V(t,a,o);if(!s||!c)return null;let l=U(t,s,a,o),u=Math.ceil(b(t,a/o)*o+24),d={x0:Math.max(0,c.x0-u),y0:Math.max(0,c.y0-u),x1:Math.min(a-1,c.x1+u),y1:Math.min(o-1,c.y1+u)},f=d.x1-d.x0+1,p=d.y1-d.y0+1,m=r.raw.pixels(i),h=new Float32Array(f*p*3),g=new Uint8Array(f*p),_=new Uint8Array(f*p);for(let e=0;e<p;e++)for(let t=0;t<f;t++){let n=d.x0+t,r=d.y0+e,i=e*f+t,a=(r*m.w+n)*m.stride;for(let e=0;e<3;e++)h[i*3+e]=255*Math.sqrt(m.data[a+e]/255);g[i]=+(s.distToInterior(n,r)===0),_[i]=+(n>=c.x0&&n<=c.x1&&r>=c.y0&&r<=c.y1)}let v=n.seed??0,y=e({w:f,h:p,rgb:h,hole:g,place:_},v),x=c.x1-c.x0+1,S=c.y1-c.y0+1,C=new Int16Array(x*S*2),w=new Uint8Array(x*S);for(let e=0;e<S;e++)for(let t=0;t<x;t++){let n=c.x0-d.x0+t,r=c.y0-d.y0+e,i=r*f+n;if(y.source[2*i]<0)continue;let a=e*x+t;C[2*a]=y.source[2*i]-n,C[2*a+1]=y.source[2*i+1]-r,w[a]=1}if(!W(C,w,x,S))return null;let T=Math.ceil(x/4),E=Math.ceil(S/4),D={levelW:a,levelH:o,mapX:c.x0,mapY:c.y0,mapW:x,mapH:S,offsets:C,shadeCols:T,shadeRows:E,shades:new Float32Array(T*E*3),seed:v,cost:0};return G(D,y.image,d,f,m,l),D.cost=z(D,h,d,f,l),D}function z(e,t,n,r,i){let a=t.length/3/r,o=(t,i,o)=>{let s=Math.min(r-1,Math.max(0,t+e.offsets[o]-n.x0));return(Math.min(a-1,Math.max(0,i+e.offsets[o+1]-n.y0))*r+s)*3},s=0,c=0;for(let n=0;n<e.mapH;n++)for(let r=0;r<e.mapW;r++){let a=e.mapX+r,l=e.mapY+n;if(!i(a,l))continue;c++;let u=(n*e.mapW+r)*2;for(let[c,d]of[[1,0],[0,1]]){if(r+c>=e.mapW||n+d>=e.mapH||!i(a+c,l+d))continue;let f=((n+d)*e.mapW+r+c)*2;if(e.offsets[u]!==e.offsets[f]||e.offsets[u+1]!==e.offsets[f+1])for(let[e,n]of[[a,l],[a+c,l+d]]){let r=o(e,n,u),i=o(e,n,f);for(let e=0;e<3;e++)s+=(t[r+e]-t[i+e])**2}}}return c===0?0:s/c}function B(e,t,n){for(let r=0;r<n.length;r++){let i=V(e,t[r],n[r]);if(i&&(i.x1-i.x0+1)*(i.y1-i.y0+1)<=25600)return r}return n.length-1}function V(e,t,n){let r=1/0,i=1/0,a=-1/0,o=-1/0,s=(e,s,c)=>{r=Math.min(r,(e-c*n/t)*t-.5),a=Math.max(a,(e+c*n/t)*t-.5),i=Math.min(i,(s-c)*n-.5),o=Math.max(o,(s+c)*n-.5)};if(e.kind===`circle`)s(e.x,e.y,e.radius*(1+e.feather));else for(let t of e.dabs)t.erase||s(t.x,t.y,t.radius);if(!Number.isFinite(r))return null;let c={x0:Math.max(0,Math.floor(r)-1),y0:Math.max(0,Math.floor(i)-1),x1:Math.min(t-1,Math.ceil(a)+1),y1:Math.min(n-1,Math.ceil(o)+1)};return c.x1<c.x0||c.y1<c.y0?null:c}function H(e,t,n){let r=n-e.y0;if(r<0||r>=e.h)return!1;for(let n=e.start[r];n<e.start[r+1];n+=2)if(t>=e.xs[n]&&t<=e.xs[n+1])return!0;return!1}function U(e,t,n,r){if(e.kind===`circle`){let t=e.x*n-.5,i=e.y*r-.5,a=e.radius*r*(1+e.feather)+1;return(e,n)=>Math.hypot(e-t,n-i)<=a}return(e,n)=>H(t.copiedRuns,e,n)}function W(e,t,n,r){let i=[];if(t.forEach((e,t)=>{e===1&&i.push(t)}),i.length===0)return!1;for(let a=0;a<i.length;a++){let o=i[a],s=o%n,c=Math.floor(o/n);for(let[a,l]of[[1,0],[-1,0],[0,1],[0,-1]]){let u=s+a,d=c+l;if(u<0||d<0||u>=n||d>=r||t[d*n+u])continue;let f=d*n+u;e[2*f]=e[2*o],e[2*f+1]=e[2*o+1],t[f]=1,i.push(f)}}return!0}function G(e,t,n,r,i,a){let{shadeCols:o,shadeRows:s,shades:c}=e,l=new Uint8Array(o*s);for(let u=0;u<s;u++)for(let s=0;s<o;s++){let d=[0,0,0],f=0;for(let o=u*4;o<Math.min(e.mapH,(u+1)*4);o++)for(let c=s*4;c<Math.min(e.mapW,(s+1)*4);c++){let s=e.mapX+c,l=e.mapY+o;if(!a(s,l))continue;let u=(o*e.mapW+c)*2,p=((l-n.y0)*r+(s-n.x0))*3,m=((l+e.offsets[u+1])*i.w+s+e.offsets[u])*i.stride;for(let e=0;e<3;e++)d[e]+=t[p+e]*t[p+e]/255-i.data[m+e];f++}if(f!==0){l[u*o+s]=1;for(let e=0;e<3;e++)c[(u*o+s)*3+e]=d[e]/f/255}}for(let e=0;e<64;e++)for(let e=0;e<o*s;e++){if(l[e])continue;let t=e%o,n=Math.floor(e/o),r=[0,0,0],i=0;for(let[e,a]of[[1,0],[-1,0],[0,1],[0,-1]]){let l=t+e,u=n+a;if(!(l<0||u<0||l>=o||u>=s)){for(let e=0;e<3;e++)r[e]+=c[(u*o+l)*3+e];i++}}for(let t=0;t<3;t++)c[e*3+t]=r[t]/i}for(let e=0;e<c.length;e++)c[e]=Math.max(-.25,Math.min(.25,c[e]))}let K=(e,t=[])=>postMessage(e,{transfer:t});onmessage=({data:e})=>{if(e.kind===`image`)P(e.data,e.width,e.height);else try{let t=L(e.region);K({kind:`fills`,id:e.id,fills:t},t.flatMap(e=>[e.offsets.buffer,e.shades.buffer]))}catch(t){K({kind:`error`,id:e.id,message:t instanceof Error?t.message:String(t)})}}})();\n//# sourceMappingURL=fill-worker-lXnLgQXK.js.map", dr = typeof self < "u" && self.Blob && new Blob(["(self.URL || self.webkitURL).revokeObjectURL(self.location.href);", ur], { type: "text/javascript;charset=utf-8" });
function fr(e) {
	let t;
	try {
		if (t = dr && (self.URL || self.webkitURL).createObjectURL(dr), !t) throw "";
		let n = new Worker(t, { name: e?.name });
		return n.addEventListener("error", () => {
			(self.URL || self.webkitURL).revokeObjectURL(t);
		}), n;
	} catch {
		return new Worker("data:text/javascript;charset=utf-8," + encodeURIComponent(ur), { name: e?.name });
	}
}
//#endregion
//#region src/fill-runner.ts
function pr() {
	let e = new fr({ name: "Heal fill" }), t = /* @__PURE__ */ new Map(), n = 1;
	e.onmessage = ({ data: e }) => {
		let n = t.get(e.id);
		n && (t.delete(e.id), e.kind === "fills" ? n.resolve(e.fills) : n.reject(Error(e.message)));
	}, e.onerror = (e) => {
		let n = /* @__PURE__ */ Error(`The fill worker stopped: ${e.message || "unknown error"}`);
		for (let e of t.values()) e.reject(n);
		t.clear();
	};
	let r = (t, n = []) => e.postMessage(t, n);
	return {
		setImage(e, t, n) {
			let i = e.slice();
			r({
				kind: "image",
				data: i,
				width: t,
				height: n
			}, [i.buffer]);
		},
		fills(e) {
			let i = n++;
			return new Promise((n, a) => {
				t.set(i, {
					resolve: n,
					reject: a
				}), r({
					kind: "fill",
					id: i,
					region: e
				});
			});
		},
		dispose() {
			e.terminate(), t.clear();
		}
	};
}
function mr() {
	return {
		setImage() {},
		fills: (e) => new Promise((t) => setTimeout(() => t(rn(e)), 0)),
		dispose() {}
	};
}
//#endregion
//#region src/fills.ts
function hr(e) {
	let t = 2166136261;
	for (let n = 0; n < e.length; n++) t = Math.imul(t ^ e.charCodeAt(n), 16777619);
	return (t >>> 0).toString(16);
}
var gr = (e) => hr(JSON.stringify(_(e))), _r = (e) => Mn(e.bag?.[Rn], e), Z = () => t.stores.useDevelopStore.getState(), Q = {
	photo: null,
	look: "",
	generation: 0
}, vr = (e) => ({
	photo: Q.photo ?? "",
	look: Q.look,
	cover: gr(e)
});
function yr(e, t) {
	let { [Rn]: n, ...r } = e.bag ?? {}, i = t ? {
		...r,
		[Rn]: Dn(t, e, vr(e))
	} : r;
	X(e.id, { bag: Object.keys(i).length > 0 ? i : void 0 });
}
var br = mr(), xr = /* @__PURE__ */ Error("let go"), Sr = [];
function Cr(e) {
	br.dispose(), br = e, Object.assign(Q, {
		photo: null,
		look: ""
	});
	for (let e of Sr) e.drop(xr);
	Sr = [], Dr.clear(), Rr.clear();
}
var wr = () => Q.photo !== null && Q.photo === Z().photoId, Tr = () => wr() ? Promise.resolve() : new Promise((e, t) => Sr.push({
	go: e,
	drop: t
}));
function Er(e, t, n) {
	if (Q.photo = Z().photoId, Q.look = wn(e, t, n), Q.generation++, Dr.clear(), br.setImage(e, t, n), wr()) {
		let e = Sr;
		Sr = [];
		for (let t of e) t.go();
	}
	Vr();
}
var Dr = /* @__PURE__ */ new Map(), Or = (e) => `${Z().photoId}|${Q.generation}|${e.id}|${JSON.stringify(_(e))}`;
function kr(e) {
	let t = Or(e), n = Dr.get(t);
	return n || (n = br.fills(_(e)), Dr.set(t, n), n.catch(() => Dr.delete(t))), n;
}
var Ar = /* @__PURE__ */ new Set(), jr = /* @__PURE__ */ new Set(), Mr = !1, Nr = () => {
	Mr = Ar.size > 0;
	for (let e of jr) e();
}, Pr = (e) => (jr.add(e), () => void jr.delete(e)), Fr = () => e.useSyncExternalStore(Pr, () => Mr), Ir = /* @__PURE__ */ new WeakMap();
function Lr(e) {
	let t = Ir.get(e);
	if (t === void 0) {
		let { offsets: n, seed: r } = e;
		t = `${hr(String(n))}:${String(r)}`, Ir.set(e, t);
	}
	return t;
}
var Rr = /* @__PURE__ */ new Set();
function zr(e) {
	let t = e.bag?.[Rn];
	return typeof t != "object" || !t ? null : `${Z().photoId}|${e.id}|${gr(e)}|${Lr(t)}`;
}
function Br(e) {
	let t = An(e.bag?.[Rn])?.stamp;
	return t === void 0 ? !1 : !t || t.photo !== Q.photo || !Tn(t.look, Q.look) || t.cover !== gr(e);
}
function Vr() {
	if (wr()) for (let e of Z().params.retouch) {
		let t = zr(e);
		t !== null && !Rr.has(t) && Br(e) && Ur(e, "Fill Spot");
	}
}
var Hr = /* @__PURE__ */ new Map();
function Ur(e, t, n, r = {}) {
	let i = `${Or(e)}|${t}|${n?.seed ?? ""}|${JSON.stringify(r)}`, a = Hr.get(i);
	if (a) return a;
	let o = zr(e);
	o !== null && Rr.add(o);
	let s = Wr(e, t, n, r).finally(() => Hr.delete(i));
	return Hr.set(i, s), s;
}
async function Wr(e, n, r, i) {
	let a = JSON.stringify(_(e)), o = () => Z().params.retouch.find((t) => t.id === e.id);
	Ar.add(e.id), Nr();
	let s, c;
	try {
		await Tr();
		let e = o();
		if (!e || JSON.stringify(_(e)) !== a) return !1;
		s = Or(e), c = await kr(e);
	} catch (e) {
		return e === xr || t.ui.notify({
			message: t.i18n.t("Heal couldn't fill this spot: {error}", { error: e instanceof Error ? e.message : String(e) }),
			tone: "warning"
		}), !1;
	} finally {
		Ar.delete(e.id), Nr();
	}
	let l = o();
	if (!l || Or(l) !== s) return !1;
	if (c.length === 0) return t.ui.notify({
		message: t.i18n.t("Nothing in reach to fill this spot from."),
		tone: "info"
	}), !1;
	let u = r ? c.findIndex((e) => e.seed === r.seed) : -1;
	return yr(l, c[(u + 1) % c.length]), Object.keys(i).length > 0 && X(l.id, i), await Z().commitEdit(n), !0;
}
function Gr(e, t) {
	let n = Z().params.retouch.find((t) => t.id === e);
	n && t !== "opacity" && _r(n) && Ur(n, "Fill Spot");
}
//#endregion
//#region src/new-source.ts
var Kr = "safelight.heal.new-source", qr = 8, Jr = 1e-6;
function Yr(e, t) {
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
var Xr = null;
function Zr(e) {
	let n = _(e), r = JSON.stringify([n, e.mode]), i = t.develop.sourcePixels();
	return (Xr?.key !== r || Xr.image !== i) && (Xr = {
		key: r,
		image: i,
		sources: jt(n, e.mode, qr)
	}), Xr.sources;
}
function Qr() {
	let e = cr();
	if (!e || t.stores.useUIStore.getState().activeModule !== "develop") return;
	let n = _r(e);
	if (n) {
		Ur(e, "New Source", n);
		return;
	}
	let r = Zr(e).map((t) => Yr(e, t)), i = r.findIndex((t) => Math.abs((t.srcX ?? 0) - e.srcX) < Jr && Math.abs((t.srcY ?? 0) - e.srcY) < Jr);
	r.length === 0 || r.length === 1 && i === 0 ? t.ui.notify({
		message: t.i18n.t("No other source fits this spot."),
		tone: "info"
	}) : (X(e.id, r[(i + 1) % r.length]), t.stores.useDevelopStore.getState().commitEdit("New Source"));
}
//#endregion
//#region src/HealCanvas.tsx
var $r = 0, ei = (e) => `${e}-${Date.now().toString(36)}-${$r++}`;
function ti(e, t = 4, n = (e, t) => ({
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
function ni(e, t, n, r, i) {
	let a = e(t, n), o = e(t + r / i, n), s = e(t, n + r), c = o.x - a.x, l = s.x - a.x, u = o.y - a.y, d = s.y - a.y, f = (c + d) / 2, p = (c - d) / 2, m = (u + l) / 2, h = (u - l) / 2, g = Math.hypot(f, h), _ = Math.hypot(p, m), v = (Math.atan2(m, p) + Math.atan2(h, f)) / 2 * (180 / Math.PI);
	return {
		x: a.x,
		y: a.y,
		rx: g + _,
		ry: Math.abs(g - _),
		angle: v
	};
}
var ri = (e, t, n, r, i) => ({
	cx: e,
	cy: t,
	rx: n,
	ry: r,
	transform: `rotate(${i} ${e} ${t})`
}), ii = /* @__PURE__ */ new WeakMap(), ai = 13;
function oi() {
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
function si(e) {
	return t.stores.useDevelopStore.getState().params.retouch.filter((t) => t.id !== e && t.shape === "brush" && t.dabs && t.dabs.length > 0).length >= 4;
}
function ci({ pointer: n }) {
	let { at: r, dragging: i } = e.useSyncExternalStore(n.subscribe, n.get), { size: a, feather: o, preview: s } = rr(), { BrushCursor: c } = t.develop;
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
function li(n) {
	let r = t.stores.useDevelopStore, i = r((e) => e.params.retouch), { toScreen: a, toImage: o, imageAspect: s } = t.develop.useDevelopOverlay(), c = rr(), [l] = e.useState(oi), u = e.useRef(null), [d, f] = e.useState(!1), p = (e) => t.develop.framePoint(e.currentTarget, e.clientX, e.clientY), m = () => r.getState().params, h = (e) => m().retouch.find((t) => t.id === e), g = e.useMemo(() => new Set(i.filter((e) => _r(e)).map((e) => e.id)), [i]);
	function v(e, t, n) {
		let r = n(e, t), a = n(e + ai, t), o = n(e, t + ai), c = Math.max(Math.hypot((a.x - r.x) * s, a.y - r.y), Math.hypot((o.x - r.x) * s, o.y - r.y)), l = (e, t, n) => Math.hypot((r.x - e) * s, r.y - t) <= Math.max(n, c);
		for (let e = i.length - 1; e >= 0; e--) {
			let t = i[e];
			if (!g.has(t.id)) {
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
			}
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
	let y = (e) => {
		if (e.button !== 0 || !a || !o) return;
		let { x: t, y: n } = p(e);
		e.currentTarget.setPointerCapture(e.pointerId);
		let r = o(t, n);
		l.set({ dragging: !0 });
		let i = v(t, n, o);
		if (i) {
			Y({ selectedSpotId: i.id }), u.current = {
				kind: i.kind,
				id: i.id,
				downSrc: r
			};
			return;
		}
		let c = er(), d = ei("spot"), f = Math.max(.04, c.size * 1.5), m = {
			x: r.x,
			y: r.y,
			radius: c.size,
			erase: !1,
			feather: c.feather / 100
		};
		or({
			id: d,
			shape: "brush",
			mode: c.mode === "fill" ? "heal" : c.mode,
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
	}, S = (e) => {
		let { x: n, y: r } = p(e);
		l.set({ at: {
			x: n,
			y: r
		} });
		let i = u.current;
		if (!i) {
			f(!!a && !!o && v(n, r, o) !== null);
			return;
		}
		if (!o) return;
		let c = o(n, r);
		switch (i.kind) {
			case "paint": {
				let e = er(), n = i.lastDab ?? i.downSrc;
				if (Math.hypot((c.x - n.x) * s, c.y - n.y) >= e.size * .25 && i.dabs) {
					if (i.dabs.length === 1 && si(i.id)) {
						u.current = null, l.set({ dragging: !1 }), sr(i.id), t.ui.notify({
							message: t.i18n.t("Heal draws up to {max} brush strokes on a photo. Delete one to paint another.", { max: 4 }),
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
					}), X(i.id, { dabs: [...i.dabs] }), i.lastDab = c;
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
					}))), X(i.id, o), i.downSrc = {
						x: i.downSrc.x + n,
						y: i.downSrc.y + r
					};
				}
				break;
			}
			case "spot-src": {
				let e = m().retouch.find((e) => e.id === i.id);
				if (e) {
					let t = b(e, e.srcX + c.x - i.downSrc.x, e.srcY + c.y - i.downSrc.y, s), n = t.x, r = t.y, a = e.shape === "brush" && e.dabs ? V(e.dabs, n - e.dstX, r - e.dstY, s) : oe(e.dstX, e.dstY, n, r, e.radius, s);
					X(i.id, {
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
	function C(e, t) {
		let n = m().retouch.find((t) => t.id === e);
		if (!n) return;
		let r = _(n), i = t ? At(r, n.mode) : null;
		if (i) {
			X(e, Yr(n, i));
			return;
		}
		let a = n.radius;
		if (r.kind === "brush") {
			let e = x(r);
			a = 0;
			for (let t of r.dabs) a = Math.max(a, Math.hypot((t.x - e.x) * s, t.y - e.y) + t.radius);
		}
		let o = Math.max(.04, a * 2.2), c = b(n, n.dstX - o / s, n.dstY - o, s);
		X(e, {
			srcX: c.x,
			srcY: c.y
		});
	}
	let w = () => {
		let e = u.current;
		if (u.current = null, l.set({ dragging: !1 }), !e) return;
		e.kind === "paint" && (e.dabs && e.dabs.length <= 1 && X(e.id, {
			shape: "circle",
			dabs: void 0
		}), C(e.id, er().mode !== "fill"));
		let t = h(e.id);
		r.getState().commitEdit("Retouch");
		let n = e.kind === "paint" ? er().mode === "fill" : e.kind === "spot-dst" && !!t && !!_r(t);
		t && n && Ur(t, "Fill Spot");
	}, T = fi();
	return /* @__PURE__ */ e.createElement("div", {
		"data-heal-canvas": "",
		style: {
			position: "absolute",
			inset: 0,
			cursor: t.cursors.resolve(d ? "crop-move" : "crosshair"),
			touchAction: "none"
		},
		onPointerDown: y,
		onPointerMove: S,
		onPointerUp: w,
		onPointerCancel: w,
		onPointerLeave: () => {
			l.set({ at: null }), f(!1);
		}
	}, a && /* @__PURE__ */ e.createElement("svg", { style: {
		position: "absolute",
		inset: 0,
		width: "100%",
		height: "100%",
		pointerEvents: "none"
	} }, /* @__PURE__ */ e.createElement(T, {
		spots: i,
		filled: g,
		selectedSpotId: c.selectedSpotId,
		toScreen: a,
		imageAspect: s
	})), /* @__PURE__ */ e.createElement(ci, { pointer: l }));
}
function ui({ spots: t, filled: n, selectedSpotId: r, toScreen: i, imageAspect: a }) {
	let o = (e, t) => {
		let n = ii.get(e);
		if (n?.map === i) return n.path;
		let r = t.map((e) => ({
			x: e.x * a,
			y: e.y,
			r: e.radius
		})), o = ni(i, t[0].x, t[0].y, t[0].radius, a), s = ti(r, 4 / (Math.max(o.rx, o.ry) / t[0].radius), (e, t) => i(e / a, t));
		return ii.set(e, {
			map: i,
			path: s
		}), s;
	};
	return /* @__PURE__ */ e.createElement(e.Fragment, null, t.map((t) => {
		let s = i(t.srcX, t.srcY), c = i(t.dstX, t.dstY), l = t.id === r, u = "#e0e0e0", d = !n.has(t.id);
		if (t.shape === "brush" && t.dabs && t.dabs.length > 0) {
			let n = o(t, t.dabs), r = s.x - c.x, i = s.y - c.y;
			return /* @__PURE__ */ e.createElement("g", {
				key: t.id,
				"data-spot": t.id
			}, d && /* @__PURE__ */ e.createElement(e.Fragment, null, /* @__PURE__ */ e.createElement("line", {
				x1: s.x,
				y1: s.y,
				x2: c.x,
				y2: c.y,
				stroke: u,
				strokeWidth: 1,
				strokeDasharray: "3 3",
				opacity: .7
			}), /* @__PURE__ */ e.createElement("path", {
				d: n,
				fill: "none",
				stroke: u,
				strokeWidth: 1,
				strokeDasharray: "2 2",
				strokeLinecap: "round",
				strokeLinejoin: "round",
				opacity: .8,
				transform: `translate(${r} ${i})`
			})), /* @__PURE__ */ e.createElement("path", {
				d: n,
				fill: "none",
				stroke: u,
				strokeWidth: l ? 2 : 1.2,
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}));
		}
		let f = ni(i, t.srcX, t.srcY, t.radius, a), p = ni(i, t.dstX, t.dstY, t.radius, a);
		return /* @__PURE__ */ e.createElement("g", {
			key: t.id,
			"data-spot": t.id
		}, d && /* @__PURE__ */ e.createElement(e.Fragment, null, /* @__PURE__ */ e.createElement("line", {
			x1: s.x,
			y1: s.y,
			x2: c.x,
			y2: c.y,
			stroke: u,
			strokeWidth: 1,
			strokeDasharray: "3 3",
			opacity: .7
		}), /* @__PURE__ */ e.createElement("ellipse", {
			...ri(s.x, s.y, f.rx, f.ry, f.angle),
			fill: "none",
			stroke: u,
			strokeWidth: 1,
			strokeDasharray: "2 2"
		})), /* @__PURE__ */ e.createElement("ellipse", {
			...ri(c.x, c.y, p.rx, p.ry, p.angle),
			fill: "none",
			stroke: u,
			strokeWidth: l ? 2 : 1.2
		}));
	}));
}
var di = null, fi = () => di ??= e.memo(ui), pi = {
	size: "Spot Size",
	feather: "Spot Feather",
	opacity: "Spot Opacity"
};
function mi(e, n) {
	let r = cr(), i = er(), a = r ? {
		size: r.radius,
		feather: r.feather / 100,
		opacity: r.opacity / 100
	} : {
		size: i.size,
		feather: i.feather / 100,
		opacity: i.opacity / 100
	}, o = t.develop.brush.step(e, a);
	return !o || o.key === "flow" ? !1 : (n && (lr(o.key, o.key === "size" ? o.value : o.value * 100), r && (t.stores.useDevelopStore.getState().commitEdit(pi[o.key]), Gr(r.id, o.key))), !0);
}
var hi = "mask.delete";
function gi(e) {
	let n = cr();
	return e && n && (sr(n.id), t.stores.useDevelopStore.getState().commitEdit("Delete Spot")), !0;
}
var _i = (e, t) => e === hi ? gi(t) : mi(e, t), vi = {
	overlay: li,
	zoomable: !0,
	onEscape: () => Y({ selectedSpotId: null }),
	onAction: (e) => _i(e, !0),
	wants: (e) => _i(e, !1)
}, yi = "safelight-heal", $ = {
	panel: `${yi}-panel`,
	head: `${yi}-head`,
	count: `${yi}-count`,
	defaults: `${yi}-defaults`
}, bi = (e, t) => `color-mix(in srgb, ${e} ${t}%, transparent)`;
function xi(e) {
	return `
:where(.${$.panel} > :not(:last-child)) { margin-block: 0 0.5rem; }
:where(.${$.head}) { display: flex; align-items: center; justify-content: space-between; }
:where(.${$.count}) { font-size: 10px; color: ${e.textMuted}; }
:where(.${$.defaults}) { border-radius: 0.25rem; background-color: ${bi(e.surface2, 50)}; padding: 0.375rem; }
html.sl-larger-text .${$.count} { font-size: 12px !important; }
`;
}
//#endregion
//#region src/HealPanel.tsx
var Si = 150, Ci = [
	{
		value: "heal",
		label: "Heal",
		title: "Blend a copy of one part of the photo into the spot"
	},
	{
		value: "clone",
		label: "Clone",
		title: "Copy one part of the photo over the spot as it is"
	},
	{
		value: "fill",
		label: "Fill",
		title: "Fill the spot from several parts of the photo round it, for a spot no single source matches"
	}
];
function wi() {
	let { Panel: n, Slider: r } = t.components, { Button: i, List: a, ListRow: o, LoadingDots: s, Section: c, SegmentedControl: l, Stack: u } = t.ui, d = t.stores.useDevelopStore, f = d((e) => e.params.retouch), p = d((e) => e.commitEdit), m = t.develop.useCanvasToolHeld(), h = t.ui.useDelayedFlag(Fr(), Si), g = rr(), _ = t.develop.brush.defaults, v = t.i18n.useT(), y = f.find((e) => e.id === g.selectedSpotId) ?? null, b = Math.round((y ? y.radius : g.size) * 100), x = y ? y.feather : g.feather, S = y ? y.opacity : g.opacity, C = y ? _r(y) ? "fill" : y.mode : g.mode, w = (e) => {
		Y({ preview: !0 }), lr("size", e / 100);
	}, T = (e) => {
		Y({ preview: !0 }), lr("feather", e);
	}, E = (e) => lr("opacity", e), ee = (e) => {
		if (y) {
			if (e === "fill") {
				Ur(y, "Spot Mode", void 0, { mode: "heal" });
				return;
			}
			yr(y, null), X(y.id, { mode: e }), p("Spot Mode");
		} else Y({ mode: e });
	}, te = (e, t) => () => {
		Y({ preview: !1 }), y && (p(t), Gr(y.id, e));
	}, ne = t.keybindings.getBinding(Kr), D = (e, t) => {
		X(e, { visible: !t }), p("Spot Visibility");
	};
	return /* @__PURE__ */ e.createElement(n, {
		id: "Heal",
		title: v("Heal"),
		defaultOpen: !0
	}, /* @__PURE__ */ e.createElement("div", { className: $.panel }, /* @__PURE__ */ e.createElement("div", { className: $.head }, /* @__PURE__ */ e.createElement(i, {
		size: "sm",
		active: m,
		title: v("Click or drag · drag the source ring to resample"),
		onClick: () => {
			m ? (t.develop.setCanvasTool(null), Y({ selectedSpotId: null })) : t.develop.setCanvasTool(vi);
		}
	}, v(m ? "Done" : "Heal")), /* @__PURE__ */ e.createElement("span", {
		className: $.count,
		title: v("At most {max} spots, {strokes} of them brush strokes", {
			max: 32,
			strokes: 4
		})
	}, h ? /* @__PURE__ */ e.createElement(s, { label: v("Filling") }) : v("{count}/{max} spots", {
		count: f.length,
		max: 32
	}))), /* @__PURE__ */ e.createElement("div", { className: $.defaults }, /* @__PURE__ */ e.createElement(c, {
		title: v(y ? "Editing spot" : "New spot defaults"),
		right: y && /* @__PURE__ */ e.createElement(i, {
			size: "sm",
			title: ne ? v("Try another source for this spot ({key})", { key: ne }) : v("Try another source for this spot"),
			onClick: Qr
		}, v("New source"))
	}, /* @__PURE__ */ e.createElement(u, { gap: 2 }, /* @__PURE__ */ e.createElement(l, {
		size: "sm",
		value: C,
		onChange: (e) => {
			let t = Ci.find((t) => t.value === e);
			t && ee(t.value);
		},
		options: Ci.map((e) => ({
			...e,
			label: v(e.label),
			title: v(e.title)
		}))
	}), /* @__PURE__ */ e.createElement(r, {
		label: v("Size"),
		value: b,
		min: 1,
		max: 50,
		step: 1,
		defaultValue: Math.round(_.size * 100),
		onChange: w,
		onCommit: te("size", "Spot Size")
	}), /* @__PURE__ */ e.createElement(r, {
		label: v("Feather"),
		value: x,
		min: 0,
		max: 100,
		step: 1,
		defaultValue: Math.round(_.feather * 100),
		onChange: T,
		onCommit: te("feather", "Spot Feather")
	}), /* @__PURE__ */ e.createElement(r, {
		label: v("Opacity"),
		value: S,
		min: 0,
		max: 100,
		step: 1,
		defaultValue: Math.round(_.opacity * 100),
		onChange: E,
		onCommit: () => {
			y && p("Spot Opacity");
		}
	})))), f.length > 0 && /* @__PURE__ */ e.createElement(a, { ariaLabel: v("Spots") }, f.map((n, r) => {
		let i = n.visible !== !1, a = v(_r(n) ? "Fill {n}" : n.mode === "clone" ? "Clone {n}" : "Heal {n}", { n: r + 1 });
		return /* @__PURE__ */ e.createElement(o, {
			key: n.id,
			label: a,
			selected: n.id === g.selectedSpotId,
			visible: i,
			onToggleVisible: () => D(n.id, i),
			onClick: () => {
				Y({ selectedSpotId: n.id }), t.develop.setCanvasTool(vi);
			},
			onRemove: () => {
				sr(n.id), p("Delete Spot");
			},
			removeLabel: v("Delete {name}", { name: a })
		});
	}))));
}
//#endregion
//#region src/index.tsx
var Ti = "core.retouch", Ei = "safelight.heal.styles", Di = 3, Oi = [];
function ki(e) {
	ae(e.data, e.width, e.height), Er(e.data, e.width, e.height);
}
function Ai(e) {
	n(e), tr(), e.registerStylesheet({
		id: Ei,
		css: xi(e.ui.tokens)
	}), e.registerProcessingStage(qn(3)), e.setStageTextureProvider(Ln, zn, async (e) => Cn(e)), e.registerPanel({
		id: Ti,
		title: "Heal",
		component: wi,
		defaultDock: {
			module: "develop",
			direction: "left",
			order: 1,
			width: 240,
			height: 160
		},
		modules: ["develop"],
		onReset: () => {
			Y({ selectedSpotId: null }), e.stores.useDevelopStore.getState().resetParams(["retouch"], "Reset Heal");
		}
	}), e.registerKeybinding({
		id: Kr,
		label: "New heal source",
		category: "Develop",
		defaultCombo: "/",
		handler: Qr
	});
	for (let e of Oi) e();
	Cr(typeof Worker == "function" ? pr() : mr());
	let t = e.develop.sourcePixels();
	t && ki(t), Oi = [e.develop.onSourcePixels(ki), e.stores.useDevelopStore.subscribe((t, n) => {
		(t.history !== n.history || t.historyIndex !== n.historyIndex || t.photoId !== n.photoId) && Vr(), t.photoId !== n.photoId && (Y({ selectedSpotId: null }), e.develop.setCanvasTool(null));
	})];
}
function ji() {
	for (let e of Oi) e();
	Oi = [], Cr(mr()), tr();
}
//#endregion
export { Di as LINE, Ti as PANEL_ID, Ei as STYLESHEET_ID, Ai as activate, ji as deactivate };

//# sourceMappingURL=index.js.map