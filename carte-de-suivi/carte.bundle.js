(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };

  // node_modules/honeycomb-grid/dist/honeycomb-grid.mjs
  function X(r, t) {
    return (r % t + t) % t;
  }
  function C({ q: r, r: t, s: e }) {
    const n = l(r), s = l(t), o = l(e);
    if (n && s && o)
      return { q: r, r: t, s: e };
    if (n && s)
      return { q: r, r: t, s: -r - t };
    if (n && o)
      return { q: r, r: -r - e, s: e };
    if (s && o)
      return { q: -t - e, r: t, s: e };
    throw new TypeError(
      `Can't determine three cube coordinates from less than two coordinates. Received: { q: ${r}, r: ${t}, s: ${e} }.`
    );
  }
  function G(r, t) {
    if (p(r) && r.xRadius > 0 && r.yRadius > 0)
      return r;
    if (p(r) && r.width > 0 && r.height > 0) {
      const { width: e, height: n } = r;
      return t === x.POINTY ? { xRadius: e / Math.sqrt(3), yRadius: n / 2 } : { xRadius: e / 2, yRadius: n / Math.sqrt(3) };
    }
    if (r > 0)
      return { xRadius: r, yRadius: r };
    throw new TypeError(
      `Invalid dimensions: ${JSON.stringify(
        r
      )}. Dimensions must be expressed as an Ellipse ({ xRadius: number, yRadius: number }), a Rectangle ({ width: number, height: number }) or a number.`
    );
  }
  function tt(r, t) {
    if (Z(r))
      return r;
    if (!t)
      throw new TypeError(
        `Supply a bounding box ({ width: number, height: number }). Received: ${JSON.stringify(t)}`
      );
    if (r === "topLeft")
      return { x: t.width * -0.5, y: t.height * -0.5 };
    throw new TypeError(
      `Invalid origin: ${JSON.stringify(
        r
      )}. Origin must be expressed as a Point ({ x: number, y: number }) or the string 'topLeft'.`
    );
  }
  function nt(r) {
    const { dimensions: t, orientation: e, origin: n, offset: s } = { ...T, ...r };
    return class extends $ {
      get dimensions() {
        return G(t, e);
      }
      get orientation() {
        return e;
      }
      get origin() {
        return tt(n, this);
      }
      get offset() {
        return s;
      }
    };
  }
  function st(r, t) {
    if (S(r) && S(t))
      return r.col === t.col && r.row === t.row;
    if (Object.hasOwn(r, "col") || Object.hasOwn(t, "col"))
      throw new Error(
        `Can't compare coordinates where one are offset coordinates. Either pass two offset coordinates or two axial/cube coordinates. Received: ${JSON.stringify(
          r
        )} and ${JSON.stringify(t)}`
      );
    const e = H(r) ? E(r) : r, n = H(t) ? E(t) : t;
    return e.q === n.q && e.r === n.r;
  }
  function N(r, t) {
    return H(t) ? E(t) : S(t) ? U(r, t) : C(t);
  }
  function ut(r, t) {
    const { q: e, r: n, s } = C(r), { q: o, r: i, s: c } = C(t), u = { q: e + o, r: n + i, s: s + c };
    return r instanceof $ ? r.clone(u) : u;
  }
  function R(r, t, e) {
    const { q: n, r: s, s: o } = N(r, t), { q: i, r: c, s: u } = N(r, e);
    return Math.max(Math.abs(n - i), Math.abs(s - c), Math.abs(o - u));
  }
  function b(r) {
    return Array.isArray(r) ? function(e, n) {
      const s = [];
      let o = n;
      for (const i of r)
        for (const c of i(e, o))
          s.push(o = c);
      return s;
    } : r;
  }
  function v(r) {
    return gt(r) ? xt(r) : dt(r);
  }
  function gt(r) {
    return r.direction in a;
  }
  function xt({ start: r, direction: t, length: e }) {
    return function(s, o) {
      const i = [];
      let u = s(r ?? o);
      !r && o && (u = I(u, t));
      for (let h = 0; h < e; h++)
        i.push(u), u = I(u, t);
      return i;
    };
  }
  function dt({ start: r, stop: t }) {
    return function(n, s) {
      const o = [], i = n(r ?? s), c = B(i), u = B(N(i, t)), h = mt(c, u), f = R(i, i, t), y = 1 / Math.max(f, 1);
      let m = !r && s ? 1 : 0;
      for (m; m <= f; m++) {
        const O = L(h(y * m));
        o.push(n(O));
      }
      return o;
    };
  }
  function B({ q: r, r: t, s: e }) {
    return { q: r + 1e-6, r: t + 1e-6, s: e + -2e-6 };
  }
  function mt(r, t) {
    return (e) => {
      const n = r.q * (1 - e) + t.q * e, s = r.r * (1 - e) + t.r * e;
      return { q: n, r: s };
    };
  }
  function _(r, t, { includeSource: e = true } = {}) {
    return function(s, o) {
      const i = [];
      for (const c of b(r)(s, o)) {
        e && i.push(c);
        for (const u of b(t)(s, c))
          i.push(u);
      }
      return i;
    };
  }
  function St(r, t) {
    return function(n, s) {
      const {
        width: o,
        height: i,
        start: c,
        direction: u = a.E
      } = t ? qt(r, t, n()) : r, h = c ?? s ?? [0, 0], f = _(
        v({ start: h, direction: D(u, 2), length: i }),
        v({ direction: u, length: o - 1 })
      )(n, h);
      return !c && s ? f.slice(1) : f;
    };
  }
  function qt(r, t, { isPointy: e, offset: n }) {
    const { col: s, row: o } = K(r, e, n), { col: i, row: c } = K(t, e, n), u = s < i ? "A" : "B", h = o < c ? "A" : "B", f = u + h, { swapWidthHeight: y, direction: m } = yt[f], O = Math.abs(s - i) + 1, g = Math.abs(o - c) + 1;
    return {
      width: y ? g : O,
      height: y ? O : g,
      start: r,
      direction: m
    };
  }
  function K(r, t, e) {
    if (S(r))
      return r;
    const { q: n, r: s } = H(r) ? E(r) : C(r);
    return W({ q: n, r: s, isPointy: t, offset: e });
  }
  var l, p, V, S, Z, H, P, D, E, x, $, T, rt, et, ot, it, W, J, z, j, U, L, ct, a, ht, ft, at, lt, I, yt, q;
  var init_honeycomb_grid = __esm({
    "node_modules/honeycomb-grid/dist/honeycomb-grid.mjs"() {
      l = (r) => Number.isFinite(r) && !Number.isNaN(r);
      p = (r) => typeof r == "object" && r !== null;
      V = (r) => typeof r == "function";
      S = (r) => p(r) && l(r.col) && l(r.row);
      Z = (r) => p(r) && l(r.x) && l(r.y);
      H = (r) => Array.isArray(r) && l(r[0]) && l(r[1]);
      P = (r, t) => t + r * (t & 1) >> 1;
      D = (r, t) => X(r + t, 8);
      E = ([r, t, e = -r - t]) => ({ q: r, r: t, s: e });
      x = /* @__PURE__ */ ((r) => (r.FLAT = "FLAT", r.POINTY = "POINTY", r))(x || {});
      $ = class {
        static get settings() {
          const { dimensions: t, orientation: e, origin: n, offset: s } = this.prototype;
          return { dimensions: t, orientation: e, origin: n, offset: s };
        }
        /**
         * This returns a point relative to the __top left corner__ of the hex with coordinates `[0, 0]`, ignoring any `origin` you may have set.
         *
         * @deprecated This probably doesn't do what you expect. If you want the center coordinates of a hex, use `hex.x` and `hex.y` instead.
         * See https://github.com/flauwekeul/honeycomb/discussions/95#discussioncomment-5158862.
         */
        get center() {
          const { width: t, height: e, x: n, y: s } = this;
          return { x: t / 2 - n, y: e / 2 - s };
        }
        get col() {
          return W(this).col;
        }
        // todo: add to docs that this always returns corners relative to Hex(0, 0)
        get corners() {
          const { orientation: t, width: e, height: n, x: s, y: o } = this;
          return t === x.POINTY ? rt(e, n, s, o) : et(e, n, s, o);
        }
        get dimensions() {
          return T.dimensions;
        }
        get height() {
          const {
            orientation: t,
            dimensions: { yRadius: e }
          } = this;
          return t === x.POINTY ? e * 2 : e * Math.sqrt(3);
        }
        get isFlat() {
          return this.orientation === x.FLAT;
        }
        get isPointy() {
          return this.orientation === x.POINTY;
        }
        get orientation() {
          return T.orientation;
        }
        get origin() {
          return T.origin;
        }
        get offset() {
          return T.offset;
        }
        get row() {
          return W(this).row;
        }
        get width() {
          const {
            orientation: t,
            dimensions: { xRadius: e }
          } = this;
          return t === x.POINTY ? e * Math.sqrt(3) : e * 2;
        }
        get x() {
          return J(this).x;
        }
        get y() {
          return J(this).y;
        }
        get s() {
          return -this.q - this.r;
        }
        q;
        r;
        constructor(t = [0, 0]) {
          const { q: e, r: n } = N(this, t);
          this.q = e, this.r = n;
        }
        clone(t = this) {
          return new this.constructor(t);
        }
        equals(t) {
          return st(this, S(t) ? U(this, t) : t);
        }
        toString() {
          return `${this.constructor.name}(${this.q},${this.r})`;
        }
        translate(t) {
          return ut(this, t);
        }
      };
      T = {
        dimensions: { xRadius: 1, yRadius: 1 },
        orientation: x.POINTY,
        origin: { x: 0, y: 0 },
        offset: -1
      };
      rt = (r, t, e, n) => [
        { x: e + r * 0.5, y: n - t * 0.25 },
        { x: e + r * 0.5, y: n + t * 0.25 },
        { x: e, y: n + t * 0.5 },
        { x: e - r * 0.5, y: n + t * 0.25 },
        { x: e - r * 0.5, y: n - t * 0.25 },
        { x: e, y: n - t * 0.5 }
      ];
      et = (r, t, e, n) => [
        { x: e + r * 0.25, y: n - t * 0.5 },
        { x: e + r * 0.5, y: n },
        { x: e + r * 0.25, y: n + t * 0.5 },
        { x: e - r * 0.25, y: n + t * 0.5 },
        { x: e - r * 0.5, y: n },
        { x: e - r * 0.25, y: n - t * 0.5 }
      ];
      ot = (r, t, e) => ({
        col: r + P(e, t),
        row: t
      });
      it = (r, t, e) => ({
        col: r,
        row: t + P(e, r)
      });
      W = ({ q: r, r: t, offset: e, isPointy: n }) => n ? ot(r, t, e) : it(r, t, e);
      J = ({ orientation: r, dimensions: { xRadius: t, yRadius: e }, origin: { x: n, y: s }, q: o, r: i }) => r === x.POINTY ? {
        x: t * Math.sqrt(3) * (o + i / 2) - n,
        y: e * 3 / 2 * i - s
      } : {
        x: t * 3 / 2 * o - n,
        y: e * Math.sqrt(3) * (i + o / 2) - s
      };
      z = (r, t, e) => {
        const n = r - P(e, t), s = t, o = -n - s;
        return { q: n, r: s, s: o };
      };
      j = (r, t, e) => {
        const n = r, s = t - P(e, r), o = -n - s;
        return { q: n, r: s, s: o };
      };
      U = ({ offset: r, orientation: t }, { col: e, row: n }) => t === x.POINTY ? z(e, n, r) : j(e, n, r);
      L = (r) => {
        const { q: t, r: e, s: n } = C(r);
        let s = Math.round(t), o = Math.round(e), i = Math.round(n);
        const c = Math.abs(t - s), u = Math.abs(e - o), h = Math.abs(n - i);
        return c > u && c > h ? s = -o - i : u > h ? o = -s - i : i = -s - o, { q: s, r: o, s: i };
      };
      ct = ({ dimensions: { xRadius: r, yRadius: t }, origin: e, orientation: n }, { x: s, y: o }) => (s += e.x, o += e.y, n === x.POINTY ? L({ q: Math.sqrt(3) * s / (3 * r) - o / (3 * t), r: 2 / 3 * (o / t) }) : L({ q: 2 / 3 * (s / r), r: Math.sqrt(3) * o / (3 * t) - s / (3 * r) }));
      a = /* @__PURE__ */ ((r) => (r[r.N = 0] = "N", r[r.NE = 1] = "NE", r[r.E = 2] = "E", r[r.SE = 3] = "SE", r[r.S = 4] = "S", r[r.SW = 5] = "SW", r[r.W = 6] = "W", r[r.NW = 7] = "NW", r))(a || {});
      ht = [
        null,
        // ambiguous
        { q: 1, r: -1 },
        // NE
        { q: 1, r: 0 },
        // E
        { q: 0, r: 1 },
        // SE
        null,
        // ambiguous
        { q: -1, r: 1 },
        // SW
        { q: -1, r: 0 },
        // W
        { q: 0, r: -1 }
        // NW
      ];
      ft = [
        { q: 0, r: -1 },
        // N
        { q: 1, r: -1 },
        // NE
        null,
        // ambiguous
        { q: 1, r: 0 },
        // SE
        { q: 0, r: 1 },
        // S
        { q: -1, r: 1 },
        // SW
        null,
        // ambiguous
        { q: -1, r: 0 }
        // NW
      ];
      at = ({ offset: r, q: t, r: e, col: n, row: s }, o) => {
        if (o === a.S || o === a.N) {
          const c = o === a.S ? s + 1 : s - 1;
          return z(n, c, r);
        }
        const i = ht[o];
        return { q: t + i.q, r: e + i.r };
      };
      lt = ({ offset: r, q: t, r: e, col: n, row: s }, o) => {
        if (o === a.E || o === a.W) {
          const c = o === a.E ? n + 1 : n - 1;
          return j(c, s, r);
        }
        const i = ft[o];
        return { q: t + i.q, r: e + i.r };
      };
      I = (r, t) => r.clone(r.isPointy ? at(r, t) : lt(r, t));
      yt = {
        AA: {
          swapWidthHeight: false,
          direction: a.E
        },
        AB: {
          swapWidthHeight: true,
          direction: a.N
        },
        BA: {
          swapWidthHeight: true,
          direction: a.S
        },
        BB: {
          swapWidthHeight: false,
          direction: a.W
        }
      };
      q = class _q {
        static fromIterable(t) {
          const e = t[Symbol.iterator]().next().value;
          if (!e)
            throw new TypeError(`Can't create grid from empty iterable: ${JSON.stringify(t)}`);
          return new _q(e.constructor, t);
        }
        static fromJSON({ hexSettings: t, coordinates: e }, n) {
          if (n) {
            const o = e.map(n), i = o.length > 0 ? o[0].constructor : n({ q: 0, r: 0 }, 0, [{ q: 0, r: 0 }]).constructor;
            return new _q(i, o);
          }
          const s = nt(t);
          return new _q(
            s,
            e.map((o) => new s(o))
          );
        }
        get size() {
          return this.#r.size;
        }
        get pixelWidth() {
          if (this.size === 0)
            return 0;
          const { isPointy: t, width: e } = this.hexPrototype, n = this.toArray(), {
            0: s,
            length: o,
            [o - 1]: i
          } = t ? n.sort((c, u) => u.s - c.s || c.q - u.q) : n.sort((c, u) => c.q - u.q);
          return i.x - s.x + e;
        }
        get pixelHeight() {
          if (this.size === 0)
            return 0;
          const { isPointy: t, height: e } = this.hexPrototype, n = this.toArray(), {
            0: s,
            length: o,
            [o - 1]: i
          } = t ? n.sort((c, u) => c.r - u.r) : n.sort((c, u) => u.s - c.s || c.r - u.r);
          return i.y - s.y + e;
        }
        [Symbol.iterator]() {
          return this.#r.values();
        }
        get hexPrototype() {
          return this.#t.prototype;
        }
        #t;
        #r = /* @__PURE__ */ new Map();
        constructor(t, e = []) {
          if (t instanceof _q) {
            this.#t = t.#t, this.setHexes(t);
            return;
          }
          this.#t = t, this.setHexes(this.#n(e));
        }
        createHex(t) {
          return new this.#t(t);
        }
        getHex(t) {
          const e = this.createHex(t);
          return this.#r.get(e.toString());
        }
        hasHex(t) {
          return this.#r.has(t.toString());
        }
        setHexes(t) {
          for (const e of t) {
            const n = e instanceof $ ? e : new this.#t(e);
            this.#e(n);
          }
          return this;
        }
        filter(t) {
          const e = new _q(this.#t);
          for (const n of this)
            t(n) && e.#e(n);
          return e;
        }
        map(t) {
          const e = new _q(this.#t);
          for (const n of this)
            e.#e(t(n));
          return e;
        }
        traverse(t, { bail: e = false } = {}) {
          const n = new _q(this.#t);
          for (const s of this.#n(t)) {
            const o = this.getHex(s);
            if (o)
              n.#e(o);
            else if (e)
              return n;
          }
          return n;
        }
        forEach(t) {
          for (const e of this)
            t(e);
          return this;
        }
        reduce(t, e) {
          if (e === void 0) {
            let s, o, i;
            for (const c of this)
              o = i, i = c, o && (s = t(o, i));
            return s;
          }
          let n = e;
          for (const s of this)
            n = t(n, s);
          return n;
        }
        toArray() {
          return Array.from(this);
        }
        // todo: add to docs that hexSettings don't include any custom properties
        toJSON() {
          const { dimensions: t, orientation: e, origin: n, offset: s } = this.hexPrototype;
          return { hexSettings: { dimensions: t, orientation: e, origin: n, offset: s }, coordinates: this.toArray() };
        }
        toString() {
          return `${this.constructor.name}(${this.size})`;
        }
        pointToHex(t, { allowOutside: e = true } = {}) {
          const n = ct(this.hexPrototype, t), s = this.getHex(n);
          return e ? s ?? this.createHex(n) : s;
        }
        distance(t, e, { allowOutside: n = true } = {}) {
          if (n)
            return R(this.hexPrototype, t, e);
          const s = this.getHex(t), o = this.getHex(e);
          if (!(!s || !o))
            return R(this.hexPrototype, s, o);
        }
        neighborOf(t, e, { allowOutside: n = true } = {}) {
          const s = I(this.createHex(t), e), o = this.getHex(s);
          return n ? o ?? s : o;
        }
        #e(t) {
          this.#r.set(t.toString(), t);
        }
        #n(t) {
          return this.#s(t) ? this.#o(t) : Array.isArray(t) && this.#s(t[0]) ? this.#o(b(t)) : t;
        }
        #s(t) {
          return V(t);
        }
        #o(t) {
          return t(this.createHex.bind(this));
        }
      };
    }
  });

  // carte-de-suivi/carte-grid.js
  var require_carte_grid = __commonJS({
    "carte-de-suivi/carte-grid.js"() {
      init_honeycomb_grid();
      var mainMap = document.querySelector("#eva-map");
      var adminMap = document.querySelector("#admin-map");
      if (mainMap && adminMap) {
        let defaultState = function() {
          return {
            status: "preparation",
            started_at: null,
            finished_at: null,
            position: null,
            route: [],
            events: []
          };
        }, key = function(q2, r) {
          return `${q2},${r}`;
        }, displayCoordinates = function(q2, r) {
          return { x: q2 + Math.floor(r / 2) + 1, y: r + 1 };
        }, svgNode = function(name, attributes = {}) {
          const element = document.createElementNS(namespace, name);
          for (const [attribute, value] of Object.entries(attributes)) {
            element.setAttribute(attribute, String(value));
          }
          return element;
        }, makePolygon = function(hex) {
          const points = hex.corners.map((point) => `${point.x + offsetX},${point.y + offsetY}`).join(" ");
          const coordinates = displayCoordinates(hex.q, hex.r);
          return svgNode("polygon", {
            points,
            class: "hex-tile",
            tabindex: "0",
            role: "button",
            "data-q": hex.q,
            "data-r": hex.r,
            "aria-label": `Tuile X : ${coordinates.x}, Y : ${coordinates.y}`
          });
        }, adjacent = function(first, second) {
          return Math.max(
            Math.abs(first.q - second.q),
            Math.abs(first.r - second.r),
            Math.abs(first.q + first.r - (second.q + second.r))
          ) === 1;
        }, drawRoute = function(layer, route) {
          layer.replaceChildren();
          const points = route.map((tile) => tiles.get(key(tile.q, tile.r))).filter(Boolean).map((hex) => `${hex.x + offsetX},${hex.y + offsetY}`);
          if (points.length > 1) {
            layer.append(svgNode("polyline", { points: points.join(" "), class: "route-line" }));
          }
        }, drawPosition = function(layer, position) {
          layer.replaceChildren();
          if (!position) return;
          const hex = tiles.get(key(position.q, position.r));
          if (hex) {
            layer.append(svgNode("circle", {
              cx: hex.x + offsetX,
              cy: hex.y + offsetY,
              r: 12,
              class: "current-pulse"
            }));
          }
        }, formatDateTime = function(value) {
          const date = new Date(value);
          if (Number.isNaN(date.getTime())) return "Date inconnue";
          return date.toLocaleString("fr-FR", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
          });
        }, renderFeed = function() {
          feedList.replaceChildren();
          for (const entry of state.events || []) {
            const item = document.createElement("li");
            const header = document.createElement("div");
            const time = document.createElement("time");
            const coordinates = document.createElement("span");
            const title = document.createElement("h3");
            const issuer = document.createElement("p");
            const message = document.createElement("p");
            header.className = "eva-feed-meta";
            time.dateTime = entry.created_at || "";
            time.textContent = formatDateTime(entry.created_at);
            coordinates.className = "feed-coord";
            const gridCoordinates = displayCoordinates(entry.q, entry.r);
            coordinates.textContent = `Position X : ${gridCoordinates.x}, Y : ${gridCoordinates.y}`;
            title.className = "eva-feed-title";
            title.textContent = entry.title || "Mise \xE0 jour de position";
            issuer.className = "eva-feed-issuer";
            issuer.textContent = entry.issuer || "Cellule Les Crackathons";
            message.className = "eva-feed-message";
            message.textContent = entry.message || "";
            header.append(time, coordinates);
            item.append(header, title, issuer, message);
            feedList.append(item);
          }
          feedEmpty.hidden = feedList.children.length > 0;
        }, renderMap = function() {
          const savedRoute = state.route || [];
          for (const [identifier, polygon] of mainTiles) {
            const [q2, r] = identifier.split(",").map(Number);
            polygon.classList.toggle("is-route", savedRoute.some((tile) => tile.q === q2 && tile.r === r));
            polygon.classList.toggle("is-current", Boolean(state.position && state.position.q === q2 && state.position.r === r));
            polygon.classList.toggle("is-visited", (state.events || []).some((event) => event.q === q2 && event.r === r));
          }
          for (const [identifier, polygon] of adminTiles) {
            const [q2, r] = identifier.split(",").map(Number);
            polygon.classList.toggle("is-route", savedRoute.some((tile) => tile.q === q2 && tile.r === r));
            polygon.classList.toggle("is-draft", draftRoute.some((tile) => tile.q === q2 && tile.r === r));
            polygon.classList.toggle("is-current", Boolean(state.position && state.position.q === q2 && state.position.r === r));
            polygon.classList.toggle("is-selected", Boolean(selectedPosition && selectedPosition.q === q2 && selectedPosition.r === r));
            polygon.classList.toggle("is-selectable", unlocked);
          }
          drawRoute(mainRouteLayer, savedRoute);
          drawRoute(adminRouteLayer, savedRoute.length ? savedRoute : draftRoute);
          drawPosition(mainMarkerLayer, state.position);
          drawPosition(adminMarkerLayer, state.position);
        }, render = function() {
          const labels = {
            preparation: "EVA EN PR\xC9PARATION",
            en_cours: "EVA EN COURS",
            terminee: "EVA TERMIN\xC9E"
          };
          const label = labels[state.status] || labels.preparation;
          status.querySelector("span").textContent = label;
          status.className = `eva-status ${state.status}${localMode ? " local" : ""}`;
          const hasRoute = state.route.length > 0;
          routeEditor.hidden = hasRoute;
          positionEditor.hidden = !hasRoute;
          saveRouteButton.disabled = draftRoute.length === 0;
          const canChangePosition = hasRoute && state.status !== "terminee";
          const samePosition = selectedPosition && state.position && selectedPosition.q === state.position.q && selectedPosition.r === state.position.r;
          savePositionOnlyButton.disabled = !canChangePosition || !selectedPosition || samePosition;
          showPositionFormButton.disabled = !canChangePosition || !selectedPosition || samePosition;
          if (selectedPosition) {
            const coordinates = displayCoordinates(selectedPosition.q, selectedPosition.r);
            document.querySelector("#selected-position").textContent = `Nouvelle position s\xE9lectionn\xE9e : X ${coordinates.x}, Y ${coordinates.y}`;
          } else {
            if (state.position) {
              const coordinates = displayCoordinates(state.position.q, state.position.r);
              document.querySelector("#selected-position").textContent = `Position actuelle : X ${coordinates.x}, Y ${coordinates.y}`;
            } else {
              document.querySelector("#selected-position").textContent = "Aucune nouvelle position s\xE9lectionn\xE9e.";
            }
          }
          renderFeed();
          renderMap();
        }, readLocalState = function() {
          const saved = window.localStorage.getItem(localStorageKey);
          if (!saved) return defaultState();
          const parsed = JSON.parse(saved);
          if (!parsed || !Array.isArray(parsed.route) || !Array.isArray(parsed.events)) {
            throw new Error("Les donn\xE9es EVA locales sont invalides.");
          }
          return { ...defaultState(), ...parsed };
        }, saveLocalState = function() {
          window.localStorage.setItem(localStorageKey, JSON.stringify(state));
        }, validateLocalRoute = function(value) {
          let route;
          try {
            route = JSON.parse(value);
          } catch {
            throw new Error("Le trac\xE9 est illisible.");
          }
          if (!Array.isArray(route) || route.length === 0 || route.length > 144) {
            throw new Error("Le parcours doit contenir entre 1 et 144 tuiles.");
          }
          for (let index = 0; index < route.length; index += 1) {
            const tile = route[index];
            if (!Number.isInteger(tile.q) || !Number.isInteger(tile.r) || !tiles.has(key(tile.q, tile.r))) {
              throw new Error("Le trac\xE9 contient une tuile invalide.");
            }
            if (index > 0 && !adjacent(route[index - 1], tile)) {
              throw new Error("Chaque \xE9tape doit \xEAtre voisine de la pr\xE9c\xE9dente.");
            }
          }
          return route;
        }, postLocal = function(action, fields) {
          if (!unlocked || accessCode !== "local") throw new Error("Acc\xE8s cellule requis.");
          if (action === "verifier") return { ok: true };
          if (action === "reset") {
            state = defaultState();
            saveLocalState();
            return { ok: true };
          }
          if (action === "route") {
            if (state.route.length || state.status !== "preparation") {
              throw new Error("Le parcours a d\xE9j\xE0 \xE9t\xE9 valid\xE9 et ne peut plus \xEAtre modifi\xE9.");
            }
            state.route = validateLocalRoute(fields.route);
            state.position = { ...state.route[0] };
            state.status = "en_cours";
            state.started_at = (/* @__PURE__ */ new Date()).toISOString();
            saveLocalState();
            return { ok: true };
          }
          if (action === "position") {
            if (!state.route.length || state.status === "terminee") {
              throw new Error("Aucun parcours actif ne permet de modifier la position.");
            }
            const q2 = Number(fields.q);
            const r = Number(fields.r);
            const title = String(fields.title || "").trim();
            const issuer = String(fields.issuer || "").trim();
            const message = String(fields.message || "").trim();
            const createdAt = String(fields.created_at || "").trim();
            if (!tiles.has(key(q2, r)) || !Number.isInteger(q2) || !Number.isInteger(r)) {
              throw new Error("La position s\xE9lectionn\xE9e est invalide.");
            }
            const hasUpdate = Boolean(title || issuer || message || createdAt);
            let date = null;
            if (hasUpdate) {
              date = new Date(createdAt);
              if (Number.isNaN(date.getTime()) || !title || !issuer || !message) {
                throw new Error("Renseignez la date, le titre, l\u2019\xE9metteur et le texte, ou validez sans rapport.");
              }
            }
            state.position = { q: q2, r };
            if (hasUpdate) {
              state.events.unshift({ q: q2, r, title, issuer, message, created_at: date.toISOString() });
              state.events = state.events.slice(0, 100);
            }
            saveLocalState();
            return { ok: true };
          }
          throw new Error("Action locale inconnue.");
        }, updateCoordinates = function(q2, r) {
          const coordinates = displayCoordinates(q2, r);
          mapCoordsValue.textContent = `X : ${coordinates.x} \xB7 Y : ${coordinates.y}`;
          editorCoords.textContent = `Tuile X : ${coordinates.x} \xB7 Y : ${coordinates.y}`;
        }, chooseTile = function(q2, r) {
          updateCoordinates(q2, r);
          if (!unlocked) return;
          if (state.route.length === 0) {
            const tile = { q: q2, r };
            const existingIndex = draftRoute.findIndex((step) => step.q === q2 && step.r === r);
            if (existingIndex >= 0) {
              draftRoute = draftRoute.slice(0, existingIndex);
            } else if (draftRoute.length === 0 || adjacent(draftRoute[draftRoute.length - 1], tile)) {
              if (draftRoute.length >= 144) {
                routeMessage.textContent = "Le parcours ne peut pas d\xE9passer 144 tuiles.";
                routeMessage.classList.add("err");
                return;
              }
              draftRoute.push(tile);
            } else {
              routeMessage.textContent = "Choisissez une tuile voisine de la derni\xE8re \xE9tape.";
              routeMessage.classList.add("err");
              return;
            }
            routeMessage.textContent = "";
            routeMessage.classList.remove("err");
          } else {
            selectedPosition = { q: q2, r };
            positionForm.hidden = true;
            savePositionOnlyButton.hidden = false;
            showPositionFormButton.hidden = false;
            positionMessage.textContent = "";
          }
          render();
        }, openAdminDialog = function() {
          selectedPosition = null;
          positionForm.hidden = true;
          savePositionOnlyButton.hidden = false;
          showPositionFormButton.hidden = false;
          routeMessage.textContent = "";
          positionMessage.textContent = "";
          load().then(() => {
            render();
            adminDialog.showModal();
            status.setAttribute("aria-expanded", "true");
          });
        }, localDateTimeValue = function() {
          const date = /* @__PURE__ */ new Date();
          const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 6e4);
          return localDate.toISOString().slice(0, 16);
        }, showAccessError = function(message) {
          accessMessage.textContent = message;
          accessMessage.classList.add("err");
          accessInput.focus();
        };
        const namespace = "http://www.w3.org/2000/svg";
        const hexType = nt({ dimensions: 43 });
        const hexes = Array.from(new q(hexType, St({ width: 12, height: 12 })));
        const tiles = /* @__PURE__ */ new Map();
        const mainTiles = /* @__PURE__ */ new Map();
        const adminTiles = /* @__PURE__ */ new Map();
        const mapWidth = 960;
        const mapHeight = 800;
        const corners = hexes.flatMap((hex) => hex.corners);
        const minX = Math.min(...corners.map((point) => point.x));
        const maxX = Math.max(...corners.map((point) => point.x));
        const minY = Math.min(...corners.map((point) => point.y));
        const maxY = Math.max(...corners.map((point) => point.y));
        const offsetX = (mapWidth - (maxX - minX)) / 2 - minX;
        const offsetY = (mapHeight - (maxY - minY)) / 2 - minY;
        const localHosts = /* @__PURE__ */ new Set(["localhost", "127.0.0.1", "::1"]);
        const hostname = window.location.hostname.toLowerCase().replace(/^\[|\]$/g, "");
        const localMode = localHosts.has(hostname);
        const localStorageKey = "aurora-eva-state-v1";
        const mainHexLayer = document.querySelector("#hex-layer");
        const adminHexLayer = document.querySelector("#admin-hex-layer");
        const mainRouteLayer = document.querySelector("#route-layer");
        const adminRouteLayer = document.querySelector("#admin-route-layer");
        const mainMarkerLayer = document.querySelector("#marker-layer");
        const adminMarkerLayer = document.querySelector("#admin-marker-layer");
        const status = document.querySelector("#eva-status");
        const mapCoordsValue = document.querySelector("#map-coords-value");
        const editorCoords = document.querySelector("#editor-coords");
        const adminDialog = document.querySelector("#admin-dialog");
        const accessDialog = document.querySelector("#access-dialog");
        const accessForm = document.querySelector("#access-form");
        const accessInput = document.querySelector("#access-code");
        const accessMessage = document.querySelector("#access-message");
        const routeEditor = document.querySelector("#route-editor");
        const positionEditor = document.querySelector("#position-editor");
        const routeMessage = document.querySelector("#route-message");
        const positionMessage = document.querySelector("#position-message");
        const saveRouteButton = document.querySelector("#save-route");
        const savePositionOnlyButton = document.querySelector("#save-position-only");
        const showPositionFormButton = document.querySelector("#show-position-form");
        const resetMissionButton = document.querySelector("#reset-mission");
        const resetConfirmation = document.querySelector("#reset-confirmation");
        const cancelResetButton = document.querySelector("#cancel-reset");
        const confirmResetButton = document.querySelector("#confirm-reset");
        const resetMessage = document.querySelector("#reset-message");
        const positionForm = document.querySelector("#position-form");
        const positionDate = document.querySelector("#position-date");
        const positionTime = document.querySelector("#position-time");
        const positionTitle = document.querySelector("#position-title");
        const positionIssuer = document.querySelector("#position-issuer");
        const positionText = document.querySelector("#position-text");
        const feedList = document.querySelector("#eva-feed-list");
        const feedEmpty = document.querySelector("#feed-empty");
        let state = defaultState();
        let draftRoute = [];
        let selectedPosition = null;
        let unlocked = false;
        let accessCode = "";
        for (const hex of hexes) {
          const identifier = key(hex.q, hex.r);
          const mainPolygon = makePolygon(hex);
          const adminPolygon = makePolygon(hex);
          mainHexLayer.append(mainPolygon);
          adminHexLayer.append(adminPolygon);
          tiles.set(identifier, hex);
          mainTiles.set(identifier, mainPolygon);
          adminTiles.set(identifier, adminPolygon);
        }
        async function load() {
          if (localMode) {
            try {
              state = readLocalState();
              render();
            } catch (error) {
              status.querySelector("span").textContent = error.message || "DONN\xC9ES LOCALES INDISPONIBLES";
            }
            return;
          }
          try {
            const response = await fetch("carte.php", { cache: "no-store" });
            const data = await response.json();
            if (!response.ok) throw new Error(data.erreur || "Base indisponible.");
            state = data;
            render();
          } catch (error) {
            status.querySelector("span").textContent = error.message || "BASE INDISPONIBLE";
            status.className = "eva-status indisponible";
          }
        }
        async function post(action, fields = {}) {
          if (localMode) return postLocal(action, fields);
          const body = new URLSearchParams({ action, code: accessCode, ...fields });
          const response = await fetch("carte.php", { method: "POST", body });
          const data = await response.json().catch(() => ({ erreur: "R\xE9ponse du serveur illisible." }));
          if (!response.ok) throw new Error(data.erreur || "Erreur serveur.");
          return data;
        }
        mainHexLayer.addEventListener("pointerover", (event) => {
          const polygon = event.target.closest(".hex-tile");
          if (polygon) updateCoordinates(Number(polygon.dataset.q), Number(polygon.dataset.r));
        });
        adminHexLayer.addEventListener("pointerover", (event) => {
          const polygon = event.target.closest(".hex-tile");
          if (polygon) updateCoordinates(Number(polygon.dataset.q), Number(polygon.dataset.r));
        });
        adminHexLayer.addEventListener("click", (event) => {
          const polygon = event.target.closest(".hex-tile");
          if (polygon) chooseTile(Number(polygon.dataset.q), Number(polygon.dataset.r));
        });
        adminHexLayer.addEventListener("keydown", (event) => {
          const polygon = event.target.closest(".hex-tile");
          if (polygon && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            chooseTile(Number(polygon.dataset.q), Number(polygon.dataset.r));
          }
        });
        status.addEventListener("click", () => {
          if (unlocked) {
            openAdminDialog();
            return;
          }
          accessForm.reset();
          accessMessage.textContent = "";
          accessMessage.classList.remove("err");
          accessDialog.showModal();
          accessInput.focus();
        });
        accessForm.addEventListener("submit", async (event) => {
          event.preventDefault();
          const submittedCode = accessInput.value.trim();
          const submitButton = document.querySelector("#submit-access");
          submitButton.disabled = true;
          accessMessage.textContent = "V\xE9rification du code\u2026";
          accessMessage.classList.remove("err");
          try {
            if (localMode) {
              if (submittedCode !== "local") throw new Error("Code d\u2019acc\xE8s incorrect.");
              accessCode = "local";
              unlocked = true;
            } else {
              accessCode = submittedCode;
              await post("verifier");
              unlocked = true;
            }
            accessDialog.close();
            openAdminDialog();
          } catch (error) {
            accessCode = "";
            showAccessError(error.message);
          } finally {
            submitButton.disabled = false;
          }
        });
        document.querySelectorAll("[data-close-access]").forEach((button) => {
          button.addEventListener("click", () => accessDialog.close());
        });
        accessDialog.addEventListener("click", (event) => {
          if (event.target === accessDialog) accessDialog.close();
        });
        adminDialog.addEventListener("close", () => {
          status.setAttribute("aria-expanded", "false");
        });
        document.querySelector("#close-admin-dialog").addEventListener("click", () => adminDialog.close());
        adminDialog.addEventListener("click", (event) => {
          if (event.target === adminDialog) adminDialog.close();
        });
        resetMissionButton.addEventListener("click", () => {
          resetMessage.textContent = "";
          resetMessage.classList.remove("err", "ok");
          resetConfirmation.hidden = false;
          confirmResetButton.focus();
        });
        cancelResetButton.addEventListener("click", () => {
          resetConfirmation.hidden = true;
          resetMissionButton.focus();
        });
        confirmResetButton.addEventListener("click", async () => {
          confirmResetButton.disabled = true;
          cancelResetButton.disabled = true;
          resetMessage.textContent = "R\xE9initialisation de la mission\u2026";
          resetMessage.classList.remove("err", "ok");
          try {
            await post("reset");
            draftRoute = [];
            selectedPosition = null;
            positionForm.reset();
            positionForm.hidden = true;
            routeMessage.textContent = "";
            positionMessage.textContent = "";
            resetConfirmation.hidden = true;
            await load();
            resetMessage.textContent = "Mission r\xE9initialis\xE9e.";
            resetMessage.classList.add("ok");
          } catch (error) {
            resetMessage.textContent = error.message || "Impossible de r\xE9initialiser la mission.";
            resetMessage.classList.add("err");
          } finally {
            confirmResetButton.disabled = false;
            cancelResetButton.disabled = false;
          }
        });
        saveRouteButton.addEventListener("click", async () => {
          saveRouteButton.disabled = true;
          routeMessage.textContent = "Enregistrement du parcours\u2026";
          routeMessage.classList.remove("err");
          try {
            await post("route", { route: JSON.stringify(draftRoute) });
            draftRoute = [];
            selectedPosition = null;
            await load();
          } catch (error) {
            routeMessage.textContent = error.message;
            routeMessage.classList.add("err");
          } finally {
            saveRouteButton.disabled = draftRoute.length === 0;
          }
        });
        async function saveSelectedPosition(fields, successMessage) {
          if (!selectedPosition) return;
          const position = { ...selectedPosition };
          const submitButton = document.querySelector("#save-position");
          [savePositionOnlyButton, showPositionFormButton, submitButton].forEach((button) => {
            button.disabled = true;
          });
          positionMessage.textContent = "Enregistrement de la position\u2026";
          positionMessage.classList.remove("err");
          try {
            await post("position", { q: position.q, r: position.r, ...fields });
            await load();
            selectedPosition = null;
            positionForm.reset();
            positionForm.hidden = true;
            savePositionOnlyButton.hidden = false;
            showPositionFormButton.hidden = false;
            positionMessage.textContent = successMessage;
          } catch (error) {
            positionMessage.textContent = error.message;
            positionMessage.classList.add("err");
          } finally {
            submitButton.disabled = false;
            render();
          }
        }
        savePositionOnlyButton.addEventListener("click", () => {
          saveSelectedPosition({}, "Position valid\xE9e sans rapport.");
        });
        showPositionFormButton.addEventListener("click", () => {
          if (!selectedPosition) return;
          positionForm.reset();
          positionDate.value = localDateTimeValue().slice(0, 10);
          positionTime.value = localDateTimeValue().slice(11, 16);
          positionIssuer.value = "Cellule Les Crackathons";
          positionMessage.textContent = "";
          positionMessage.classList.remove("err");
          positionForm.hidden = false;
          savePositionOnlyButton.hidden = true;
          showPositionFormButton.hidden = true;
          positionTitle.focus();
        });
        document.querySelector("#cancel-position").addEventListener("click", () => {
          positionForm.reset();
          positionForm.hidden = true;
          savePositionOnlyButton.hidden = false;
          showPositionFormButton.hidden = false;
          positionMessage.textContent = "";
        });
        positionForm.addEventListener("submit", async (event) => {
          event.preventDefault();
          if (!selectedPosition) {
            positionMessage.textContent = "S\xE9lectionnez une nouvelle tuile sur la grille.";
            positionMessage.classList.add("err");
            return;
          }
          const date = /* @__PURE__ */ new Date(`${positionDate.value}T${positionTime.value}`);
          if (Number.isNaN(date.getTime())) {
            positionMessage.textContent = "La date ou l\u2019heure est invalide.";
            positionMessage.classList.add("err");
            return;
          }
          await saveSelectedPosition({
            title: positionTitle.value.trim(),
            issuer: positionIssuer.value.trim(),
            message: positionText.value.trim(),
            created_at: date.toISOString()
          }, "Position publi\xE9e dans le journal.");
        });
        load();
        window.setInterval(load, 15e3);
      }
    }
  });
  require_carte_grid();
})();
