(function(PhoneCardCatalog_current, m) {
  "use strict";
  function getEnumValues(entries) {
    const numericValues = Object.values(entries).filter((v) => typeof v === "number");
    const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
    return values;
  }
  function joinValues(array2, separator = "|") {
    return array2.map((val) => stringifyPrimitive(val)).join(separator);
  }
  function jsonStringifyReplacer(_, value) {
    if (typeof value === "bigint")
      return value.toString();
    return value;
  }
  class Cached {
    constructor(getter) {
      this._getter = getter;
      this._value = void 0;
    }
    get value() {
      const getter = this._getter;
      if (getter !== void 0) {
        this._value = getter();
        this._getter = void 0;
      }
      return this._value;
    }
  }
  function cached(getter) {
    return new Cached(getter);
  }
  function nullish(input2) {
    return input2 === null || input2 === void 0;
  }
  function cleanRegex(source) {
    const start = source.startsWith("^") ? 1 : 0;
    const end = source.endsWith("$") ? source.length - 1 : source.length;
    return source.slice(start, end);
  }
  function floatSafeRemainder(val, step) {
    const ratio = val / step;
    const roundedRatio = Math.round(ratio);
    const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
    if (Math.abs(ratio - roundedRatio) < tolerance)
      return 0;
    return ratio - roundedRatio;
  }
  const EVALUATING = /* @__PURE__ */ Symbol("evaluating");
  function defineLazy(object2, key, getter) {
    let value = void 0;
    Object.defineProperty(object2, key, {
      get() {
        if (value === EVALUATING) {
          return void 0;
        }
        if (value === void 0) {
          value = EVALUATING;
          value = getter();
        }
        return value;
      },
      set(v) {
        Object.defineProperty(object2, key, {
          value: v
          // configurable: true,
        });
      },
      configurable: true
    });
  }
  function assignProp(target, prop, value) {
    Object.defineProperty(target, prop, {
      value,
      writable: true,
      enumerable: true,
      configurable: true
    });
  }
  function rawShape(def) {
    const desc = Object.getOwnPropertyDescriptor(def, "shape");
    return desc?.get ? desc.get.raw : desc?.value;
  }
  function sourceShape(schema) {
    return rawShape(schema._zod.def) ?? schema._zod.def.shape;
  }
  function deferProp(target, key, getter) {
    Object.defineProperty(target, key, {
      get() {
        const value = getter();
        assignProp(this, key, value);
        return value;
      },
      enumerable: true,
      configurable: true
    });
  }
  function putProp(target, key, value) {
    if (key in target)
      assignProp(target, key, value);
    else
      target[key] = value;
  }
  function mirrorShape(target, source, keys, wrap) {
    const raw = sourceShape(source);
    for (const key of keys) {
      const desc = Object.getOwnPropertyDescriptor(raw, key);
      if (!desc.enumerable)
        continue;
      if (desc.get) {
        deferProp(target, key, () => {
          const value = source._zod.def.shape[key];
          return wrap ? wrap(value, key) : value;
        });
      } else
        putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
    }
  }
  function mirrorProps(target, source) {
    for (const key of Reflect.ownKeys(source)) {
      const desc = Object.getOwnPropertyDescriptor(source, key);
      if (!desc.enumerable)
        continue;
      if (desc.get)
        deferProp(target, key, () => source[key]);
      else
        putProp(target, key, desc.value);
    }
  }
  function mergeDefs(...defs) {
    const mergedDescriptors = {};
    for (const def of defs) {
      const descriptors = Object.getOwnPropertyDescriptors(def);
      Object.assign(mergedDescriptors, descriptors);
    }
    return Object.defineProperties({}, mergedDescriptors);
  }
  function esc(str) {
    return JSON.stringify(str);
  }
  function slugify(input2) {
    return input2.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
  }
  const captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {
  };
  function isObject(data) {
    return typeof data === "object" && data !== null && !Array.isArray(data);
  }
  const allowsEval = /* @__PURE__ */ cached(() => {
    if (globalConfig.jitless) {
      return false;
    }
    if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
      return false;
    }
    try {
      const F = Function;
      new F("");
      return true;
    } catch (_) {
      return false;
    }
  });
  function isPlainObject(o) {
    if (isObject(o) === false)
      return false;
    const ctor = o.constructor;
    if (ctor === void 0)
      return true;
    if (typeof ctor !== "function")
      return true;
    const prot = ctor.prototype;
    if (isObject(prot) === false)
      return false;
    if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
      return false;
    }
    return true;
  }
  function shallowClone(o) {
    if (isPlainObject(o))
      return { ...o };
    if (Array.isArray(o))
      return [...o];
    if (o instanceof Map)
      return new Map(o);
    if (o instanceof Set)
      return new Set(o);
    return o;
  }
  const propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function clone(inst, def, params) {
    const cl = new inst._zod.constr(def ?? inst._zod.def);
    if (!def || params?.parent)
      cl._zod.parent = inst;
    return cl;
  }
  function normalizeParams(_params) {
    const params = _params;
    if (!params)
      return {};
    if (typeof params === "string")
      return { error: () => params };
    if (params?.message !== void 0) {
      if (params?.error !== void 0)
        throw new Error("Cannot specify both `message` and `error` params");
      params.error = params.message;
    }
    delete params.message;
    if (typeof params.error === "string")
      return { ...params, error: () => params.error };
    return params;
  }
  function stringifyPrimitive(value) {
    if (typeof value === "bigint")
      return value.toString() + "n";
    if (typeof value === "string")
      return `"${value}"`;
    return `${value}`;
  }
  function optionalKeys(shape) {
    return Object.keys(shape).filter((k) => {
      return shape[k]._zod.optin !== void 0 && shape[k]._zod.optout === "optional";
    });
  }
  const NUMBER_FORMAT_RANGES = /* @__PURE__ */ (() => ({
    safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
    int32: [-2147483648, 2147483647],
    uint32: [0, 4294967295],
    float32: [-34028234663852886e22, 34028234663852886e22],
    float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
  }))();
  const BIGINT_FORMAT_RANGES = {
    int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
    uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
  };
  function pick(schema, mask) {
    const currDef = schema._zod.def;
    const checks = currDef.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      throw new Error(".pick() cannot be used on object schemas containing refinements");
    }
    const newShape = {};
    mirrorShape(newShape, schema, maskedKeys(schema, mask));
    return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
  }
  function maskedKeys(schema, mask) {
    const raw = sourceShape(schema);
    const keys = [];
    for (const key of Reflect.ownKeys(mask)) {
      if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) {
        throw new Error(`Unrecognized key: "${String(key)}"`);
      }
      if (mask[key])
        keys.push(key);
    }
    return keys;
  }
  function omit(schema, mask) {
    const currDef = schema._zod.def;
    const checks = currDef.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      throw new Error(".omit() cannot be used on object schemas containing refinements");
    }
    const omitted = new Set(maskedKeys(schema, mask));
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
    return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
  }
  function extend(schema, shape) {
    if (!isPlainObject(shape)) {
      throw new Error("Invalid input to extend: expected a plain object");
    }
    const checks = schema._zod.def.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      const existingShape = sourceShape(schema);
      for (const key of Reflect.ownKeys(shape)) {
        if (Object.getOwnPropertyDescriptor(existingShape, key) !== void 0) {
          throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
        }
      }
    }
    return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
  }
  function extended(schema, shape) {
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
    mirrorProps(newShape, shape);
    return newShape;
  }
  function safeExtend(schema, shape) {
    if (!isPlainObject(shape)) {
      throw new Error("Invalid input to safeExtend: expected a plain object");
    }
    return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
  }
  function merge(a, b) {
    if (!b?._zod?.def) {
      throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
    }
    if (a._zod.def.checks?.length) {
      throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
    }
    const newShape = {};
    mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
    mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
    const def = mergeDefs(a._zod.def, {
      shape: newShape,
      get catchall() {
        return b._zod.def.catchall;
      },
      checks: b._zod.def.checks ?? []
    });
    return clone(a, def);
  }
  function partial(Class, schema, mask, name = "partial") {
    const currDef = schema._zod.def;
    const checks = currDef.checks;
    const hasChecks = checks && checks.length > 0;
    if (hasChecks) {
      throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
    }
    const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({ type: "optional", innerType: value })));
    return clone(schema, mergeDefs(schema._zod.def, { shape: newShape, checks: [] }));
  }
  function required(Class, schema, mask) {
    const selected = mask ? new Set(maskedKeys(schema, mask)) : void 0;
    const newShape = {};
    mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => (
      // overwrite with non-optional
      selected && !selected.has(key) ? value : new Class({ type: "nonoptional", innerType: value })
    ));
    return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
  }
  function aborted(x, startIndex = 0) {
    if (x.aborted === true)
      return true;
    for (let i = startIndex; i < x.issues.length; i++) {
      if (x.issues[i]?.continue !== true) {
        return true;
      }
    }
    return false;
  }
  function explicitlyAborted(x, startIndex = 0) {
    if (x.aborted === true)
      return true;
    for (let i = startIndex; i < x.issues.length; i++) {
      if (x.issues[i]?.continue === false) {
        return true;
      }
    }
    return false;
  }
  function prefixIssues(path, issues) {
    return issues.map((iss) => {
      var _a2;
      (_a2 = iss).path ?? (_a2.path = []);
      iss.path.unshift(path);
      return iss;
    });
  }
  function unwrapMessage(message) {
    return typeof message === "string" ? message : message?.message;
  }
  function sizeCaps(defChecks) {
    const caps = [];
    for (const ch of defChecks ?? []) {
      const d = ch._zod.def;
      if (!/_(length|size)$|_equals$/.test(d.check))
        break;
      const max = d.maximum ?? d.length ?? d.size;
      if (max >= 0)
        caps.push([max, ch]);
    }
    return caps;
  }
  function attachSchema(issues, start, inst) {
    var _a2;
    for (let i = start; i < issues.length; i++) {
      (_a2 = issues[i]).schema ?? (_a2.schema = inst);
    }
  }
  function finalizeIssue(iss, ctx, config2) {
    var _a2;
    const traits = iss.inst?._zod?.traits;
    if (traits?.has("$ZodType")) {
      if (traits.has("$ZodCheck"))
        (_a2 = iss).schema ?? (_a2.schema = iss.inst);
      else
        iss.schema = iss.inst;
    }
    const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : void 0;
    const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config2.customError?.(iss)) ?? unwrapMessage(config2.localeError?.(iss)) ?? "Invalid input";
    const full = {};
    for (const k of Object.keys(iss)) {
      if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__")
        continue;
      full[k] = iss[k];
    }
    full.path ?? (full.path = []);
    full.message = message;
    if (ctx?.reportInput) {
      full.input = iss.input;
    }
    return full;
  }
  const highSurrogate = /[\uD800-\uDBFF]/;
  function codePointLength(str) {
    const units = str.length;
    if (!highSurrogate.test(str))
      return units;
    let count = units;
    for (let i = 0; i < units - 1; i++) {
      if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
        count--;
        i++;
      }
    }
    return count;
  }
  function getLengthableOrigin(input2) {
    if (Array.isArray(input2))
      return "array";
    if (typeof input2 === "string")
      return "string";
    return "unknown";
  }
  function parsedType(data) {
    const t = typeof data;
    switch (t) {
      case "number": {
        return Number.isNaN(data) ? "nan" : "number";
      }
      case "object": {
        if (data === null) {
          return "null";
        }
        if (Array.isArray(data)) {
          return "array";
        }
        const obj = data;
        if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) {
          return obj.constructor.name;
        }
      }
    }
    return t;
  }
  function issue(...args) {
    const [iss, input2, inst] = args;
    if (typeof iss === "string") {
      return {
        message: iss,
        code: "custom",
        input: input2,
        inst
      };
    }
    return { ...iss };
  }
  function members(proto, table) {
    for (const key in table) {
      const desc = Object.getOwnPropertyDescriptor(table, key);
      if (desc.get)
        Object.defineProperty(proto, key, { ...desc, enumerable: false });
      else
        defineBound(proto, key, desc.value);
    }
  }
  function own(inst, key, value, enumerable = true) {
    Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value });
    return value;
  }
  function hide(inst, key, value) {
    return own(inst, key, value, false);
  }
  function derived(computes, table) {
    for (const key in computes) {
      const compute = computes[key];
      Object.defineProperty(table, key, {
        configurable: true,
        enumerable: true,
        get() {
          return own(this, key, compute(this));
        },
        set(value) {
          own(this, key, value);
        }
      });
    }
    return table;
  }
  function defineBound(proto, key, fn) {
    Object.defineProperty(proto, key, {
      configurable: true,
      get() {
        return this == null ? fn : own(this, key, fn.bind(this));
      },
      set(value) {
        own(this, key, value);
      }
    });
  }
  function claim(inst, sentinel) {
    const proto = Object.getPrototypeOf(inst);
    return sentinel in proto ? void 0 : proto;
  }
  let installing;
  let broke = false;
  const breaker = {
    configurable: true,
    get() {
      broke = true;
      return void 0;
    }
  };
  function defineLazyInternal(inst, key, compute) {
    const proto = Object.getPrototypeOf(inst._zod);
    if (key in proto && installing !== inst._zod) {
      installing = void 0;
      return;
    }
    installing = inst._zod;
    Object.defineProperty(proto, key, {
      configurable: true,
      get() {
        Object.defineProperty(this, key, breaker);
        const outer = broke;
        broke = false;
        try {
          const value = compute(this);
          if (broke)
            delete this[key];
          else
            Object.defineProperty(this, key, { configurable: true, writable: true, value });
          broke = broke || outer;
          return value;
        } catch (err) {
          delete this[key];
          broke = broke || outer;
          throw err;
        }
      },
      set(value) {
        Object.defineProperty(this, key, { configurable: true, writable: true, value });
      }
    });
  }
  function installLazyProp(inst, key, make, enumerable) {
    const proto = claim(inst, key);
    if (!proto)
      return;
    Object.defineProperty(proto, key, {
      configurable: true,
      get() {
        const desc = { configurable: true, writable: true, enumerable, value: void 0 };
        Object.defineProperty(this, key, desc);
        desc.value = make(this);
        Object.defineProperty(this, key, desc);
        return desc.value;
      },
      set(value) {
        Object.defineProperty(this, key, { configurable: true, writable: true, enumerable, value });
      }
    });
  }
  const CONSTANT_CATCH = "~constantCatch";
  function constantCatch(value) {
    const fn = () => value;
    fn[CONSTANT_CATCH] = true;
    return fn;
  }
  var _a$1;
  const _zodDesc = { value: void 0, enumerable: false };
  let _E = "captureStackTrace" in Error ? Error : null;
  function newError(Definition) {
    const E = _E;
    if (E) {
      const saved = E.stackTraceLimit;
      if (typeof saved === "number") {
        try {
          E.stackTraceLimit = 0;
        } catch {
          _E = null;
          return new Definition();
        }
        try {
          return new Definition();
        } finally {
          E.stackTraceLimit = saved;
        }
      }
    }
    return new Definition();
  }
  function $constructor(name, initializer2, proto, params) {
    const zodProto = {};
    function Internals(def) {
      this.def = def;
      this.constr = _;
      this.traits = /* @__PURE__ */ new Set();
    }
    Internals.prototype = zodProto;
    const protoMembers = proto;
    const initialized = protoMembers && /* @__PURE__ */ new WeakSet();
    function init(inst, def) {
      if (!inst._zod) {
        _zodDesc.value = new Internals(def);
        try {
          Object.defineProperty(inst, "_zod", _zodDesc);
        } finally {
          _zodDesc.value = void 0;
        }
      } else if (inst._zod.traits.has(name)) {
        return;
      }
      inst._zod.traits.add(name);
      initializer2(inst, def);
      if (initialized) {
        const own2 = Object.getPrototypeOf(inst);
        const ctorProto = inst._zod.constr.prototype;
        let up = own2;
        while (up && up !== ctorProto)
          up = Object.getPrototypeOf(up);
        const target = up ?? own2;
        if (!initialized.has(target)) {
          initialized.add(target);
          members(target, protoMembers);
        }
      }
      const proto2 = _.prototype;
      for (const k in proto2) {
        if (!Object.prototype.hasOwnProperty.call(proto2, k))
          continue;
        if (!(k in inst)) {
          inst[k] = proto2[k].bind(inst);
        }
      }
    }
    const Parent = params?.Parent ?? Object;
    class Definition extends Parent {
    }
    Object.defineProperty(Definition, "name", { value: name });
    function _(def) {
      const inst = params?.Parent ? newError(Definition) : this;
      init(inst, def);
      const deferred = inst._zod.deferred;
      if (deferred) {
        for (const fn of deferred) {
          fn();
        }
        inst._zod.deferred = void 0;
      }
      const pp = globalThis.__zod_globalConfig?.postProcessor;
      if (pp)
        pp(inst);
      return inst;
    }
    Object.defineProperty(_, "init", { value: init });
    Object.defineProperty(_, Symbol.hasInstance, {
      value: (inst) => {
        if (params?.Parent && inst instanceof params.Parent)
          return true;
        return inst?._zod?.traits?.has(name);
      }
    });
    Object.defineProperty(_, "name", { value: name });
    return _;
  }
  class $ZodAsyncError extends Error {
    constructor() {
      super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
    }
  }
  class $ZodEncodeError extends Error {
    constructor(name) {
      super(`Encountered unidirectional transform during encode: ${name}`);
      this.name = "ZodEncodeError";
    }
  }
  (_a$1 = globalThis).__zod_globalConfig ?? (_a$1.__zod_globalConfig = {});
  const globalConfig = globalThis.__zod_globalConfig;
  function config(newConfig) {
    if (newConfig)
      Object.assign(globalConfig, newConfig);
    return globalConfig;
  }
  function _getMessage() {
    const internals = this._zod;
    internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
    return internals.message;
  }
  function _setMessage(value) {
    this._zod.message = value;
  }
  const _messageDesc = {
    get: _getMessage,
    set: _setMessage,
    enumerable: true,
    configurable: true
  };
  const _issuesDesc = { value: void 0, enumerable: false };
  const _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
  const initializer$1 = (inst, def) => {
    inst.name = "$ZodError";
    _issuesDesc.value = def;
    Object.defineProperty(inst, "issues", _issuesDesc);
    _issuesDesc.value = void 0;
    Object.defineProperty(inst, "message", _messageDesc);
    const proto = Object.getPrototypeOf(inst);
    if (!_installedToString.has(proto)) {
      _installedToString.add(proto);
      Object.defineProperty(proto, "toString", {
        configurable: true,
        enumerable: false,
        get() {
          const value = () => this.message;
          Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
          return value;
        },
        set(value) {
          Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
        }
      });
    }
  };
  const $ZodError = $constructor("$ZodError", initializer$1);
  function node(obj, key, make) {
    if (!Object.prototype.hasOwnProperty.call(obj, key)) {
      if (key === "__proto__") {
        Object.defineProperty(obj, key, { value: make(), writable: true, enumerable: true, configurable: true });
      } else {
        obj[key] = make();
      }
    }
    return obj[key];
  }
  function flattenError(error2, mapper = (issue2) => issue2.message) {
    const fieldErrors = {};
    const formErrors = [];
    for (const sub of error2.issues) {
      if (sub.path.length > 0) {
        node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
      } else {
        formErrors.push(mapper(sub));
      }
    }
    return { formErrors, fieldErrors };
  }
  function formatError(error2, mapper = (issue2) => issue2.message) {
    const fieldErrors = { _errors: [] };
    const processError = (error3, path = []) => {
      for (const issue2 of error3.issues) {
        if (issue2.code === "invalid_union" && issue2.errors.length) {
          issue2.errors.map((issues) => processError({ issues }, [...path, ...issue2.path]));
        } else if (issue2.code === "invalid_key") {
          processError({ issues: issue2.issues }, [...path, ...issue2.path]);
        } else if (issue2.code === "invalid_element") {
          processError({ issues: issue2.issues }, [...path, ...issue2.path]);
        } else {
          const fullpath = [...path, ...issue2.path];
          if (fullpath.length === 0) {
            fieldErrors._errors.push(mapper(issue2));
          } else {
            let curr = fieldErrors;
            let i = 0;
            while (i < fullpath.length) {
              const el = fullpath[i];
              const terminal = i === fullpath.length - 1;
              if (el === "_errors") {
                if (terminal)
                  curr._errors.push(mapper(issue2));
                i++;
                continue;
              }
              if (!Object.prototype.hasOwnProperty.call(curr, el)) {
                Object.defineProperty(curr, el, {
                  value: { _errors: [] },
                  enumerable: true,
                  writable: true,
                  configurable: true
                });
              }
              const node2 = curr[el];
              if (terminal) {
                node2._errors.push(mapper(issue2));
              }
              curr = node2;
              i++;
            }
          }
        }
      }
    };
    processError(error2);
    return fieldErrors;
  }
  function finalizeParams(callee, params) {
    return { callee: params?.callee ?? callee, Err: params?.Err };
  }
  const _parse = (_Err) => {
    const fn = (schema, value, _ctx, _params) => {
      const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
      const result = schema._zod.run({ value, issues: [] }, ctx);
      if (result instanceof Promise) {
        throw new $ZodAsyncError();
      }
      if (result.issues.length) {
        const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
        captureStackTrace(e, _params?.callee ?? fn);
        throw e;
      }
      return result.value;
    };
    return fn;
  };
  const _parseAsync = (_Err) => {
    const fn = async (schema, value, _ctx, params) => {
      const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
      let result = schema._zod.run({ value, issues: [] }, ctx);
      if (result instanceof Promise)
        result = await result;
      if (result.issues.length) {
        const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
        captureStackTrace(e, params?.callee ?? fn);
        throw e;
      }
      return result.value;
    };
    return fn;
  };
  const _safeParse = (_Err) => (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
    const result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise) {
      throw new $ZodAsyncError();
    }
    return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
  };
  function failure(Err, issues, ctx) {
    let error2;
    return {
      success: false,
      get error() {
        if (!error2) {
          error2 = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
          issues = void 0;
          ctx = void 0;
        }
        return error2;
      },
      set error(e) {
        error2 = e;
        issues = void 0;
        ctx = void 0;
      }
    };
  }
  const _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
  };
  const COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
  const COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
  const validate = ((schema, value, _ctx) => {
    const validator = schema._zod.bag.validator;
    if (validator !== void 0) {
      if (validator(value) !== COMPILE_INVALID)
        return true;
      if (validator.definite === true && _ctx === void 0)
        return false;
    }
    return validateFallback(schema, value, _ctx);
  });
  function validateFallback(schema, value, _ctx) {
    const ctx = _ctx ? { ..._ctx, async: false, abortEarly: true } : { async: false, abortEarly: true };
    const fallbackRun = schema._zod.bag.fallbackRun;
    let result;
    if (fallbackRun) {
      ctx[COMPILE_FALLBACK] = true;
      result = fallbackRun({ value, issues: [] }, ctx);
    } else {
      result = schema._zod.run({ value, issues: [] }, ctx);
    }
    if (result instanceof Promise) {
      throw new $ZodAsyncError();
    }
    return result.issues.length === 0;
  }
  const validateAsync$1 = async (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, async: true, abortEarly: true } : { async: true, abortEarly: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    return result.issues.length === 0;
  };
  const _encode = (_Err) => {
    const parse2 = _parse(_Err);
    const fn = (schema, value, _ctx, _params) => {
      const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
      return parse2(schema, value, ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _decode = (_Err) => {
    const parse2 = _parse(_Err);
    const fn = (schema, value, _ctx, _params) => {
      return parse2(schema, value, _ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _encodeAsync = (_Err) => {
    const parseAsync2 = _parseAsync(_Err);
    const fn = async (schema, value, _ctx, _params) => {
      const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
      return await parseAsync2(schema, value, ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _decodeAsync = (_Err) => {
    const parseAsync2 = _parseAsync(_Err);
    const fn = async (schema, value, _ctx, _params) => {
      return await parseAsync2(schema, value, _ctx, finalizeParams(fn, _params));
    };
    return fn;
  };
  const _safeEncode = (_Err) => (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return _safeParse(_Err)(schema, value, ctx);
  };
  const _safeDecode = (_Err) => (schema, value, _ctx) => {
    return _safeParse(_Err)(schema, value, _ctx);
  };
  const _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return _safeParseAsync(_Err)(schema, value, ctx);
  };
  const _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
    return _safeParseAsync(_Err)(schema, value, _ctx);
  };
  const cuid = /^[cC][0-9a-z]{6,}$/;
  const cuid2 = /^[0-9a-z]+$/;
  const ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
  const xid = /^[0-9a-vA-V]{20}$/;
  const ksuid = /^[A-Za-z0-9]{27}$/;
  const nanoid = /^[a-zA-Z0-9_-]{21}$/;
  function nanoidOfLength(length) {
    return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
  }
  const duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
  const guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
  const uuid = (version2) => {
    if (!version2)
      return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
    return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version2}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
  };
  const email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
  const _emoji$1 = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
  function emoji() {
    return new RegExp(_emoji$1, "u");
  }
  const ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
  const ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
  const cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
  const cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
  const base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
  const base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
  const httpProtocol = /^https?$/;
  const e164 = /^\+[1-9]\d{6,14}$/;
  const dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
  function anchor(source) {
    return new RegExp(`^${source}$`);
  }
  const date = /* @__PURE__ */ anchor(dateSource);
  function timeSource(args) {
    const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
    const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
    return regex;
  }
  function time(args) {
    return new RegExp(`^${timeSource(args)}$`);
  }
  function datetime(args) {
    const opts = ["Z"];
    if (args.offset)
      opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
    const qualified = `${timeSource({ precision: args.precision, seconds: true })}(?:${opts.join("|")})`;
    const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
    return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
  }
  const anyString = /^[\s\S]{0,}$/;
  const integer = /^-?\d+$/;
  const number$2 = /^-?\d+(?:\.\d+)?$/;
  const boolean$1 = /^(?:true|false)$/i;
  const _null$2 = /^null$/i;
  const _undefined$2 = /^undefined$/i;
  const lowercase = /^[^A-Z]*$/;
  const uppercase = /^[^a-z]*$/;
  const $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
    var _a2;
    inst._zod ?? (inst._zod = {});
    inst._zod.def = def;
    (_a2 = inst._zod).onattach ?? (_a2.onattach = []);
  });
  const _whenHasLength = (payload) => {
    const val = payload.value;
    return !nullish(val) && val.length !== void 0;
  };
  const numericOriginMap = {
    number: "number",
    bigint: "bigint",
    object: "date"
  };
  const $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
    $ZodCheck.init(inst, def);
    const origin = numericOriginMap[typeof def.value];
    inst._zod.check = (payload) => {
      if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
        return;
      }
      payload.issues.push({
        origin: numericOriginMap[typeof payload.value] ?? origin,
        code: "too_big",
        maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
        input: payload.value,
        inclusive: def.inclusive,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
    $ZodCheck.init(inst, def);
    const origin = numericOriginMap[typeof def.value];
    inst._zod.check = (payload) => {
      if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
        return;
      }
      payload.issues.push({
        origin: numericOriginMap[typeof payload.value] ?? origin,
        code: "too_small",
        minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
        input: payload.value,
        inclusive: def.inclusive,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
    $ZodCheck.init(inst, def);
    inst._zod.check = (payload) => {
      if (typeof payload.value !== typeof def.value)
        throw new Error("Cannot mix number and bigint in multiple_of check.");
      const isMultiple = typeof payload.value === "bigint" ? (
        // `value % 0n` throws, and nothing is a multiple of zero — the number branch already fails this way via NaN
        def.value !== BigInt(0) && payload.value % def.value === BigInt(0)
      ) : floatSafeRemainder(payload.value, def.value) === 0;
      if (isMultiple)
        return;
      payload.issues.push({
        origin: typeof payload.value,
        code: "not_multiple_of",
        divisor: def.value,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
    $ZodCheck.init(inst, def);
    def.format = def.format || "float64";
    const isInt = def.format?.includes("int");
    const origin = isInt ? "int" : "number";
    const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
    inst._zod.check = (payload) => {
      const input2 = payload.value;
      if (isInt) {
        if (!Number.isInteger(input2)) {
          payload.issues.push({
            expected: origin,
            format: def.format,
            code: "invalid_type",
            continue: false,
            input: input2,
            inst
          });
          return;
        }
        if (!Number.isSafeInteger(input2)) {
          if (input2 > 0) {
            payload.issues.push({
              input: input2,
              code: "too_big",
              maximum: Number.MAX_SAFE_INTEGER,
              note: "Integers must be within the safe integer range.",
              inst,
              origin,
              inclusive: true,
              continue: !def.abort
            });
          } else {
            payload.issues.push({
              input: input2,
              code: "too_small",
              minimum: Number.MIN_SAFE_INTEGER,
              note: "Integers must be within the safe integer range.",
              inst,
              origin,
              inclusive: true,
              continue: !def.abort
            });
          }
          return;
        }
      }
      if (input2 < minimum) {
        payload.issues.push({
          origin: "number",
          input: input2,
          code: "too_small",
          minimum,
          inclusive: true,
          inst,
          continue: !def.abort
        });
      }
      if (input2 > maximum) {
        payload.issues.push({
          origin: "number",
          input: input2,
          code: "too_big",
          maximum,
          inclusive: true,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  const $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
    var _a2;
    $ZodCheck.init(inst, def);
    (_a2 = inst._zod.def).when ?? (_a2.when = _whenHasLength);
    inst._zod.check = (payload) => {
      const input2 = payload.value;
      const units = input2.length;
      const length = typeof input2 === "string" && units > def.maximum ? codePointLength(input2) : units;
      if (length <= def.maximum)
        return;
      const origin = getLengthableOrigin(input2);
      payload.issues.push({
        origin,
        code: "too_big",
        maximum: def.maximum,
        inclusive: true,
        input: input2,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
    var _a2;
    $ZodCheck.init(inst, def);
    (_a2 = inst._zod.def).when ?? (_a2.when = _whenHasLength);
    inst._zod.check = (payload) => {
      const input2 = payload.value;
      const units = input2.length;
      const length = typeof input2 === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input2) : units;
      if (length >= def.minimum)
        return;
      const origin = getLengthableOrigin(input2);
      payload.issues.push({
        origin,
        code: "too_small",
        minimum: def.minimum,
        inclusive: true,
        input: input2,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
    var _a2;
    $ZodCheck.init(inst, def);
    (_a2 = inst._zod.def).when ?? (_a2.when = _whenHasLength);
    inst._zod.check = (payload) => {
      const input2 = payload.value;
      const units = input2.length;
      const length = typeof input2 === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input2) : units;
      if (length === def.length)
        return;
      const origin = getLengthableOrigin(input2);
      const tooBig = length > def.length;
      payload.issues.push({
        origin,
        ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
        inclusive: true,
        exact: true,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
    var _a2, _b;
    $ZodCheck.init(inst, def);
    if (def.pattern)
      (_a2 = inst._zod).check ?? (_a2.check = (payload) => {
        def.pattern.lastIndex = 0;
        if (def.pattern.test(payload.value))
          return;
        payload.issues.push({
          origin: "string",
          code: "invalid_format",
          format: def.format,
          input: payload.value,
          ...def.pattern ? { pattern: def.pattern.toString() } : {},
          inst,
          continue: !def.abort
        });
      });
    else
      (_b = inst._zod).check ?? (_b.check = () => {
      });
  });
  const $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
    $ZodCheckStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "regex",
        input: payload.value,
        pattern: def.pattern.toString(),
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
    def.pattern ?? (def.pattern = lowercase);
    $ZodCheckStringFormat.init(inst, def);
  });
  const $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
    def.pattern ?? (def.pattern = uppercase);
    $ZodCheckStringFormat.init(inst, def);
  });
  const $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
    $ZodCheck.init(inst, def);
    const escapedRegex = escapeRegex(def.includes);
    const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
    def.pattern = pattern;
    inst._zod.check = (payload) => {
      if (payload.value.includes(def.includes, def.position))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "includes",
        includes: def.includes,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
    $ZodCheck.init(inst, def);
    const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
    def.pattern ?? (def.pattern = pattern);
    inst._zod.check = (payload) => {
      if (payload.value.startsWith(def.prefix))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "starts_with",
        prefix: def.prefix,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
    $ZodCheck.init(inst, def);
    const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
    def.pattern ?? (def.pattern = pattern);
    inst._zod.check = (payload) => {
      if (payload.value.endsWith(def.suffix))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: "ends_with",
        suffix: def.suffix,
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
    $ZodCheck.init(inst, def);
    inst._zod.check = (payload) => {
      payload.value = def.tx(payload.value);
    };
  });
  class Doc {
    constructor(args = [], closed = {}) {
      this.content = [];
      this.indent = 0;
      this.args = args;
      this.closed = closed;
    }
    // the compiler catches a child's throw and keeps writing into this doc, so the indent has to unwind with it
    indented(fn) {
      this.indent += 1;
      try {
        fn(this);
      } finally {
        this.indent -= 1;
      }
    }
    write(arg) {
      if (typeof arg === "function") {
        arg(this, { execution: "sync" });
        arg(this, { execution: "async" });
        return;
      }
      const content = arg;
      const lines = content.split("\n").filter((x) => x);
      const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
      const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
      for (const line of dedented) {
        this.content.push(line);
      }
    }
    compile() {
      const F = Function;
      const content = this?.content ?? [``];
      const factory = new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${content.join("\n")}
};`);
      return factory(...Object.values(this.closed));
    }
  }
  const version = {
    major: 4,
    minor: 6,
    patch: 6
  };
  const $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
    var _a2;
    inst ?? (inst = {});
    inst._zod.def = def;
    inst._zod.bag = inst._zod.bag || {};
    inst._zod.version = version;
    const defChecks = inst._zod.def.checks;
    const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
    for (const ch of checks) {
      for (const fn of ch._zod.onattach) {
        fn(inst);
      }
    }
    if (checks.length === 0) {
      (_a2 = inst._zod).deferred ?? (_a2.deferred = []);
      inst._zod.deferred?.push(() => {
        inst._zod.run = inst._zod.parse;
      });
    } else {
      const runChecks = (payload, checks2, ctx) => {
        if (payload.memo)
          return payload;
        let isAborted = aborted(payload);
        let asyncResult;
        for (const ch of checks2) {
          if (ch._zod.def.when) {
            if (explicitlyAborted(payload))
              continue;
            const shouldRun = ch._zod.def.when(payload);
            if (!shouldRun)
              continue;
          } else if (isAborted) {
            continue;
          }
          const currLen = payload.issues.length;
          const _ = ch._zod.check(payload);
          if (_ instanceof Promise && ctx?.async === false) {
            throw new $ZodAsyncError();
          }
          if (asyncResult || _ instanceof Promise) {
            asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
              await _;
              const nextLen = payload.issues.length;
              if (nextLen === currLen)
                return;
              attachSchema(payload.issues, currLen, inst);
              if (!isAborted)
                isAborted = aborted(payload, currLen);
            });
          } else {
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              continue;
            attachSchema(payload.issues, currLen, inst);
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          }
        }
        if (asyncResult) {
          return asyncResult.then(() => {
            return payload;
          });
        }
        return payload;
      };
      const handleCanaryResult = (canary, payload, ctx) => {
        if (aborted(canary)) {
          canary.aborted = true;
          return canary;
        }
        const checkResult = runChecks(payload, checks, ctx);
        if (checkResult instanceof Promise) {
          if (ctx.async === false)
            throw new $ZodAsyncError();
          return checkResult.then((checkResult2) => inst._zod.parse(checkResult2, ctx));
        }
        return inst._zod.parse(checkResult, ctx);
      };
      inst._zod.run = (payload, ctx) => {
        if (ctx.skipChecks) {
          return inst._zod.parse(payload, ctx);
        }
        if (ctx.direction === "backward") {
          const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
          if (canary instanceof Promise) {
            return canary.then((canary2) => {
              return handleCanaryResult(canary2, payload, ctx);
            });
          }
          return handleCanaryResult(canary, payload, ctx);
        }
        const result = inst._zod.parse(payload, ctx);
        if (result instanceof Promise) {
          if (ctx.async === false)
            throw new $ZodAsyncError();
          return result.then((result2) => runChecks(result2, checks, ctx));
        }
        return runChecks(result, checks, ctx);
      };
    }
  }, {
    // Wrappers extend this by installing a richer factory over it; reading it eagerly would defeat the laziness.
    get "~standard"() {
      return hide(this, "~standard", standardProps(this));
    },
    set "~standard"(value) {
      own(this, "~standard", value);
    }
  });
  const toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
  async function validateAsync(inst, value) {
    const ctx = { async: true };
    return toStandardResult(await inst._zod.run({ value, issues: [] }, ctx), ctx);
  }
  function standardProps(inst) {
    return {
      validate: (value) => {
        const ctx = { async: false };
        try {
          const r = inst._zod.run({ value, issues: [] }, ctx);
          if (!(r instanceof Promise))
            return toStandardResult(r, ctx);
        } catch (_) {
        }
        return validateAsync(inst, value);
      },
      vendor: "zod",
      version: 1
    };
  }
  const $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = def.pattern ?? anyString;
    inst._zod.parse = (payload, _) => {
      if (def.coerce)
        try {
          payload.value = String(payload.value);
        } catch (_2) {
        }
      if (typeof payload.value === "string")
        return payload;
      payload.issues.push({
        expected: "string",
        code: "invalid_type",
        input: payload.value,
        inst
      });
      return payload;
    };
  });
  const $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
    $ZodCheckStringFormat.init(inst, def);
    $ZodString.init(inst, def);
  });
  const $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
    def.pattern ?? (def.pattern = guid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
    if (def.version) {
      const versionMap = {
        v1: 1,
        v2: 2,
        v3: 3,
        v4: 4,
        v5: 5,
        v6: 6,
        v7: 7,
        v8: 8
      };
      const v = versionMap[def.version];
      if (v === void 0)
        throw new Error(`Invalid UUID version: "${def.version}"`);
      def.pattern ?? (def.pattern = uuid(v));
    } else
      def.pattern ?? (def.pattern = uuid());
    $ZodStringFormat.init(inst, def);
  });
  const $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
    def.pattern ?? (def.pattern = email);
    $ZodStringFormat.init(inst, def);
  });
  const URL_BAD_FORMAT = 1;
  const URL_UNPARSEABLE = 2;
  function canParseURL(input2) {
    try {
      if (typeof URL !== "undefined" && typeof URL.canParse === "function")
        return URL.canParse(input2);
      new URL(input2);
      return true;
    } catch {
      return false;
    }
  }
  function validateURL(trimmed, def) {
    if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) {
      return canParseURL(trimmed) || URL_UNPARSEABLE;
    }
    return parseURLObject(trimmed, def);
  }
  function parseURLObject(trimmed, def) {
    if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) {
      return URL_BAD_FORMAT;
    }
    try {
      if (typeof URL !== "undefined") {
        const URLStatic = URL;
        if (typeof URLStatic.parse === "function")
          return URLStatic.parse(trimmed) ?? URL_UNPARSEABLE;
      }
      return new URL(trimmed);
    } catch {
      return URL_UNPARSEABLE;
    }
  }
  const asciiTabOrNewline = /[\t\n\r]/g;
  function stripTabAndNewline(value) {
    return value.replace(asciiTabOrNewline, "");
  }
  function urlHostnameOk(url, hostname) {
    hostname.lastIndex = 0;
    return hostname.test(url.hostname);
  }
  function urlProtocolOk(url, protocol) {
    protocol.lastIndex = 0;
    return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
  }
  const $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      try {
        const trimmed = payload.value.trim();
        const url = validateURL(trimmed, def);
        if (url === URL_BAD_FORMAT) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid URL format",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
        if (url === URL_UNPARSEABLE) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            input: payload.value,
            inst,
            continue: !def.abort
          });
          return;
        }
        if (url === true) {
          payload.value = stripTabAndNewline(trimmed);
          return;
        }
        if (def.hostname && !urlHostnameOk(url, def.hostname)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid hostname",
            pattern: def.hostname.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
        if (def.protocol && !urlProtocolOk(url, def.protocol)) {
          payload.issues.push({
            code: "invalid_format",
            format: "url",
            note: "Invalid protocol",
            pattern: def.protocol.source,
            input: payload.value,
            inst,
            continue: !def.abort
          });
        }
        payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
        return;
      } catch (_) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  const $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
    def.pattern ?? (def.pattern = emoji());
    $ZodStringFormat.init(inst, def);
  });
  const $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
    if (def.length !== void 0 && (!Number.isInteger(def.length) || def.length < 1))
      throw new Error(`Invalid nanoid length: ${def.length}`);
    def.pattern ?? (def.pattern = def.length === void 0 ? nanoid : nanoidOfLength(def.length));
    $ZodStringFormat.init(inst, def);
  });
  const $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
    def.pattern ?? (def.pattern = cuid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
    def.pattern ?? (def.pattern = cuid2);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
    def.pattern ?? (def.pattern = ulid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
    def.pattern ?? (def.pattern = xid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
    def.pattern ?? (def.pattern = ksuid);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
    def.pattern ?? (def.pattern = datetime(def));
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
    def.pattern ?? (def.pattern = date);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
    def.pattern ?? (def.pattern = time(def));
    $ZodStringFormat.init(inst, def);
  });
  const $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
    def.pattern ?? (def.pattern = duration);
    $ZodStringFormat.init(inst, def);
  });
  const $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
    def.pattern ?? (def.pattern = ipv4);
    $ZodStringFormat.init(inst, def);
  });
  const ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
  function isValidIPv6(value) {
    if (!ipv6Alphabet.test(value))
      return false;
    return canParseURL(`http://[${value}]`);
  }
  const $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
    def.pattern ?? (def.pattern = ipv6);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (!isValidIPv6(payload.value)) {
        payload.issues.push({
          code: "invalid_format",
          format: "ipv6",
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  const $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
    def.pattern ?? (def.pattern = cidrv4);
    $ZodStringFormat.init(inst, def);
  });
  function isValidCIDRv6(value) {
    const parts = value.split("/");
    if (parts.length !== 2)
      return false;
    const [address, prefix] = parts;
    if (!prefix)
      return false;
    const prefixNum = Number(prefix);
    if (`${prefixNum}` !== prefix)
      return false;
    if (prefixNum < 0 || prefixNum > 128)
      return false;
    return isValidIPv6(address);
  }
  const $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
    def.pattern ?? (def.pattern = cidrv6);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (!isValidCIDRv6(payload.value)) {
        payload.issues.push({
          code: "invalid_format",
          format: "cidrv6",
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
    };
  });
  function isValidBase64(data) {
    if (data === "")
      return true;
    if (/\s/.test(data))
      return false;
    if (data.length % 4 !== 0)
      return false;
    try {
      atob(data);
      return true;
    } catch {
      return false;
    }
  }
  const base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
  const $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
    def.pattern ?? (def.pattern = base64Charset);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (isValidBase64(payload.value))
        return;
      payload.issues.push({
        code: "invalid_format",
        format: "base64",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const base64urlCharset = /^[A-Za-z0-9_-]*$/;
  function isValidBase64URL(data) {
    if (!base64urlCharset.test(data))
      return false;
    const base642 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
    const padded = base642.padEnd(Math.ceil(base642.length / 4) * 4, "=");
    return isValidBase64(padded);
  }
  const $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
    def.pattern ?? (def.pattern = base64urlCharset);
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (isValidBase64URL(payload.value))
        return;
      payload.issues.push({
        code: "invalid_format",
        format: "base64url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
    def.pattern ?? (def.pattern = e164);
    $ZodStringFormat.init(inst, def);
  });
  function isValidJWT(token, algorithm = null) {
    try {
      const tokensParts = token.split(".");
      if (tokensParts.length !== 3)
        return false;
      const [header] = tokensParts;
      if (!header)
        return false;
      const parsedHeader = JSON.parse(atob(header));
      if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
        return false;
      if (!parsedHeader.alg)
        return false;
      if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
        return false;
      return true;
    } catch {
      return false;
    }
  }
  const $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
    $ZodStringFormat.init(inst, def);
    inst._zod.check = (payload) => {
      if (isValidJWT(payload.value, def.alg))
        return;
      payload.issues.push({
        code: "invalid_format",
        format: "jwt",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    };
  });
  const $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = number$2;
    inst._zod.parse = (payload, _ctx) => {
      if (def.coerce)
        try {
          payload.value = Number(payload.value);
        } catch (_) {
        }
      const input2 = payload.value;
      if (typeof input2 === "number" && !Number.isNaN(input2) && Number.isFinite(input2)) {
        return payload;
      }
      const received = typeof input2 === "number" ? Number.isNaN(input2) ? "NaN" : !Number.isFinite(input2) ? String(input2) : void 0 : void 0;
      payload.issues.push({
        expected: "number",
        code: "invalid_type",
        input: input2,
        inst,
        ...received ? { received } : {}
      });
      return payload;
    };
  });
  const $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
    $ZodCheckNumberFormat.init(inst, def);
    $ZodNumber.init(inst, def);
  });
  const $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = boolean$1;
    inst._zod.parse = (payload, _ctx) => {
      if (def.coerce)
        try {
          payload.value = Boolean(payload.value);
        } catch (_) {
        }
      const input2 = payload.value;
      if (typeof input2 === "boolean")
        return payload;
      payload.issues.push({
        expected: "boolean",
        code: "invalid_type",
        input: input2,
        inst
      });
      return payload;
    };
  });
  const $ZodUndefined = /* @__PURE__ */ $constructor("$ZodUndefined", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = _undefined$2;
    inst._zod.values = /* @__PURE__ */ new Set([void 0]);
    inst._zod.parse = (payload, _ctx) => {
      const input2 = payload.value;
      if (typeof input2 === "undefined")
        return payload;
      payload.issues.push({
        expected: "undefined",
        code: "invalid_type",
        input: input2,
        inst
      });
      return payload;
    };
  });
  const $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.pattern = _null$2;
    inst._zod.values = /* @__PURE__ */ new Set([null]);
    inst._zod.parse = (payload, _ctx) => {
      const input2 = payload.value;
      if (input2 === null)
        return payload;
      payload.issues.push({
        expected: "null",
        code: "invalid_type",
        input: input2,
        inst
      });
      return payload;
    };
  });
  const $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.parse = (payload) => payload;
  });
  const $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.parse = (payload, _ctx) => {
      payload.issues.push({
        expected: "never",
        code: "invalid_type",
        input: payload.value,
        inst
      });
      return payload;
    };
  });
  function capSize(inst, size) {
    const caps = sizeCaps(inst._zod.def.checks);
    if (!caps.length)
      return;
    const cap = Math.min(...caps.map((c) => c[0]));
    const parse2 = inst._zod.parse;
    inst._zod.parse = (payload, ctx) => {
      const n = size(payload.value);
      if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
        for (const [max, ch] of sizeCaps(inst._zod.def.checks)) {
          if (n > max && ch._zod.def.when(payload)) {
            const start = payload.issues.length;
            ch._zod.check(payload);
            payload.issues[start].continue = false;
            attachSchema(payload.issues, start, inst);
            return payload;
          }
        }
      }
      return parse2(payload, ctx);
    };
  }
  const arraySize = (input2) => Array.isArray(input2) ? input2.length : -1;
  function handleArrayResult(result, final, index) {
    if (result.issues.length) {
      final.issues.push(...prefixIssues(index, result.issues));
    }
    final.value[index] = result.value;
  }
  const $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
    $ZodType.init(inst, def);
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      const input2 = payload.value;
      if (!Array.isArray(input2)) {
        payload.issues.push({
          expected: "array",
          code: "invalid_type",
          input: input2,
          inst
        });
        return payload;
      }
      payload.value = memo2 ? memo2.alloc(inst, payload, Array(input2.length), ctx) : Array(input2.length);
      const proms = [];
      const abortEarly = ctx?.abortEarly;
      for (let i = 0; i < input2.length; i++) {
        const item = input2[i];
        const result = def.element._zod.run({
          value: item,
          issues: []
        }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result2) => handleArrayResult(result2, payload, i)));
        } else {
          handleArrayResult(result, payload, i);
          if (abortEarly && result.issues.length !== 0 && aborted(result))
            break;
        }
      }
      if (proms.length) {
        return Promise.all(proms).then(() => payload);
      }
      return payload;
    };
    capSize(inst, arraySize);
  });
  function handlePropertyResult(result, final, key, input2, optin, optout) {
    const isPresent = key in input2;
    const isOptionalOut = optout === "optional";
    if (!isPresent && isOptionalOut && optin === "optional") {
      return;
    }
    if (result.issues.length) {
      if (optin !== void 0 && isOptionalOut && !isPresent) {
        return;
      }
      final.issues.push(...prefixIssues(key, result.issues));
    }
    if (!isPresent && optin === void 0) {
      if (!result.issues.length) {
        final.issues.push({
          code: "invalid_type",
          expected: "nonoptional",
          input: void 0,
          path: [key]
        });
      }
      return;
    }
    if (result.value === void 0) {
      if (isPresent || optin === "defaulted" && !isOptionalOut) {
        final.value[key] = void 0;
      }
    } else {
      final.value[key] = result.value;
    }
  }
  const NO_SYMBOL_KEYS = [];
  function normalizeDef(def) {
    const keys = Object.keys(def.shape);
    const ownSymbols = Object.getOwnPropertySymbols(def.shape);
    const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
    const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
    for (const k of allKeys) {
      if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
        throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
      }
    }
    const okeys = optionalKeys(def.shape);
    return {
      ...def,
      allKeys,
      symbolKeys,
      // string-only: handleCatchall matches it against `for...in`, which never yields a symbol
      keySet: new Set(keys),
      numKeys: keys.length,
      optionalKeys: new Set(okeys)
    };
  }
  function handleCatchall(proms, input2, payload, ctx, def, inst, abortEarly) {
    const unrecognized = [];
    const keySet = def.keySet;
    const _catchall = def.catchall._zod;
    const t = _catchall.def.type;
    const optin = _catchall.optin;
    const optout = _catchall.optout;
    let seen = 0;
    for (const key in input2) {
      if (abortEarly && payload.issues.length !== seen) {
        if (aborted(payload, seen))
          break;
        seen = payload.issues.length;
      }
      if (keySet.has(key))
        continue;
      if (key === "__proto__") {
        if (t === "never")
          unrecognized.push(key);
        continue;
      }
      if (t === "never") {
        unrecognized.push(key);
        continue;
      }
      const r = _catchall.run({ value: input2[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input2, optin, optout)));
      } else {
        handlePropertyResult(r, payload, key, input2, optin, optout);
      }
    }
    if (unrecognized.length) {
      payload.issues.push({
        code: "unrecognized_keys",
        keys: unrecognized,
        input: input2,
        inst,
        // Describes the shape of the input, not the validity of the parsed value, so it never aborts. The parse still fails; the schema's own checks just get to run first, and an enclosing intersection can reconcile the key against a sibling operand.
        continue: true
      });
    }
    if (!proms.length)
      return payload;
    return Promise.all(proms).then(() => {
      return payload;
    });
  }
  const $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
    $ZodType.init(inst, def);
    const desc = Object.getOwnPropertyDescriptor(def, "shape");
    const sh = desc?.get ? desc.get.raw : def.shape ?? {};
    if (sh) {
      const get = () => {
        const newSh = { ...sh };
        Object.defineProperty(def, "shape", { value: newSh });
        get.raw = newSh;
        return newSh;
      };
      get.raw = sh;
      Object.defineProperty(def, "shape", { get });
    }
    const _normalized = cached(() => normalizeDef(def));
    defineLazyInternal(inst, "propValues", (zod) => {
      const shape = zod.def.shape;
      const propValues = {};
      for (const key in shape) {
        const field = shape[key]._zod;
        if (field.values) {
          if (!Object.prototype.hasOwnProperty.call(propValues, key)) {
            assignProp(propValues, key, /* @__PURE__ */ new Set());
          }
          for (const v of field.values)
            propValues[key].add(v);
          if (field.optin !== void 0)
            propValues[key].add(void 0);
        }
      }
      return propValues;
    });
    const isObject$1 = isObject;
    const catchall = def.catchall;
    let value;
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      value ?? (value = _normalized.value);
      const input2 = payload.value;
      if (!isObject$1(input2)) {
        payload.issues.push({
          expected: "object",
          code: "invalid_type",
          input: input2,
          inst
        });
        return payload;
      }
      payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
      const proms = [];
      const shape = value.shape;
      const abortEarly = ctx?.abortEarly;
      let seen = payload.issues.length;
      for (const key of value.allKeys) {
        if (abortEarly && payload.issues.length !== seen) {
          if (aborted(payload, seen))
            break;
          seen = payload.issues.length;
        }
        if (key === "__proto__")
          continue;
        const el = shape[key];
        const optin = el._zod.optin;
        const optout = el._zod.optout;
        const r = el._zod.run({ value: input2[key], issues: [] }, ctx);
        if (r instanceof Promise) {
          proms.push(r.then((r2) => handlePropertyResult(r2, payload, key, input2, optin, optout)));
        } else {
          handlePropertyResult(r, payload, key, input2, optin, optout);
        }
      }
      if (!catchall) {
        return proms.length ? Promise.all(proms).then(() => payload) : payload;
      }
      return handleCatchall(proms, input2, payload, ctx, _normalized.value, inst, abortEarly === true);
    };
  });
  const $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
    $ZodObject.init(inst, def);
    const superParse = inst._zod.parse;
    const _normalized = cached(() => normalizeDef(def));
    const memo2 = globalConfig.memoizer;
    const generateFastpass = (shape) => {
      const normalized = _normalized.value;
      const syms = normalized.symbolKeys;
      const doc = new Doc(["payload", "ctx"], { shape, inst, memo: memo2, syms });
      const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
      const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
      doc.write(`const input = payload.value;`);
      const ids = /* @__PURE__ */ Object.create(null);
      let counter = 0;
      for (const key of normalized.allKeys) {
        ids[key] = `key_${counter++}`;
      }
      doc.write(memo2 ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
      for (const key of normalized.allKeys) {
        if (key === "__proto__")
          continue;
        const id = ids[key];
        const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
        const isPresent = `${k} in input`;
        const schema = shape[key];
        const optin = schema?._zod?.optin;
        const isOptionalIn = optin !== void 0;
        const isOptionalOut = schema?._zod?.optout === "optional";
        doc.write(`const ${id} = ${parseStr(k)};`);
        if (isOptionalIn && isOptionalOut) {
          const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
          doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
        } else if (!isOptionalIn) {
          doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
        } else {
          doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
          if (optin === "defaulted") {
            doc.write(`newResult[${k}] = ${id}.value;`);
          } else {
            doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
          }
        }
      }
      doc.write(`payload.value = newResult;`);
      doc.write(`return payload;`);
      return doc.compile();
    };
    let fastpass;
    const isObject$1 = isObject;
    const jit = !globalConfig.jitless;
    const allowsEval$1 = allowsEval;
    const fastEnabled = jit && allowsEval$1.value;
    const catchall = def.catchall;
    let value;
    inst._zod.parse = (payload, ctx) => {
      value ?? (value = _normalized.value);
      const input2 = payload.value;
      if (!isObject$1(input2)) {
        payload.issues.push({
          expected: "object",
          code: "invalid_type",
          input: input2,
          inst
        });
        return payload;
      }
      if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
        if (!fastpass)
          fastpass = generateFastpass(def.shape);
        payload = fastpass(payload, ctx);
        if (!catchall)
          return payload;
        return handleCatchall([], input2, payload, ctx, value, inst, ctx?.abortEarly === true);
      }
      return superParse(payload, ctx);
    };
  });
  function handleUnionResults(results, final, inst, ctx) {
    for (const result of results) {
      if (result.issues.length === 0) {
        final.value = result.value;
        return final;
      }
    }
    const nonaborted = results.filter((r) => !aborted(r));
    if (nonaborted.length === 1) {
      final.value = nonaborted[0].value;
      return nonaborted[0];
    }
    final.issues.push({
      code: "invalid_union",
      input: final.value,
      inst,
      errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
    });
    return final;
  }
  const $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== void 0) ? "optional" : void 0);
    defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : void 0);
    defineLazyInternal(inst, "values", (zod) => {
      if (zod.def.options.every((o) => o._zod.values)) {
        return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
      }
      return void 0;
    });
    defineLazyInternal(inst, "pattern", (zod) => {
      if (zod.def.options.every((o) => o._zod.pattern)) {
        const patterns = zod.def.options.map((o) => o._zod.pattern);
        return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
      }
      return void 0;
    });
    const first = def.options.length === 1 ? def.options[0]._zod.run : null;
    inst._zod.parse = (payload, ctx) => {
      if (first) {
        return first(payload, ctx);
      }
      let async = false;
      const results = [];
      for (const option of def.options) {
        const result = option._zod.run({
          value: payload.value,
          issues: []
        }, ctx);
        if (result instanceof Promise) {
          results.push(result);
          async = true;
        } else {
          if (result.issues.length === 0)
            return result;
          results.push(result);
        }
      }
      if (!async)
        return handleUnionResults(results, payload, inst, ctx);
      return Promise.all(results).then((results2) => {
        return handleUnionResults(results2, payload, inst, ctx);
      });
    };
  });
  function discriminatorMap(def) {
    const map = /* @__PURE__ */ new Map();
    for (const option of def.options) {
      const values = option._zod.propValues?.[def.discriminator];
      if (!values || values.size === 0)
        throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
      for (const value of values) {
        if (map.has(value)) {
          if (value !== void 0)
            throw new Error(`Duplicate discriminator value "${String(value)}"`);
          map.set(value, null);
        } else {
          map.set(value, option);
        }
      }
    }
    return map;
  }
  const $ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
    def.inclusive = false;
    $ZodUnion.init(inst, def);
    const _super = inst._zod.parse;
    defineLazyInternal(inst, "propValues", (zod) => {
      const propValues = {};
      let undefinedCount = 0;
      for (const option of zod.def.options) {
        const pv = option._zod.propValues;
        if (!pv || Object.keys(pv).length === 0)
          throw new Error(`Invalid discriminated union option at index "${zod.def.options.indexOf(option)}"`);
        if (pv[zod.def.discriminator]?.has(void 0))
          undefinedCount++;
        for (const [k, v] of Object.entries(pv)) {
          if (!Object.prototype.hasOwnProperty.call(propValues, k)) {
            assignProp(propValues, k, /* @__PURE__ */ new Set());
          }
          for (const val of v) {
            propValues[k].add(val);
          }
        }
      }
      if (!zod.def.unionFallback && undefinedCount > 1)
        propValues[zod.def.discriminator]?.delete(void 0);
      return propValues;
    });
    def.options.forEach((option, i) => {
      const propShape = rawShape(option._zod.def);
      if (propShape && !Object.prototype.hasOwnProperty.call(propShape, def.discriminator)) {
        throw new Error(`Invalid discriminated union option at index "${i}"`);
      }
    });
    const disc = cached(() => discriminatorMap(def));
    inst._zod.parse = (payload, ctx) => {
      const input2 = payload.value;
      if (!isObject(input2)) {
        payload.issues.push({
          code: "invalid_type",
          expected: "object",
          input: input2,
          inst
        });
        return payload;
      }
      const value = input2?.[def.discriminator];
      const opt = disc.value.get(value);
      if (opt && (value !== void 0 || ctx.direction !== "backward")) {
        return opt._zod.run(payload, ctx);
      }
      if (def.unionFallback || ctx.direction === "backward") {
        return _super(payload, ctx);
      }
      payload.issues.push({
        code: "invalid_union",
        errors: [],
        note: "No matching discriminator",
        discriminator: def.discriminator,
        options: Array.from(disc.value.keys()).filter((value2) => disc.value.get(value2) !== null),
        input: input2,
        path: [def.discriminator],
        inst
      });
      return payload;
    };
  });
  const $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.parse = (payload, ctx) => {
      const input2 = payload.value;
      const left = def.left._zod.run({ value: input2, issues: [] }, ctx);
      const right = def.right._zod.run({ value: input2, issues: [] }, ctx);
      const async = left instanceof Promise || right instanceof Promise;
      if (async) {
        return Promise.all([left, right]).then(([left2, right2]) => {
          return handleIntersectionResults(payload, left2, right2);
        });
      }
      return handleIntersectionResults(payload, left, right);
    };
  });
  function mergeValues(a, b) {
    if (a === b) {
      return { valid: true, data: a };
    }
    if (a instanceof Date && b instanceof Date && +a === +b) {
      return { valid: true, data: a };
    }
    if (isPlainObject(a) && isPlainObject(b)) {
      const bKeys = Object.keys(b);
      const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
      const newObj = { ...a, ...b };
      if (Object.prototype.hasOwnProperty.call(newObj, "__proto__"))
        delete newObj.__proto__;
      for (const key of sharedKeys) {
        if (key === "__proto__")
          continue;
        const sharedValue = mergeValues(a[key], b[key]);
        if (!sharedValue.valid) {
          return {
            valid: false,
            mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
          };
        }
        newObj[key] = sharedValue.data;
      }
      return { valid: true, data: newObj };
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      if (a.length !== b.length) {
        return { valid: false, mergeErrorPath: [] };
      }
      const newArray = [];
      for (let index = 0; index < a.length; index++) {
        const itemA = a[index];
        const itemB = b[index];
        const sharedValue = mergeValues(itemA, itemB);
        if (!sharedValue.valid) {
          return {
            valid: false,
            mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
          };
        }
        newArray.push(sharedValue.data);
      }
      return { valid: true, data: newArray };
    }
    return { valid: false, mergeErrorPath: [] };
  }
  function handleIntersectionResults(result, left, right) {
    const unrecKeys = /* @__PURE__ */ new Map();
    let unrecIssue;
    const keyIssues = /* @__PURE__ */ new Map();
    const collect = (iss, side) => {
      let keys;
      if (iss.code === "unrecognized_keys" && !iss.path?.length) {
        unrecIssue ?? (unrecIssue = iss);
        keys = iss.keys;
      } else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
        const k = String(iss.path[0]);
        if (!keyIssues.has(k))
          keyIssues.set(k, iss);
        keys = [k];
      } else {
        return false;
      }
      for (const k of keys) {
        if (!unrecKeys.has(k))
          unrecKeys.set(k, {});
        unrecKeys.get(k)[side] = true;
      }
      return true;
    };
    for (const iss of left.issues) {
      if (!collect(iss, "l"))
        result.issues.push(iss);
    }
    for (const iss of right.issues) {
      if (!collect(iss, "r"))
        result.issues.push(iss);
    }
    const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
    if (bothKeys.length) {
      const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
      if (aggregated.length)
        result.issues.push({ ...unrecIssue, keys: aggregated });
      for (const k of bothKeys) {
        if (!aggregated.includes(k) && keyIssues.has(k))
          result.issues.push(keyIssues.get(k));
      }
    }
    const merged = mergeValues(left.value, right.value);
    if (!merged.valid) {
      if (aborted(result))
        return result;
      throw new Error(`Unmergable intersection. Error path: ${JSON.stringify(merged.mergeErrorPath)}`);
    }
    result.value = merged.data;
    return result;
  }
  const $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
    $ZodType.init(inst, def);
    const memo2 = globalConfig.memoizer;
    memo2?.attach(inst);
    inst._zod.parse = (payload, ctx) => {
      const input2 = payload.value;
      if (!isPlainObject(input2)) {
        payload.issues.push({
          expected: "record",
          code: "invalid_type",
          input: input2,
          inst
        });
        return payload;
      }
      const proms = [];
      const values = def.keyType._zod.values;
      if (values && !def.partial) {
        payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
        const recordKeys = /* @__PURE__ */ new Set();
        for (const key of values) {
          if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
            recordKeys.add(typeof key === "number" ? key.toString() : key);
            if (key === "__proto__")
              continue;
            const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
            if (keyResult instanceof Promise) {
              throw new Error("Async schemas not supported in object keys currently");
            }
            if (keyResult.issues.length) {
              payload.issues.push({
                code: "invalid_key",
                origin: "record",
                issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
                input: key,
                path: [key],
                inst
              });
              continue;
            }
            const outKey = keyResult.value;
            if (outKey === "__proto__")
              continue;
            const result = def.valueType._zod.run({ value: input2[key], issues: [] }, ctx);
            if (result instanceof Promise) {
              proms.push(result.then((result2) => {
                if (result2.issues.length) {
                  payload.issues.push(...prefixIssues(key, result2.issues));
                }
                payload.value[outKey] = result2.value;
              }));
            } else {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }
          }
        }
        let unrecognized;
        for (const key in input2) {
          if (!recordKeys.has(key)) {
            if (def.mode === "loose") {
              if (key === "__proto__")
                continue;
              payload.value[key] = input2[key];
            } else {
              unrecognized = unrecognized ?? [];
              unrecognized.push(key);
            }
          }
        }
        if (unrecognized && unrecognized.length > 0) {
          payload.issues.push({
            code: "unrecognized_keys",
            input: input2,
            inst,
            keys: unrecognized,
            continue: true
          });
        }
      } else {
        payload.value = memo2 ? memo2.alloc(inst, payload, {}, ctx) : {};
        let unrecognized;
        for (const key of Reflect.ownKeys(input2)) {
          if (key === "__proto__")
            continue;
          if (!Object.prototype.propertyIsEnumerable.call(input2, key))
            continue;
          let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          const checkNumericKey = typeof key === "string" && number$2.test(key) && keyResult.issues.length;
          if (checkNumericKey) {
            const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
            if (retryResult instanceof Promise) {
              throw new Error("Async schemas not supported in object keys currently");
            }
            if (retryResult.issues.length === 0) {
              keyResult = retryResult;
            }
          }
          if (keyResult.issues.length) {
            if (def.mode === "loose") {
              payload.value[key] = input2[key];
            } else if (values) {
              unrecognized = unrecognized ?? [];
              unrecognized.push(key);
            } else {
              payload.issues.push({
                code: "invalid_key",
                origin: "record",
                issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
                input: key,
                path: [key],
                inst
              });
            }
            continue;
          }
          const outKey = keyResult.value;
          if (outKey === "__proto__")
            continue;
          const result = def.valueType._zod.run({ value: input2[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result2) => {
              if (result2.issues.length) {
                payload.issues.push(...prefixIssues(key, result2.issues));
              }
              payload.value[outKey] = result2.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
        if (unrecognized && unrecognized.length > 0) {
          payload.issues.push({
            code: "unrecognized_keys",
            input: input2,
            inst,
            keys: unrecognized,
            continue: true
          });
        }
      }
      if (proms.length) {
        return Promise.all(proms).then(() => payload);
      }
      return payload;
    };
  });
  const $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
    $ZodType.init(inst, def);
    const values = getEnumValues(def.entries);
    const valuesSet = new Set(values);
    inst._zod.values = valuesSet;
    defineLazyInternal(inst, "pattern", (zod) => {
      const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
      return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
    });
    inst._zod.parse = (payload, _ctx) => {
      const input2 = payload.value;
      if (valuesSet.has(input2)) {
        return payload;
      }
      payload.issues.push({
        code: "invalid_value",
        values,
        input: input2,
        inst
      });
      return payload;
    };
  });
  const $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
    $ZodType.init(inst, def);
    const values = new Set(def.values);
    inst._zod.values = values;
    defineLazyInternal(inst, "pattern", (zod) => {
      const vals = zod.def.values;
      return new RegExp(vals.length ? `^(${vals.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
    });
    inst._zod.parse = (payload, _ctx) => {
      const input2 = payload.value;
      if (values.has(input2)) {
        return payload;
      }
      payload.issues.push({
        code: "invalid_value",
        values: def.values,
        input: input2,
        inst
      });
      return payload;
    };
  });
  const $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.optin = "optional";
    globalConfig.memoizer?.guard(inst);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        throw new $ZodEncodeError(inst.constructor.name);
      }
      const _out = def.transform(payload.value, payload);
      if (ctx.async) {
        const output = _out instanceof Promise ? _out : Promise.resolve(_out);
        return output.then((output2) => {
          payload.value = output2;
          return payload;
        });
      }
      if (_out instanceof Promise) {
        throw new $ZodAsyncError();
      }
      payload.value = _out;
      return payload;
    };
  });
  function handleOptionalResult(payload, result) {
    payload.value = result.issues.length ? void 0 : result.value;
    return payload;
  }
  const $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
    inst._zod.optout = "optional";
    defineLazyInternal(inst, "values", (zod) => {
      const values = zod.def.innerType._zod.values;
      return values ? /* @__PURE__ */ new Set([...values, void 0]) : void 0;
    });
    defineLazyInternal(inst, "pattern", (zod) => {
      const pattern = zod.def.innerType._zod.pattern;
      return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : void 0;
    });
    inst._zod.parse = (payload, ctx) => {
      if (payload.value === void 0) {
        if (def.innerType._zod.optin !== "defaulted")
          return payload;
        const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
        if (result instanceof Promise)
          return result.then((result2) => handleOptionalResult(payload, result2));
        return handleOptionalResult(payload, result);
      }
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
    $ZodOptional.init(inst, def);
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
    inst._zod.parse = (payload, ctx) => {
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
    defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
    defineLazyInternal(inst, "pattern", (zod) => {
      const pattern = zod.def.innerType._zod.pattern;
      return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : void 0;
    });
    defineLazyInternal(inst, "values", (zod) => {
      return zod.def.innerType._zod.values ? /* @__PURE__ */ new Set([...zod.def.innerType._zod.values, null]) : void 0;
    });
    inst._zod.parse = (payload, ctx) => {
      if (payload.value === null)
        return payload;
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.optin = "defaulted";
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      if (payload.value === void 0) {
        payload.value = def.defaultValue;
        return payload;
      }
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise) {
        return result.then((result2) => handleDefaultResult(result2, def));
      }
      return handleDefaultResult(result, def);
    };
  });
  function handleDefaultResult(payload, def) {
    if (payload.value === void 0) {
      payload.value = def.defaultValue;
    }
    return payload;
  }
  const $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
    $ZodType.init(inst, def);
    inst._zod.optin = "defaulted";
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      if (payload.value === void 0) {
        payload.value = def.defaultValue;
      }
      return def.innerType._zod.run(payload, ctx);
    };
  });
  const $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "values", (zod) => {
      const v = zod.def.innerType._zod.values;
      return v ? new Set([...v].filter((x) => x !== void 0)) : void 0;
    });
    inst._zod.parse = (payload, ctx) => {
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise) {
        return result.then((result2) => handleNonOptionalResult(result2, inst));
      }
      return handleNonOptionalResult(result, inst);
    };
  });
  function handleNonOptionalResult(payload, inst) {
    if (!payload.issues.length && payload.value === void 0) {
      payload.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: payload.value,
        inst
      });
    }
    return payload;
  }
  function handleCatchResult(payload, result, def, ctx) {
    if (!result.issues.length) {
      payload.value = result.value;
      if (result.memo)
        payload.memo = true;
      return payload;
    }
    payload.value = def.catchValue({
      ...result,
      value: payload.value,
      error: {
        issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
      },
      input: payload.value
    });
    return payload;
  }
  const $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
    defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
      if (result instanceof Promise) {
        return result.then((result2) => handleCatchResult(payload, result2, def, ctx));
      }
      return handleCatchResult(payload, result, def, ctx);
    };
  });
  const $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
    defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
    defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
    defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        const right = def.out._zod.run(payload, ctx);
        if (right instanceof Promise) {
          return right.then((right2) => handlePipeResult(right2, def.in, ctx));
        }
        return handlePipeResult(right, def.in, ctx);
      }
      const left = def.in._zod.run(payload, ctx);
      if (left instanceof Promise) {
        return left.then((left2) => handlePipeResult(left2, def.out, ctx));
      }
      return handlePipeResult(left, def.out, ctx);
    };
  });
  function handlePipeResult(left, next, ctx) {
    if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
      left.aborted = true;
      return left;
    }
    return next._zod.run({ value: left.value, issues: left.issues }, ctx);
  }
  const $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
    defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
    defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
    defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
    inst._zod.parse = (payload, ctx) => {
      if (ctx.direction === "backward") {
        return def.innerType._zod.run(payload, ctx);
      }
      const result = def.innerType._zod.run(payload, ctx);
      if (result instanceof Promise) {
        return result.then(handleReadonlyResult);
      }
      return handleReadonlyResult(result);
    };
  });
  function handleReadonlyResult(payload) {
    if (!payload.memo)
      payload.value = Object.freeze(payload.value);
    return payload;
  }
  const $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
    $ZodType.init(inst, def);
    defineLazy(inst._zod, "innerType", () => {
      const d = def;
      if (!d._cachedInner)
        d._cachedInner = def.getter();
      return d._cachedInner;
    });
    defineLazyInternal(inst, "pattern", (zod) => zod.innerType?._zod?.pattern);
    defineLazyInternal(inst, "propValues", (zod) => zod.innerType?._zod?.propValues);
    defineLazyInternal(inst, "optin", (zod) => zod.innerType?._zod?.optin ?? void 0);
    defineLazyInternal(inst, "optout", (zod) => zod.innerType?._zod?.optout ?? void 0);
    inst._zod.parse = (payload, ctx) => {
      const inner = inst._zod.innerType;
      return inner._zod.run(payload, ctx);
    };
  });
  const $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
    $ZodCheck.init(inst, def);
    $ZodType.init(inst, def);
    inst._zod.parse = (payload, _) => {
      return payload;
    };
    inst._zod.check = (payload) => {
      const input2 = payload.value;
      const r = def.fn(input2);
      if (r instanceof Promise) {
        return r.then((r2) => handleRefineResult(r2, payload, input2, inst));
      }
      handleRefineResult(r, payload, input2, inst);
      return;
    };
  });
  function handleRefineResult(result, payload, input2, inst) {
    if (!result) {
      const _iss = {
        code: "custom",
        input: input2,
        inst,
        // incorporates params.error into issue reporting
        path: [...inst._zod.def.path ?? []],
        // incorporates params.error into issue reporting
        continue: !inst._zod.def.abort
        // params: inst._zod.def.params,
      };
      if (inst._zod.def.params)
        _iss.params = inst._zod.def.params;
      payload.issues.push(issue(_iss));
    }
  }
  class $ZodCyclicError extends Error {
    constructor() {
      super(`Cannot parse a reference cycle that closes through a transform`);
      this.name = "ZodCyclicError";
    }
  }
  const STATE = "~memo";
  const NO_ISSUES = [];
  function isRef(value) {
    return value !== null && typeof value === "object";
  }
  function cloneIssues(issues) {
    return issues.map((iss) => iss.path ? { ...iss, path: iss.path.slice() } : { ...iss });
  }
  const recursive = /* @__PURE__ */ new WeakMap();
  const NONE = 0;
  const ASSUMED = 1;
  const PROVEN = 2;
  function isRecursive(inst, stack, resolve) {
    const cached2 = recursive.get(inst);
    if (cached2 !== void 0)
      return cached2 ? PROVEN : NONE;
    if (stack.has(inst))
      return PROVEN;
    stack.add(inst);
    let result = NONE;
    const check = (child) => {
      if (result !== PROVEN && child?._zod) {
        const answer = isRecursive(child, stack);
        if (answer > result)
          result = answer;
      }
    };
    const shape = (sh, spread) => {
      let answer = NONE;
      for (const key of Reflect.ownKeys(sh)) {
        const desc = Object.getOwnPropertyDescriptor(sh, key);
        if (!desc.enumerable)
          continue;
        const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack) : NONE;
        if (child > answer)
          answer = child;
      }
      return answer;
    };
    const merge2 = (answer) => {
      if (answer > result)
        result = answer;
    };
    const def = inst._zod.def;
    const kind = def.type;
    switch (kind) {
      case "object": {
        const raw = rawShape(def);
        merge2(raw ? shape(raw) : ASSUMED);
        check(def.catchall);
        break;
      }
      case "array":
        check(def.element);
        break;
      case "tuple":
        for (const el of def.items)
          check(el);
        check(def.rest);
        break;
      case "record":
      case "map":
        check(def.keyType);
        check(def.valueType);
        break;
      case "set":
        check(def.valueType);
        break;
      case "union":
        for (const el of def.options)
          check(el);
        break;
      case "intersection":
        check(def.left);
        check(def.right);
        break;
      case "optional":
      case "nullable":
      case "default":
      case "prefault":
      case "catch":
      case "readonly":
      case "nonoptional":
      case "promise":
      case "success":
        check(def.innerType);
        break;
      case "pipe":
        check(def.in);
        check(def.out);
        break;
      case "function":
        check(def.input);
        check(def.output);
        break;
      // `$ZodLazy` caches its inner on the def, so a resolved edge is followed exactly
      case "lazy": {
        const inner = def._cachedInner ?? void 0;
        merge2(inner ? isRecursive(inner, stack) : ASSUMED);
        break;
      }
      // a leaf by choice: `parts` are regex fragments, not data positions
      case "template_literal":
      // leaves
      case "string":
      case "number":
      case "int":
      case "boolean":
      case "bigint":
      case "symbol":
      case "undefined":
      case "null":
      case "void":
      case "never":
      case "any":
      case "unknown":
      case "date":
      case "nan":
      case "enum":
      case "literal":
      case "file":
      case "transform":
      case "custom":
        break;
      default: {
        for (const key in def) {
          const desc = Object.getOwnPropertyDescriptor(def, key);
          if (!desc || desc.get)
            continue;
          const value = desc.value;
          if (!value || typeof value !== "object")
            continue;
          if (value._zod)
            check(value);
          else if (Array.isArray(value))
            for (const el of value)
              check(el);
        }
      }
    }
    stack.delete(inst);
    return settle(inst, result);
  }
  function settle(inst, answer) {
    if (answer !== ASSUMED)
      recursive.set(inst, answer === PROVEN);
    return answer;
  }
  function bucketFor(state2, inst) {
    let bucket = state2.buckets.get(inst);
    if (!bucket) {
      bucket = /* @__PURE__ */ new WeakMap();
      state2.buckets.set(inst, bucket);
    }
    return bucket;
  }
  let handoff;
  const open = [];
  const memo = {
    alloc(_inst, payload, empty) {
      const bucket = handoff;
      if (!bucket)
        return empty;
      handoff = void 0;
      const entry2 = { value: empty, issues: null };
      bucket.set(payload.value, entry2);
      open.push(entry2);
      return empty;
    },
    guard(inst) {
      var _a2;
      (_a2 = inst._zod).deferred ?? (_a2.deferred = []);
      inst._zod.deferred.push(() => {
        const base = inst._zod.parse;
        const wrapped = (payload, ctx) => {
          if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value))
            throw new $ZodCyclicError();
          return base(payload, ctx);
        };
        inst._zod.parse = wrapped;
        if (inst._zod.run === base)
          inst._zod.run = wrapped;
      });
    },
    attach(inst) {
      var _a2;
      let isRecursiveInst;
      let rechecked = false;
      let lastCtx;
      let lastBucket;
      (_a2 = inst._zod).deferred ?? (_a2.deferred = []);
      inst._zod.deferred.push(() => {
        const base = inst._zod.parse;
        const wrapped = (payload, ctx) => {
          if (isRecursiveInst === void 0) {
            const walked = isRecursive(inst, /* @__PURE__ */ new Set());
            if (walked === NONE) {
              inst._zod.parse = base;
              if (inst._zod.run === wrapped)
                inst._zod.run = base;
              return base(payload, ctx);
            }
            if (walked === PROVEN || rechecked)
              isRecursiveInst = true;
            else
              rechecked = true;
          }
          const input2 = payload.value;
          if (!isRef(input2))
            return base(payload, ctx);
          let state2 = ctx[STATE];
          if (!state2) {
            state2 = { buckets: /* @__PURE__ */ new WeakMap(), backEdges: void 0 };
            ctx[STATE] = state2;
          }
          let bucket;
          if (lastCtx === ctx) {
            bucket = lastBucket;
          } else {
            bucket = bucketFor(state2, inst);
            lastCtx = ctx;
            lastBucket = bucket;
          }
          const hit = bucket.get(input2);
          if (hit) {
            payload.value = hit.value;
            if (hit.issues) {
              if (hit.issues.length)
                payload.issues.push(...cloneIssues(hit.issues));
            } else {
              payload.memo = true;
              state2.backEdges ?? (state2.backEdges = /* @__PURE__ */ new WeakSet());
              state2.backEdges.add(hit.value);
            }
            return payload;
          }
          handoff = bucket;
          const depth = open.length;
          const result = base(payload, ctx);
          handoff = void 0;
          const entry2 = open.length > depth ? open.pop() : void 0;
          if (result instanceof Promise) {
            return result.then((r) => {
              if (entry2)
                entry2.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
              return r;
            });
          }
          if (entry2)
            entry2.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
          return result;
        };
        inst._zod.parse = wrapped;
        if (inst._zod.run === base)
          inst._zod.run = wrapped;
      });
    }
  };
  function memoizer() {
    return memo;
  }
  function isBackEdge(ctx, value) {
    const backEdges = ctx[STATE]?.backEdges;
    return backEdges !== void 0 && isRef(value) && backEdges.has(value);
  }
  const error = () => {
    const Sizable = {
      string: { unit: "characters", verb: "to have" },
      file: { unit: "bytes", verb: "to have" },
      array: { unit: "items", verb: "to have" },
      set: { unit: "items", verb: "to have" },
      map: { unit: "entries", verb: "to have" }
    };
    function getSizing(origin) {
      return Sizable[origin] ?? null;
    }
    const FormatDictionary = {
      regex: "input",
      email: "email address",
      url: "URL",
      emoji: "emoji",
      uuid: "UUID",
      uuidv4: "UUIDv4",
      uuidv6: "UUIDv6",
      nanoid: "nanoid",
      guid: "GUID",
      cuid: "cuid",
      cuid2: "cuid2",
      ulid: "ULID",
      xid: "XID",
      ksuid: "KSUID",
      datetime: "ISO datetime",
      date: "ISO date",
      time: "ISO time",
      duration: "ISO duration",
      ipv4: "IPv4 address",
      ipv6: "IPv6 address",
      mac: "MAC address",
      cidrv4: "IPv4 range",
      cidrv6: "IPv6 range",
      base64: "base64-encoded string",
      base64url: "base64url-encoded string",
      json_string: "JSON string",
      e164: "E.164 number",
      currency_code: "currency code",
      credit_card: "credit card number",
      iban: "IBAN",
      jwt: "JWT",
      template_literal: "input"
    };
    const TypeDictionary = {
      // Compatibility: "nan" -> "NaN" for display
      nan: "NaN"
      // All other type names omitted - they fall back to raw values via ?? operator
    };
    function getTypeName(type, input2) {
      if (type === "number" && typeof input2 === "number" && !Number.isFinite(input2)) {
        return String(input2);
      }
      return TypeDictionary[type] ?? type;
    }
    return (issue2) => {
      switch (issue2.code) {
        case "invalid_type": {
          const expected = getTypeName(issue2.expected);
          const receivedType = parsedType(issue2.input);
          const received = getTypeName(receivedType, issue2.input);
          return `Invalid input: expected ${expected}, received ${received}`;
        }
        case "invalid_value":
          if (issue2.values.length === 1)
            return `Invalid input: expected ${stringifyPrimitive(issue2.values[0])}`;
          return `Invalid option: expected one of ${joinValues(issue2.values, "|")}`;
        case "too_big": {
          const adj = issue2.exact ? "exactly " : issue2.inclusive ? "<=" : "<";
          const sizing = getSizing(issue2.origin);
          if (sizing)
            return `Too big: expected ${issue2.origin ?? "value"} to have ${adj}${issue2.maximum.toString()} ${sizing.unit ?? "elements"}`;
          return `Too big: expected ${issue2.origin ?? "value"} to be ${adj}${issue2.maximum.toString()}`;
        }
        case "too_small": {
          const adj = issue2.exact ? "exactly " : issue2.inclusive ? ">=" : ">";
          const sizing = getSizing(issue2.origin);
          if (sizing) {
            return `Too small: expected ${issue2.origin} to have ${adj}${issue2.minimum.toString()} ${sizing.unit}`;
          }
          return `Too small: expected ${issue2.origin} to be ${adj}${issue2.minimum.toString()}`;
        }
        case "invalid_format": {
          const _issue = issue2;
          if (_issue.format === "starts_with") {
            return `Invalid string: must start with "${_issue.prefix}"`;
          }
          if (_issue.format === "ends_with")
            return `Invalid string: must end with "${_issue.suffix}"`;
          if (_issue.format === "includes")
            return `Invalid string: must include "${_issue.includes}"`;
          if (_issue.format === "regex")
            return `Invalid string: must match pattern ${_issue.pattern}`;
          return `Invalid ${FormatDictionary[_issue.format] ?? issue2.format}`;
        }
        case "not_multiple_of":
          return `Invalid number: must be a multiple of ${issue2.divisor}`;
        case "unrecognized_keys":
          return `Unrecognized key${issue2.keys.length > 1 ? "s" : ""}: ${joinValues(issue2.keys, ", ")}`;
        case "invalid_key":
          return `Invalid key in ${issue2.origin}`;
        case "invalid_union":
          if (issue2.options && Array.isArray(issue2.options) && issue2.options.length > 0) {
            const opts = issue2.options.map((o) => `'${o}'`).join(" | ");
            return `Invalid discriminator value. Expected ${opts}`;
          }
          if (issue2.inclusive === false) {
            return "Invalid input: more than one option matched";
          }
          return "Invalid input";
        case "invalid_element":
          return `Invalid value in ${issue2.origin}`;
        default:
          return `Invalid input`;
      }
    };
  };
  function en() {
    return {
      localeError: error()
    };
  }
  var _a;
  class $ZodRegistry {
    constructor() {
      this._map = /* @__PURE__ */ new WeakMap();
      this._idmap = /* @__PURE__ */ new Map();
    }
    add(schema, ..._meta) {
      const meta = _meta[0];
      this._map.set(schema, meta);
      if (meta && typeof meta === "object" && "id" in meta) {
        this._idmap.set(meta.id, schema);
      }
      return this;
    }
    clear() {
      this._map = /* @__PURE__ */ new WeakMap();
      this._idmap = /* @__PURE__ */ new Map();
      return this;
    }
    remove(schema) {
      const meta = this._map.get(schema);
      if (meta && typeof meta === "object" && "id" in meta) {
        this._idmap.delete(meta.id);
      }
      this._map.delete(schema);
      return this;
    }
    get(schema) {
      const p = schema._zod.parent;
      if (p) {
        const pm = { ...this.get(p) ?? {} };
        delete pm.id;
        const f = { ...pm, ...this._map.get(schema) };
        return Object.keys(f).length ? f : void 0;
      }
      return this._map.get(schema);
    }
    has(schema) {
      return this._map.has(schema);
    }
  }
  function registry() {
    return new $ZodRegistry();
  }
  (_a = globalThis).__zod_globalRegistry ?? (_a.__zod_globalRegistry = registry());
  const globalRegistry = globalThis.__zod_globalRegistry;
  function snapshotChecks(def) {
    if (def.checks)
      def.checks = [...def.checks];
    return def;
  }
  // @__NO_SIDE_EFFECTS__
  function _string(Class, params) {
    return new Class(snapshotChecks({ type: "string", ...normalizeParams(params) }));
  }
  // @__NO_SIDE_EFFECTS__
  function _email(Class, params) {
    return new Class({
      type: "string",
      format: "email",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _guid(Class, params) {
    return new Class({
      type: "string",
      format: "guid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuid(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuidv4(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v4",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuidv6(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v6",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uuidv7(Class, params) {
    return new Class({
      type: "string",
      format: "uuid",
      check: "string_format",
      abort: false,
      version: "v7",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _url(Class, params) {
    return new Class({
      type: "string",
      format: "url",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _emoji(Class, params) {
    return new Class({
      type: "string",
      format: "emoji",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _nanoid(Class, params) {
    return new Class({
      type: "string",
      format: "nanoid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cuid(Class, params) {
    return new Class({
      type: "string",
      format: "cuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cuid2(Class, params) {
    return new Class({
      type: "string",
      format: "cuid2",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ulid(Class, params) {
    return new Class({
      type: "string",
      format: "ulid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _xid(Class, params) {
    return new Class({
      type: "string",
      format: "xid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ksuid(Class, params) {
    return new Class({
      type: "string",
      format: "ksuid",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ipv4(Class, params) {
    return new Class({
      type: "string",
      format: "ipv4",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _ipv6(Class, params) {
    return new Class({
      type: "string",
      format: "ipv6",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cidrv4(Class, params) {
    return new Class({
      type: "string",
      format: "cidrv4",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _cidrv6(Class, params) {
    return new Class({
      type: "string",
      format: "cidrv6",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _base64(Class, params) {
    return new Class({
      type: "string",
      format: "base64",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _base64url(Class, params) {
    return new Class({
      type: "string",
      format: "base64url",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _e164(Class, params) {
    return new Class({
      type: "string",
      format: "e164",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _jwt(Class, params) {
    return new Class({
      type: "string",
      format: "jwt",
      check: "string_format",
      abort: false,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoDateTime(Class, params) {
    return new Class({
      type: "string",
      format: "datetime",
      check: "string_format",
      offset: false,
      local: false,
      precision: null,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoDate(Class, params) {
    return new Class({
      type: "string",
      format: "date",
      check: "string_format",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoTime(Class, params) {
    return new Class({
      type: "string",
      format: "time",
      check: "string_format",
      precision: null,
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _isoDuration(Class, params) {
    return new Class({
      type: "string",
      format: "duration",
      check: "string_format",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _number(Class, params) {
    return new Class(snapshotChecks({ type: "number", checks: [], ...normalizeParams(params) }));
  }
  // @__NO_SIDE_EFFECTS__
  function _int(Class, params) {
    return new Class({
      type: "number",
      check: "number_format",
      abort: false,
      format: "safeint",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _boolean(Class, params) {
    return new Class({
      type: "boolean",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _undefined$1(Class, params) {
    return new Class({
      type: "undefined",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _null$1(Class, params) {
    return new Class({
      type: "null",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _unknown(Class) {
    return new Class({
      type: "unknown"
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _never(Class, params) {
    return new Class({
      type: "never",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _lt(value, params) {
    return new $ZodCheckLessThan({
      check: "less_than",
      ...normalizeParams(params),
      value,
      inclusive: false
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _lte(value, params) {
    return new $ZodCheckLessThan({
      check: "less_than",
      ...normalizeParams(params),
      value,
      inclusive: true
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _gt(value, params) {
    return new $ZodCheckGreaterThan({
      check: "greater_than",
      ...normalizeParams(params),
      value,
      inclusive: false
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _gte(value, params) {
    return new $ZodCheckGreaterThan({
      check: "greater_than",
      ...normalizeParams(params),
      value,
      inclusive: true
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _multipleOf(value, params) {
    return new $ZodCheckMultipleOf({
      check: "multiple_of",
      ...normalizeParams(params),
      value
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _maxLength(maximum, params) {
    const ch = new $ZodCheckMaxLength({
      check: "max_length",
      ...normalizeParams(params),
      maximum
    });
    return ch;
  }
  // @__NO_SIDE_EFFECTS__
  function _minLength(minimum, params) {
    return new $ZodCheckMinLength({
      check: "min_length",
      ...normalizeParams(params),
      minimum
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _length(length, params) {
    return new $ZodCheckLengthEquals({
      check: "length_equals",
      ...normalizeParams(params),
      length
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _regex(pattern, params) {
    return new $ZodCheckRegex({
      check: "string_format",
      format: "regex",
      ...normalizeParams(params),
      pattern
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _lowercase(params) {
    return new $ZodCheckLowerCase({
      check: "string_format",
      format: "lowercase",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _uppercase(params) {
    return new $ZodCheckUpperCase({
      check: "string_format",
      format: "uppercase",
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _includes(includes, params) {
    return new $ZodCheckIncludes({
      check: "string_format",
      format: "includes",
      ...normalizeParams(params),
      includes
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _startsWith(prefix, params) {
    return new $ZodCheckStartsWith({
      check: "string_format",
      format: "starts_with",
      ...normalizeParams(params),
      prefix
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _endsWith(suffix, params) {
    return new $ZodCheckEndsWith({
      check: "string_format",
      format: "ends_with",
      ...normalizeParams(params),
      suffix
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _overwrite(tx) {
    return new $ZodCheckOverwrite({
      check: "overwrite",
      tx
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _normalize(form) {
    return /* @__PURE__ */ _overwrite((input2) => input2.normalize(form));
  }
  // @__NO_SIDE_EFFECTS__
  function _trim() {
    return /* @__PURE__ */ _overwrite((input2) => input2.trim());
  }
  // @__NO_SIDE_EFFECTS__
  function _toLowerCase() {
    return /* @__PURE__ */ _overwrite((input2) => input2.toLowerCase());
  }
  // @__NO_SIDE_EFFECTS__
  function _toUpperCase() {
    return /* @__PURE__ */ _overwrite((input2) => input2.toUpperCase());
  }
  // @__NO_SIDE_EFFECTS__
  function _slugify() {
    return /* @__PURE__ */ _overwrite((input2) => slugify(input2));
  }
  // @__NO_SIDE_EFFECTS__
  function _array(Class, element, params) {
    return new Class({
      type: "array",
      element,
      // get element() {
      //   return element;
      // },
      ...normalizeParams(params)
    });
  }
  // @__NO_SIDE_EFFECTS__
  function _refine(Class, fn, _params) {
    const schema = new Class({
      type: "custom",
      check: "custom",
      fn,
      ...normalizeParams(_params)
    });
    return schema;
  }
  // @__NO_SIDE_EFFECTS__
  function _superRefine(fn, params) {
    const ch = /* @__PURE__ */ _check((payload) => {
      payload.addIssue = (issue$1) => {
        if (typeof issue$1 === "string") {
          payload.issues.push(issue(issue$1, payload.value, ch._zod.def));
        } else {
          const _issue = issue$1;
          if (_issue.fatal)
            _issue.continue = false;
          _issue.code ?? (_issue.code = "custom");
          if (!("input" in _issue))
            _issue.input = payload.value;
          _issue.inst ?? (_issue.inst = ch);
          _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
          payload.issues.push(issue(_issue));
        }
      };
      return fn(payload.value, payload);
    }, params);
    return ch;
  }
  // @__NO_SIDE_EFFECTS__
  function _check(fn, params) {
    const ch = new $ZodCheck({
      check: "custom",
      ...normalizeParams(params)
    });
    ch._zod.check = fn;
    return ch;
  }
  function assignProps(target, ...sources) {
    for (const source of sources) {
      for (const key of Reflect.ownKeys(source)) {
        if (Object.prototype.propertyIsEnumerable.call(source, key)) {
          assignProp(target, key, source[key]);
        }
      }
    }
    return target;
  }
  function initializeContext(params) {
    let target = params?.target ?? "draft-2020-12";
    if (target === "draft-4")
      target = "draft-04";
    if (target === "draft-7")
      target = "draft-07";
    return {
      processors: params.processors ?? {},
      metadataRegistry: params?.metadata ?? globalRegistry,
      target,
      unrepresentable: params?.unrepresentable ?? "throw",
      override: params?.override ?? (() => {
      }),
      io: params?.io ?? "output",
      counter: 0,
      seen: /* @__PURE__ */ new Map(),
      sharedDefsExtractedFor: void 0,
      sharedEmitDoneFor: void 0,
      cycles: params?.cycles ?? "ref",
      reused: params?.reused ?? "inline",
      intersections: [],
      deferred: [],
      external: params?.external ?? void 0
    };
  }
  function handleUnrepresentable(schema, ctx, json, params, message) {
    const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({ zodSchema: schema, path: params.path, message }) : ctx.unrepresentable;
    if (result === "any")
      return false;
    if (result === void 0 || result === "throw")
      throw new Error(message);
    Object.assign(json, result);
    return true;
  }
  function processSchema(schema, ctx, _params = { path: [], schemaPath: [] }) {
    var _a2;
    const def = schema._zod.def;
    const seen = ctx.seen.get(schema);
    if (seen) {
      seen.count++;
      const isCycle = _params.schemaPath.includes(schema);
      if (isCycle) {
        seen.cycle = _params.path;
      }
      return seen.schema;
    }
    const result = { schema: {}, count: 1, cycle: void 0, path: _params.path };
    ctx.seen.set(schema, result);
    ctx.sharedDefsExtractedFor = void 0;
    ctx.sharedEmitDoneFor = void 0;
    const overrideSchema = schema._zod.toJSONSchema?.();
    if (overrideSchema) {
      result.schema = overrideSchema;
    } else {
      const params = {
        ..._params,
        schemaPath: [..._params.schemaPath, schema],
        path: _params.path
      };
      if (schema._zod.processJSONSchema) {
        schema._zod.processJSONSchema(ctx, result.schema, params);
      } else {
        const _json = result.schema;
        const processor = ctx.processors[def.type];
        if (!processor) {
          throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
        }
        processor(schema, ctx, _json, params);
      }
      const parent = schema._zod.parent;
      if (parent) {
        if (!result.ref)
          result.ref = parent;
        processSchema(parent, ctx, params);
        ctx.seen.get(parent).isParent = true;
      }
    }
    const meta = ctx.metadataRegistry.get(schema);
    if (meta)
      assignProps(result.schema, meta);
    if (ctx.io === "input" && isTransforming(schema)) {
      delete result.schema.examples;
      delete result.schema.default;
    }
    if (ctx.io === "input" && "_prefault" in result.schema)
      (_a2 = result.schema).default ?? (_a2.default = result.schema._prefault);
    delete result.schema._prefault;
    const _result = ctx.seen.get(schema);
    return _result.schema;
  }
  function encodeJSONPointerSegment(segment) {
    return segment.replace(/~/g, "~0").replace(/\//g, "~1");
  }
  function extractDefs(ctx, schema) {
    const root = ctx.seen.get(schema);
    if (!root)
      throw new Error("Unprocessed schema. This is a bug in Zod.");
    if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external)
      return;
    const idToSchema = /* @__PURE__ */ new Map();
    for (const entry2 of ctx.seen.entries()) {
      const id = ctx.metadataRegistry.get(entry2[0])?.id;
      if (id) {
        const existing = idToSchema.get(id);
        if (existing && existing !== entry2[0]) {
          throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
        }
        idToSchema.set(id, entry2[0]);
      }
    }
    const makeURI = (entry2) => {
      const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
      if (ctx.external) {
        const externalId = ctx.external.registry.get(entry2[0])?.id;
        const uriGenerator = ctx.external.uri ?? ((id2) => id2);
        if (externalId) {
          return { ref: uriGenerator(externalId) };
        }
        const id = entry2[1].defId ?? entry2[1].schema.id ?? `schema${ctx.counter++}`;
        entry2[1].defId = id;
        return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}` };
      }
      const uriPrefix = `#`;
      const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
      if (entry2[1] === root && !entry2[1].schema.id) {
        return { ref: uriPrefix };
      }
      const defId = entry2[1].schema.id ?? `__schema${ctx.counter++}`;
      return { defId, ref: defUriPrefix + encodeJSONPointerSegment(defId) };
    };
    const extractToDef = (entry2) => {
      if (entry2[1].schema.$ref) {
        return;
      }
      const seen = entry2[1];
      const { ref, defId } = makeURI(entry2);
      seen.def = { ...seen.schema };
      if (defId)
        seen.defId = defId;
      const schema2 = seen.schema;
      for (const key in schema2) {
        delete schema2[key];
      }
      schema2.$ref = ref;
    };
    if (ctx.cycles === "throw") {
      for (const entry2 of ctx.seen.entries()) {
        const seen = entry2[1];
        if (seen.cycle) {
          throw new Error(`Cycle detected: #/${seen.cycle?.join("/")}/<root>

Set the \`cycles\` parameter to \`"ref"\` to resolve cyclical schemas with defs.`);
        }
      }
    }
    for (const entry2 of ctx.seen.entries()) {
      const seen = entry2[1];
      if (schema === entry2[0]) {
        extractToDef(entry2);
        continue;
      }
      if (ctx.external) {
        const ext = ctx.external.registry.get(entry2[0])?.id;
        if (schema !== entry2[0] && ext) {
          extractToDef(entry2);
          continue;
        }
      }
      const id = ctx.metadataRegistry.get(entry2[0])?.id;
      if (id) {
        extractToDef(entry2);
        continue;
      }
      if (seen.cycle) {
        extractToDef(entry2);
        continue;
      }
      if (seen.count > 1) {
        if (ctx.reused === "ref") {
          extractToDef(entry2);
        }
      }
    }
    if (ctx.external)
      ctx.sharedDefsExtractedFor = ctx.external;
  }
  function compactTypeUnion(schema) {
    const options = schema.anyOf;
    if (!Array.isArray(options) || options.length === 0 || schema.type !== void 0)
      return;
    const types = [];
    for (const option of options) {
      if (!option || typeof option !== "object")
        return;
      compactTypeUnion(option);
      const keys = Object.keys(option);
      if (keys.length !== 1 || keys[0] !== "type")
        return;
      const type = option.type;
      for (const member of Array.isArray(type) ? type : [type]) {
        if (typeof member !== "string")
          return;
        if (!types.includes(member))
          types.push(member);
      }
    }
    delete schema.anyOf;
    schema.type = types.length === 1 ? types[0] : types;
  }
  const FOLDABLE_KEYS = /* @__PURE__ */ new Set(["type", "properties", "required", "additionalProperties"]);
  const UNION_KEYS = ["oneOf", "anyOf"];
  function undeclaredConstraint(member) {
    const extra = member.additionalProperties;
    if (extra === void 0 || extra === false || typeof extra !== "object" || extra === null)
      return null;
    return Object.keys(extra).length ? extra : null;
  }
  function foldObjects(members2) {
    const objects = [];
    for (const member of members2) {
      if (typeof member !== "object" || member.type !== "object")
        return null;
      for (const key in member) {
        if (!FOLDABLE_KEYS.has(key))
          return null;
      }
      objects.push(member);
    }
    const properties = {};
    const required2 = /* @__PURE__ */ new Set();
    for (const object2 of objects) {
      for (const key in object2.properties) {
        if (Object.prototype.hasOwnProperty.call(properties, key))
          continue;
        const parts = [];
        for (const other of objects) {
          const part = other.properties?.[key] ?? undeclaredConstraint(other);
          if (part === null || part === void 0)
            continue;
          if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part)))
            parts.push(part);
        }
        const merged = parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts };
        assignProp(properties, key, merged);
      }
      for (const key of object2.required ?? [])
        required2.add(key);
    }
    const folded = { type: "object", properties };
    if (required2.size)
      folded.required = [...required2];
    if (objects.every((object2) => object2.additionalProperties === false)) {
      folded.additionalProperties = false;
    } else {
      const constraints = [];
      for (const object2 of objects) {
        const constraint = undeclaredConstraint(object2);
        if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint)))
          constraints.push(constraint);
      }
      if (constraints.length === 1)
        folded.additionalProperties = constraints[0];
      else if (constraints.length > 1)
        folded.additionalProperties = { allOf: constraints };
    }
    return folded;
  }
  function foldIntersection(json) {
    const allOf = json.allOf;
    if (!Array.isArray(allOf) || allOf.length < 2)
      return;
    for (const key of FOLDABLE_KEYS)
      if (key in json)
        return;
    const unions = allOf.filter((m2) => UNION_KEYS.some((k) => Array.isArray(m2[k])));
    let folded = null;
    if (!unions.length) {
      folded = foldObjects(allOf);
    } else {
      const union2 = unions[0];
      const keyword = UNION_KEYS.find((k) => Array.isArray(union2[k]));
      if (Object.keys(union2).length !== 1)
        return;
      const rest = allOf.filter((m2) => m2 !== union2);
      const branches = union2[keyword].map((branch) => foldObjects([...rest, branch]));
      if (branches.some((b) => !b))
        return;
      folded = { [keyword]: branches };
    }
    if (!folded)
      return;
    delete json.allOf;
    assignProps(json, folded);
  }
  function finalize(ctx, schema) {
    const root = ctx.seen.get(schema);
    if (!root)
      throw new Error("Unprocessed schema. This is a bug in Zod.");
    const flattenRef = (zodSchema) => {
      const seen = ctx.seen.get(zodSchema);
      if (seen.ref === null)
        return;
      const schema2 = seen.def ?? seen.schema;
      const _cached = { ...schema2 };
      const ref = seen.ref;
      seen.ref = null;
      if (ref) {
        flattenRef(ref);
        const refSeen = ctx.seen.get(ref);
        const refSchema = refSeen.schema;
        if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
          schema2.allOf = schema2.allOf ?? [];
          schema2.allOf.push(refSchema);
        } else {
          assignProps(schema2, refSchema);
        }
        assignProps(schema2, _cached);
        const isParentRef = zodSchema._zod.parent === ref;
        if (isParentRef) {
          for (const key in schema2) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (!(key in _cached)) {
              delete schema2[key];
            }
          }
        }
        if (refSchema.$ref && refSeen.def) {
          for (const key in schema2) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in refSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(refSeen.def[key])) {
              delete schema2[key];
            }
          }
        }
      }
      const parent = zodSchema._zod.parent;
      if (parent && parent !== ref) {
        flattenRef(parent);
        const parentSeen = ctx.seen.get(parent);
        if (parentSeen?.schema.$ref) {
          schema2.$ref = parentSeen.schema.$ref;
          if (parentSeen.def) {
            for (const key in schema2) {
              if (key === "$ref" || key === "allOf")
                continue;
              if (key in parentSeen.def && JSON.stringify(schema2[key]) === JSON.stringify(parentSeen.def[key])) {
                delete schema2[key];
              }
            }
          }
        }
      }
      ctx.override({
        zodSchema,
        jsonSchema: schema2,
        path: seen.path ?? []
      });
    };
    if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
      for (const entry2 of [...ctx.seen.entries()].reverse()) {
        flattenRef(entry2[0]);
      }
      if (ctx.target !== "openapi-3.0") {
        for (const entry2 of ctx.seen.entries()) {
          compactTypeUnion(entry2[1].def ?? entry2[1].schema);
        }
      }
      for (const rewrite of ctx.deferred)
        rewrite();
      if (ctx.intersections.length) {
        const carriers = /* @__PURE__ */ new Map();
        for (const seen of ctx.seen.values()) {
          for (const json of [seen.schema, seen.def]) {
            const allOf = json?.allOf;
            if (!Array.isArray(allOf))
              continue;
            const existing = carriers.get(allOf);
            if (existing)
              existing.push(json);
            else
              carriers.set(allOf, [json]);
          }
        }
        for (const allOf of ctx.intersections) {
          for (const json of carriers.get(allOf) ?? [])
            foldIntersection(json);
        }
      }
    }
    const result = {};
    if (ctx.target === "draft-2020-12") {
      result.$schema = "https://json-schema.org/draft/2020-12/schema";
    } else if (ctx.target === "draft-07") {
      result.$schema = "http://json-schema.org/draft-07/schema#";
    } else if (ctx.target === "draft-04") {
      result.$schema = "http://json-schema.org/draft-04/schema#";
    } else if (ctx.target === "openapi-3.0") ;
    else ;
    if (ctx.external?.uri) {
      const id = ctx.external.registry.get(schema)?.id;
      if (!id)
        throw new Error("Schema is missing an `id` property");
      result.$id = ctx.external.uri(id);
    }
    assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
    const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
    if (rootMetaId !== void 0 && result.id === rootMetaId)
      delete result.id;
    const defs = ctx.external?.defs ?? {};
    if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
      for (const entry2 of ctx.seen.entries()) {
        const seen = entry2[1];
        if (seen.def && seen.defId) {
          if (seen.def.id === seen.defId)
            delete seen.def.id;
          assignProp(defs, seen.defId, seen.def);
        }
      }
    }
    if (ctx.external)
      ctx.sharedEmitDoneFor = ctx.external;
    if (ctx.external) ;
    else {
      if (Object.keys(defs).length > 0) {
        if (ctx.target === "draft-2020-12") {
          result.$defs = defs;
        } else {
          result.definitions = defs;
        }
      }
    }
    try {
      const finalized = JSON.parse(JSON.stringify(result));
      Object.defineProperty(finalized, "~standard", {
        value: {
          ...schema["~standard"],
          jsonSchema: {
            input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
            output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
          }
        },
        enumerable: false,
        writable: false
      });
      return finalized;
    } catch (_err) {
      throw new Error("Error converting schema to JSON.");
    }
  }
  function isTransforming(_schema, _ctx) {
    const ctx = _ctx ?? { seen: /* @__PURE__ */ new Set() };
    if (ctx.seen.has(_schema))
      return false;
    ctx.seen.add(_schema);
    const def = _schema._zod.def;
    if (def.type === "transform")
      return true;
    if (def.type === "array")
      return isTransforming(def.element, ctx);
    if (def.type === "set")
      return isTransforming(def.valueType, ctx);
    if (def.type === "lazy")
      return isTransforming(def.getter(), ctx);
    if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") {
      return isTransforming(def.innerType, ctx);
    }
    if (def.type === "intersection") {
      return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
    }
    if (def.type === "record" || def.type === "map") {
      return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
    }
    if (def.type === "pipe") {
      if (_schema._zod.traits.has("$ZodCodec"))
        return true;
      return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
    }
    if (def.type === "object") {
      for (const key in def.shape) {
        if (isTransforming(def.shape[key], ctx))
          return true;
      }
      return false;
    }
    if (def.type === "union") {
      for (const option of def.options) {
        if (isTransforming(option, ctx))
          return true;
      }
      return false;
    }
    if (def.type === "tuple") {
      for (const item of def.items) {
        if (isTransforming(item, ctx))
          return true;
      }
      if (def.rest && isTransforming(def.rest, ctx))
        return true;
      return false;
    }
    return false;
  }
  const createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
    const ctx = initializeContext({ ...params, processors });
    processSchema(schema, ctx);
    extractDefs(ctx, schema);
    return finalize(ctx, schema);
  };
  const createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
    const { libraryOptions, target } = params ?? {};
    const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
    processSchema(schema, ctx);
    extractDefs(ctx, schema);
    return finalize(ctx, schema);
  };
  const narrowMin = (agg, key, value) => {
    if (agg[key] === void 0 || value > agg[key])
      agg[key] = value;
  };
  const narrowMax = (agg, key, value) => {
    if (agg[key] === void 0 || value < agg[key])
      agg[key] = value;
  };
  const narrowBoth = (agg, value) => {
    narrowMin(agg, "minimum", value);
    narrowMax(agg, "maximum", value);
  };
  const addDivisor = (agg, value) => {
    agg.multipleOf ?? (agg.multipleOf = []);
    if (!agg.multipleOf.includes(value))
      agg.multipleOf.push(value);
  };
  const addPattern = (agg, pattern) => {
    agg.patterns ?? (agg.patterns = /* @__PURE__ */ new Set());
    agg.patterns.add(pattern);
  };
  const intersectMime = (agg, mime) => {
    agg.mime = agg.mime ? agg.mime.filter((m2) => mime.includes(m2)) : [...mime];
  };
  const setFormat = (agg, format) => {
    agg.format = format;
    if (format.includes("int"))
      agg.isInt = true;
  };
  const minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
  const maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
  const formatContributor = (ranges) => (agg, def) => {
    setFormat(agg, def.format);
    const [minimum, maximum] = ranges[def.format];
    narrowMin(agg, "minimum", minimum);
    narrowMax(agg, "maximum", maximum);
  };
  const contributors = {
    greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
    less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
    multiple_of: (agg, def) => addDivisor(agg, def.value),
    number_format: formatContributor(NUMBER_FORMAT_RANGES),
    bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
    min_length: minContributor,
    max_length: maxContributor,
    length_equals: (agg, def) => narrowBoth(agg, def.length),
    min_size: minContributor,
    max_size: maxContributor,
    size_equals: (agg, def) => narrowBoth(agg, def.size),
    string_format: (agg, def) => {
      setFormat(agg, def.format);
      if (def.pattern)
        addPattern(agg, def.pattern);
      if (def.format === "base64" || def.format === "base64url")
        agg.contentEncoding = def.format;
      if (def.local || def.precision === -1)
        agg.laxFormat = true;
    },
    mime_type: (agg, def) => intersectMime(agg, def.mime)
  };
  function aggregateChecks(schema) {
    const agg = {};
    const def = schema._zod.def;
    const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
    for (const ch of list)
      contributors[ch._zod.def.check]?.(agg, ch._zod.def);
    const bag = schema._zod.bag;
    if (bag.minimum !== void 0)
      narrowMin(agg, "minimum", bag.minimum);
    if (bag.exclusiveMinimum !== void 0)
      narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
    if (bag.maximum !== void 0)
      narrowMax(agg, "maximum", bag.maximum);
    if (bag.exclusiveMaximum !== void 0)
      narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
    if (bag.multipleOf !== void 0)
      addDivisor(agg, bag.multipleOf);
    if (bag.format !== void 0) {
      agg.format ?? (agg.format = bag.format);
      if (bag.format.includes("int"))
        agg.isInt = true;
    }
    if (bag.mime)
      intersectMime(agg, bag.mime);
    for (const pattern of bag.patterns ?? [])
      addPattern(agg, pattern);
    return agg;
  }
  const formatMap = {
    guid: "uuid",
    url: "uri",
    datetime: "date-time",
    json_string: "json-string",
    regex: ""
    // do not set
  };
  const exactPatterns = /* @__PURE__ */ new Map([
    [base64Charset, base64],
    [base64urlCharset, base64url]
  ]);
  const exactPattern = (p) => exactPatterns.get(p) ?? p;
  const stringProcessor = (schema, ctx, _json, _params) => {
    const json = _json;
    json.type = "string";
    const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
    if (typeof minimum === "number")
      json.minLength = minimum;
    if (typeof maximum === "number")
      json.maxLength = maximum;
    if (format) {
      json.format = formatMap[format] ?? format;
      if (json.format === "")
        delete json.format;
      if (format === "time" || laxFormat) {
        delete json.format;
      }
    }
    if (contentEncoding)
      json.contentEncoding = contentEncoding;
    if (patterns && patterns.size > 0) {
      const patternList = [...patterns].map(exactPattern);
      if (patternList.length === 1)
        json.pattern = patternList[0].source;
      else if (patternList.length > 1) {
        json.allOf = [
          ...patternList.map((regex) => ({
            ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
            pattern: regex.source
          }))
        ];
      }
    }
  };
  const numberProcessor = (schema, ctx, _json, params) => {
    const json = _json;
    const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
    json.type = isInt ? "integer" : "number";
    const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
    const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
    const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
    if (exMin) {
      if (legacy) {
        json.minimum = exclusiveMinimum;
        json.exclusiveMinimum = true;
      } else {
        json.exclusiveMinimum = exclusiveMinimum;
      }
    } else if (typeof minimum === "number") {
      json.minimum = minimum;
    }
    if (exMax) {
      if (legacy) {
        json.maximum = exclusiveMaximum;
        json.exclusiveMaximum = true;
      } else {
        json.exclusiveMaximum = exclusiveMaximum;
      }
    } else if (typeof maximum === "number") {
      json.maximum = maximum;
    }
    if (multipleOf) {
      const divisors = /* @__PURE__ */ new Set();
      for (const divisor of multipleOf) {
        if (Number.isFinite(divisor) && divisor !== 0)
          divisors.add(Math.abs(divisor));
        else
          handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
      }
      const [first, ...rest] = divisors;
      if (first !== void 0)
        json.multipleOf = first;
      if (rest.length)
        json.allOf = [...json.allOf ?? [], ...rest.map((m2) => ({ multipleOf: m2 }))];
    }
  };
  const booleanProcessor = (_schema, _ctx, json, _params) => {
    json.type = "boolean";
  };
  const nullProcessor = (_schema, ctx, json, _params) => {
    if (ctx.target === "openapi-3.0") {
      json.type = "string";
      json.nullable = true;
      json.enum = [null];
    } else {
      json.type = "null";
    }
  };
  const undefinedProcessor = (schema, ctx, json, params) => {
    handleUnrepresentable(schema, ctx, json, params, "Undefined cannot be represented in JSON Schema");
  };
  const neverProcessor = (_schema, _ctx, json, _params) => {
    json.not = {};
  };
  const unknownProcessor = (_schema, _ctx, _json, _params) => {
  };
  const enumProcessor = (schema, _ctx, json, _params) => {
    const def = schema._zod.def;
    const values = getEnumValues(def.entries);
    if (values.length === 0) {
      json.not = {};
      return;
    }
    if (values.every((v) => typeof v === "number"))
      json.type = "number";
    if (values.every((v) => typeof v === "string"))
      json.type = "string";
    json.enum = values;
  };
  const literalProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    if (def.values.length === 0) {
      json.not = {};
      return;
    }
    const vals = [];
    for (const val of def.values) {
      if (val === void 0) {
        if (handleUnrepresentable(schema, ctx, json, params, "Literal `undefined` cannot be represented in JSON Schema"))
          return;
      } else if (typeof val === "bigint") {
        if (handleUnrepresentable(schema, ctx, json, params, "BigInt literals cannot be represented in JSON Schema"))
          return;
        vals.push(Number(val));
      } else {
        vals.push(val);
      }
    }
    if (vals.length === 0) ;
    else if (vals.length === 1) {
      const val = vals[0];
      json.type = val === null ? "null" : typeof val;
      if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
        json.enum = [val];
      } else {
        json.const = val;
      }
    } else {
      if (vals.every((v) => typeof v === "number"))
        json.type = "number";
      if (vals.every((v) => typeof v === "string"))
        json.type = "string";
      if (vals.every((v) => typeof v === "boolean"))
        json.type = "boolean";
      if (vals.every((v) => v === null))
        json.type = "null";
      json.enum = vals;
    }
  };
  const customProcessor = (schema, ctx, json, params) => {
    handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
  };
  const transformProcessor = (schema, ctx, json, params) => {
    handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
  };
  const arrayProcessor = (schema, ctx, _json, params) => {
    const json = _json;
    const def = schema._zod.def;
    const { minimum, maximum } = aggregateChecks(schema);
    if (typeof minimum === "number")
      json.minItems = minimum;
    if (typeof maximum === "number")
      json.maxItems = maximum;
    json.type = "array";
    json.items = processSchema(def.element, ctx, {
      ...params,
      path: [...params.path, "items"]
    });
  };
  function inputOptin(schema) {
    const def = schema._zod.def;
    if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) {
      return inputOptin(def.out);
    }
    if (def.type === "catch") {
      return inputOptin(def.innerType);
    }
    return schema._zod.optin;
  }
  const objectProcessor = (schema, ctx, _json, params) => {
    const json = _json;
    const def = schema._zod.def;
    const shape = def.shape;
    const symbolKeys = Object.getOwnPropertySymbols(shape);
    if (symbolKeys.length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) {
      return;
    }
    json.type = "object";
    json.properties = {};
    for (const key in shape) {
      assignProp(json.properties, key, processSchema(shape[key], ctx, {
        ...params,
        path: [...params.path, "properties", key]
      }));
    }
    const requiredKeys = [];
    for (const key of Object.keys(shape)) {
      const field = def.shape[key];
      if (ctx.io === "input" ? inputOptin(field) === void 0 : field._zod.optout === void 0) {
        requiredKeys.push(key);
      }
    }
    if (requiredKeys.length > 0) {
      json.required = requiredKeys;
    }
    if (def.catchall?._zod.def.type === "never") {
      json.additionalProperties = false;
    } else if (!def.catchall) {
      if (ctx.io === "output")
        json.additionalProperties = false;
    } else if (def.catchall) {
      json.additionalProperties = processSchema(def.catchall, ctx, {
        ...params,
        path: [...params.path, "additionalProperties"]
      });
    }
  };
  const unionProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    const isExclusive = def.inclusive === false;
    const options = def.options.map((x, i) => processSchema(x, ctx, {
      ...params,
      path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
    }));
    if (isExclusive) {
      json.oneOf = options;
    } else {
      json.anyOf = options;
    }
  };
  const intersectionProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    const a = processSchema(def.left, ctx, {
      ...params,
      path: [...params.path, "allOf", 0]
    });
    const b = processSchema(def.right, ctx, {
      ...params,
      path: [...params.path, "allOf", 1]
    });
    const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
    const allOf = [
      ...isSimpleIntersection(a) ? a.allOf : [a],
      ...isSimpleIntersection(b) ? b.allOf : [b]
    ];
    json.allOf = allOf;
    ctx.intersections.push(allOf);
  };
  function stringifyKeyNames(bySchema, json, visited) {
    if (json.$ref) {
      if (visited.has(json))
        return json;
      visited.add(json);
      const def = bySchema.get(json)?.def;
      if (!def)
        return json;
      const inlined = stringifyKeyNames(bySchema, def, visited);
      return inlined === def ? json : inlined;
    }
    for (const keyword of ["anyOf", "oneOf"]) {
      const branches = json[keyword];
      if (!Array.isArray(branches))
        continue;
      const mapped = branches.map((branch) => stringifyKeyNames(bySchema, branch, visited));
      if (mapped.some((branch, i) => branch !== branches[i]))
        json = { ...json, [keyword]: mapped };
    }
    const types = Array.isArray(json.type) ? json.type : [json.type];
    const numericType = !types.includes("string") && types.some((t) => t === "number" || t === "integer");
    const values = json.enum ?? (json.const !== void 0 ? [json.const] : void 0);
    if (!numericType && !values?.some((v) => typeof v === "number"))
      return json;
    const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf, format, id, ...rest } = json;
    if (rest.enum)
      rest.enum = rest.enum.map((v) => typeof v === "number" ? String(v) : v);
    else if (typeof rest.const === "number")
      rest.const = String(rest.const);
    if (!numericType)
      return rest;
    rest.type = "string";
    if (!values)
      rest.pattern = (types.includes("number") ? number$2 : integer).source;
    return rest;
  }
  const pendingRecords = /* @__PURE__ */ new WeakMap();
  function rewriteKeyNames(ctx) {
    const bySchema = /* @__PURE__ */ new Map();
    for (const entry2 of ctx.seen.values()) {
      if (entry2.def && !bySchema.has(entry2.schema))
        bySchema.set(entry2.schema, entry2);
    }
    const rewrites = /* @__PURE__ */ new Map();
    for (const record2 of pendingRecords.get(ctx) ?? []) {
      const seen = ctx.seen.get(record2);
      const names = (seen?.def ?? seen?.schema)?.propertyNames;
      if (!names || names === true || rewrites.has(names))
        continue;
      const rewritten = stringifyKeyNames(bySchema, names, /* @__PURE__ */ new Set());
      if (rewritten !== names)
        rewrites.set(names, rewritten);
    }
    if (!rewrites.size)
      return;
    for (const entry2 of ctx.seen.values()) {
      for (const carrier of [entry2.schema, entry2.def]) {
        const rewritten = carrier && rewrites.get(carrier.propertyNames);
        if (rewritten)
          carrier.propertyNames = rewritten;
      }
    }
  }
  const recordProcessor = (schema, ctx, _json, params) => {
    const json = _json;
    const def = schema._zod.def;
    json.type = "object";
    const keyType = def.keyType;
    const patterns = aggregateChecks(keyType).patterns;
    if (def.mode === "loose" && patterns && patterns.size > 0) {
      const valueSchema = processSchema(def.valueType, ctx, {
        ...params,
        path: [...params.path, "patternProperties", "*"]
      });
      json.patternProperties = {};
      for (const pattern of patterns) {
        assignProp(json.patternProperties, exactPattern(pattern).source, valueSchema);
      }
    } else {
      if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
        json.propertyNames = processSchema(def.keyType, ctx, {
          ...params,
          path: [...params.path, "propertyNames"]
        });
        let pending = pendingRecords.get(ctx);
        if (!pending) {
          pending = [];
          pendingRecords.set(ctx, pending);
          ctx.deferred.push(() => rewriteKeyNames(ctx));
        }
        pending.push(schema);
      }
      json.additionalProperties = processSchema(def.valueType, ctx, {
        ...params,
        path: [...params.path, "additionalProperties"]
      });
    }
    const keyValues = keyType._zod.values;
    const omittableOnInput = ctx.io === "input" && inputOptin(def.valueType) !== void 0;
    if (keyValues && !def.partial && !omittableOnInput) {
      const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
      if (validKeyValues.length > 0) {
        json.required = validKeyValues.map(String);
      }
    }
  };
  const nullableProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    const inner = processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    if (ctx.target === "openapi-3.0") {
      seen.ref = def.innerType;
      json.nullable = true;
    } else {
      json.anyOf = [inner, { type: "null" }];
    }
  };
  const nonoptionalProcessor = (schema, ctx, _json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
  };
  const UNREPRESENTABLE_DEFAULT = /* @__PURE__ */ Symbol();
  function serializeDefaultValue(value, schema, ctx, json, params) {
    let unrepresentable = false;
    const serialized = JSON.stringify(value, (_, val) => {
      if (typeof val !== "bigint")
        return val;
      unrepresentable = true;
      return null;
    });
    if (!unrepresentable)
      return JSON.parse(serialized);
    handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema");
    return UNREPRESENTABLE_DEFAULT;
  }
  const defaultProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
    if (value !== UNREPRESENTABLE_DEFAULT)
      json.default = value;
  };
  const prefaultProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    if (ctx.io !== "input")
      return;
    const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
    if (value !== UNREPRESENTABLE_DEFAULT)
      json._prefault = value;
  };
  const catchProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    let catchValue;
    try {
      catchValue = def.catchValue(void 0);
    } catch {
      handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
      return;
    }
    json.default = catchValue;
  };
  const pipeProcessor = (schema, ctx, _json, params) => {
    const def = schema._zod.def;
    const inIsTransform = def.in._zod.traits.has("$ZodTransform");
    const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
    processSchema(innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = innerType;
  };
  const readonlyProcessor = (schema, ctx, json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
    json.readOnly = true;
  };
  const optionalProcessor = (schema, ctx, _json, params) => {
    const def = schema._zod.def;
    processSchema(def.innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = def.innerType;
  };
  const lazyProcessor = (schema, ctx, _json, params) => {
    const innerType = schema._zod.innerType;
    processSchema(innerType, ctx, params);
    const seen = ctx.seen.get(schema);
    seen.ref = innerType;
  };
  const _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
  function _lazyMethod(proto, key, make) {
    Object.defineProperty(proto, key, {
      configurable: true,
      enumerable: false,
      get() {
        const value = make(this);
        Object.defineProperty(this, key, { value, configurable: true, writable: true });
        return value;
      },
      set(value) {
        Object.defineProperty(this, key, { value, configurable: true, writable: true });
      }
    });
  }
  const initializer = (inst, issues) => {
    $ZodError.init(inst, issues);
    inst.name = "ZodError";
    const proto = Object.getPrototypeOf(inst);
    if (_installedErrorProtos.has(proto))
      return;
    _installedErrorProtos.add(proto);
    _lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper));
    _lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper));
    _lazyMethod(proto, "addIssue", (self) => (issue2) => {
      self.issues.push(issue2);
      self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
    });
    _lazyMethod(proto, "addIssues", (self) => (issues2) => {
      self.issues.push(...issues2);
      self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
    });
    Object.defineProperty(proto, "isEmpty", {
      configurable: true,
      enumerable: false,
      get() {
        return this.issues.length === 0;
      }
    });
  };
  const ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer, void 0, {
    Parent: Error
  });
  const parse = /* @__PURE__ */ _parse(ZodRealError);
  const parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
  const safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
  const safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
  const encode = /* @__PURE__ */ _encode(ZodRealError);
  const decode = /* @__PURE__ */ _decode(ZodRealError);
  const encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
  const decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
  const safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
  const safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
  const safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
  const safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);
  function _ensureDefaultLocale() {
    if (!globalConfig.localeError)
      config(en());
  }
  function _ensureDefaultMemoizer() {
    if (!globalConfig.memoizer)
      config({ memoizer: memoizer() });
  }
  const ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
    _ensureDefaultLocale();
    $ZodType.init(inst, def);
    inst.def = def;
    inst.type = def.type;
    return inst;
  }, {
    check(...chks) {
      const def = this.def;
      return this.clone(mergeDefs(def, {
        checks: [
          ...def.checks ?? [],
          ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
        ]
      }), { parent: true });
    },
    with(...chks) {
      return this.check(...chks);
    },
    clone(def, params) {
      return clone(this, def, params);
    },
    brand() {
      return this;
    },
    register(reg, meta) {
      reg.add(this, meta);
      return this;
    },
    refine(check, params) {
      return this.check(refine(check, params));
    },
    superRefine(refinement, params) {
      return this.check(superRefine(refinement, params));
    },
    overwrite(fn) {
      return this.check(/* @__PURE__ */ _overwrite(fn));
    },
    optional() {
      return optional(this);
    },
    exactOptional() {
      return exactOptional(this);
    },
    nullable() {
      return nullable(this);
    },
    nullish() {
      return optional(nullable(this));
    },
    nonoptional(params) {
      return nonoptional(this, params);
    },
    array() {
      return array(this);
    },
    or(arg) {
      return union([this, arg]);
    },
    and(arg) {
      return intersection(this, arg);
    },
    transform(tx) {
      return pipe(this, transform(tx));
    },
    default(d) {
      return _default(this, d);
    },
    prefault(d) {
      return prefault(this, d);
    },
    catch(params) {
      return _catch(this, params);
    },
    pipe(target) {
      return pipe(this, target);
    },
    readonly() {
      return readonly(this);
    },
    describe(description) {
      const cl = this.clone();
      globalRegistry.add(cl, { description });
      return cl;
    },
    meta(...args) {
      if (args.length === 0)
        return globalRegistry.get(this);
      const cl = this.clone();
      globalRegistry.add(cl, args[0]);
      return cl;
    },
    isOptional() {
      return this.safeParse(void 0).success;
    },
    isNullable() {
      return this.safeParse(null).success;
    },
    apply(fn, ...args) {
      return args.length === 0 ? fn(this) : fn(this, ...args);
    },
    // Overrides core's `~standard` to add `jsonSchema`. Must stay a prototype entry: redefining it per instance demotes instances to dictionary mode.
    get "~standard"() {
      return hide(this, "~standard", {
        ...standardProps(this),
        jsonSchema: {
          input: createStandardJSONSchemaMethod(this, "input"),
          output: createStandardJSONSchemaMethod(this, "output")
        }
      });
    },
    set "~standard"(value) {
      own(this, "~standard", value);
    },
    parse: function _parse2(data, params) {
      return parse(this, data, params, { callee: _parse2 });
    },
    parseAsync: async function _parseAsync2(data, params) {
      return await parseAsync(this, data, params, { callee: _parseAsync2 });
    },
    safeParse(data, params) {
      return safeParse(this, data, params);
    },
    async safeParseAsync(data, params) {
      return safeParseAsync(this, data, params);
    },
    // `spa` is an alias: same function object as `safeParseAsync`, as before.
    get spa() {
      return this?.safeParseAsync;
    },
    set spa(value) {
      own(this, "spa", value);
    },
    validate(data, params) {
      return validate(this, data, params);
    },
    validateAsync(data, params) {
      return validateAsync$1(this, data, params);
    },
    encode: function _encode2(data, params) {
      return encode(this, data, params, { callee: _encode2 });
    },
    decode: function _decode2(data, params) {
      return decode(this, data, params, { callee: _decode2 });
    },
    encodeAsync: async function _encodeAsync2(data, params) {
      return await encodeAsync(this, data, params, { callee: _encodeAsync2 });
    },
    decodeAsync: async function _decodeAsync2(data, params) {
      return await decodeAsync(this, data, params, { callee: _decodeAsync2 });
    },
    safeEncode(data, params) {
      return safeEncode(this, data, params);
    },
    safeDecode(data, params) {
      return safeDecode(this, data, params);
    },
    async safeEncodeAsync(data, params) {
      return safeEncodeAsync(this, data, params);
    },
    async safeDecodeAsync(data, params) {
      return safeDecodeAsync(this, data, params);
    },
    toJSONSchema(params) {
      return createToJSONSchemaMethod(this, {})(params);
    },
    // Reads through to the registry on every access, so it must not cache.
    get description() {
      return globalRegistry.get(this)?.description;
    },
    // No setter: `schema._def = x` throws, as it did when `_def` was a non-writable own property.
    get _def() {
      return this._zod.def;
    }
  });
  const _ZodString = /* @__PURE__ */ $constructor(
    "_ZodString",
    (inst, def) => {
      $ZodString.init(inst, def);
      ZodType.init(inst, def);
      inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json);
    },
    /* @__PURE__ */ derived({
      format: (inst) => aggregateChecks(inst).format ?? null,
      minLength: (inst) => aggregateChecks(inst).minimum ?? null,
      maxLength: (inst) => aggregateChecks(inst).maximum ?? null
    }, {
      regex(...args) {
        return this.check(/* @__PURE__ */ _regex(...args));
      },
      includes(...args) {
        return this.check(/* @__PURE__ */ _includes(...args));
      },
      startsWith(...args) {
        return this.check(/* @__PURE__ */ _startsWith(...args));
      },
      endsWith(...args) {
        return this.check(/* @__PURE__ */ _endsWith(...args));
      },
      min(...args) {
        return this.check(/* @__PURE__ */ _minLength(...args));
      },
      max(...args) {
        return this.check(/* @__PURE__ */ _maxLength(...args));
      },
      length(...args) {
        return this.check(/* @__PURE__ */ _length(...args));
      },
      nonempty(...args) {
        return this.check(/* @__PURE__ */ _minLength(1, ...args));
      },
      lowercase(params) {
        return this.check(/* @__PURE__ */ _lowercase(params));
      },
      uppercase(params) {
        return this.check(/* @__PURE__ */ _uppercase(params));
      },
      trim() {
        return this.check(/* @__PURE__ */ _trim());
      },
      normalize(...args) {
        return this.check(/* @__PURE__ */ _normalize(...args));
      },
      toLowerCase() {
        return this.check(/* @__PURE__ */ _toLowerCase());
      },
      toUpperCase() {
        return this.check(/* @__PURE__ */ _toUpperCase());
      },
      slugify() {
        return this.check(/* @__PURE__ */ _slugify());
      }
    })
  );
  const ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
    $ZodString.init(inst, def);
    _ZodString.init(inst, def);
  }, {
    email(params) {
      return this.check(/* @__PURE__ */ _email(ZodEmail, params));
    },
    url(params) {
      return this.check(/* @__PURE__ */ _url(ZodURL, params));
    },
    jwt(params) {
      return this.check(/* @__PURE__ */ _jwt(ZodJWT, params));
    },
    emoji(params) {
      return this.check(/* @__PURE__ */ _emoji(ZodEmoji, params));
    },
    guid(params) {
      return this.check(/* @__PURE__ */ _guid(ZodGUID, params));
    },
    uuid(params) {
      return this.check(/* @__PURE__ */ _uuid(ZodUUID, params));
    },
    uuidv4(params) {
      return this.check(/* @__PURE__ */ _uuidv4(ZodUUID, params));
    },
    uuidv6(params) {
      return this.check(/* @__PURE__ */ _uuidv6(ZodUUID, params));
    },
    uuidv7(params) {
      return this.check(/* @__PURE__ */ _uuidv7(ZodUUID, params));
    },
    nanoid(params) {
      return this.check(/* @__PURE__ */ _nanoid(ZodNanoID, params));
    },
    cuid(params) {
      return this.check(/* @__PURE__ */ _cuid(ZodCUID, params));
    },
    cuid2(params) {
      return this.check(/* @__PURE__ */ _cuid2(ZodCUID2, params));
    },
    ulid(params) {
      return this.check(/* @__PURE__ */ _ulid(ZodULID, params));
    },
    base64(params) {
      return this.check(/* @__PURE__ */ _base64(ZodBase64, params));
    },
    base64url(params) {
      return this.check(/* @__PURE__ */ _base64url(ZodBase64URL, params));
    },
    xid(params) {
      return this.check(/* @__PURE__ */ _xid(ZodXID, params));
    },
    ksuid(params) {
      return this.check(/* @__PURE__ */ _ksuid(ZodKSUID, params));
    },
    ipv4(params) {
      return this.check(/* @__PURE__ */ _ipv4(ZodIPv4, params));
    },
    ipv6(params) {
      return this.check(/* @__PURE__ */ _ipv6(ZodIPv6, params));
    },
    cidrv4(params) {
      return this.check(/* @__PURE__ */ _cidrv4(ZodCIDRv4, params));
    },
    cidrv6(params) {
      return this.check(/* @__PURE__ */ _cidrv6(ZodCIDRv6, params));
    },
    e164(params) {
      return this.check(/* @__PURE__ */ _e164(ZodE164, params));
    },
    datetime(params) {
      return this.check(/* @__PURE__ */ _isoDateTime(ZodISODateTime, params));
    },
    date(params) {
      return this.check(/* @__PURE__ */ _isoDate(ZodISODate, params));
    },
    time(params) {
      return this.check(/* @__PURE__ */ _isoTime(ZodISOTime, params));
    },
    duration(params) {
      return this.check(/* @__PURE__ */ _isoDuration(ZodISODuration, params));
    }
  });
  function string(params) {
    return /* @__PURE__ */ _string(ZodString, params);
  }
  const ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
    $ZodStringFormat.init(inst, def);
    _ZodString.init(inst, def);
  });
  const ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
    $ZodISODateTime.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
    $ZodISODate.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
    $ZodISOTime.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
    $ZodISODuration.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
    $ZodEmail.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
    $ZodGUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
    $ZodUUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
    $ZodURL.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
    $ZodEmoji.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
    $ZodNanoID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
    $ZodCUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
    $ZodCUID2.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
    $ZodULID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
    $ZodXID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
    $ZodKSUID.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
    $ZodIPv4.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
    $ZodIPv6.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
    $ZodCIDRv4.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
    $ZodCIDRv6.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
    $ZodBase64.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
    $ZodBase64URL.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
    $ZodE164.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
    $ZodJWT.init(inst, def);
    ZodStringFormat.init(inst, def);
  });
  const ZodNumber = /* @__PURE__ */ $constructor(
    "ZodNumber",
    (inst, def) => {
      $ZodNumber.init(inst, def);
      ZodType.init(inst, def);
      inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
      inst.isFinite = true;
    },
    /* @__PURE__ */ derived({
      minValue: (inst) => {
        const { minimum, exclusiveMinimum } = aggregateChecks(inst);
        return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
      },
      maxValue: (inst) => {
        const { maximum, exclusiveMaximum } = aggregateChecks(inst);
        return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
      },
      isInt: (inst) => {
        const { isInt, multipleOf } = aggregateChecks(inst);
        return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
      },
      format: (inst) => aggregateChecks(inst).format ?? null
    }, {
      gt(value, params) {
        return this.check(/* @__PURE__ */ _gt(value, params));
      },
      gte(value, params) {
        return this.check(/* @__PURE__ */ _gte(value, params));
      },
      min(value, params) {
        return this.check(/* @__PURE__ */ _gte(value, params));
      },
      lt(value, params) {
        return this.check(/* @__PURE__ */ _lt(value, params));
      },
      lte(value, params) {
        return this.check(/* @__PURE__ */ _lte(value, params));
      },
      max(value, params) {
        return this.check(/* @__PURE__ */ _lte(value, params));
      },
      int(params) {
        return this.check(int(params));
      },
      safe(params) {
        return this.check(int(params));
      },
      positive(params) {
        return this.check(/* @__PURE__ */ _gt(0, params));
      },
      nonnegative(params) {
        return this.check(/* @__PURE__ */ _gte(0, params));
      },
      negative(params) {
        return this.check(/* @__PURE__ */ _lt(0, params));
      },
      nonpositive(params) {
        return this.check(/* @__PURE__ */ _lte(0, params));
      },
      multipleOf(value, params) {
        return this.check(/* @__PURE__ */ _multipleOf(value, params));
      },
      step(value, params) {
        return this.check(/* @__PURE__ */ _multipleOf(value, params));
      },
      finite() {
        return this;
      }
    })
  );
  function number$1(params) {
    return /* @__PURE__ */ _number(ZodNumber, params);
  }
  const ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
    $ZodNumberFormat.init(inst, def);
    ZodNumber.init(inst, def);
  });
  function int(params) {
    return /* @__PURE__ */ _int(ZodNumberFormat, params);
  }
  const ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
    $ZodBoolean.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json);
  });
  function boolean(params) {
    return /* @__PURE__ */ _boolean(ZodBoolean, params);
  }
  const ZodUndefined = /* @__PURE__ */ $constructor("ZodUndefined", (inst, def) => {
    $ZodUndefined.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => undefinedProcessor(inst, ctx, json, params);
  });
  function _undefined(params) {
    return /* @__PURE__ */ _undefined$1(ZodUndefined, params);
  }
  const ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
    $ZodNull.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json);
  });
  function _null(params) {
    return /* @__PURE__ */ _null$1(ZodNull, params);
  }
  const ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
    $ZodUnknown.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor();
  });
  function unknown() {
    return /* @__PURE__ */ _unknown(ZodUnknown);
  }
  const ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
    $ZodNever.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json);
  });
  function never(params) {
    return /* @__PURE__ */ _never(ZodNever, params);
  }
  const ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodArray.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
    inst.element = def.element;
  }, {
    min(n, params) {
      return this.check(/* @__PURE__ */ _minLength(n, params));
    },
    nonempty(params) {
      return this.check(/* @__PURE__ */ _minLength(1, params));
    },
    max(n, params) {
      return this.check(/* @__PURE__ */ _maxLength(n, params));
    },
    length(n, params) {
      return this.check(/* @__PURE__ */ _length(n, params));
    },
    unwrap() {
      return this.element;
    }
  });
  function array(element, params) {
    return /* @__PURE__ */ _array(ZodArray, element, params);
  }
  const ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodObjectJIT.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
    installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
  }, {
    keyof() {
      return _enum(Object.keys(this._zod.def.shape));
    },
    catchall(catchall) {
      return this.clone(mergeDefs(this._zod.def, { catchall }));
    },
    passthrough() {
      return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
    },
    loose() {
      return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
    },
    strict() {
      return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
    },
    strip() {
      return this.clone(mergeDefs(this._zod.def, { catchall: void 0 }));
    },
    extend(incoming) {
      return extend(this, incoming);
    },
    safeExtend(incoming) {
      return safeExtend(this, incoming);
    },
    merge(other) {
      return merge(this, other);
    },
    pick(mask) {
      return pick(this, mask);
    },
    omit(mask) {
      return omit(this, mask);
    },
    partial(...args) {
      return partial(ZodOptional, this, args[0]);
    },
    exactPartial(...args) {
      return partial(ZodExactOptional, this, args[0], "exactPartial");
    },
    required(...args) {
      return required(ZodNonOptional, this, args[0]);
    }
  });
  function object(shape, params) {
    const def = {
      type: "object",
      shape: shape ?? {},
      ...normalizeParams(params)
    };
    return new ZodObject(def);
  }
  function strictObject(shape, params) {
    return new ZodObject({
      type: "object",
      shape,
      catchall: never(),
      ...normalizeParams(params)
    });
  }
  const ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
    $ZodUnion.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
    inst.options = def.options;
  });
  function union(options, params) {
    return new ZodUnion({
      type: "union",
      options,
      ...normalizeParams(params)
    });
  }
  const ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodDiscriminatedUnion", (inst, def) => {
    ZodUnion.init(inst, def);
    $ZodDiscriminatedUnion.init(inst, def);
  });
  function discriminatedUnion(discriminator, options, params) {
    return new ZodDiscriminatedUnion({
      type: "union",
      options,
      discriminator,
      ...normalizeParams(params)
    });
  }
  const ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
    $ZodIntersection.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
  });
  function intersection(left, right) {
    return new ZodIntersection({
      type: "intersection",
      left,
      right
    });
  }
  const ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodRecord.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
    inst.keyType = def.keyType;
    inst.valueType = def.valueType;
  });
  function record(keyType, valueType, params) {
    if (!valueType || !valueType._zod) {
      return new ZodRecord({
        type: "record",
        keyType: string(),
        valueType: keyType,
        ...normalizeParams(valueType)
      });
    }
    return new ZodRecord({
      type: "record",
      keyType,
      valueType,
      ...normalizeParams(params)
    });
  }
  const ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
    $ZodEnum.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json);
    inst.enum = def.entries;
    inst.options = [...inst._zod.values];
    const keys = new Set(Object.keys(def.entries));
    inst.extract = (values, params) => {
      const newEntries = {};
      for (const value of values) {
        if (keys.has(value)) {
          newEntries[value] = def.entries[value];
        } else
          throw new Error(`Key ${value} not found in enum`);
      }
      return new ZodEnum({
        ...def,
        checks: [],
        ...normalizeParams(params),
        entries: newEntries
      });
    };
    inst.exclude = (values, params) => {
      const newEntries = { ...def.entries };
      for (const value of values) {
        if (keys.has(value)) {
          delete newEntries[value];
        } else
          throw new Error(`Key ${value} not found in enum`);
      }
      return new ZodEnum({
        ...def,
        checks: [],
        ...normalizeParams(params),
        entries: newEntries
      });
    };
  });
  function _enum(values, params) {
    const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
    return new ZodEnum({
      type: "enum",
      entries,
      ...normalizeParams(params)
    });
  }
  const ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
    $ZodLiteral.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
    inst.values = new Set(def.values);
    Object.defineProperty(inst, "value", {
      get() {
        if (def.values.length > 1) {
          throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
        }
        return def.values[0];
      }
    });
  });
  function literal(value, params) {
    return new ZodLiteral({
      type: "literal",
      values: Array.isArray(value) ? value : [value],
      ...normalizeParams(params)
    });
  }
  const ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
    _ensureDefaultMemoizer();
    $ZodTransform.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
    inst._zod.parse = (payload, _ctx) => {
      if (_ctx.direction === "backward") {
        throw new $ZodEncodeError(inst.constructor.name);
      }
      payload.addIssue = (issue$1) => {
        if (typeof issue$1 === "string") {
          payload.issues.push(issue(issue$1, payload.value, def));
        } else {
          const _issue = issue$1;
          if (_issue.fatal)
            _issue.continue = false;
          _issue.code ?? (_issue.code = "custom");
          if (!("input" in _issue))
            _issue.input = payload.value;
          _issue.inst ?? (_issue.inst = inst);
          payload.issues.push(issue(_issue));
        }
      };
      const output = def.transform(payload.value, payload);
      if (output instanceof Promise) {
        return output.then((output2) => {
          payload.value = output2;
          return payload;
        });
      }
      payload.value = output;
      return payload;
    };
  });
  function transform(fn) {
    return new ZodTransform({
      type: "transform",
      transform: fn
    });
  }
  const ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
    $ZodOptional.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function optional(innerType) {
    return new ZodOptional({
      type: "optional",
      innerType
    });
  }
  const ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
    $ZodExactOptional.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function exactOptional(innerType) {
    return new ZodExactOptional({
      type: "optional",
      innerType
    });
  }
  const ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
    $ZodNullable.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function nullable(innerType) {
    return new ZodNullable({
      type: "nullable",
      innerType
    });
  }
  const ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
    $ZodDefault.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
    inst.removeDefault = inst.unwrap;
  });
  function _default(innerType, defaultValue) {
    return new ZodDefault({
      type: "default",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
      }
    });
  }
  const ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
    $ZodPrefault.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function prefault(innerType, defaultValue) {
    return new ZodPrefault({
      type: "prefault",
      innerType,
      get defaultValue() {
        return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
      }
    });
  }
  const ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
    $ZodNonOptional.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function nonoptional(innerType, params) {
    return new ZodNonOptional({
      type: "nonoptional",
      innerType,
      ...normalizeParams(params)
    });
  }
  const ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
    $ZodCatch.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
    inst.removeCatch = inst.unwrap;
  });
  function _catch(innerType, catchValue) {
    return new ZodCatch({
      type: "catch",
      innerType,
      catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
    });
  }
  const ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
    $ZodPipe.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
    inst.in = def.in;
    inst.out = def.out;
  });
  function pipe(in_, out) {
    return new ZodPipe({
      type: "pipe",
      in: in_,
      out
      // ...util.normalizeParams(params),
    });
  }
  const ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
    $ZodReadonly.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.innerType;
  });
  function readonly(innerType) {
    return new ZodReadonly({
      type: "readonly",
      innerType
    });
  }
  const ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
    $ZodLazy.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => lazyProcessor(inst, ctx, json, params);
    inst.unwrap = () => inst._zod.def.getter();
  });
  function lazy(getter) {
    return new ZodLazy({
      type: "lazy",
      getter
    });
  }
  const ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
    $ZodCustom.init(inst, def);
    ZodType.init(inst, def);
    inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
  });
  function refine(fn, _params = {}) {
    return /* @__PURE__ */ _refine(ZodCustom, fn, _params);
  }
  function superRefine(fn, params) {
    return /* @__PURE__ */ _superRefine(fn, params);
  }
  const PERSONAL_ID_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  const PERSONAL_ID_MAX_LENGTH = 48;
  const personalIdSchema = string().min(2).max(PERSONAL_ID_MAX_LENGTH).regex(PERSONAL_ID_PATTERN);
  const PERSONAL_PLUGIN_PREFIX = "personal-";
  const INSTALLED_PLUGIN_PREFIX = "installed-";
  const PERSONAL_STORE_VALUE_MAX_BYTES = 262144;
  const PERSONAL_STORE_KEY_MAX_LENGTH = 128;
  const storeValueSchema$1 = lazy(
    () => union([
      _null(),
      boolean(),
      number$1().finite(),
      string(),
      array(storeValueSchema$1),
      record(string(), storeValueSchema$1)
    ])
  );
  const storeKeySchema = string().min(1).max(PERSONAL_STORE_KEY_MAX_LENGTH);
  const draftFlag = literal(true).optional();
  const personalStoreRequestSchema = discriminatedUnion("op", [
    object({
      op: literal("get"),
      extensionId: personalIdSchema,
      key: storeKeySchema,
      draft: draftFlag
    }),
    object({
      op: literal("set"),
      extensionId: personalIdSchema,
      key: storeKeySchema,
      value: storeValueSchema$1,
      draft: draftFlag
    }),
    object({
      op: literal("delete"),
      extensionId: personalIdSchema,
      key: storeKeySchema,
      draft: draftFlag
    }),
    object({
      op: literal("list"),
      extensionId: personalIdSchema,
      prefix: string().max(PERSONAL_STORE_KEY_MAX_LENGTH).optional(),
      draft: draftFlag
    })
  ]);
  const BUILTIN_PLUGIN_ID = "firstmate";
  const GATED_PLUGIN_ID = "firstmate-gated";
  function isAppPlugin(pluginId) {
    return pluginId === BUILTIN_PLUGIN_ID || pluginId.startsWith(`${GATED_PLUGIN_ID}-`);
  }
  const SOURCE_LANGUAGE = "en";
  const RIGHT_TO_LEFT_SCRIPTS = /* @__PURE__ */ new Set([
    "Arab",
    "Hebr",
    "Thaa",
    "Syrc",
    "Nkoo",
    "Adlm",
    "Rohg",
    "Mand",
    "Samr"
  ]);
  function textDirection(tag) {
    const script = likelySubtags(tag)?.script;
    return script && RIGHT_TO_LEFT_SCRIPTS.has(script) ? "rtl" : "ltr";
  }
  function likelySubtags(tag) {
    try {
      const named = new Intl.Locale(tag);
      const likely = named.maximize();
      return {
        language: likely.language,
        script: likely.script,
        region: likely.region,
        namedRegion: named.region
      };
    } catch {
      return void 0;
    }
  }
  function formatDate(at, options) {
    return new Date(at).toLocaleDateString(PhoneCardCatalog_current.regionalLocale(), options);
  }
  function formatTime(at, options) {
    return new Date(at).toLocaleTimeString(PhoneCardCatalog_current.regionalLocale(), options);
  }
  const SERVED_LOCALE = "en-US";
  function servedNumber(value) {
    return value.toLocaleString(SERVED_LOCALE);
  }
  function formatList(items, join = "and") {
    if (PhoneCardCatalog_current.currentLanguage() !== SOURCE_LANGUAGE) {
      const type = join === "and" ? "conjunction" : "disjunction";
      return new Intl.ListFormat(PhoneCardCatalog_current.languageLocale(), { style: "long", type }).format(items);
    }
    if (items.length <= 1) return items.join("");
    return `${items.slice(0, -1).join(", ")} ${join} ${items.at(-1)}`;
  }
  const CARD_MAX_ANSWERS = 256;
  const CARD_MAX_ANSWER_VALUES = 256;
  const CARD_ANSWER_NAME_MAX = 200;
  const OPENED_TEXT_ANSWER = "inf-opened:";
  const LAST_QUESTION_ANSWER = "inf-last-question";
  const CARD_ANSWER_TEXT_MAX = 16384;
  const CARD_ANSWERS_MAX_BYTES = 64 * 1024;
  `The card's answers must be JSON no larger than ${servedNumber(CARD_ANSWERS_MAX_BYTES)} bytes.`;
  const CARD_WRITTEN_MAX = 500;
  m.cardReplyHint();
  m.cardChat();
  m.cardPastSentLead();
  const CARD_REPLY_MAX_CHARS = 4e3;
  const ANYTHING_ELSE_MAX_CHARS = CARD_REPLY_MAX_CHARS;
  const cardAnswerSchema = strictObject({
    name: string().min(1).max(CARD_ANSWER_NAME_MAX),
    values: array(string().max(CARD_ANSWER_TEXT_MAX)).max(CARD_MAX_ANSWER_VALUES),
    labels: array(string().max(CARD_ANSWER_TEXT_MAX)).max(CARD_MAX_ANSWER_VALUES).optional(),
    changed: boolean(),
    json: literal(true).optional(),
    // The Something else field holds itself to CARD_WRITTEN_MAX; the words
    // the card's field sends with a choice are the longest written there is.
    written: string().min(1).max(ANYTHING_ELSE_MAX_CHARS).optional(),
    // A question the captain may skip and left untouched (INF-4425,
    // `card-answer-skipped.md`): `values` and `labels` hold the Default the
    // skip sent, as the card proposed it, never a pick of the captain's.
    skipped: literal(true).optional()
  });
  array(cardAnswerSchema).max(CARD_MAX_ANSWERS);
  function questionAnswers(answers) {
    return answers.filter(
      (answer) => answer.name !== LAST_QUESTION_ANSWER && !answer.name.startsWith(OPENED_TEXT_ANSWER)
    );
  }
  const CARD_QUESTION_LABEL_MAX = 500;
  const CARD_QUESTIONS_MAX_BYTES = 64 * 1024;
  const CARD_QUESTION_KINDS = ["single", "multiple", "text", "opaque"];
  const CARD_QUESTION_GAPS = [
    // No wording is bound to the question itself (an option's label labels the option).
    "no-prompt",
    // The controls sit in different labelled containers, so no one wording is theirs.
    "conflicting-prompt",
    // The wording or an option label ran past CARD_QUESTION_LABEL_MAX.
    "label-truncated",
    // Two options share a value, so a picked value names neither for sure.
    "duplicate-values",
    // One name spans different kinds of control.
    "mixed-controls",
    // A hidden field or a staged snapshot: a setting, not a visible choice.
    "opaque"
  ];
  const cardQuestionOptionSchema = strictObject({
    /** The control's authored value: the option's id. */
    value: string().max(CARD_ANSWER_TEXT_MAX),
    /** The words bound to the option, when any are. */
    label: string().max(CARD_QUESTION_LABEL_MAX).nullable(),
    authoredDefault: boolean(),
    disabled: boolean(),
    /** Laid out with no box: in the body, but not on screen. */
    hidden: boolean()
  });
  const cardQuestionSchema = strictObject({
    name: string().min(1).max(CARD_ANSWER_NAME_MAX),
    kind: _enum(CARD_QUESTION_KINDS),
    /** The control type the author used, kept for a reader that wants it. */
    control: _enum([
      "radio",
      "checkbox",
      "select",
      "select-multiple",
      "text",
      "textarea",
      "hidden",
      "staged",
      "mixed"
    ]),
    prompt: string().max(CARD_QUESTION_LABEL_MAX).nullable(),
    promptBasis: _enum(["legend", "labelledby", "aria-label", "label"]).nullable(),
    /** In display order; empty for words and opaque values. */
    options: array(cardQuestionOptionSchema).max(CARD_MAX_ANSWER_VALUES),
    /**
     * Where the proposal came from: the author's own checked/selected/filled
     * state, a single select's first option the browser picks by itself
     * (`implicit-first`, not the author's recommendation), or none.
     */
    defaultBasis: _enum(["authored", "implicit-first", "none"]),
    required: boolean(),
    gaps: array(_enum(CARD_QUESTION_GAPS)).max(CARD_QUESTION_GAPS.length),
    /** A visible question with its wording and every option read whole. */
    complete: boolean(),
    /**
     * The question also offered a Something else row (`data-inf-write-in`,
     * FI3-1002), which `options` leaves out: the captain could write an
     * answer of their own. Absent when it offered none.
     */
    writeIn: literal(true).optional()
  });
  const cardQuestionsSchema = array(cardQuestionSchema).max(CARD_MAX_ANSWERS);
  function cardQuestionsBytes(questions) {
    return new TextEncoder().encode(JSON.stringify(questions)).byteLength;
  }
  const cardQuestionsGapSchema = _enum(["no-fresh-reading", "too-large", "invalid"]);
  const cardPressInputSchema = strictObject({
    kind: _enum(["pointer", "key", "command-search", "voice"]),
    pointer: _enum(["mouse", "pen", "touch"]).optional(),
    key: _enum(["Enter", "Space"]).optional(),
    command: string().max(64).optional(),
    keys: array(string().max(32)).max(8).optional()
  });
  strictObject({
    id: string().min(8).max(64),
    lifecycleId: string().max(64).optional(),
    offerId: string().max(64).optional(),
    reading: _enum(["fresh", "fallback", "none"]).optional(),
    /** The card showed another offer by the time the reading came back. */
    remounted: literal(true).optional(),
    questions: cardQuestionsSchema.optional(),
    questionsGap: cardQuestionsGapSchema.optional(),
    /** What pressed the button, on an action or a note's own button (`card-press-input.md`). */
    input: cardPressInputSchema.optional()
  });
  const SPELLINGS = ["fm", "inf"];
  const OWN_SPELLING = "inf";
  const offeredKeySchema = object({
    key: string().min(1).max(32),
    code: string().max(32),
    meta: boolean(),
    ctrl: boolean(),
    alt: boolean(),
    shift: boolean(),
    composing: boolean(),
    repeat: boolean()
  });
  const TYPING_CONTROL_SELECTOR = 'textarea, select, [role="textbox"], [data-keyboard-typing], [data-keyboard-recorder], input:not([type="checkbox" i], [type="radio" i], [type="range" i], [type="button" i], [type="submit" i], [type="reset" i], [type="image" i], [type="color" i], [type="file" i], [type="hidden" i])';
  const QUERY_MAX = 200;
  const scopeSchema = string().min(1).max(64);
  const entryIdSchema = string().regex(/^[cf]-[a-z0-9]{6}$/);
  const knowledgeGraphArgsSchema = strictObject({
    scope: scopeSchema,
    /** A concept whose neighborhood alone is drawn. */
    focus: entryIdSchema.optional(),
    hops: union([literal(1), literal(2)]).optional(),
    /** Words that narrow the graph to the concepts they find. */
    query: string().max(QUERY_MAX).optional()
  });
  const knowledgeConceptsArgsSchema = strictObject({
    scope: scopeSchema,
    query: string().max(QUERY_MAX).optional(),
    page: number$1().int().min(0).max(1e4).optional()
  });
  const knowledgeFindingFilterSchema = _enum(["all", "recheck", "differing"]);
  const knowledgeFindingsArgsSchema = strictObject({
    scope: scopeSchema,
    query: string().max(QUERY_MAX).optional(),
    filter: knowledgeFindingFilterSchema.optional(),
    page: number$1().int().min(0).max(1e4).optional()
  });
  const knowledgeDirectionsArgsSchema = knowledgeConceptsArgsSchema;
  const knowledgeDirectionArgsSchema = strictObject({
    id: string().min(1).max(64),
    page: number$1().int().min(0).max(1e4).optional()
  });
  const knowledgeEntryArgsSchema = strictObject({
    id: entryIdSchema,
    /** An earlier revision to read instead of the current one. */
    revision: number$1().int().positive().optional()
  });
  const KNOWLEDGE_ID_IN_TEXT = "(?<![A-Za-z0-9_-])[cf]-[a-z0-9]{6}(?![A-Za-z0-9_-])";
  const KNOWLEDGE_ID_EXACT = /^[cf]-[a-z0-9]{6}$/;
  const KNOWLEDGE_REFS_MAX = 32;
  const knowledgeRefsArgsSchema = strictObject({
    ids: array(entryIdSchema).min(1).max(KNOWLEDGE_REFS_MAX)
  });
  const knowledgeUsesArgsSchema = strictObject({ task: string().min(1).max(64) });
  const COMPOSER_COUNT_FROM = 0.8;
  const FRAME_LINK_HREF_MAX = 2048;
  const URL_CJK_MARKS = "\\u3000-\\u303f\\uff01-\\uff0f\\uff1a-\\uff20\\uff3b-\\uff40\\uff5b-\\uff65";
  const URL_IN_TEXT = `https?:\\/\\/[^\\s<>"'\`${URL_CJK_MARKS}]+`;
  const URL_TRAILING_PUNCTUATION = ".,;:!?'";
  const URL_CLOSERS = { ")": "(", "]": "[", "}": "{" };
  const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "::1", "[::1]"];
  const LOCALHOST_SUFFIX = ".localhost";
  const TASK_KEY_IN_TEXT = "(?<![A-Za-z0-9_-])[A-Z0-9]{2,4}-[0-9]{1,9}(?![A-Za-z0-9_-])";
  const TASK_KEY_EXACT = /^[A-Z0-9]{2,4}-[0-9]{1,9}$/;
  const ID_MAX = 256;
  const text = string().max(ID_MAX);
  const number = number$1().finite();
  const constrainNumber = union([
    number,
    object({
      exact: number.optional(),
      ideal: number.optional(),
      min: number.optional(),
      max: number.optional()
    })
  ]);
  const texts = union([text, array(text).max(16)]);
  const constrainText = union([
    texts,
    object({ exact: texts.optional(), ideal: texts.optional() })
  ]);
  const constrainBoolean = union([
    boolean(),
    object({ exact: boolean().optional(), ideal: boolean().optional() })
  ]);
  const constraintSet = {
    width: constrainNumber.optional(),
    height: constrainNumber.optional(),
    aspectRatio: constrainNumber.optional(),
    frameRate: constrainNumber.optional(),
    facingMode: constrainText.optional(),
    resizeMode: constrainText.optional(),
    deviceId: constrainText.optional(),
    groupId: constrainText.optional(),
    sampleRate: constrainNumber.optional(),
    sampleSize: constrainNumber.optional(),
    channelCount: constrainNumber.optional(),
    latency: constrainNumber.optional(),
    echoCancellation: constrainBoolean.optional(),
    noiseSuppression: constrainBoolean.optional(),
    autoGainControl: constrainBoolean.optional()
  };
  const CAPTURE_CONSTRAINT_NAMES = Object.keys(
    constraintSet
  );
  const captureConstraintSetSchema = object(constraintSet);
  const captureConstraintsSchema = object({
    ...constraintSet,
    advanced: array(captureConstraintSetSchema).max(16).optional()
  });
  const trackId = number$1().int().positive();
  const captureAskSchema = discriminatedUnion("op", [
    object({
      op: literal("open"),
      camera: captureConstraintsSchema.optional(),
      microphone: captureConstraintsSchema.optional()
    }),
    object({ op: literal("devices") }),
    object({
      op: literal("constrain"),
      track: trackId,
      constraints: captureConstraintsSchema
    })
  ]);
  discriminatedUnion("type", [
    object({ type: literal("taken"), track: trackId }),
    object({ type: literal("stop"), track: trackId })
  ]);
  const NET_METHODS = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"];
  const NET_BOUNDS = { responseMaxBytes: 1048576 };
  const HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/;
  const RESERVED_REQUEST_HEADERS = [
    "authorization",
    "cookie",
    "host",
    "origin",
    "proxy-authorization",
    "referer",
    "user-agent"
  ];
  const mediatedFetchRequestSchema = strictObject({
    method: _enum(NET_METHODS).default("GET"),
    /** Absolute path on the aliased origin; the host joins it to the origin. */
    path: string().min(1).max(2048).regex(/^\/(?![/\\])/, "an absolute path"),
    query: record(string().min(1).max(256), string().max(2048)).optional(),
    headers: record(string().regex(HEADER_NAME), string().max(4096)).optional().refine(
      (headers) => !headers || Object.keys(headers).every(
        (name) => !RESERVED_REQUEST_HEADERS.includes(name.toLowerCase())
      ),
      "a reserved header"
    ),
    body: string().max(65536).optional()
  });
  const MEDIATED_FETCH_ERROR_CODES = [
    /** No served grant names this plugin and alias. */
    "capability_not_granted",
    /** The alias is granted but the method is not. */
    "method_not_granted",
    "timeout",
    "network",
    "oversized",
    "rate_limited"
  ];
  discriminatedUnion("ok", [
    object({
      ok: literal(true),
      status: number$1().int().min(100).max(599),
      headers: record(string(), string()),
      /** Text, bounded by NET_BOUNDS.responseMaxBytes at the executor. */
      body: string().max(NET_BOUNDS.responseMaxBytes)
    }),
    object({
      ok: literal(false),
      error: object({ code: _enum(MEDIATED_FETCH_ERROR_CODES), message: string().max(500) })
    })
  ]);
  strictObject({
    pluginId: string().min(2).max(64),
    alias: string().min(1).max(32),
    request: mediatedFetchRequestSchema
  });
  const FRAME_BRIDGE_VERSION = 2;
  const ACTION_VALUE_MAX_BYTES = 4096;
  const FRAME_MAX_SUBSCRIPTIONS = 32;
  const FRAME_MAX_IN_FLIGHT = 16;
  const FRAME_MAX_PICTURES = 1024;
  const FRAME_PICTURE_SRC_MAX = 16 * 1024 * 1024;
  const FRAME_FIND_TEXT_MAX = 16 * 1024 * 1024;
  const FRAME_PICTURE_ALT_MAX = 4096;
  const FRAME_PICTURE_WHERE_MAX = 60;
  const FRAME_EXPAND_STATE_MAX = 4096;
  const FRAME_DEMO_SOURCE = "app-frame://media/";
  const FRAME_DEMO_SRC_MAX = 256;
  const FRAME_DEMO_CAPTION_MAX = 4096;
  const FRAME_LOG_SRC_MAX = 256;
  const FRAME_LOG_NAME_MAX = 512;
  const DRAWING_SOURCE_PREFIX = "data:image/svg+xml;charset=utf-8,";
  const DRAWING_LOOK = [
    "fill",
    "fill-opacity",
    "fill-rule",
    "stroke",
    "stroke-width",
    "stroke-opacity",
    "stroke-dasharray",
    "stroke-dashoffset",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "paint-order",
    "opacity",
    "color",
    "stop-color",
    "stop-opacity",
    "visibility",
    "display",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "letter-spacing",
    "text-anchor",
    "dominant-baseline",
    "text-decoration"
  ];
  const DRAWING_WORDS_LOOK = [
    "color",
    "background-color",
    "opacity",
    "visibility",
    "display",
    "box-sizing",
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "line-height",
    "letter-spacing",
    "text-align",
    "text-transform",
    "text-decoration",
    "white-space",
    "overflow-wrap",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "border-top-width",
    "border-right-width",
    "border-bottom-width",
    "border-left-width",
    "border-top-style",
    "border-right-style",
    "border-bottom-style",
    "border-left-style",
    "border-top-color",
    "border-right-color",
    "border-bottom-color",
    "border-left-color",
    "border-radius",
    "flex-direction",
    "flex-wrap",
    "align-items",
    "justify-content",
    "gap",
    "list-style-type"
  ];
  const FRAME_DRAFT_MAX = 500;
  const FRAME_COPY_TEXT_MAX = 1048576;
  const FRAME_PRIVATE_ATTRIBUTE = "data-inf-private";
  const FRAME_COPY_WORD_ATTRIBUTE = "data-inf-copy-word";
  const FRAME_COPIED_WORD_ATTRIBUTE = "data-inf-copied-word";
  const FRAME_COMPARE_WORDS_ATTRIBUTE = "data-inf-compare-words";
  const FRAME_COMPARE_MAX_HEIGHT = 480;
  const PICTURE_STRIP_SHOWN = 6;
  const AS_BUILT_WORDS = "As built";
  const DEFAULT_WORDS = "Default";
  const correlationId = number$1().int().positive().max(Number.MAX_SAFE_INTEGER);
  const fmMarker = literal(FRAME_BRIDGE_VERSION);
  const FRAME_STORE_OPS = ["get", "set", "delete", "list"];
  const FRAME_STORE_KEY_MAX = 128;
  const FRAME_DATA_SRC_MAX = 256;
  const frameRequestSchema = discriminatedUnion("verb", [
    object({
      verb: literal("subscribe"),
      sub: correlationId,
      read: string().min(1).max(64),
      args: record(string(), unknown()).default({})
    }),
    object({ verb: literal("unsubscribe"), sub: correlationId }),
    object({
      verb: literal("action"),
      action: string().min(1).max(200),
      value: unknown().optional()
    }),
    object({
      verb: literal("fetch"),
      alias: string().min(1).max(32),
      request: mediatedFetchRequestSchema
    }),
    object({
      verb: literal("store"),
      op: _enum(FRAME_STORE_OPS),
      key: string().min(1).max(FRAME_STORE_KEY_MAX).optional(),
      value: unknown().optional(),
      prefix: string().max(FRAME_STORE_KEY_MAX).optional()
    }),
    // A card's own data file by the address its body names
    // (docs/card-authoring.md, "Data by reference"): the host answers its text.
    object({ verb: literal("data"), src: string().min(1).max(FRAME_DATA_SRC_MAX) }),
    // A card's own binary file by the address its body names
    // (docs/card-authoring.md, "Code and binary files by reference"): the host
    // answers its bytes as an ArrayBuffer.
    object({ verb: literal("bytes"), src: string().min(1).max(FRAME_DATA_SRC_MAX) }),
    // The card's own code called the web's camera or microphone (./frameCaptureScript.ts).
    object({ verb: literal("capture"), ask: captureAskSchema })
  ]);
  const framePictureSchema = object({
    src: string().min(1).max(FRAME_PICTURE_SRC_MAX),
    alt: string().max(FRAME_PICTURE_ALT_MAX),
    width: number$1().int().nonnegative(),
    height: number$1().int().nonnegative(),
    /**
     * Where the part the picture is in starts in the body (`data-inf-target`), when the host marked
     * the body's parts: what a place marked in the viewer is a note on.
     */
    part: number$1().int().nonnegative().optional(),
    /** Which of that part's pictures this is, counted from 1; absent when the picture is the part. */
    of: number$1().int().positive().optional(),
    /**
     * What the card calls the picture's place: the header cell above its table column, else the
     * nearest heading before it (INF-7148). Absent when the card names neither.
     */
    where: string().min(1).max(FRAME_PICTURE_WHERE_MAX).optional()
  });
  const answerCount = number$1().int().nonnegative().max(CARD_MAX_ANSWERS);
  const frameAnswerSchema = cardAnswerSchema.extend({
    written: string().min(1).max(CARD_WRITTEN_MAX).optional()
  });
  const frameAnswersSchema = object({
    answered: answerCount,
    of: answerCount,
    changed: answerCount,
    picked: answerCount,
    /** The questions the captain may skip and has left untouched, each sending its Default (INF-4425). */
    defaults: answerCount.optional(),
    /** Named questions with a control the frame can step to. */
    steps: answerCount.optional(),
    answers: array(frameAnswerSchema).max(CARD_MAX_ANSWERS),
    /**
     * The preview settings among the answers that the page set itself - as it
     * opened, from a draft, or with the captain having done nothing in it -
     * by name. A draft never takes one as the captain's own (INF-21585).
     */
    pageSet: array(frameAnswerSchema.shape.name).max(CARD_MAX_ANSWERS).optional()
  });
  const FRAME_TASK_GESTURES = ["rest", "leave", "open"];
  const FRAME_TASK_KEY_PARTS = ["project", "number"];
  const frameBoxSchema = object({
    top: number$1().finite(),
    right: number$1().finite(),
    bottom: number$1().finite(),
    left: number$1().finite()
  });
  const frameAnnotationTargetSchema = object({
    start: number$1().int().nonnegative(),
    kind: string().min(1).max(32),
    excerpt: string().max(240),
    span: object({
      start: number$1().int().nonnegative(),
      end: number$1().int().nonnegative(),
      endPart: number$1().int().nonnegative().optional()
    }).refine((s) => s.endPart !== void 0 || s.end > s.start).optional()
  });
  const frameMessageSchema = discriminatedUnion("type", [
    object({
      fm: fmMarker,
      type: literal("annotate"),
      document: string(),
      target: frameAnnotationTargetSchema,
      box: frameBoxSchema,
      focus: boolean(),
      /** Picked by keys in visual mode: after Queue, focus goes back to the words, not Point at. */
      keys: boolean().optional()
    }),
    object({ fm: fmMarker, type: literal("point-exit"), document: string() }),
    /** Visual mode ended in the frame (docs/keyboard.md, "Selecting words by keys"). */
    object({ fm: fmMarker, type: literal("visual-exit"), document: string() }),
    /** Visual or cursor mode moved in the document, for the host to keep in sight and sync state. */
    object({
      fm: fmMarker,
      type: literal("visual-moved"),
      document: string(),
      top: number$1().finite().nonnegative().max(1e6),
      height: number$1().finite().nonnegative().max(1e6),
      mode: _enum(["cursor", "visual"]).optional(),
      options: number$1().int().nonnegative().max(9).optional(),
      field: boolean().optional(),
      focus: _enum(["frame", "buttons", "card"]).optional(),
      carry: boolean().optional()
    }),
    object({ fm: fmMarker, type: literal("selection-cleared"), document: string() }),
    object({ fm: fmMarker, type: literal("pointer-down"), document: string() }),
    object({
      fm: fmMarker,
      type: literal("revealed"),
      document: string(),
      seq: correlationId,
      offerId: string().min(1).max(64),
      top: number$1().finite().nonnegative().max(1e6).optional(),
      height: number$1().finite().nonnegative().max(1e6).optional(),
      /** The pictures the revealed part's picture opens with, when the host asked for them (`picture`). */
      index: number$1().int().nonnegative().optional(),
      pictures: array(framePictureSchema).min(1).max(FRAME_MAX_PICTURES).optional()
    }),
    /**
     * Where a step through the body's questions went (docs/keyboard.md, "Moving
     * between a card's questions"): the box of the question it landed on, or
     * `end` when it stepped past the last one. `seq` answers the host's
     * `question` of that number; without it, the step was the body's own
     * Enter or Shift+Enter on a question.
     */
    object({
      fm: fmMarker,
      type: literal("questioned"),
      document: string(),
      seq: correlationId.optional(),
      top: number$1().finite().nonnegative().max(1e6).optional(),
      height: number$1().finite().nonnegative().max(1e6).optional(),
      end: boolean().optional()
    }),
    /**
     * The words the page shows, in reading order, answering the host's
     * `find-read` of that number (docs/keyboard.md, "Finding in the shown card").
     */
    object({
      fm: fmMarker,
      type: literal("find-text"),
      document: string(),
      seq: correlationId,
      text: string().max(FRAME_FIND_TEXT_MAX)
    }),
    /**
     * The matches of the host's `find-mark` of that number are drawn: the
     * current one's box in the document, absent when none is current there.
     */
    object({
      fm: fmMarker,
      type: literal("found"),
      document: string(),
      seq: correlationId,
      /** The `find-mark` this answers, so a late answer never stands for a newer one. */
      mark: correlationId,
      top: number$1().finite().nonnegative().max(1e6).optional(),
      height: number$1().finite().nonnegative().max(1e6).optional()
    }),
    /**
     * Where the section of the host's `find-section` of that number sits, its
     * folds open, and its words as offsets into the last `find-text`; nothing
     * when the page draws no such section (docs/live-voice/sections.md).
     */
    object({
      fm: fmMarker,
      type: literal("section-found"),
      document: string(),
      seq: correlationId,
      top: number$1().finite().nonnegative().max(1e6).optional(),
      height: number$1().finite().nonnegative().max(1e6).optional(),
      start: number$1().int().nonnegative().optional(),
      end: number$1().int().nonnegative().optional()
    }),
    object({
      fm: fmMarker,
      type: literal("ready"),
      document: string().optional(),
      reuseReads: boolean().optional()
    }),
    object({ fm: fmMarker, type: literal("request"), id: correlationId }).loose(),
    object({
      fm: fmMarker,
      type: literal("resize"),
      height: number$1().finite().nonnegative(),
      document: string().optional(),
      width: number$1().finite().nonnegative().optional(),
      initialized: boolean().optional(),
      live: boolean().optional(),
      /** A held page's drawing: its scripts and animations wait for `activate`. */
      held: boolean().optional(),
      /** The width a card's facts take on one line; absent for facts that need lines of their own. */
      line: number$1().finite().nonnegative().optional(),
      /** The page scrolls a list of its own (`data-inf-scrolls`), whose bar is the one to see. */
      scrolls: boolean().optional()
    }),
    object({
      fm: fmMarker,
      type: literal("link"),
      href: string().min(1).max(FRAME_LINK_HREF_MAX)
    }),
    /** A press on a `data-inf-draft` control: the start of an ask, for the message box. */
    object({
      fm: fmMarker,
      type: literal("draft"),
      starter: _enum(["folder", "firstmate"]).optional(),
      document: string(),
      text: string().min(1).max(FRAME_DRAFT_MAX).regex(/^[^\r\n]*$/)
    }),
    /**
     * A press on Copy on a `data-inf-copy` block whose copy the frame's own
     * browser refused: the block's shown text, for the host's own clipboard.
     */
    object({
      fm: fmMarker,
      type: literal("copy"),
      document: string(),
      text: string().max(FRAME_COPY_TEXT_MAX)
    }),
    object({
      fm: fmMarker,
      type: literal("image"),
      index: number$1().int().nonnegative(),
      pictures: array(framePictureSchema).min(1).max(FRAME_MAX_PICTURES),
      /**
       * The body's own script asked for this drawing (`inf.picture`), rather
       * than a press landing on it: a playable preview's drawings open only so.
       */
      asked: literal(true).optional()
    }),
    /**
     * A part of the body asked to open full screen (`inf.expand`), or, in the
     * full-screen copy, said where it stands now: which `[data-inf-expand]`
     * element it is, and its own state as JSON, handed back on close.
     */
    object({
      fm: fmMarker,
      type: literal("expand"),
      index: number$1().int().nonnegative(),
      state: string().refine((text2) => new TextEncoder().encode(text2).length <= FRAME_EXPAND_STATE_MAX)
    }),
    object({
      fm: fmMarker,
      type: literal("demo"),
      /** The recording's served name, as the body's `data-inf-demo` writes it. */
      src: string().min(1).max(FRAME_DEMO_SRC_MAX),
      poster: framePictureSchema,
      caption: string().max(FRAME_DEMO_CAPTION_MAX),
      /** The length the host wrote on the figure; the player reads the real one. */
      durationMs: number$1().int().nonnegative(),
      /** The Play button (true) or the poster (false), which opens it paused. */
      play: boolean(),
      /** The host's mark that the recording keeps a sound track; absent from an older frame, silent. */
      sound: boolean().optional()
    }),
    /** A press on a sound clip's Listen button, for the card's sound strip (docs/card-authoring.md "Sound clips"). */
    object({
      fm: fmMarker,
      type: literal("sound"),
      /** The clip's served name, as the body's `data-inf-sound` writes it. */
      src: string().min(1).max(FRAME_DEMO_SRC_MAX),
      caption: string().max(FRAME_DEMO_CAPTION_MAX),
      /** The length the host wrote on the figure; the strip reads the real one. */
      durationMs: number$1().int().nonnegative()
    }),
    /** A press on a `data-inf-log` line: a kept proof log, for the log reader (docs/card-authoring.md "Proof logs"). */
    object({
      fm: fmMarker,
      type: literal("log"),
      /** The log's served name, as the body's `data-inf-log` writes it. */
      src: string().min(1).max(FRAME_LOG_SRC_MAX),
      name: string().max(FRAME_LOG_NAME_MAX),
      /** The size the host wrote on the line; the reader shows what it reads. */
      bytes: number$1().int().nonnegative()
    }),
    object({ fm: fmMarker, type: literal("interaction"), document: string() }),
    /** The frame's own window gained or lost the window's focus. */
    object({
      fm: fmMarker,
      type: literal("focused"),
      document: string(),
      focused: boolean()
    }),
    /** A press began in the frame's own window. */
    object({ fm: fmMarker, type: literal("pressed"), document: string() }),
    /** Whether the page draws a personal detail a press showed (`FRAME_PRIVATE_SCRIPT`). */
    object({
      fm: fmMarker,
      type: literal("private-shown"),
      document: string(),
      shown: boolean()
    }),
    /** The page's Esc hid the details a press showed there; the window hides every other shown one too. */
    object({ fm: fmMarker, type: literal("private-hide"), document: string() }),
    object({ fm: fmMarker, type: literal("key"), document: string(), press: offeredKeySchema }),
    object({ fm: fmMarker, type: literal("typing"), document: string(), typing: boolean() }),
    /**
     * The send key heard in the frame, offered back after the body's handlers;
     * `asks` when it rested on a named question nothing used it on
     * (docs/keyboard.md, "Moving between a card's questions").
     */
    object({
      fm: fmMarker,
      type: literal("send"),
      document: string(),
      asks: boolean(),
      press: offeredKeySchema
    }),
    /** Whether focus in the frame rests on a named question. */
    object({ fm: fmMarker, type: literal("asking"), document: string(), asking: boolean() }),
    /** An Escape nothing in a card body used: the body asks to be left for its card. */
    object({ fm: fmMarker, type: literal("escape"), document: string() }),
    object({
      fm: fmMarker,
      type: literal("task"),
      document: string(),
      gesture: _enum(FRAME_TASK_GESTURES),
      key: string().regex(TASK_KEY_EXACT),
      /** The part the gesture was on; a frame from a build before #311 sends none, read as `number`. */
      part: _enum(FRAME_TASK_KEY_PARTS).optional(),
      /** Where the key sits in the frame's viewport; only a `rest` carries it. */
      box: frameBoxSchema.optional()
    }),
    /** A click or Enter on a linked knowledge reference: open its entry. */
    object({
      fm: fmMarker,
      type: literal("entry"),
      document: string(),
      id: string().regex(KNOWLEDGE_ID_EXACT)
    }),
    object({ fm: fmMarker, type: literal("pong"), seq: correlationId }),
    frameAnswersSchema.extend({
      fm: fmMarker,
      type: literal("answers"),
      /** Present when the reading answers the host's `collect` of that number. */
      seq: correlationId.optional(),
      /** A collect's question definitions, as the frame read them; validated by the host. */
      questions: unknown().optional(),
      questionsGap: cardQuestionsGapSchema.optional()
    })
  ]);
  const NOTE_LINE_POINTS_MAX = 256;
  const NOTE_PLACE_LINES_MAX = 8;
  const pixel = number$1().int().nonnegative();
  const placeBoxSchema = object({ x: pixel, y: pixel, width: pixel, height: pixel });
  const placePointSchema = object({
    x: pixel,
    y: pixel,
    /** The line's width here, in the picture's pixels, where the pointer reported its pressure. */
    w: number$1().int().positive().optional()
  });
  const notePlaceSchema = object({
    width: number$1().int().positive(),
    height: number$1().int().positive(),
    picture: number$1().int().positive().optional(),
    box: placeBoxSchema.optional(),
    lines: array(array(placePointSchema).min(1).max(NOTE_LINE_POINTS_MAX)).min(1).max(NOTE_PLACE_LINES_MAX).optional()
  }).refine((place) => place.box !== void 0 || place.lines !== void 0);
  const notePageSchema = object({
    url: string().max(2048),
    title: string().max(240),
    under: object({ role: string().max(64), name: string().max(240) }).optional()
  });
  const wherePhrase = string().min(1).max(160);
  const noteWhereSchema = discriminatedUnion("found", [
    object({
      found: literal(true),
      line: wherePhrase.optional(),
      question: wherePhrase.optional(),
      heading: wherePhrase.optional(),
      row: object({ task: wherePhrase, title: wherePhrase, card: wherePhrase }).optional()
    }),
    object({ found: literal(false), why: _enum(["gone", "moved"]) })
  ]);
  const NOTE_KEY_MAX = 65536;
  const BODY_PART_START = 2147483647;
  object({
    start: number$1().int().nonnegative(),
    key: string().max(NOTE_KEY_MAX),
    endKey: string().max(NOTE_KEY_MAX).optional(),
    kind: string().min(1).max(32),
    excerpt: string().max(240),
    span: object({
      start: number$1().int().nonnegative(),
      end: number$1().int().nonnegative(),
      endPart: number$1().int().nonnegative().optional()
    }).refine((span) => span.endPart !== void 0 || span.end > span.start).optional(),
    // Same physical field size as the card reply (CARD_REPLY_MAX_CHARS).
    comment: string().max(4e3),
    line: number$1().int().positive(),
    /** Where in the part's picture the note points (`card-note-places.md`). */
    place: notePlaceSchema.optional(),
    /** The running page the note marks, in place of a part of a card. */
    page: notePageSchema.optional(),
    /** Where the note sits in words, stamped by the host when it is sent (`noteWhereSchema`). */
    where: noteWhereSchema.optional()
  });
  m.cardNotePointAt();
  m.cardNotePointedAt();
  m.cardNoteStale();
  m.cardNoteUnavailable();
  m.cardNoteEditUnavailable();
  m.cardNoteEmpty();
  m.cardNotePageShows();
  m.cardNoteAnnotate();
  m.cardNoteQueue();
  m.cardNoteCommentLabel();
  m.cardNoteCancel();
  m.cardNoteEdit();
  m.cardNoteRemove();
  m.cardNoteNotSent();
  m.cardNotePlaceholder();
  m.cardNoteDiscardHint();
  const FRAME_ANNOTATION_SCRIPT = `
  var annotation = { enabled: false, mode: false, index: -1, current: null, queued: [], offered: false };
  var annotationControl = 'a,button,input,select,textarea,summary,label,[role=button],[contenteditable],[data-inf-action],[data-inf-draft]';
  function annotationParts() { return Array.from(document.querySelectorAll('[data-inf-target]')).filter(function(el) { return el.getClientRects().length && !el.matches(annotationControl); }); }
  // Selected words are read, never pressed: words in a link (a task key's two parts among them), a button,
  // a toggle's summary or an option's label belong to the part around them, while a press there keeps its
  // own action. Only a field the person types in keeps its words to itself.
  var annotationWordsControl = 'input,select,textarea,[contenteditable]';
  function annotationPart(node, words) {
    var el = node && (node.nodeType === 1 ? node : node.parentElement);
    if (!el || el.closest(words ? annotationWordsControl : annotationControl)) return null;
    return el.closest('[data-inf-target]');
  }
  // Selected words always have a part, since a phone's menu offers Annotate on any: the part around them, else
  // the block the host marked outside every part, else the body itself (cardNoteParts, cardParts.ts).
  function annotationWordsPart(node) {
    var el = node.parentElement;
    if (!el || el.closest(annotationWordsControl)) return null;
    return el.closest('[data-inf-target],[data-inf-words]') || document.body;
  }
  function annotationAt(start) {
    if (start === ${BODY_PART_START}) return document.body;
    var found = document.querySelectorAll('[data-inf-target="' + start + '"],[data-inf-words="' + start + '"]');
    return found.length === 1 ? found[0] : null;
  }
  function annotationStart(el) {
    var start = el.getAttribute('data-inf-target') || el.getAttribute('data-inf-words');
    return start === null ? ${BODY_PART_START} : Number(start);
  }
  // A part's text nodes as the host counts them (partTexts, cardNoteWhere.ts): no script's or style's, and the
  // body's from its first words, since the served document opens its body with a line break the host never saw.
  function annotationTexts(el) {
    var walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), node, texts = [];
    while ((node = walk.nextNode())) {
      if (/^(script|style)$/i.test(node.parentNode.nodeName)) continue;
      if (el === document.body && !texts.length && !node.data.trim()) continue;
      texts.push(node);
    }
    return texts;
  }
  // The pieces of text a range holds, each with the characters it takes.
  function annotationPieces(range) {
    var root = range.commonAncestorContainer;
    return annotationTexts(root.nodeType === 1 ? root : root.parentElement).filter(function(node) { return range.intersectsNode(node); }).map(function(node) {
      return { node: node, from: node === range.startContainer ? range.startOffset : 0, to: node === range.endContainer ? range.endOffset : node.length };
    }).filter(function(piece) { return piece.to > piece.from; });
  }
  function annotationOffset(el, node, offset) {
    var texts = annotationTexts(el), before = 0;
    for (var i = 0; i < texts.length && texts[i] !== node; i++) before += texts[i].length;
    return before + offset;
  }
  function annotationBoundary(el, offset) {
    var texts = annotationTexts(el), remaining = offset;
    for (var i = 0; i < texts.length; i++) {
      if (remaining <= texts[i].length) return {node:texts[i],offset:remaining};
      remaining -= texts[i].length;
    }
    return null;
  }
  function annotationRange(el, span) {
    var last = span.endPart === undefined ? el : annotationAt(span.endPart);
    if (!last) return null;
    var start = annotationBoundary(el,span.start), end = annotationBoundary(last,span.end);
    if (!start || !end) return null;
    var range = document.createRange();range.setStart(start.node,start.offset);range.setEnd(end.node,end.offset);
    return range.collapsed ? null : range;
  }
  function paintAnnotations() {
    document.querySelectorAll('[data-inf-point-lit],[data-inf-point-queued]').forEach(function(el) { el.removeAttribute('data-inf-point-lit'); el.removeAttribute('data-inf-point-queued'); });
    var ranges = [], queued = [];
    function paint(note, pending) {
      var el = annotationAt(note.start);
      if (!el) return;
      if (note.span) { var range = annotationRange(el, note.span); if (range) (pending ? queued : ranges).push(range); }
      else el.setAttribute(pending ? 'data-inf-point-queued' : 'data-inf-point-lit', '');
    }
    annotation.queued.forEach(function(note) { paint(note, true); });
    if (annotation.current) paint(annotation.current, false);
    if (globalThis.CSS && CSS.highlights) {
      CSS.highlights.set('inf-point', new Highlight(...ranges));
      CSS.highlights.set('inf-point-queued', new Highlight(...queued));
    }
  }
  // A row's own text runs its cells' words together ("Browser testsLinuxFailed"), so a whole row reads each
  // cell's words apart; the host reads a row's words the same way to find the note's place (cardNoteWhere.ts).
  function annotationWords(el) {
    if (el.tagName !== 'TR') return el.textContent;
    return Array.from(el.cells, function(cell) { return cell.textContent.replace(/\\s+/g, ' ').trim(); }).filter(Boolean).join(' \\u00b7 ');
  }
  // keys: picked by keys in visual mode, so the host gives focus back to the words after Queue.
  function pickAnnotation(el, span, focusComment, keys) {
    if (!el) return;
    var range = span ? annotationRange(el, span) : null;
    if (span && !range) return;
    var rect = (range || el).getBoundingClientRect();
    var text = range ? annotationPieces(range).map(function(piece) { return piece.node.data.slice(piece.from, piece.to); }).join('') : annotationWords(el) || el.getAttribute('alt') || el.getAttribute('aria-label') || 'Picture';
    var note = { start: annotationStart(el), kind: span ? 'text' : ({P:'paragraph',PRE:'code',BLOCKQUOTE:'quote',LI:'list item',DT:'list item',DD:'list item',TR:'table row',FIGURE:'figure',IMG:'picture',PICTURE:'picture',SVG:'drawing',CANVAS:'drawing',FIELDSET:'question',LABEL:'question',H1:'heading',H2:'heading',H3:'heading',H4:'heading',H5:'heading',H6:'heading'})[el.tagName] || 'question', excerpt: text.slice(0,240) };
    if (span) note.span = span;
    annotation.current = note; paintAnnotations();
    post({ type: 'annotate', document: documentId, target: note, focus: focusComment !== false, keys: keys === true, box: { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right } });
  }
  document.addEventListener('pointermove', function(event) {
    // A picked part stays lit while its note editor is open; a click on another part still picks it.
    if (!annotation.enabled || !annotation.mode || annotation.current?.kind || window.getSelection()?.toString()) return;
    var el = annotationPart(event.target);
    annotation.current = el ? { start: Number(el.getAttribute('data-inf-target')) } : null;
    paintAnnotations();
  });
  // A click on a queued note's mark, with Point at off, opens that note; controls keep their own click.
  function queuedMark(event) {
    if (event.target.closest?.(annotationControl)) return null;
    for (var i = 0; i < annotation.queued.length; i++) {
      var note = annotation.queued[i], el = annotationAt(note.start);
      var range = el && note.span ? annotationRange(el, note.span) : null;
      if (range && Array.from(range.getClientRects()).some(function(r) { return event.clientX >= r.left && event.clientX <= r.right && event.clientY >= r.top && event.clientY <= r.bottom; })) return { el: el, span: note.span };
    }
    var part = annotationPart(event.target);
    return part && annotation.queued.some(function(note) { return !note.span && note.start === Number(part.getAttribute('data-inf-target')); }) ? { el: part } : null;
  }
  document.addEventListener('click', function(event) {
    if (!annotation.enabled || event.metaKey || event.ctrlKey) return;
    if (window.getSelection()?.toString()) return;
    if (!annotation.mode) {
      var mark = queuedMark(event);
      if (mark) { event.preventDefault(); event.stopImmediatePropagation(); pickAnnotation(mark.el, mark.span, true); }
      return;
    }
    var el = annotationPart(event.target);
    if (!el) return;
    event.preventDefault(); event.stopImmediatePropagation(); pickAnnotation(el);
  }, true);
  function selectedAnnotation(focusComment, keys) {
    if (!annotation.enabled) return false;
    var selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return false;
    // The note runs from the first word to the last: three presses on a paragraph end the selection in the next
    // block without taking a word of it, and Select all starts and ends on the body rather than in its words.
    var pieces = annotationPieces(selection.getRangeAt(0)).filter(function(piece) { return piece.node.data.slice(piece.from, piece.to).trim() && annotationWordsPart(piece.node); });
    if (!pieces.length) return false;
    var first = pieces[0], end = pieces[pieces.length - 1];
    var el = annotationWordsPart(first.node), last = annotationWordsPart(end.node);
    // An end inside the other's block is counted in that block, since the host reads a start's block to its foot.
    if (el.contains(last)) last = el; else if (last.contains(el)) el = last;
    var span = {start:annotationOffset(el, first.node, first.from),end:annotationOffset(last, end.node, end.to)};
    if (last !== el) span.endPart = annotationStart(last);
    annotation.offered = focusComment !== true;
    pickAnnotation(el, span, focusComment === true, keys);
    return true;
  }
  document.addEventListener('pointerup', function() { selectedAnnotation(); });
  document.addEventListener('keyup', function(event) { if (event.shiftKey) selectedAnnotation(); });
  // A press in the card closes the host's note editor and its Copy and Annotate offer, keeping the note's words.
  document.addEventListener('pointerdown', function(event) { if (event.isTrusted && annotation.enabled) post({ type: 'pointer-down', document: documentId }); }, true);
  // The host's Copy and Annotate offer leaves with the selection it was offered for.
  document.addEventListener('selectionchange', function() {
    if (annotation.offered && window.getSelection()?.isCollapsed !== false) { annotation.offered = false; post({ type: 'selection-cleared', document: documentId }); }
  });
  document.addEventListener('keydown', function(event) {
    if (annotation.enabled && window.getSelection()?.toString() && !event.target.closest?.(annotationControl) && (event.key === 'Enter' || (event.key === 'Tab' && !event.shiftKey)) && selectedAnnotation(true)) {
      event.preventDefault(); event.stopImmediatePropagation();
      return;
    }
    if (!annotation.enabled || !annotation.mode || event.target.closest?.(annotationControl)) return;
    var parts = annotationParts();
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight' || event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault(); event.stopImmediatePropagation();
      annotation.index = Math.max(0, Math.min(parts.length - 1, annotation.index + (event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1)));
      var el = parts[annotation.index];
      if (el) { annotation.current = {start:Number(el.getAttribute('data-inf-target'))}; paintAnnotations(); el.scrollIntoView({block:'nearest'}); }
    } else if (event.key === 'Enter') {
      event.preventDefault(); event.stopImmediatePropagation(); pickAnnotation(parts[annotation.index] || parts[0]);
    } else if (event.key === 'Escape') {
      event.preventDefault(); event.stopImmediatePropagation(); annotation.mode = false; annotation.current = null; paintAnnotations(); post({type:'point-exit',document:documentId});
    }
  }, true);
  // A lit part is a rounded tint reaching 4 px past its words on every side, inside the body's 4 px inset (the
  // card's own padding, here given to its top and foot too), so no edge cuts it and lighting moves no text; a queued
  // part's 2 px bar sits in that inset where its line starts, so it mirrors in a right-to-left language; a box-shadow
  // has no logical side, so a queued picture's bar flips by :dir(rtl). A shadow takes its box's corners less its
  // spread, so the picture's bar, spread in by --radius-s, keeps square ends on a rounded thumbnail and stops that far
  // short of each corner. The Mac and the phone draw both alike (INF-3746).
  // A queued row's bar sits on its first cell: Chromium lays out a positioned ::before on a tr as one more cell
  // at the row's start, which pushed the row's own cells a column to the right (#1099).
  var annotationStyle = document.createElement('style');
  annotationStyle.textContent = 'body:has([data-inf-target]){padding-block:var(--space-1)}[data-inf-point-lit]{background:var(--accent-dim)!important;border-radius:var(--radius-xs);box-shadow:0 0 0 3px var(--accent-dim),0 0 0 4px var(--line-2)}[data-inf-point-queued]:not(tr),tr[data-inf-point-queued]>:first-child{position:relative}[data-inf-point-queued]:not(tr)::before,tr[data-inf-point-queued]>:first-child::before{content:"";position:absolute;inset-inline-start:calc(-1 * var(--space-1));top:2px;bottom:2px;width:2px;background:var(--accent);pointer-events:none}img[data-inf-point-queued]{box-shadow:calc(-2px - var(--radius-s)) 0 0 calc(-1 * var(--radius-s)) var(--accent)}img[data-inf-point-queued]:dir(rtl){box-shadow:calc(2px + var(--radius-s)) 0 0 calc(-1 * var(--radius-s)) var(--accent)}::highlight(inf-point),::highlight(inf-point-reveal){background:var(--accent-dim);text-decoration:underline;text-decoration-color:var(--accent)}::highlight(inf-point-queued){text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px}';
  document.head.appendChild(annotationStyle);
`;
  const FRAME_CAPTURE_SCRIPT = `  var capture = { tracks: new WeakMap(), asked: [], permissions: { camera: "prompt", microphone: "prompt" } };
  var CONSTRAINT_NAMES = ${JSON.stringify(CAPTURE_CONSTRAINT_NAMES)};
  function plainConstraint(value) {
    if (value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(String);
    var plain = {};
    ["exact", "ideal", "min", "max"].forEach(function (name) {
      if (value[name] !== undefined) plain[name] = Array.isArray(value[name]) ? value[name].map(String) : value[name];
    });
    return plain;
  }
  function plainConstraints(value) {
    var plain = {};
    if (value === null || typeof value !== "object") return plain;
    CONSTRAINT_NAMES.forEach(function (name) {
      if (value[name] !== undefined && value[name] !== null) plain[name] = plainConstraint(value[name]);
    });
    if (Array.isArray(value.advanced)) {
      plain.advanced = value.advanced.map(function (set) {
        var one = plainConstraints(set);
        delete one.advanced;
        return one;
      });
    }
    return plain;
  }
  function copied(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function captureRefused(answer) {
    if (answer.name === "OverconstrainedError" && typeof OverconstrainedError === "function")
      return new OverconstrainedError(answer.constraint || "", answer.message);
    return new DOMException(answer.message, answer.name);
  }
  // An ask the host cannot read is the card's own mistake; any other refusal of the bridge's, such as too many asks at once, reads as the standard's.
  function askCapture(payload) {
    return request("capture", { ask: payload }).then(function (answer) {
      if (answer.ok) return answer;
      throw captureRefused(answer);
    }, function (error) {
      throw error.code === "bad_request" ? new TypeError(error.message) : new DOMException(error.message, "NotAllowedError");
    });
  }
  function sayTrack(source, type) {
    source.copies.slice().forEach(function (track) { track.dispatchEvent(new Event(type)); });
  }
  // Silence stands in for a microphone something else has, so a recorder and an audio graph keep their time.
  function writeSilence(source) {
    var now = performance.now();
    var frames = Math.floor((now - source.silentSince) * source.rate / 1000);
    if (frames <= 0) return;
    source.silentSince += frames * 1000 / source.rate;
    writeSound(source, new Float32Array(frames), 1, source.rate, source.next);
  }
  function writeSound(source, samples, channels, rate, at) {
    var frames = samples.length / channels;
    var from = Math.max(at, source.next);
    source.next = from + Math.round(frames * 1000000 / rate);
    source.rate = rate;
    return source.writer.write(new AudioData({
      format: "f32-planar", sampleRate: rate, numberOfFrames: frames, numberOfChannels: channels, timestamp: from, data: samples
    }));
  }
  function setMuted(source, muted) {
    if (source.muted === muted) return;
    source.muted = muted;
    clearInterval(source.silence);
    if (muted && source.kind === "microphone") {
      source.silentSince = performance.now();
      source.silence = setInterval(function () { writeSilence(source); }, 50);
    }
  }
  function endSource(source) {
    clearInterval(source.silence);
    delete source.stream.sources[source.id];
    if (!Object.keys(source.stream.sources).length) source.stream.port.close();
  }
  function heardCapture(stream, data) {
    var source = stream.sources[data.track];
    if (!source) {
      if (data.picture) data.picture.close();
      return;
    }
    var taken = function () { stream.port.postMessage({ type: "taken", track: source.id }); };
    if (data.type === "picture") {
      // Chromium drops a picture stamped no later than the one before it, as after a change of camera.
      source.next = Math.max(data.at, source.next + 1);
      var frame = new VideoFrame(data.picture, { timestamp: source.next });
      data.picture.close();
      source.writer.write(frame).then(taken, taken);
    } else if (data.type === "sound") {
      writeSound(source, data.samples, data.channels, data.rate, data.at).then(taken, taken);
    } else if (data.type === "mute") {
      setMuted(source, true);
      sayTrack(source, "mute");
    } else if (data.type === "unmute" || data.type === "facts") {
      source.facts = { label: data.label, settings: data.settings, capabilities: data.capabilities };
      if (data.type === "unmute" && source.muted) {
        setMuted(source, false);
        sayTrack(source, "unmute");
      }
    } else if (data.type === "end") {
      endSource(source);
      // Closing the writer ends the track and fires its own ended event.
      source.writer.close().catch(function () {});
    }
  }
  function openedStream(answer, asked) {
    var stream = { port: answer.port, sources: {} };
    var tracks = answer.tracks.map(function (track) {
      var generator = new MediaStreamTrackGenerator({ kind: track.kind === "camera" ? "video" : "audio" });
      var source = {
        id: track.id, kind: track.kind, stream: stream, writer: generator.writable.getWriter(),
        facts: { label: track.label, settings: track.settings, capabilities: track.capabilities },
        constraints: asked[track.kind], copies: [generator], muted: false, silence: 0, silentSince: 0, next: 0, rate: 48000
      };
      Object.setPrototypeOf(generator, MediaStreamTrack.prototype);
      capture.tracks.set(generator, source);
      stream.sources[track.id] = source;
      setMuted(source, track.muted);
      return generator;
    });
    answer.port.onmessage = function (event) { heardCapture(stream, event.data); };
    return new MediaStream(tracks);
  }
  function setPermissions(next) {
    var before = capture.permissions;
    capture.permissions = next;
    capture.asked.slice().forEach(function (entry) {
      if (before[entry.name] !== next[entry.name]) entry.status.dispatchEvent(new Event("change"));
    });
  }
  function devicesChanged() {
    if (caps.capture && navigator.mediaDevices) navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
  }
  (function () {
    if (typeof MediaDevices !== "function" || typeof MediaStreamTrackGenerator !== "function") return;
    var call = Reflect.apply;
    function method(owner, name, make) {
      var own = Object.getOwnPropertyDescriptor(owner, name);
      if (!own || typeof own.value !== "function") return;
      var made = make(own.value);
      Object.defineProperty(made, "name", { value: name, configurable: true });
      Object.defineProperty(owner, name, { value: made, writable: true, enumerable: own.enumerable, configurable: true });
    }
    function getter(owner, name, read) {
      var own = Object.getOwnPropertyDescriptor(owner, name);
      if (!own || !own.get) return;
      Object.defineProperty(owner, name, {
        get: function () {
          var source = capture.tracks.get(this);
          return source ? read(source) : call(own.get, this, []);
        },
        set: own.set, enumerable: own.enumerable, configurable: true
      });
    }
    function trackMethod(name, answer) {
      method(MediaStreamTrack.prototype, name, function (own) {
        return function () {
          var source = capture.tracks.get(this);
          return source ? answer(source, this, arguments, own) : call(own, this, arguments);
        };
      });
    }
    method(MediaDevices.prototype, "getUserMedia", function () {
      return function getUserMedia(constraints) {
        var payload = { op: "open" };
        var asked = {};
        try {
          if (constraints && constraints.video) asked.camera = plainConstraints(constraints.video);
          if (constraints && constraints.audio) asked.microphone = plainConstraints(constraints.audio);
          if (!asked.camera && !asked.microphone)
            throw new TypeError("Failed to execute 'getUserMedia' on 'MediaDevices': At least one of audio and video must be requested");
        } catch (error) {
          return Promise.reject(error);
        }
        // The browser's own call answers a frame like this one with a SecurityError, which no website is given.
        if (!caps.capture) return Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
        if (asked.camera) payload.camera = asked.camera;
        if (asked.microphone) payload.microphone = asked.microphone;
        return askCapture(payload).then(function (answer) { return openedStream(answer, asked); });
      };
    });
    method(MediaDevices.prototype, "enumerateDevices", function (own) {
      return function enumerateDevices() {
        if (!caps.capture) return call(own, this, arguments);
        return askCapture({ op: "devices" }).then(function (answer) {
          return answer.devices.map(function (device) {
            var info = Object.create(InputDeviceInfo.prototype);
            Object.keys(device).forEach(function (name) {
              Object.defineProperty(info, name, { value: device[name], enumerable: true });
            });
            Object.defineProperty(info, "toJSON", { value: function () { return copied(device); } });
            return info;
          });
        });
      };
    });
    method(Permissions.prototype, "query", function (own) {
      return function query(descriptor) {
        var name = descriptor && descriptor.name;
        var asked = call(own, this, arguments);
        if (!caps.capture || (name !== "camera" && name !== "microphone")) return asked;
        return asked.then(function (status) {
          Object.defineProperty(status, "state", { get: function () { return capture.permissions[name]; }, enumerable: true });
          capture.asked.push({ name: name, status: status });
          return status;
        });
      };
    });
    getter(MediaStreamTrack.prototype, "label", function (source) { return source.facts.label; });
    getter(MediaStreamTrack.prototype, "muted", function (source) { return source.muted; });
    trackMethod("getSettings", function (source) { return copied(source.facts.settings); });
    trackMethod("getCapabilities", function (source) { return copied(source.facts.capabilities); });
    trackMethod("getConstraints", function (source) { return copied(source.constraints); });
    trackMethod("applyConstraints", function (source, track, args) {
      if (track.readyState === "ended") return Promise.resolve();
      var constraints = plainConstraints(args[0]);
      return askCapture({ op: "constrain", track: source.id, constraints: constraints }).then(function (answer) {
        source.constraints = constraints;
        source.facts = answer.facts;
      });
    });
    trackMethod("stop", function (source, track, args, own) {
      call(own, track, []);
      source.copies = source.copies.filter(function (copy) { return copy !== track; });
      if (source.copies.length || !source.stream.sources[source.id]) return;
      source.stream.port.postMessage({ type: "stop", track: source.id });
      endSource(source);
    });
    trackMethod("clone", function (source, track, args, own) {
      var copy = call(own, track, []);
      Object.setPrototypeOf(copy, MediaStreamTrack.prototype);
      capture.tracks.set(copy, source);
      if (copy.readyState === "live") source.copies.push(copy);
      return copy;
    });
    // The browser's own clone copies each track without calling the track's clone above.
    method(MediaStream.prototype, "clone", function (own) {
      return function clone() {
        var tracks = this.getTracks();
        if (!tracks.some(function (track) { return capture.tracks.has(track); })) return call(own, this, arguments);
        return new MediaStream(tracks.map(function (track) { return track.clone(); }));
      };
    });
  })();
`;
  const FRAME_COMPARE_SCALE = `function compareScale(before, after, room, maxHeight) {
    var shape = after.w / after.h;
    if (Math.abs(before.w / before.h - shape) / shape < 0.01) {
      var w = Math.min(room, Math.max(before.w, after.w), maxHeight * shape);
      var h = w / shape;
      return { before: { w: w, h: h }, after: { w: w, h: h }, width: w, height: h };
    }
    var s = Math.min(room / Math.max(before.w, after.w), maxHeight / Math.max(before.h, after.h), 1);
    var b = { w: before.w * s, h: before.h * s };
    var a = { w: after.w * s, h: after.h * s };
    return { before: b, after: a, width: Math.max(b.w, a.w), height: Math.max(b.h, a.h) };
  }`;
  const FRAME_COMPARE_SCRIPT = `  var COMPARE_MAX_HEIGHT = ${FRAME_COMPARE_MAX_HEIGHT};
  ${FRAME_COMPARE_SCALE}
  function compareWords() {
    var words;
    try { words = JSON.parse(document.documentElement.getAttribute(${JSON.stringify(FRAME_COMPARE_WORDS_ATTRIBUTE)}) || "{}"); } catch (error) { words = {}; }
    return words && typeof words === "object" ? words : {};
  }
  function compareWord(words, name) {
    return typeof words[name] === "string" ? words[name] : "";
  }
  function compareText(element) {
    return element ? (element.textContent || "").replace(/\\s+/g, " ").trim() : "";
  }
  // A pair's own pictures: none in a control or a demo, so a press on the pair is the pair's.
  function comparePictures(holder) {
    if (holder.querySelector("figure[data-inf-demo], video, " + PICTURE_CONTROL)) return null;
    var found = holder.querySelectorAll("img");
    var pictures = [];
    for (var i = 0; i < found.length; i++) if (!found[i].closest("figcaption")) pictures.push(found[i]);
    return pictures;
  }
  // The pairs not yet drawn: each row of two lone pictures in a marked table,
  // and each marked figure of exactly two pictures.
  function comparePairs() {
    var pairs = [];
    var tables = document.querySelectorAll("table[data-inf-compare]:not([data-inf-compare-read])");
    for (var t = 0; t < tables.length; t++) {
      var table = tables[t];
      table.setAttribute("data-inf-compare-read", "");
      var heads = table.tHead ? table.tHead.querySelectorAll("th") : [];
      var caption = table.previousElementSibling && table.previousElementSibling.localName === "p" ? compareText(table.previousElementSibling) : "";
      var rows = [];
      for (var b = 0; b < table.tBodies.length; b++) for (var r = 0; r < table.tBodies[b].rows.length; r++) rows.push(table.tBodies[b].rows[r]);
      var paired = 0;
      for (var i = 0; i < rows.length; i++) {
        var cells = rows[i].cells;
        if (cells.length !== 2) continue;
        var first = comparePictures(cells[0]);
        var second = comparePictures(cells[1]);
        if (!first || !second || first.length !== 1 || second.length !== 1) continue;
        paired++;
        pairs.push({ table: table, row: rows[i], before: first[0], after: second[0], caption: caption,
          labels: [compareText(heads[0]), compareText(heads[1])], rows: rows.length });
      }
      table.setAttribute("data-inf-compare-pairs", String(paired));
    }
    var figures = document.querySelectorAll("figure[data-inf-compare]:not([data-inf-compare-read])");
    for (var f = 0; f < figures.length; f++) {
      var figure = figures[f];
      figure.setAttribute("data-inf-compare-read", "");
      var pictures = comparePictures(figure);
      if (!pictures || pictures.length !== 2 || figure.querySelector("figure[data-inf-compare]")) continue;
      pairs.push({ figure: figure, before: pictures[0], after: pictures[1],
        caption: compareText(figure.querySelector("figcaption")) || figure.getAttribute("aria-label") || "", labels: ["", ""] });
    }
    return pairs;
  }
  function compareMs(name) {
    var raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    var value = parseFloat(raw);
    if (!(value > 0)) return 0;
    return raw.slice(-2) === "ms" ? value : value * 1000;
  }
  function compareElement(name, className) {
    var element = document.createElement(name);
    if (className) element.className = className;
    return element;
  }
  function compareSay(element, word) {
    element.setAttribute("data-inf-word", word);
  }
  // Only a new width changes a pair's scale, and the layout waits a frame: a
  // layout inside the observer's own call changes the block's height, which
  // the browser reports as a loop it could not finish.
  var compareSizes = typeof ResizeObserver === "function" ? new ResizeObserver(function (entries) {
    for (var i = 0; i < entries.length; i++) {
      var compare = entries[i].target.infCompare;
      if (compare && compare.width !== entries[i].target.clientWidth) requestAnimationFrame(compare.layout);
    }
  }) : null;
  function drawCompare(pair, words) {
    var before = pair.before, after = pair.after;
    var labels = [pair.labels[0] || compareWord(words, "before"), pair.labels[1] || compareWord(words, "after")];
    var block = compareElement("div", "inf-compare");
    block.infCompare = { width: 0, layout: function () { layout(); } };
    var head = compareElement("div", "inf-compare-head");
    var beforeLabel = compareElement("span");
    beforeLabel.setAttribute("data-inf-compare-label", "before");
    compareSay(beforeLabel, labels[0]);
    var afterLabel = compareElement("span");
    afterLabel.setAttribute("data-inf-compare-label", "after");
    compareSay(afterLabel, labels[1]);
    var modes = compareElement("div", "inf-compare-switch");
    modes.setAttribute("role", "radiogroup");
    modes.setAttribute("aria-label", pair.caption ? compareWord(words, "modes") + ": " + pair.caption : compareWord(words, "modes"));
    var buttons = {};
    ["slider", "side"].forEach(function (mode) {
      var button = compareElement("button");
      button.type = "button";
      button.setAttribute("role", "radio");
      button.setAttribute("data-inf-compare-to", mode);
      compareSay(button, compareWord(words, mode));
      button.setAttribute("aria-label", compareWord(words, mode));
      modes.appendChild(button);
      buttons[mode] = button;
    });
    head.appendChild(beforeLabel);
    head.appendChild(modes);
    head.appendChild(afterLabel);
    var stage = compareElement("div", "inf-compare-stage");
    stage.tabIndex = 0;
    stage.setAttribute("role", "slider");
    stage.setAttribute("aria-valuemin", "0");
    stage.setAttribute("aria-valuemax", "100");
    stage.setAttribute("aria-label", pair.caption ? pair.caption + ": " + compareWord(words, "pair") : compareWord(words, "pair"));
    var layers = { before: compareElement("div", "inf-compare-layer"), after: compareElement("div", "inf-compare-layer") };
    var cells = { before: compareElement("div"), after: compareElement("div") };
    var ends = { before: compareElement("span", "inf-compare-ends"), after: compareElement("span", "inf-compare-ends") };
    ["before", "after"].forEach(function (side, at) {
      layers[side].setAttribute("data-inf-compare-side", side);
      layers[side].setAttribute("data-inf-compare-where", labels[at]);
      cells[side].setAttribute("data-inf-compare-side", side);
      cells[side].setAttribute("data-inf-compare-where", labels[at]);
      ends[side].hidden = true;
      compareSay(ends[side], compareWord(words, side + "Ends"));
      layers[side].appendChild(ends[side]);
      stage.appendChild(layers[side]);
    });
    var line = compareElement("div", "inf-compare-line");
    line.appendChild(compareElement("span", "inf-compare-grip"));
    stage.appendChild(line);
    var side = compareElement("div", "inf-compare-columns");
    side.appendChild(cells.before);
    side.appendChild(cells.after);
    block.appendChild(head);
    block.appendChild(stage);
    block.appendChild(side);

    var mode = "slider";
    var shown = 50, target = 50, glide = null, frame = 0;
    var spoken = -1;
    var value = compareWord(words, "value");
    var percent = null;
    try { percent = new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "percent", maximumFractionDigits: 0 }); } catch (error) { percent = null; }
    function said(share) {
      return percent ? percent.format(share / 100) : share + "%";
    }
    function draw(share, moving) {
      stage.style.setProperty("--inf-compare-split", share + "%");
      var whole = Math.round(share);
      if (whole !== spoken) {
        spoken = whole;
        stage.setAttribute("aria-valuenow", String(whole));
        stage.setAttribute("aria-valuetext", value.split("{before}").join(said(whole)).split("{after}").join(said(100 - whole)));
      }
      // The line's own moves are not the body changing size.
      if (moving) sizeWatch.takeRecords();
    }
    function step(now) {
      frame = 0;
      if (glide) {
        var t = glide.ms > 0 ? Math.min(1, (now - glide.start) / glide.ms) : 1;
        shown = glide.from + (target - glide.from) * (1 - Math.pow(1 - t, 4));
        if (t >= 1) glide = null;
        else frame = requestAnimationFrame(step);
      } else shown = target;
      draw(shown, true);
    }
    function moveTo(share, ms) {
      target = Math.max(0, Math.min(100, share));
      glide = ms > 0 ? { from: shown, start: performance.now(), ms: ms } : null;
      if (!frame) frame = requestAnimationFrame(step);
    }
    function reversed() {
      return getComputedStyle(stage).direction === "rtl";
    }
    // The share of the stage's width Before shows at the pointer: from its start side.
    function shareAt(event) {
      var box = stage.getBoundingClientRect();
      if (!(box.width > 0)) return target;
      var from = reversed() ? box.right - event.clientX : event.clientX - box.left;
      return (from / box.width) * 100;
    }
    function layout() {
      if (mode !== "slider") return;
      var room = block.clientWidth;
      if (!(room > 0)) return;
      block.infCompare.width = room;
      var fit = compareScale({ w: before.naturalWidth, h: before.naturalHeight }, { w: after.naturalWidth, h: after.naturalHeight }, room, COMPARE_MAX_HEIGHT);
      stage.style.width = Math.floor(fit.width) + "px";
      stage.style.height = Math.floor(fit.height) + "px";
      before.style.width = fit.before.w + "px";
      before.style.height = fit.before.h + "px";
      after.style.width = fit.after.w + "px";
      after.style.height = fit.after.h + "px";
      // The words show only where the gap below the shorter picture holds them
      // whole: the stage hides what overflows it, so a thinner gap would cut them.
      [["before", fit.before.h], ["after", fit.after.h]].forEach(function (drawn) {
        var note = ends[drawn[0]];
        note.style.top = Math.round(drawn[1]) + "px";
        note.hidden = false;
        var needs = note.offsetHeight + (parseFloat(getComputedStyle(note).marginTop) || 0);
        note.hidden = !(fit.height - drawn[1] >= needs);
      });
    }
    function show(next) {
      mode = next;
      block.setAttribute("data-inf-compare-mode", mode);
      ["slider", "side"].forEach(function (name) {
        var on = name === mode;
        buttons[name].setAttribute("aria-checked", on ? "true" : "false");
        buttons[name].tabIndex = on ? 0 : -1;
      });
      [["before", before], ["after", after]].forEach(function (pictured) {
        var picture = pictured[1];
        if (mode === "slider") {
          layers[pictured[0]].insertBefore(picture, layers[pictured[0]].firstChild);
          picture.setAttribute("tabindex", "-1");
        } else {
          picture.style.width = "";
          picture.style.height = "";
          cells[pictured[0]].appendChild(picture);
          if (caps.pictures) {
            picture.setAttribute("data-inf-picture", "");
            picture.setAttribute("tabindex", "0");
          } else picture.removeAttribute("tabindex");
        }
      });
      stage.hidden = mode !== "slider";
      side.hidden = mode === "slider";
      layout();
      draw(shown);
    }

    var inside = false, press = null, moved = false;
    function hovers(event) {
      return event.pointerType !== "touch";
    }
    stage.addEventListener("pointerenter", function (event) {
      if (!hovers(event)) return;
      inside = true;
      moveTo(shareAt(event), compareMs("--dur-fast"));
    });
    stage.addEventListener("pointermove", function (event) {
      if (hovers(event)) {
        if (!inside) {
          inside = true;
          moveTo(shareAt(event), compareMs("--dur-fast"));
          return;
        }
        if (!glide) moveTo(shareAt(event), 0);
        else target = Math.max(0, Math.min(100, shareAt(event)));
        if (press && Math.abs(event.clientX - press.x) > 4) moved = true;
        return;
      }
      if (!press || event.pointerId !== press.id) return;
      var across = event.clientX - press.x, along = event.clientY - press.y;
      if (!press.dragging) {
        if (Math.abs(across) < 8 || Math.abs(across) <= Math.abs(along)) return;
        press.dragging = true;
        moved = true;
        try { stage.setPointerCapture(event.pointerId); } catch (error) {}
        moveTo(shareAt(event), compareMs("--dur-fast"));
        return;
      }
      if (!glide) moveTo(shareAt(event), 0);
      else target = Math.max(0, Math.min(100, shareAt(event)));
    });
    stage.addEventListener("pointerdown", function (event) {
      press = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
      moved = false;
    });
    stage.addEventListener("pointerup", function () { press = null; });
    stage.addEventListener("pointercancel", function () { press = null; moved = false; });
    stage.addEventListener("pointerleave", function (event) {
      if (hovers(event)) inside = false;
    });
    // A press that moved the line is no click; a still one opens the viewer on After.
    stage.addEventListener("click", function (event) {
      event.preventDefault();
      if (moved) {
        moved = false;
        return;
      }
      openPicture(after);
    });
    stage.addEventListener("keydown", function (event) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      var by = event.shiftKey ? 2 : 10;
      var toward = reversed() ? -1 : 1;
      if (event.key === "ArrowRight") moveTo(target + by * toward, compareMs("--dur-fast"));
      else if (event.key === "ArrowLeft") moveTo(target - by * toward, compareMs("--dur-fast"));
      else if (event.key === "Home") moveTo(0, compareMs("--dur-fast"));
      else if (event.key === "End") moveTo(100, compareMs("--dur-fast"));
      else if (event.key === "Enter" || event.key === " ") {
        if (!event.repeat) openPicture(after);
      } else return;
      event.preventDefault();
    });
    modes.addEventListener("click", function (event) {
      var button = event.target.closest && event.target.closest("[data-inf-compare-to]");
      if (!button) return;
      event.preventDefault();
      var next = button.getAttribute("data-inf-compare-to");
      if (next !== mode) show(next);
    });
    modes.addEventListener("keydown", function (event) {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      event.preventDefault();
      var next = mode === "slider" ? "side" : "slider";
      show(next);
      buttons[next].focus();
    });

    if (pair.table) {
      var cell = compareElement("td");
      cell.colSpan = 2;
      cell.setAttribute("data-inf-compare-cell", "");
      for (var c = pair.row.cells.length - 1; c >= 0; c--) pair.row.cells[c].hidden = true;
      cell.appendChild(block);
      pair.row.appendChild(cell);
      var drawn = Number(pair.table.getAttribute("data-inf-compare-drawn") || "0") + 1;
      pair.table.setAttribute("data-inf-compare-drawn", String(drawn));
      // Every row is a pair with its own header: the table's header would only repeat it.
      if (pair.table.tHead && drawn === pair.rows) pair.table.tHead.hidden = true;
    } else {
      var caption = pair.figure.querySelector(":scope > figcaption");
      pair.figure.insertBefore(block, caption && caption === pair.figure.firstElementChild ? caption.nextSibling : caption);
    }

    if (compareSizes) compareSizes.observe(block);
    show("slider");
  }
  function drawCompares() {
    // A pair is read once, so it waits for the whole body: mid-parse, a figure may
    // hold only its first picture and a table only its first rows.
    if (!document.body || document.readyState === "loading") return;
    var pairs = comparePairs();
    if (!pairs.length) return;
    var words = compareWords();
    pairs.forEach(function (pair) {
      Promise.all([pair.before.decode(), pair.after.decode()]).then(function () {
        if (pair.before.isConnected && pair.after.isConnected && pair.before.naturalWidth > 0 && pair.after.naturalWidth > 0) drawCompare(pair, words);
      }, function () {});
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", drawCompares, { once: true });
  else drawCompares();
  new MutationObserver(drawCompares).observe(document.documentElement, { childList: true, subtree: true });
`;
  const FRAME_COPIED_MS = 1500;
  const FRAME_COPY_SCRIPT = `  var copying = { text: null, wrote: false };
  var COPY_BLOCK = "[data-inf-copy]:not(button):not(input):not(select):not(textarea):not(option)";
  listen.call(window, "copy", function (event) {
    if (copying.text === null) return;
    event.clipboardData.setData("text/plain", copying.text);
    copying.wrote = true;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  function copyShow(button, copied) {
    var word = document.documentElement.getAttribute(copied ? ${JSON.stringify(FRAME_COPIED_WORD_ATTRIBUTE)} : ${JSON.stringify(FRAME_COPY_WORD_ATTRIBUTE)}) || "";
    button.setAttribute("data-inf-word", word);
    button.setAttribute("aria-label", word);
    if (copied) button.setAttribute("data-inf-copied", "");
    else button.removeAttribute("data-inf-copied");
  }
  function copyPress(event) {
    if (!event.isTrusted && event !== press.clicking) return;
    var button = event.currentTarget;
    var block = button.parentElement;
    if (!block || !block.matches(COPY_BLOCK)) return;
    var text = block.innerText;
    copying.text = text;
    copying.wrote = false;
    var done = false;
    try { done = document.execCommand("copy") && copying.wrote; } catch (e) { done = false; }
    copying.text = null;
    if (!done) {
      if (text.length > ${FRAME_COPY_TEXT_MAX}) return;
      post({ type: "copy", text: text });
    }
    copyShow(button, true);
    clearTimeout(button.infCopied);
    button.infCopied = setTimeout(function () { copyShow(button, false); }, ${FRAME_COPIED_MS});
  }
  function decorateCopies() {
    var blocks = document.querySelectorAll(COPY_BLOCK);
    for (var i = 0; i < blocks.length; i++) {
      var block = blocks[i];
      var first = block.firstElementChild;
      if (first && first.hasAttribute("data-inf-copy-button")) continue;
      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("data-inf-copy-button", "");
      copyShow(button, false);
      listen.call(button, "click", copyPress);
      block.insertBefore(button, block.firstChild);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", decorateCopies, { once: true });
  else decorateCopies();
  new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var record = records[i];
      if (record.type === "attributes" || record.addedNodes.length) { decorateCopies(); return; }
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-inf-copy"] });
`;
  const FRAME_EXPAND_SCRIPT = `  var expandable = function () { return Array.prototype.slice.call(document.querySelectorAll("[data-inf-expand]")); };
  // inf.expand: false when the host opens none or the state is too large.
  var expandPart = function (element, value) {
    var index = expandable().indexOf(element);
    if (!caps.expand || index < 0) return false;
    var json = JSON.stringify(value === undefined ? null : value);
    if (new TextEncoder().encode(json).length > ${FRAME_EXPAND_STATE_MAX}) return false;
    post({ type: "expand", index: index, state: json });
    return true;
  };
  // inf.expanded: in the full-screen copy, the state the part opened with; null anywhere else.
  var expandedState = function (element) {
    var stamp = document.querySelector("[data-inf-expanded]");
    if (!stamp) return null;
    try {
      var opened = JSON.parse(stamp.getAttribute("data-inf-expanded"));
      if (!opened || opened.index !== expandable().indexOf(element)) return null;
      fillWindow(element);
      return opened.state;
    } catch (e) {
      return null;
    }
  };
  // A part's full-screen copy (stamped data-inf-expanded), once the part
  // reads its state back: only that part shows, fixed to the window edge to
  // edge, and the rest of the body leaves the screen and the Tab order. On a
  // touch screen the part takes every finger; two fingers reach it as a
  // trackpad pinch does, as Ctrl-scroll at their middle, and their moving
  // together as a plain scroll (docs/card-authoring.md, "A part full screen").
  var filled = false;
  var fillWindow = function (part) {
    if (filled) return;
    filled = true;
    var hideRest = function () {
      for (var at = part; at !== document.body && at.parentElement; at = at.parentElement) {
        Array.prototype.forEach.call(at.parentElement.children, function (other) {
          if (other !== at && !/^(SCRIPT|STYLE)$/.test(other.tagName)) { other.inert = true; other.hidden = true; }
        });
      }
    };
    hideRest();
    // A part's own inline script runs before the body after it is read:
    // that rest leaves once the whole body is in.
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hideRest, { once: true });
    Object.assign(part.style, { position: "fixed", inset: "0", margin: "0", border: "0", borderRadius: "0", touchAction: "none" });
    var fingers = new Map();
    var last = null;
    var wheel = function (init) {
      var under = document.elementFromPoint(init.clientX, init.clientY);
      (under && part.contains(under) ? under : part).dispatchEvent(new WheelEvent("wheel", Object.assign({ bubbles: true, cancelable: true }, init)));
    };
    var track = function (event) {
      if (event.pointerType !== "touch") return;
      if (event.type === "pointerup" || event.type === "pointercancel") fingers.delete(event.pointerId);
      else if (event.type === "pointerdown" || fingers.has(event.pointerId)) fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (fingers.size !== 2) { last = null; return; }
      var two = Array.from(fingers.values());
      var now = { d: Math.hypot(two[0].x - two[1].x, two[0].y - two[1].y) || 1, x: (two[0].x + two[1].x) / 2, y: (two[0].y + two[1].y) / 2 };
      if (last) {
        wheel({ clientX: now.x, clientY: now.y, deltaX: last.x - now.x, deltaY: last.y - now.y });
        wheel({ clientX: now.x, clientY: now.y, ctrlKey: true, deltaY: -100 * Math.log(now.d / last.d) });
      }
      last = now;
    };
    ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(function (type) { listen.call(part, type, track, true); });
  };`;
  const FRAME_FIND_SCRIPT = `
  // current: the current match's range, where visual mode starts and n moves its end (FRAME_VISUAL_SCRIPT).
  var finding = { seq: 0, nodes: [], starts: [], current: null };
  var FIND_SKIP = "script,style,textarea,select,option,noscript,template";
  var FIND_BLOCK = "p,li,dt,dd,td,th,pre,h1,h2,h3,h4,h5,h6,summary,figcaption,blockquote,legend,label,caption,text,foreignObject,div,section,article,aside,header,footer,nav,main,figure,details,fieldset,table,tr,ul,ol,dl,button";
  function findShown(element) {
    if (element.closest(FIND_SKIP)) return false;
    if (getComputedStyle(element).visibility !== "visible") return false;
    // Outward from the words: every box on the way is drawn, or only kept
    // from drawing by a closed folded section, up to one that is drawn.
    var folded = false;
    for (var at = element; at; at = at.parentElement) {
      if (getComputedStyle(at).display === "none") return false;
      if (at.getClientRects().length) return at === element || folded;
      var fold = at.parentElement;
      if (fold && fold.tagName === "DETAILS" && !fold.open && at.tagName !== "SUMMARY") folded = true;
    }
    return false;
  }
  function readFind(seq) {
    var walk = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    var node, text = "", nodes = [], starts = [], block = null, shown = new Map();
    while ((node = walk.nextNode())) {
      var element = node.parentElement;
      if (!element || !node.data) continue;
      var ok = shown.get(element);
      if (ok === undefined) { ok = findShown(element); shown.set(element, ok); }
      if (!ok) continue;
      var at = element.closest(FIND_BLOCK);
      if (nodes.length && at !== block) text += "\\u0000";
      block = at;
      nodes.push(node);
      starts.push(text.length);
      text += node.data;
      if (text.length > ${FRAME_FIND_TEXT_MAX}) break;
    }
    // The last match holds until this read's mark replaces it, so v started meanwhile still starts on it.
    finding = { seq: seq, nodes: nodes, starts: starts, current: finding.current, currentSpan: finding.currentSpan };
    post({ type: "find-text", seq: seq, text: text.slice(0, ${FRAME_FIND_TEXT_MAX}) });
  }
  function findRanges(spans) {
    var ranges = [], nodes = finding.nodes, starts = finding.starts, i = 0, last = -1;
    for (var k = 0; k < spans.length; k++) {
      var span = spans[k], range = null;
      if (Array.isArray(span) && Number.isSafeInteger(span[0]) && Number.isSafeInteger(span[1]) && span[1] > span[0]) {
        if (span[0] < last) i = 0;
        last = span[0];
        while (i < nodes.length && starts[i] + nodes[i].data.length <= span[0]) i++;
        var j = i;
        while (j < nodes.length && starts[j] + nodes[j].data.length < span[1]) j++;
        if (j < nodes.length && span[0] >= starts[i] && span[1] > starts[j] && nodes[i].isConnected && nodes[j].isConnected) {
          range = document.createRange();
          try { range.setStart(nodes[i], span[0] - starts[i]); range.setEnd(nodes[j], span[1] - starts[j]); } catch (e) { range = null; }
          if (range && range.collapsed) range = null;
        }
      }
      ranges.push(range);
    }
    return ranges;
  }
  function clearFind() {
    if (globalThis.CSS && CSS.highlights) { CSS.highlights.delete("inf-find"); CSS.highlights.delete("inf-find-current"); }
  }
  function markFind(data) {
    if (!Array.isArray(data.spans) || !data.spans.length) { clearFind(); finding = { seq: 0, nodes: [], starts: [], current: null }; post({ type: "found", seq: data.seq, mark: data.mark }); return; }
    if (data.seq !== finding.seq) { post({ type: "found", seq: data.seq, mark: data.mark }); return; }
    // The matches of one read are resolved and drawn once, in one pass; a
    // step to another match only moves the current one, drawn above them.
    if (!finding.ranges || finding.ranges.length !== data.spans.length) {
      finding.ranges = findRanges(data.spans);
      if (globalThis.CSS && CSS.highlights) {
        var every = new Highlight();
        finding.ranges.forEach(function (range) { if (range) every.add(range); });
        CSS.highlights.set("inf-find", every);
      }
    }
    var current = Number.isSafeInteger(data.current) && data.current >= 0 ? finding.ranges[data.current] || null : null;
    if (globalThis.CSS && CSS.highlights) {
      var lit = new Highlight();
      if (current) lit.add(current);
      lit.priority = 1;
      CSS.highlights.set("inf-find-current", lit);
    }
    // The window reads the find again, with the same match, when the host
    // updates the page or the card's presentation draws again (cardFind.ts):
    // only a step to another match moves visual mode's end.
    var stepped = String(data.spans[data.current]) !== finding.currentSpan;
    finding.current = current;
    finding.once = data.once === true;
    finding.currentSpan = current ? String(data.spans[data.current]) : null;
    if (!current) { post({ type: "found", seq: data.seq, mark: data.mark }); return; }
    if (visual.on && stepped) visualToMatch(current);
    var opened = false, ancestor = current.startContainer.parentElement;
    while (ancestor) { if (ancestor.tagName === "DETAILS" && !ancestor.open) { ancestor.open = true; opened = true; } ancestor = ancestor.parentElement; }
    if (opened) resize();
    requestAnimationFrame(function () {
      var rect = current.getBoundingClientRect();
      post({ type: "found", seq: data.seq, mark: data.mark, top: Math.max(0, rect.top + window.scrollY), height: Math.max(0, rect.height) });
    });
  }
  window.addEventListener("keydown", function (event) {
    if (!finding.once || !event.isTrusted) return;
    finding.once = false;
    clearFind();
  }, true);
  var findStyle = document.createElement("style");
  findStyle.textContent = "::highlight(inf-find){background:var(--accent-dim)}::highlight(inf-find-current){background:var(--accent);color:var(--bg-0)}";
  document.head.appendChild(findStyle);
`;
  const FRAME_QUESTION_SCRIPT = `  // Moving between the body's questions (docs/keyboard.md, "Moving between a
  // card's questions"): each question with a control a person can reach, in
  // the order the body asks them. A preview's staged settings have none.
  function reachable(control) {
    if (control.closest("[inert]") || control.matches(":disabled") || kindOf(control) === "hidden" || getComputedStyle(control).visibility !== "visible") return false;
    if (!boxless(control)) return true;
    // A folded section can be opened on landing, but not a control hidden independently of it.
    if (!control.closest("details:not([open])")) return false;
    for (var node = control; node; node = node.parentElement) {
      if (node.hidden || getComputedStyle(node).display === "none") return false;
    }
    return true;
  }
  function askable(groups) {
    return (groups || questions()).filter(function (group) { return group.controls.some(reachable); });
  }
  // The Something else row whose field this is, and its question.
  function rowOfField(field) {
    var found = null;
    questions().forEach(function (group) {
      writeInRows(group).forEach(function (row) { if (form.fields.get(row) === field) found = { group: group, row: row }; });
    });
    return found;
  }
  function questionAt(element) {
    if (!element || element.nodeType !== 1 || !element.hasAttribute) return null;
    if (element.hasAttribute("data-inf-write-in-field")) {
      var owned = rowOfField(element);
      return owned ? owned.group.name : null;
    }
    var kind = element.name ? kindOf(element) : "";
    return kind && kind !== "hidden" ? element.name : null;
  }
  // A step lands on the picked option, else the Recommended one, else the
  // question's first control; a picked Something else lands on its row.
  // Landing picks nothing.
  function landing(group) {
    var reach = group.controls.filter(reachable);
    var picked = reach.find(function (control) {
      var kind = kindOf(control);
      return (kind === "radio" || kind === "checkbox") && control.checked;
    });
    return picked || reach.find(function (control) { return control.hasAttribute("data-inf-recommended"); }) || reach[0];
  }
  // The question a step starts from once focus rests on none, which the draft
  // keeps for the card's next version.
  function useQuestion(name) {
    if (form.current === name) return;
    form.current = name;
    if (form.on && !form.locked) readForm();
  }
  function stepQuestion(step, unpicked, wrap, restart, keyboard, seq) {
    var list = askable();
    var answer = { type: "questioned" };
    if (seq) answer.seq = seq;
    if (!list.length) { post(answer); return; }
    var name = restart ? null : questionAt(document.activeElement) || form.current;
    var at = -1;
    for (var i = 0; i < list.length; i++) if (list[i].name === name) at = i;
    var to;
    if (unpicked) {
      to = 0;
      for (var n = 1; n <= list.length; n++) {
        var index = (at + n + list.length) % list.length;
        if (!hasAnswer(answerOf(list[index]))) { to = index; break; }
      }
    } else if (at < 0) to = step > 0 ? 0 : list.length - 1;
    else {
      to = at + step;
      if (to >= list.length) {
        if (!wrap) { answer.end = true; post(answer); return; }
        to = 0;
      }
      if (to < 0) to = wrap ? list.length - 1 : 0;
    }
    var group = list[to];
    useQuestion(group.name);
    var control = landing(group);
    // A plan's careful ticks are one group that holds every part's row, so a
    // step there shows the row it lands in (docs/task-graph.md).
    var box = holderOf(control) || control;
    var row = control.closest("[data-inf-plan-part]");
    if (row && box.contains(row)) box = row;
    for (var ancestor = control.parentElement; ancestor; ancestor = ancestor.parentElement) if (ancestor.tagName === "DETAILS") ancestor.open = true;
    if (keyboard) control.focus({ preventScroll: true });
    resize();
    requestAnimationFrame(function () {
      document.querySelectorAll("[data-inf-revision-highlight]").forEach(function (el) { el.removeAttribute("data-inf-revision-highlight"); });
      box.setAttribute("data-inf-revision-highlight", "");
      setTimeout(function () { box.removeAttribute("data-inf-revision-highlight"); }, 1000);
      var rect = box.getBoundingClientRect();
      answer.top = Math.max(0, rect.top + window.scrollY);
      answer.height = rect.height;
      post(answer);
    });
  }
  // A question's key the phone's web view did not deliver: pressed on the
  // focused question control, where the keys below take it.
  function pressQuestionKey(key, shift) {
    if (typeof key !== "string" || !/^([1-9]|Enter)$/.test(key) || !document.hasFocus()) return;
    var target = document.activeElement;
    if (!questionAt(target) || target.hasAttribute("data-inf-write-in-field")) return;
    // The captain's own press, which the event made for it here does not say.
    form.acted = true;
    var init = { key: key, code: key === "Enter" ? "Enter" : "Digit" + key, shiftKey: shift, bubbles: true, cancelable: true, composed: true };
    target.dispatchEvent(new KeyboardEvent("keydown", init));
    target.dispatchEvent(new KeyboardEvent("keyup", init));
  }
  // The send key, ⌘Enter or Ctrl+Enter, sends the card's reply from a
  // question (docs/keyboard.md, "Moving between a card's questions"). Heard
  // at capture, before any script of the body's, and offered back after
  // every handler, whether it asks to send or not: the main process takes
  // each native press back once, so none waits for an offer the body makes
  // up. It asks only from a named question still open to answers, and only
  // for a key nothing in the body used, that no input method composed and
  // that is not a held key's repeat. The window then sends only a press the
  // main process saw in this frame while it held the window's focus.
  // The event's readings, the timer and the post are the ones the bridge
  // held from its start (\`host\`, as for "focused"), so a body's script
  // cannot hold the offer back to spend the press later.
  var later = setTimeout;
  var sendReads = {};
  [[Event.prototype, ["target", "defaultPrevented"]], [KeyboardEvent.prototype, ["key", "code", "metaKey", "ctrlKey", "altKey", "shiftKey", "isComposing", "keyCode", "repeat"]]].forEach(function (pair) {
    pair[1].forEach(function (name) { sendReads[name] = Object.getOwnPropertyDescriptor(pair[0], name).get; });
  });
  window.addEventListener("keydown", function (event) {
    function read(name) { return apply(sendReads[name], event, []); }
    if (!event.isTrusted || read("key") !== "Enter" || !(read("metaKey") || read("ctrlKey")) || read("altKey") || read("shiftKey")) return;
    var target = read("target");
    var press = { key: "Enter", code: read("code"), meta: read("metaKey"), ctrl: read("ctrlKey"), alt: false, shift: false, composing: read("isComposing"), repeat: read("repeat") };
    var held = press.composing || read("keyCode") === 229 || press.repeat;
    apply(later, window, [function () {
      var name = questionAt(target);
      var asks = !read("defaultPrevented") && !held && !form.locked && document.hasFocus() &&
        !!name && askable().some(function (group) { return group.name === name; });
      host.postMessage({ fm: VERSION, type: "send", document: documentId, asks: asks, press: press }, "*");
    }]);
  }, true);
  // Whether focus rests on a question, for Chat to name the send key there.
  var asking = false;
  function sayAsking() {
    var now = document.hasFocus() && !!questionAt(document.activeElement);
    if (now === asking) return;
    asking = now;
    post({ type: "asking", asking: now });
  }
  document.addEventListener("focusin", sayAsking, true);
  document.addEventListener("focusout", function () { queueMicrotask(sayAsking); }, true);
  window.addEventListener("blur", sayAsking, true);
  // The question last focused or touched is the one a step starts from. The
  // draft that fills a redrawn body touches its controls too, and is no touch
  // of the captain's.
  ["focusin", "change"].forEach(function (type) {
    document.addEventListener(type, function (event) {
      var name = questionAt(event.target);
      if (name && !form.filling) useQuestion(name);
    }, true);
  });
  // After the body's own handlers, on a question's control: Enter takes the
  // option it rests on and goes to the next question, Shift+Enter goes back
  // and takes nothing, 1 to 9 take that option, and the arrows move between
  // checkboxes without ticking them. A multi-line field keeps Enter for a
  // new line; Up from a Something else field's first line goes to its row.
  document.addEventListener("keydown", function (event) {
    if (event.defaultPrevented || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || form.locked) return;
    var target = event.target;
    if (!target || target.nodeType !== 1 || !target.hasAttribute) return;
    if (target.hasAttribute("data-inf-write-in-field")) {
      if (event.key !== "ArrowUp" || event.shiftKey || target.selectionStart !== 0 || target.selectionEnd !== 0) return;
      var owned = rowOfField(target);
      if (owned && owned.row.tagName !== "OPTION" && reachable(owned.row)) { event.preventDefault(); owned.row.focus(); }
      return;
    }
    var kind = target.name ? kindOf(target) : "";
    if (!kind || kind === "hidden" || target.tagName === "TEXTAREA") return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (event.repeat) return;
      if (!event.shiftKey && kind === "radio" && !target.checked) {
        target.click();
        // A Something else row waits for its words in the field it opened.
        if (isWriteIn(target)) return;
      }
      stepQuestion(event.shiftKey ? -1 : 1, false, false, false, true, 0);
      return;
    }
    if (event.shiftKey || (kind !== "radio" && kind !== "checkbox")) return;
    var options = [];
    var all = document.getElementsByName(target.name);
    for (var i = 0; i < all.length; i++) if (kindOf(all[i]) === kind && reachable(all[i])) options.push(all[i]);
    if (event.key.length === 1 && event.key >= "1" && event.key <= "9") {
      var option = options[Number(event.key) - 1];
      if (!option) return;
      event.preventDefault();
      if (event.repeat) return;
      option.focus();
      if (kind === "checkbox" || !option.checked) option.click();
      return;
    }
    var moves = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    if (kind !== "checkbox" || !Object.prototype.hasOwnProperty.call(moves, event.key)) return;
    var from = options.indexOf(target);
    if (from < 0 || options.length < 2) return;
    event.preventDefault();
    options[(from + moves[event.key] + options.length) % options.length].focus();
  });`;
  const FRAME_TAG_SCRIPT = `  // A question the captain may skip (INF-4425): not required, with an option
  // its author marked, on every card whatever its shape (INF-8777). A skip
  // sends that option, so the app tags it Default rather than Recommended.
  function skippable(group) {
    return !group.required && !group.staged && tagged(group);
  }
  // Nothing picked or written in it, and never changed by the captain: a
  // checkbox question emptied by hand is touched, and sends none.
  function untouched(group) {
    if (form.touched[group.name] || pickedWriteIn(group)) return false;
    return !group.controls.some(function (control) {
      var kind = kindOf(control);
      if (kind === "radio" || kind === "checkbox") return control.checked;
      if (kind === "select") return Array.prototype.some.call(control.options, function (option) { return option.selected && option.value !== ""; });
      return false;
    });
  }
  function skipped(group) {
    return skippable(group) && untouched(group);
  }
  // The captain's first tick in a checkbox question they may skip adds to
  // its Default rather than replacing it: a skip would have sent every
  // Default row, so the first tick ticks them too, where the captain sees
  // them and can untick any, so no tick silently drops a Default row.
  function keepDefaults(target) {
    if (kindOf(target) !== "checkbox" || !target.checked || form.touched[target.name]) return;
    var group = questions().find(function (group) { return group.name === target.name; });
    if (!group || !skippable(group)) return;
    var first = !group.controls.some(function (control) { return control !== target && kindOf(control) === "checkbox" && control.checked; });
    if (!first) return;
    group.controls.forEach(function (control) {
      if (kindOf(control) === "checkbox" && control.hasAttribute("data-inf-recommended")) control.checked = true;
    });
  }
  // The app's own lines under a select, As built first, then Recommended.
  var SELECT_TAGS = ["data-inf-as-built", "data-inf-recommendation"];
  function isSelectTag(element) {
    return element && SELECT_TAGS.some(function (attribute) { return element.hasAttribute(attribute); });
  }
  function tagSelect(select, mark, attribute, word) {
    var options = Array.from(select.options).filter(function (option) { return option.hasAttribute(mark); });
    var tag = null;
    var end = select;
    for (var next = select.nextElementSibling; isSelectTag(next); next = next.nextElementSibling) {
      if (next.hasAttribute(attribute)) tag = next;
      end = next;
    }
    if (!tag) {
      if (!options.length) return;
      tag = document.createElement("span");
      tag.setAttribute(attribute, "");
      (attribute === SELECT_TAGS[0] ? select : end).after(tag);
    }
    var text = options.length ? word + ": " + options.map(words).join(", ") : "";
    if (tag.textContent !== text) tag.textContent = text;
  }
  // Recommended is the author's pick; As built (data-inf-current) is what the
  // code does now. Both only tag: neither picks an option nor joins the
  // answer. On a question the captain may skip, the author's pick is its
  // Default (INF-4425): what a skip sends, drawn as a hollow ring while the
  // question is untouched. A past card shows the ring nowhere, and keeps its
  // tags when it is dressed again after its controls are locked.
  function tagRecommendations() {
    var groups = {};
    questions(form.locked).forEach(function (group) { groups[group.name] = group; });
    function label(control, mark, on) {
      Array.from(control.labels || []).forEach(function (owner) {
        if (on && !owner.hasAttribute(mark)) owner.setAttribute(mark, "");
        else if (!on && owner.hasAttribute(mark)) owner.removeAttribute(mark);
        else return;
        rename(control);
      });
    }
    // A tag is its label's ::after text, part of the control's accessible
    // name. Chromium (Android System WebView 133 at least) does not name a
    // control again when the ::after of a label wrapping it changes, so a tag
    // landing after the frame's first accessibility pass stays out of what a
    // screen reader hears until something else touches the control. An
    // attribute change on the control itself makes Chromium name it again;
    // aria-busy, flipped and put back in one task, leaves it as it was.
    function rename(control) {
      var busy = control.getAttribute("aria-busy");
      control.setAttribute("aria-busy", busy === "true" ? "false" : "true");
      if (busy === null) control.removeAttribute("aria-busy");
      else control.setAttribute("aria-busy", busy);
    }
    document.querySelectorAll("input[data-inf-current]:is([type=radio], [type=checkbox])").forEach(function (control) {
      label(control, "data-inf-current-label", true);
    });
    document.querySelectorAll("input:is([type=radio], [type=checkbox])").forEach(function (control) {
      var marked = control.hasAttribute("data-inf-recommended");
      var group = groups[control.name];
      var asDefault = marked && Boolean(group) && skippable(group);
      label(control, "data-inf-recommended-label", marked && !asDefault);
      label(control, "data-inf-default-label", asDefault);
      var ring = asDefault && !form.locked && untouched(group);
      if (ring !== control.hasAttribute("data-inf-default-ring")) control.toggleAttribute("data-inf-default-ring", ring);
    });
    document.querySelectorAll("select").forEach(function (select) {
      var group = groups[select.name];
      tagSelect(select, "data-inf-current", "data-inf-as-built", ${JSON.stringify(AS_BUILT_WORDS)});
      tagSelect(select, "data-inf-recommended", "data-inf-recommendation", group && skippable(group) ? ${JSON.stringify(DEFAULT_WORDS)} : "Recommended");
    });
    tagTradeoffs();
  }
  // The tradeoff chart (docs/card-authoring.md, "The tradeoff chart"): each
  // option's mark on it follows the option it stands for - filled while that
  // option is picked, and its Recommended pill worded Default where the
  // option's own is. The marks come drawn from the markup; only these two
  // states are the script's.
  function tradeoffChoice(mark) {
    var value = mark.getAttribute("data-inf-tradeoff-pick");
    var scope = mark.closest("fieldset") || document;
    return Array.from(scope.querySelectorAll("input:is([type=radio], [type=checkbox])")).find(function (control) {
      return control.value === value;
    }) || null;
  }
  function tagTradeoffs() {
    document.querySelectorAll("[data-inf-tradeoff-pick]").forEach(function (mark) {
      var control = tradeoffChoice(mark);
      var picked = Boolean(control && control.checked);
      if (picked !== mark.hasAttribute("data-inf-tradeoff-picked")) mark.toggleAttribute("data-inf-tradeoff-picked", picked);
      var asDefault = Boolean(control && Array.from(control.labels || []).some(function (owner) { return owner.hasAttribute("data-inf-default-label"); }));
      if (asDefault !== mark.hasAttribute("data-inf-tradeoff-default")) mark.toggleAttribute("data-inf-tradeoff-default", asDefault);
      var focused = Boolean(control && control === document.activeElement && control.matches(":focus-visible"));
      if (focused !== mark.hasAttribute("data-inf-tradeoff-focused")) mark.toggleAttribute("data-inf-tradeoff-focused", focused);
    });
  }
  // A press on an option's mark picks the option, as a press on its row
  // would; the option's own control stays the keyboard's way to it.
  function pickTradeoff(event) {
    var mark = event.target && event.target.closest ? event.target.closest("[data-inf-tradeoff-pick]") : null;
    if (!mark || form.locked) return;
    var control = tradeoffChoice(mark);
    if (!control || control.disabled) return;
    if (control.type === "radio" && control.checked) return;
    control.click();
  }
  // The words of the option a skip sends, as a pick of it would read.
  function defaultLabel(group, value) {
    for (var i = 0; i < group.controls.length; i++) {
      var control = group.controls[i];
      var kind = kindOf(control);
      if ((kind === "radio" || kind === "checkbox") && control.value === value) return labelOf(control);
      if (kind === "select") {
        for (var j = 0; j < control.options.length; j++) if (control.options[j].value === value) return words(control.options[j]);
      }
    }
    return "";
  }`;
  const FRAME_FORM_SCRIPT = `  function kindOf(control) {
    if (control.tagName === "SELECT") return "select";
    if (control.tagName === "TEXTAREA") return "text";
    var type = (control.getAttribute("type") || "text").toLowerCase();
    if (type === "radio" || type === "checkbox" || type === "hidden") return type;
    if (type === "submit" || type === "button" || type === "reset" || type === "image" || type === "file") return "";
    return "text";
  }
  function words(node) {
    return (node.textContent || "").replace(/\\s+/g, " ").trim().slice(0, 500);
  }
  function labelOf(control) {
    var parts = [];
    for (var i = 0; control.labels && i < control.labels.length; i++) parts.push(words(control.labels[i]));
    return parts.join(" ").trim();
  }
  // A locked past card disables every control, so its own dressing asks
  // for the disabled ones too.
  function questions(withDisabled) {
    var list = [];
    var byName = {};
    var controls = document.querySelectorAll("input[name], select[name], textarea[name]");
    for (var i = 0; i < controls.length; i++) {
      var control = controls[i];
      var kind = kindOf(control);
      if (!kind || (control.disabled && !withDisabled) || !control.name) continue;
      if (kind === "hidden" && !form.first.has(control)) form.first.set(control, control.value);
      var group = byName[control.name];
      if (!group) {
        group = byName[control.name] = { name: control.name, controls: [], required: false };
        list.push(group);
      }
      group.controls.push(control);
      if (control.required) group.required = true;
    }
    for (var name in form.staged) {
      if (!byName[name]) {
        byName[name] = { name: name, controls: [], required: false };
        list.push(byName[name]);
      }
      byName[name].staged = true;
    }
    return list;
  }
  function recommended(control, fallback) {
    var owner = control.tagName === "OPTION" ? control.closest("select") : control;
    var marked = owner.tagName === "SELECT"
      ? owner.querySelector("option[data-inf-recommended]")
      : document.querySelector('input[name="' + CSS.escape(control.name) + '"][data-inf-recommended]');
    return marked ? control.hasAttribute("data-inf-recommended") : fallback;
  }
  // A question's Something else row (FI3-1002): the author writes it as one
  // more radio or checkbox of the question, or an <option> of its select,
  // marked data-inf-write-in. It is never an option value: once picked the
  // app opens a text field under it, and the words in it are the answer.
  function isWriteIn(control) {
    return control.hasAttribute("data-inf-write-in");
  }
  function rowPicked(row) {
    return row.tagName === "OPTION" ? row.selected : row.checked;
  }
  function writeInRows(group) {
    var rows = [];
    group.controls.forEach(function (control) {
      var kind = kindOf(control);
      if ((kind === "radio" || kind === "checkbox") && isWriteIn(control)) rows.push(control);
      else if (kind === "select") {
        for (var i = 0; i < control.options.length; i++) if (isWriteIn(control.options[i])) rows.push(control.options[i]);
      }
    });
    return rows;
  }
  function pickedWriteIn(group) {
    return writeInRows(group).find(rowPicked) || null;
  }
  function typedOf(row) {
    var field = row && form.fields.get(row);
    return field && rowPicked(row) ? field.value.trim() : "";
  }
  // Words past WRITTEN_MAX stay whole in the field (#1505), and the
  // question waits on it until the captain shortens them. A footer click's
  // reading leaves them out, so no button sends them cut; the draft keeps
  // their first WRITTEN_MAX, so a redrawn body loses no more than before.
  function writtenOf(row, sending) {
    var typed = typedOf(row);
    if (typed.length <= WRITTEN_MAX) return typed;
    return sending ? "" : typed.slice(0, WRITTEN_MAX);
  }
  function overLimit(group) {
    return typedOf(pickedWriteIn(group)).length > WRITTEN_MAX;
  }
  // A skip's Default is what the card proposed, never the captain's answer.
  function hasAnswer(answer) {
    return !answer.skipped && (answer.values.length > 0 || answer.written !== undefined);
  }
  function focusUnpicked() {
    var group = questions().find(function (group) { return overLimit(group) || (group.required && !hasAnswer(answerOf(group))); });
    if (!group) return;
    // A picked Something else with nothing written, or too much: its field is what waits.
    var field = form.fields.get(pickedWriteIn(group));
    var control = field && !field.hidden ? field : group.controls.find(function (control) { return !control.disabled && !boxless(control); });
    if (control) { control.focus(); control.scrollIntoView({ block: "center", behavior: "smooth" }); }
  }
${FRAME_QUESTION_SCRIPT}
  // A question that recommends rather than pre-picks: nothing is chosen
  // until the captain chooses, so any answer it has is the captain's pick.
  function tagged(group) {
    return group.controls.some(function (control) { return control.hasAttribute("data-inf-recommended") || (kindOf(control) === "select" && control.querySelector("option[data-inf-recommended]")); });
  }
  function answerOf(group, sending) {
    if (group.staged) return { name: group.name, values: [form.staged[group.name]], changed: true, json: true };
    if (form.unshown[group.name]) return form.unshown[group.name];
    var values = [];
    var labels = [];
    var proposed = [];
    function pick(value, label) {
      if (value === "") return;
      values.push(value);
      labels.push(label);
    }
    // An option with no words bound to it is named by its value: the value
    // is still the card's words, never a typed answer, so it keeps a label.
    function choose(value, label) {
      pick(value, label || value);
    }
    group.controls.forEach(function (control) {
      var kind = kindOf(control);
      if (kind === "radio" || kind === "checkbox") {
        if (isWriteIn(control)) return;
        if (control.checked) choose(control.value, labelOf(control));
        if (recommended(control, control.defaultChecked) && control.value !== "") proposed.push(control.value);
      } else if (kind === "select") {
        var marked = false;
        for (var i = 0; i < control.options.length; i++) {
          var option = control.options[i];
          if (isWriteIn(option)) continue;
          if (option.selected) choose(option.value, words(option));
          if (recommended(option, option.defaultSelected)) {
            marked = true;
            if (option.value !== "") proposed.push(option.value);
          }
        }
        var first = control.options[0];
        if (!marked && !control.multiple && first && first.value !== "" && !isWriteIn(first)) proposed.push(first.value);
      } else {
        pick(control.value, "");
        var initial = kind === "hidden" ? form.first.get(control) : control.defaultValue;
        if (initial) proposed.push(initial);
      }
    });
    // The captain's own words are never what the author proposed.
    var written = writtenOf(pickedWriteIn(group), sending);
    var changed = written !== "" || overLimit(group) || ((!tagged(group) || values.length > 0 || (form.touched[group.name] === true && group.controls.some(function (control) { return kindOf(control) === "checkbox"; }))) && JSON.stringify(values.slice().sort()) !== JSON.stringify(proposed.slice().sort()));
    var answer = { name: group.name, values: values, changed: changed };
    // A question the captain may skip and left untouched sends its Default
    // (INF-4425), marked as a skip: every reader words it from this fact.
    if (skipped(group)) {
      answer = { name: group.name, values: proposed.slice(), changed: false, skipped: true };
      labels = proposed.map(function (value) { return defaultLabel(group, value); });
    }
    if (labels.some(function (label) { return label !== ""; })) answer.labels = labels;
    if (written) answer.written = written;
    return answer;
  }
  function wording(text) {
    var whole = (text || "").replace(/\\s+/g, " ").trim();
    return { text: whole.slice(0, LABEL_MAX), cut: whole.length > LABEL_MAX };
  }
  // A node's own words: the text of a control it wraps - a select's
  // options, a textarea's default - is an answer, never the question.
  function spoken(node) {
    var copy = node.cloneNode(true);
    var inner = copy.querySelectorAll("select, textarea, script, style");
    for (var i = 0; i < inner.length; i++) inner[i].remove();
    return copy.textContent || "";
  }
  function byIds(ids) {
    var parts = [];
    (ids || "").split(/\\s+/).forEach(function (id) {
      var node = id ? document.getElementById(id) : null;
      if (node) parts.push(spoken(node));
    });
    return parts.join(" ");
  }
  function ownWording(node) {
    if (node.hasAttribute("aria-labelledby")) return { raw: byIds(node.getAttribute("aria-labelledby")), basis: "labelledby" };
    if (node.hasAttribute("aria-label")) return { raw: node.getAttribute("aria-label"), basis: "aria-label" };
    if (node.tagName === "FIELDSET") {
      for (var i = 0; i < node.children.length; i++) {
        if (node.children[i].tagName === "LEGEND") return { raw: spoken(node.children[i]), basis: "legend" };
      }
    }
    return null;
  }
  function holderOf(control) {
    for (var node = control.parentElement; node && node !== document.body; node = node.parentElement) {
      var role = node.getAttribute("role");
      if (node.tagName === "FIELDSET" || role === "group" || role === "radiogroup") return node;
    }
    return null;
  }
  function promptOf(controls, lone) {
    if (lone) {
      var own = ownWording(controls[0]);
      if (own && own.raw) return own;
      var bound = [];
      for (var i = 0; controls[0].labels && i < controls[0].labels.length; i++) bound.push(spoken(controls[0].labels[i]));
      if (bound.join("").trim()) return { raw: bound.join(" "), basis: "label" };
    }
    var holders = controls.map(holderOf);
    var holder = holders[0];
    if (holders.every(function (each) { return each === holder; })) {
      if (holder) return ownWording(holder) || { gap: "no-prompt" };
    } else if (holders.some(function (each) { return each; })) return { gap: "conflicting-prompt" };
    var first = controls.map(function (control) { return (control.getAttribute("aria-labelledby") || "").split(/\\s+/)[0]; });
    if (!lone && first[0] && first.every(function (id) { return id === first[0]; })) return { raw: byIds(first[0]), basis: "labelledby" };
    return { gap: "no-prompt" };
  }
  function boxless(node) {
    return node.hidden || node.getClientRects().length === 0;
  }
  function defineQuestion(group) {
    var gaps = [];
    function gap(name) { if (gaps.indexOf(name) < 0) gaps.push(name); }
    function label(text) {
      var read = wording(text);
      if (read.cut) gap("label-truncated");
      return read.text || null;
    }
    var definition = { name: group.name, kind: "opaque", control: "staged", prompt: null, promptBasis: null, options: [], defaultBasis: "none", required: group.required, gaps: gaps, complete: false };
    if (group.staged) {
      gap("opaque");
      return definition;
    }
    var all = [];
    var named = document.getElementsByName(group.name);
    for (var i = 0; i < named.length; i++) if (kindOf(named[i])) all.push(named[i]);
    var kinds = [];
    group.controls.forEach(function (control) {
      var kind = kindOf(control);
      if (kinds.indexOf(kind) < 0) kinds.push(kind);
    });
    var kind = kinds.length === 1 ? kinds[0] : "mixed";
    var first = group.controls[0];
    if (kind === "mixed") {
      gap("mixed-controls");
      definition.control = "mixed";
    } else if (kind === "hidden") {
      definition.control = "hidden";
      if (form.first.get(first)) definition.defaultBasis = "authored";
    } else if (kind === "radio" || kind === "checkbox") {
      definition.control = kind;
      definition.kind = kind === "radio" ? "single" : "multiple";
      all.forEach(function (control) {
        if (kindOf(control) !== kind) return;
        if (isWriteIn(control)) {
          definition.writeIn = true;
          return;
        }
        definition.options.push({ value: control.value, label: label(labelOf(control)), authoredDefault: recommended(control, control.defaultChecked), disabled: control.disabled, hidden: boxless(control) });
      });
      if (definition.options.some(function (option) { return option.authoredDefault; })) definition.defaultBasis = "authored";
    } else if (kind === "select") {
      definition.control = first.multiple ? "select-multiple" : "select";
      definition.kind = first.multiple ? "multiple" : "single";
      group.controls.forEach(function (control) {
        for (var i = 0; i < control.options.length; i++) {
          var option = control.options[i];
          if (isWriteIn(option)) {
            definition.writeIn = true;
            continue;
          }
          definition.options.push({ value: option.value, label: label(option.textContent), authoredDefault: recommended(option, option.defaultSelected), disabled: option.disabled, hidden: option.hidden });
        }
      });
      if (definition.options.some(function (option) { return option.authoredDefault; })) definition.defaultBasis = "authored";
      else if (!first.multiple && first.options[0] && first.options[0].value !== "") definition.defaultBasis = "implicit-first";
    } else {
      definition.control = first.tagName === "TEXTAREA" ? "textarea" : "text";
      definition.kind = "text";
      if (group.controls.some(function (control) { return control.defaultValue; })) definition.defaultBasis = "authored";
    }
    if (definition.kind === "opaque") {
      gap("opaque");
      return definition;
    }
    var values = definition.options.map(function (option) { return option.value; });
    if (values.some(function (value, index) { return values.indexOf(value) !== index; })) gap("duplicate-values");
    var lone = group.controls.length === 1 && (kind === "text" || kind === "select");
    var prompt = promptOf(group.controls, lone);
    if (prompt.gap || !wording(prompt.raw).text) gap(prompt.gap || "no-prompt");
    else {
      definition.prompt = label(prompt.raw);
      definition.promptBasis = prompt.basis;
    }
    definition.complete = gaps.length === 0;
    return definition;
  }
  function refreshSteps() {
    if (!form.on) return;
    var steps = askable().length;
    if (steps !== form.steps) readForm(undefined, steps);
  }
  // The texts opened in the body (details[data-inf-fold]), as entries of the
  // draft beside its questions; one closed again says so, so the draft drops it.
  function openedTexts() {
    var entries = [];
    document.querySelectorAll("details[data-inf-fold]").forEach(function (text) {
      var name = OPENED + text.getAttribute("data-inf-fold");
      if (name.length > NAME_MAX || (!text.open && !form.opened[name])) return;
      form.opened[name] = true;
      entries.push({ name: name, values: [], changed: text.open });
    });
    return entries;
  }
  // Where the captain is in the body, as entries of the draft beside its
  // questions: the question last used, then the opened texts. The question
  // reads as unchanged, so a window keeps it to fill its own next version and
  // never sends it: another window's place is not this one's.
  function placeEntries() {
    var entries = openedTexts();
    if (form.current) entries.unshift({ name: LAST_QUESTION, values: [], labels: [form.current], changed: false });
    return entries;
  }
  function fillPlace(answers) {
    var open = {};
    answers.forEach(function (answer) {
      // Only where a step starts from: focus stays where it is.
      if (answer && answer.name === LAST_QUESTION && Array.isArray(answer.labels) && typeof answer.labels[0] === "string") form.current = answer.labels[0];
      if (answer && typeof answer.name === "string" && answer.name.indexOf(OPENED) === 0) open[answer.name] = answer.changed === true;
    });
    document.querySelectorAll("details[data-inf-fold]").forEach(function (text) {
      var opened = open[OPENED + text.getAttribute("data-inf-fold")];
      if (opened !== undefined) text.open = opened;
    });
  }
  // What the captain does in a page, heard before the body's own listeners.
  // Hovering and moving over it is no act. An event a script made is not
  // trusted: a preview sends its own controls some as it opens.
  ["pointerdown", "keydown", "click", "input", "change", "wheel", "drop"].forEach(function (type) {
    window.addEventListener(type, function (event) { if (event.isTrusted) form.acted = true; }, { capture: true, passive: true });
  });
  // The preview settings the page set itself, each staged or in a hidden
  // field: as it opened, from a draft, or later with the captain having done
  // nothing here. The host never sends one as the captain's answer, since an
  // older page's own value would replace a newer one from another window
  // (docs/card-authoring.md, "Unsent picks follow you"). One the captain
  // moved is theirs until the page takes a draft over it.
  function pageSettings(groups) {
    var names = [];
    groups.forEach(function (group) {
      if (!group.staged && !group.controls.every(function (control) { return kindOf(control) === "hidden"; })) return;
      var value = JSON.stringify(answerOf(group).values);
      var known = form.settings.get(group.name);
      if (!known || known.value !== value) {
        known = { value: value, byPage: !form.acted || form.filling || form.applying };
        form.settings.set(group.name, known);
      }
      if (known.byPage) names.push(group.name);
    });
    return names;
  }
  function readForm(seq, steps) {
    var answers = [];
    var answered = 0;
    var changed = 0;
    var picked = 0;
    var defaults = 0;
    var withheld = false;
    var groups = questions();
    groups.forEach(function (group) {
      if (seq !== undefined && overLimit(group)) withheld = true;
      var answer = answerOf(group, seq !== undefined);
      answers.push(answer);
      if (answer.skipped) defaults += 1;
      // A Something else past its limit holds the default even on a
      // question the captain may skip, so no button sends a cut answer.
      if ((!group.required || hasAnswer(answer)) && !overLimit(group)) answered += 1;
      if (answer.changed) changed += 1;
      // The captain's own answers, which a close would lose: a change from
      // the author's proposal, a pick where the author only recommended, or
      // words written under Something else. An untouched prefilled field or
      // authored default is not one.
      if (tagged(group) ? hasAnswer(answer) || overLimit(group) : answer.changed) picked += 1;
    });
    form.steps = steps === undefined ? askable(groups).length : steps;
    var message = { type: "answers", answered: answered, of: answers.length, steps: form.steps, changed: changed, picked: picked, defaults: defaults, answers: answers };
    var pageSet = pageSettings(groups);
    if (pageSet.length > 0) message.pageSet = pageSet;
    var place = placeEntries().slice(0, ANSWERS_MAX - answers.length);
    if (seq === undefined) message.answers = answers.concat(place);
    var key = JSON.stringify(message);
    if (seq === undefined && key === form.last) return;
    form.last = key;
    if (seq !== undefined) {
      message.seq = seq;
      // What the questions offered rides only the reading a footer click
      // asked for, never a draft (docs/card-evidence.md).
      try {
        var defined = groups.map(defineQuestion);
        if (new TextEncoder().encode(JSON.stringify(defined)).byteLength > QUESTIONS_MAX_BYTES) message.questionsGap = "too-large";
        else message.questions = defined;
      } catch (error) {
        message.questionsGap = "invalid";
      }
    }
    post(message);
    // The host keeps the newest reading as the draft a redrawn body fills
    // from: one that left words or the captain's place out is followed at once
    // by one that keeps them.
    if (withheld || (seq !== undefined && place.length > 0)) {
      form.last = "";
      readForm();
    }
  }
  // The question the captain is typing in now: a text field of it, or its
  // Something else field, holds focus in a document that has it. A pick
  // under focus is no typing, and takes another window's change at once.
  function typingIn(group) {
    var focused = document.activeElement;
    if (!focused || !document.hasFocus()) return false;
    // A preview's setting has no control of its own: any field the preview
    // takes words in holds it while the captain types there.
    if (group.staged) return takesWords(focused);
    if (group.controls.indexOf(focused) >= 0) return kindOf(focused) === "text";
    return writeInRows(group).some(function (row) { return form.fields.get(row) === focused; });
  }
  function takesWords(element) {
    return element.isContentEditable || (/^(INPUT|TEXTAREA)$/.test(element.tagName) && kindOf(element) === "text" && element.type !== "range" && element.type !== "color");
  }
  // Another window's change to a question being typed in waits, with the
  // question's answer it arrived over, until typing there stops; the
  // captain's own words since then keep it from showing.
  function settleWaiting() {
    var names = Object.keys(form.waiting);
    if (names.length === 0 || form.locked) return;
    var byName = {};
    questions().forEach(function (group) { byName[group.name] = group; });
    var due = [];
    names.forEach(function (name) {
      var group = byName[name];
      if (group && typingIn(group)) return;
      var waiting = form.waiting[name];
      delete form.waiting[name];
      if (group && JSON.stringify(answerOf(group)) === waiting.over) due.push(waiting.answer);
    });
    if (due.length > 0) fillForm(due, true);
  }
  // A draft by name: a new document's (\`live\` false), or another window's
  // change to the body on screen (\`live\` true), which waits on the
  // question being typed in and takes back a field emptied to its proposal.
  function fillForm(answers, live) {
    fillPlace(answers);
    var byName = {};
    questions().forEach(function (group) { byName[group.name] = group; });
    var touched = [];
    var applied = [];
    var unshown = false;
    answers.forEach(function (answer) {
      if (!answer || !Array.isArray(answer.values)) return;
      var group = byName[answer.name];
      if (answer.json) {
        // A preview's setting goes through the preview's own controls, by
        // the function it staged the setting with, as if the captain set
        // them; a preview that gave none keeps what it shows and sends.
        var apply = form.appliers[answer.name];
        if (!apply || typeof answer.values[0] !== "string") return;
        if (live) delete form.waiting[answer.name];
        if (live && group && typingIn(group)) {
          // Words the captain types in the preview after this arrived are
          // theirs, even where the preview stages them only later.
          form.waiting[answer.name] = { answer: answer, over: JSON.stringify(answerOf(group)), staged: true };
          return;
        }
        // What a press sends is only what the preview stages from it: one
        // that refuses or fails on the setting keeps its own.
        try {
          applied.push({ apply: apply, value: JSON.parse(answer.values[0]) });
        } catch (error) {}
        return;
      }
      if (!group || group.staged) return;
      if (live) delete form.waiting[answer.name];
      if (live && typingIn(group)) {
        form.waiting[answer.name] = { answer: answer, over: JSON.stringify(answerOf(group)) };
        return;
      }
      delete form.unshown[answer.name];
      // A skip is the card's own proposal: a live form leaves the question
      // untouched, so it still shows and sends its Default; a past card
      // draws the Default the skip sent.
      if (answer.skipped && !form.locked) return;
      if (!live && !answer.changed && group.controls.every(function (control) { var kind = kindOf(control); return kind === "text" || kind === "hidden"; })) return;
      var values = answer.values.map(String);
      // A restored change the captain made is still the captain's: an
      // emptied checkbox question stays touched, so its default comes back
      // neither as a ring nor as what a skip sends.
      if (!answer.skipped && (answer.changed || values.length > 0)) form.touched[answer.name] = true;
      // Words written under Something else come back under the new body's
      // own Something else row; a body with none leaves them at its proposal.
      var written = typeof answer.written === "string" ? answer.written : "";
      var row = written ? writeInRows(group)[0] || null : null;
      if (written && !row && values.length === 0) return;
      var offered = group.controls.some(function (control) {
        var kind = kindOf(control);
        if (kind === "text" || kind === "hidden") return true;
        if (kind !== "select") return values.indexOf(control.value) >= 0;
        for (var i = 0; i < control.options.length; i++) {
          if (values.indexOf(control.options[i].value) >= 0) return true;
        }
        return false;
      });
      if (values.length > 0 && !offered) {
        // Another window's or the app's answer this body cannot show, such as
        // a revised card's new option reaching the earlier body still on
        // screen: its readings carry that answer until the captain touches
        // the question, so they never send the earlier pick back as theirs.
        if (live) {
          form.unshown[answer.name] = answer;
          unshown = true;
        }
        return;
      }
      var next = 0;
      group.controls.forEach(function (control) {
        var kind = kindOf(control);
        if (kind === "radio" || kind === "checkbox") control.checked = isWriteIn(control) ? control === row : values.indexOf(control.value) >= 0;
        else if (kind === "select") {
          for (var i = 0; i < control.options.length; i++) {
            var option = control.options[i];
            option.selected = isWriteIn(option) ? option === row : values.indexOf(option.value) >= 0;
          }
        } else control.value = values[next++] || "";
        touched.push(control);
      });
      var field = row && writeInField(row);
      if (field) field.value = written;
    });
    form.filling = true;
    try {
      touched.forEach(function (control) {
        control.dispatchEvent(new Event("input", { bubbles: true }));
        control.dispatchEvent(new Event("change", { bubbles: true }));
      });
    } finally {
      form.filling = false;
    }
    form.applying = true;
    try {
      applied.forEach(function (setting) {
        try {
          setting.apply(setting.value);
        } catch (error) {}
      });
      // Read while the draft is being applied: a hidden field's change
      // reaches no listener until this turn has ended.
      pageSettings(questions());
    } finally {
      form.applying = false;
    }
    if ((applied.length > 0 || unshown) && form.on) readForm();
  }
${FRAME_TAG_SCRIPT}
  // The field under a Something else row: the app's own, with no name, so
  // its words ride the row's question as "written" and never a question of
  // their own. One line that grows to three (the frame stylesheet).
  function writeInField(row) {
    var field = form.fields.get(row);
    if (field && field.isConnected) return field;
    var owner = row.tagName === "OPTION" ? row.closest("select") : row;
    if (!owner || !owner.name) return null;
    field = document.createElement("textarea");
    field.setAttribute("data-inf-write-in-field", owner === row ? "row" : "select");
    field.rows = 1;
    field.placeholder = "Say what you want instead";
    var named = [];
    var all = document.getElementsByName(owner.name);
    for (var i = 0; i < all.length; i++) if (kindOf(all[i])) named.push(all[i]);
    var asked = promptOf(named, owner !== row);
    var prompt = asked.gap ? "" : wording(asked.raw).text;
    field.setAttribute("aria-label", prompt ? "Your own answer to: " + prompt : "Your own answer");
    field.hidden = true;
    form.fields.set(row, field);
    var anchor = owner;
    if (owner === row) {
      var label = row.closest("label") || (row.labels && row.labels[row.labels.length - 1]);
      if (label && (label.contains(row) || row.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING)) anchor = label;
    } else {
      while (isSelectTag(anchor.nextElementSibling)) anchor = anchor.nextElementSibling;
    }
    anchor.after(field);
    // Its count, as the app's own limited fields show theirs.
    var count = document.createElement("span");
    count.id = "inf-write-in-count-" + Math.random().toString(36).slice(2);
    count.setAttribute("data-inf-write-in-count", owner === row ? "row" : "select");
    count.setAttribute("dir", "ltr");
    count.hidden = true;
    // Above the field, beside the row the caret keeps in view: below it, a
    // field at the body's foot would hide it.
    field.before(count);
    field.setAttribute("aria-describedby", count.id);
    form.counts.set(field, count);
    return field;
  }
  function counted(number) {
    try {
      return new Intl.NumberFormat(document.documentElement.getAttribute("data-locale") || undefined).format(number);
    } catch (error) {
      return String(number);
    }
  }
  // From WRITTEN_COUNT_FROM the count shows; past WRITTEN_MAX it turns to
  // the warning and the field reads invalid.
  function showCount(field) {
    var count = form.counts.get(field);
    if (!count) return;
    var length = field.value.trim().length;
    var band = length > WRITTEN_MAX ? "over" : length >= WRITTEN_COUNT_FROM ? "near" : "";
    // A past card answers nothing more, so it shows no count.
    var hidden = field.hidden || form.locked || band === "";
    // The words go in before the count shows: showing it resizes the frame,
    // which measures the count as it stands then.
    var text = hidden ? "" : counted(length) + " / " + counted(WRITTEN_MAX);
    if (count.textContent !== text) count.textContent = text;
    if (count.hidden !== hidden) count.hidden = hidden;
    if (count.getAttribute("data-inf-band") !== band) count.setAttribute("data-inf-band", band);
    if (band === "over") field.setAttribute("aria-invalid", "true");
    else if (field.hasAttribute("aria-invalid")) field.removeAttribute("aria-invalid");
  }
  // Each Something else row's field shows only while the row is picked, and
  // keeps its words while it hides: they are sent only with the row.
  function offerWriteIns() {
    document.querySelectorAll('input[data-inf-write-in]:is([type="radio"], [type="checkbox"]), select option[data-inf-write-in]').forEach(function (row) {
      var field = writeInField(row);
      if (!field) return;
      var shown = rowPicked(row);
      if (field.hidden === shown) field.hidden = !shown;
      showCount(field);
    });
  }
  // Picking Something else puts the captain in its field, ready to write. A
  // pick the bridge restored (a revision's draft) moves no focus.
  function focusWriteIn(event) {
    var target = event.target;
    if (form.filling || form.locked || !target || !target.hasAttribute) return;
    var row = target.tagName === "SELECT"
      ? Array.prototype.find.call(target.selectedOptions, isWriteIn)
      : isWriteIn(target) && target.checked ? target : null;
    var field = row && form.fields.get(row);
    if (field && !field.hidden) field.focus();
  }
  // A locked card answers nothing more, but its demo still plays, its
  // starters still start the captain's message and its Copy still copies: a
  // Play button is a viewer, a starter and a copy send nothing, so none is an
  // answer.
  function lockForm() {
    document.querySelectorAll("input, select, textarea, button:not([data-inf-demo-play]):not([data-inf-draft]):not([data-inf-copy-button]), fieldset").forEach(function (control) {
      if (!control.disabled) control.disabled = true;
    });
  }
  function checkAllRows(all) {
    var scope = all.closest("fieldset") || document;
    return Array.prototype.filter.call(
      scope.querySelectorAll('input[type="checkbox"][name]:not([data-inf-check-all]):not([data-inf-write-in])'),
      function (row) { return !row.disabled; }
    );
  }
  // Rows change one by one, by a pick or a draft's fill, so the box follows them.
  function showCheckAll() {
    document.querySelectorAll("input[data-inf-check-all]").forEach(function (all) {
      var rows = checkAllRows(all);
      var on = rows.length > 0 && rows.every(function (row) { return row.checked; });
      if (all.checked !== on) all.checked = on;
    });
  }
  // A checkbox's input comes before its change, and the watch that follows
  // it shows the box from its rows: the rows follow the box first.
  function checkAll(event) {
    var all = event.target;
    if (form.filling || form.locked || !all || !all.matches || !all.matches("input[data-inf-check-all]")) return;
    var on = all.checked;
    checkAllRows(all).forEach(function (row) {
      if (row.checked === on) return;
      row.checked = on;
      row.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  function dressForm() {
    tagRecommendations();
    offerWriteIns();
    showCheckAll();
  }
  function startForm() {
    dressForm();
    if (form.fill) fillForm(form.fill);
    form.fill = null;
    // The changes another window made since the page took its draft, as a
    // started form takes them.
    var late = form.late;
    form.late = [];
    if (late.length > 0) fillForm(late, true);
    // A draft filled into a new document shows as the captain's own picks
    // do - its rows' fields, its chart marks, no Default ring on a question
    // it answers - since no watch heard that fill. A mark left unpicked
    // over a picked radio drops every press on it.
    dressForm();
    if (form.locked) lockForm();
    if (!form.on) {
      form.on = true;
      // What the page shows as its form starts is its own.
      form.acted = false;
      var watch = function () { dressForm(); if (form.locked) lockForm(); readForm(); };
      // Whatever the captain changes in a question is theirs from then on.
      var touch = function (event) {
        var target = event.target;
        if (form.filling || form.locked || !target || !target.name || !kindOf(target)) return;
        keepDefaults(target);
        form.touched[target.name] = true;
        delete form.unshown[target.name];
      };
      document.addEventListener("input", checkAll, true);
      document.addEventListener("input", touch, true);
      // The captain's words in a preview's field outrank a setting waiting on them.
      document.addEventListener("input", function (event) {
        if (form.filling || form.applying || !event.target || !takesWords(event.target)) return;
        Object.keys(form.waiting).forEach(function (name) {
          if (form.waiting[name].staged) delete form.waiting[name];
        });
      }, true);
      document.addEventListener("change", touch, true);
      document.addEventListener("input", watch, true);
      document.addEventListener("change", watch, true);
      document.addEventListener("change", focusWriteIn);
      // A toggle never bubbles, so only a capturing listener hears one.
      document.addEventListener("toggle", function (event) {
        if (event.target && event.target.hasAttribute && event.target.hasAttribute("data-inf-fold")) readForm();
      }, true);
      document.addEventListener("click", pickTradeoff);
      // A charted option's control is out of view; its mark shows the focus.
      document.addEventListener("focusin", tagTradeoffs);
      document.addEventListener("focusout", function () { setTimeout(tagTradeoffs, 0); });
      // Focus leaves on the next turn, once the next element holds it.
      document.addEventListener("focusout", function () { setTimeout(settleWaiting, 0); });
      window.addEventListener("blur", settleWaiting);
      // Visibility can change without changing a draft, including on an ancestor of a question.
      var visibility = ["hidden", "class", "style", "open", "inert"];
      new MutationObserver(function (changes) {
        if (changes.some(function (change) { return visibility.indexOf(change.attributeName) < 0; })) watch();
        else resize();
      }).observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: visibility.concat(["name", "value", "disabled", "required", "checked", "selected", "data-inf-recommended", "data-inf-current", "data-inf-write-in"])
      });
    }
    readForm();
  }`;
  const FRAME_HOLD_SCRIPT = `  var BRIDGE = document.currentScript;
  var SVG_NS = "http://www.w3.org/2000/svg";
  var hold = document.documentElement.hasAttribute("data-inf-held")
    ? { scripts: [], seen: new WeakSet(), timelines: [], watch: null, style: null, form: false, waiting: false }
    : null;
  document.documentElement.removeAttribute("data-inf-held");
  var loaded = false;
  var settling = false;
  window.addEventListener("load", function () { loaded = true; });
  function holdNodes(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.nodeType !== 1) continue;
      var found = node.localName === "script" || node.localName === "svg" ? [node] : [];
      if (node.firstElementChild) found = found.concat(Array.prototype.slice.call(node.querySelectorAll("script, svg")));
      found.forEach(function (element) {
        if (element.localName === "svg") {
          if (element.namespaceURI === SVG_NS && !element.ownerSVGElement && !element.animationsPaused()) {
            element.pauseAnimations();
            hold.timelines.push(element);
          }
          return;
        }
        if (element === BRIDGE || hold.seen.has(element)) return;
        hold.seen.add(element);
        hold.scripts.push({ element: element, type: element.getAttribute("type") });
        element.setAttribute("type", "text/inf-held");
      });
    }
  }
  if (hold) {
    hold.watch = new MutationObserver(function (records) {
      records.forEach(function (record) { holdNodes(record.addedNodes); });
    });
    hold.watch.observe(document.documentElement, { childList: true, subtree: true });
    hold.style = document.createElement("style");
    hold.style.textContent = "*, *::before, *::after { animation-play-state: paused !important; }";
    (document.head || document.documentElement).appendChild(hold.style);
  }
  // Released once the markup is read: at the end of DOMContentLoaded, so a
  // listener a released script adds for it is run here, once, and never by
  // the browser as well.
  function activate() {
    if (!hold || hold.waiting) return;
    if (document.readyState === "loading") {
      hold.waiting = true;
      window.addEventListener("DOMContentLoaded", release, { once: true });
      return;
    }
    release();
  }
  function release() {
    if (!hold) return;
    hold.watch.takeRecords().forEach(function (record) { holdNodes(record.addedNodes); });
    hold.watch.disconnect();
    var parts = hold;
    hold = null;
    parts.style.remove();
    parts.timelines.forEach(function (svg) { svg.unpauseAnimations(); });
    var late = { document: [], window: [], load: [] };
    var shims = [document, window].map(function (target) {
      var shim = function (type, listener, options) {
        if (listener && this === target) {
          if (type === "DOMContentLoaded") late[target === document ? "document" : "window"].push(listener);
          else if (type === "load" && target === window && loaded) late.load.push(listener);
        }
        return listen.call(this, type, listener, options);
      };
      target.addEventListener = shim;
      return { target: target, shim: shim };
    });
    var onload = window.onload;
    parts.scripts.forEach(function (entry) {
      var old = entry.element;
      if (!old.isConnected) return;
      var script = document.createElementNS(old.namespaceURI, "script");
      for (var i = 0; i < old.attributes.length; i++) {
        var attribute = old.attributes[i];
        if (attribute.name !== "type") script.setAttributeNS(attribute.namespaceURI, attribute.name, attribute.value);
      }
      if (entry.type !== null) script.setAttribute("type", entry.type);
      script.textContent = old.textContent;
      old.replaceWith(script);
    });
    shims.forEach(function (entry) {
      if (entry.target.addEventListener === entry.shim) delete entry.target.addEventListener;
    });
    var target = { document: document, window: window, load: window };
    ["document", "window", "load"].forEach(function (phase) {
      late[phase].forEach(function (listener) {
        var event = new Event(phase === "load" ? "load" : "DOMContentLoaded");
        try {
          if (typeof listener === "function") listener.call(target[phase], event);
          else if (typeof listener.handleEvent === "function") listener.handleEvent(event);
        } catch (error) {
          reportError(error);
        }
      });
    });
    if (loaded && window.onload !== onload && typeof window.onload === "function") {
      try { window.onload(new Event("load")); } catch (error) { reportError(error); }
    }
    // The form's baseline is what the body shows once its scripts have run.
    if (parts.form) startForm();
    // What the scripts do in their first two frames is the drawing settling, not a live change.
    settling = true;
    requestAnimationFrame(function () { requestAnimationFrame(function () { settling = false; }); });
    reportDrawing();
  }`;
  const FRAME_KEYBOARD_SCRIPT = `  // The keyboard rests on a key as the pointer does, and leaving it lets go.
  document.addEventListener("focusin", function (event) {
    var target = event.target;
    if (target && target.nodeType === 1 && target !== document.body) {
      held.element = target;
      held.start = null;
    }
    var link = keyLink(target);
    if (link !== keys.rested) leaveKey();
    if (!link || link !== target || link === keys.quiet || !link.matches(":focus-visible")) return;
    // Once the window has brought the key into view, where its summary goes.
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (document.activeElement === link && keys.rested !== link) restKey(link);
    }); });
  }, true);
  document.addEventListener("focusout", function (event) {
    var target = event.target;
    // Focus that moved in a page whose process was not yet told it holds the
    // window's focus fired no focusin (Chromium sends it on the page's focus,
    // which a move to another page can pass by): the element focus leaves is
    // the one the page held, unless a press in the body moved it.
    if (target !== held.element && !pressing && target && target.nodeType === 1 && target !== document.body) {
      held.element = target;
    }
    if (target === held.element && typeof target.selectionStart === "number") {
      held.start = target.selectionStart;
      held.end = target.selectionEnd;
      held.direction = target.selectionDirection;
    } else if (target === held.element) {
      held.start = null;
    }
    var link = keyLink(target);
    if (!link) return;
    if (link === keys.quiet) keys.quiet = null;
    if (link === keys.rested) leaveKey();
  }, true);
  // A press elsewhere in the body leaves the field it held for whatever the
  // press focuses, in the same task as the press.
  var pressing = false;
  document.addEventListener("pointerdown", function (event) {
    if (held.element && !held.element.contains(event.target)) held.element = null;
    pressing = true;
    setTimeout(function () { pressing = false; });
  }, true);
  // The host gave the frame focus back (an overlay over the window closed):
  // the field it held takes it again, its caret where it was - unless focus
  // has moved on from the frame since (a command chosen in search moved it).
  function returnFocus() {
    var element = held.element;
    if (!document.hasFocus()) return;
    if (!element || !element.isConnected || element.disabled || boxless(element)) return;
    element.focus({ preventScroll: true });
    if (held.start !== null && typeof element.setSelectionRange === "function") {
      try { element.setSelectionRange(held.start, held.end, held.direction || "none"); } catch (error) {}
    }
  }
  // A movement command's key (docs/keyboard.md, "Moving by a key of your
  // own"): pressed on the focused element for the body's own handlers, and
  // when nothing there used it, done the way the browser does that key: a
  // radio group's next choice, a field's caret, a list's next option, or a
  // scroll. An Escape is the body's own and the bridge's below.
  var MOVES = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1, Home: 0, End: 0, PageUp: 0, PageDown: 0, Escape: 0 };
  function pressMove(key) {
    if (typeof key !== "string" || !Object.prototype.hasOwnProperty.call(MOVES, key) || !document.hasFocus()) return;
    // Visual mode moves the selection's moving end instead (FRAME_VISUAL_SCRIPT).
    if (visual.on) { visualMove(key); return; }
    var target = document.activeElement || document.body;
    if (!target) return;
    // The captain's own key, which the events made for it here do not say.
    form.acted = true;
    var init = { key: key, code: key, bubbles: true, cancelable: true, composed: true };
    var unused = target.dispatchEvent(new KeyboardEvent("keydown", init));
    target.dispatchEvent(new KeyboardEvent("keyup", init));
    if (unused && key !== "Escape") moveTheBrowsersWay(target, key);
  }
  function moveTheBrowsersWay(target, key) {
    var step = MOVES[key];
    var name = target.localName;
    if (name === "input" && target.type === "radio" && step !== 0 && target.name) {
      var scope = target.form || document;
      var group = Array.prototype.filter.call(scope.querySelectorAll('input[type="radio"]'), function (radio) {
        return radio.name === target.name && !radio.disabled && !boxless(radio);
      });
      var at = group.indexOf(target);
      var next = group[(at + step + group.length) % group.length];
      if (next && next !== target) { next.focus(); next.click(); }
      return;
    }
    if (name === "select" && !target.multiple && step !== 0) {
      var index = Math.min(Math.max(target.selectedIndex + step, 0), target.options.length - 1);
      if (index !== target.selectedIndex) {
        target.selectedIndex = index;
        target.dispatchEvent(new Event("input", { bubbles: true }));
        target.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }
    if ((name === "textarea" || name === "input") && typeof target.selectionStart === "number" && target.selectionStart !== null) {
      var value = target.value;
      var start = target.selectionStart;
      var end = target.selectionEnd;
      var caret;
      if (key === "ArrowLeft") caret = start === end ? Math.max(0, start - 1) : start;
      else if (key === "ArrowRight") caret = start === end ? Math.min(value.length, end + 1) : end;
      else if (name === "textarea" && (key === "ArrowUp" || key === "ArrowDown")) {
        var lineStart = value.lastIndexOf("\\n", start - 1) + 1;
        var column = start - lineStart;
        if (key === "ArrowUp") {
          if (lineStart === 0) caret = 0;
          else {
            var above = value.lastIndexOf("\\n", lineStart - 2) + 1;
            caret = Math.min(above + column, lineStart - 1);
          }
        } else {
          var lineEnd = value.indexOf("\\n", start);
          if (lineEnd === -1) caret = value.length;
          else {
            var belowEnd = value.indexOf("\\n", lineEnd + 1);
            caret = Math.min(lineEnd + 1 + column, belowEnd === -1 ? value.length : belowEnd);
          }
        }
      } else if (key === "ArrowUp" || key === "Home" || key === "PageUp") caret = 0;
      else caret = value.length;
      target.setSelectionRange(caret, caret);
      return;
    }
    var vertical = key !== "ArrowLeft" && key !== "ArrowRight";
    var box = target.nodeType === 1 ? target : null;
    while (box && box !== document.body && box !== document.documentElement) {
      var style = getComputedStyle(box);
      var overflow = vertical ? style.overflowY : style.overflowX;
      var room = vertical ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth;
      if (room > 0 && (overflow === "auto" || overflow === "scroll")) break;
      box = box.parentElement;
    }
    if (!box || box === document.body || box === document.documentElement) box = document.scrollingElement || document.documentElement;
    var page = Math.max(40, box.clientHeight * 0.875);
    if (key === "ArrowLeft") box.scrollBy({ left: -40 });
    else if (key === "ArrowRight") box.scrollBy({ left: 40 });
    else if (key === "ArrowUp") box.scrollBy({ top: -40 });
    else if (key === "ArrowDown") box.scrollBy({ top: 40 });
    else if (key === "PageUp") box.scrollBy({ top: -page });
    else if (key === "PageDown") box.scrollBy({ top: page });
    else if (key === "Home") box.scrollTo({ top: 0 });
    else if (key === "End") box.scrollTo({ top: box.scrollHeight });
  }
  // After the body's own handlers: a picture opens on Enter or Space, and
  // an Escape nothing in the body used leaves the body for its card.
  document.addEventListener("keydown", function (event) {
    if (event.defaultPrevented || event.isComposing) return;
    var target = event.target;
    if ((event.key === "Enter" || event.key === " ") && target && target.nodeType === 1 && target.hasAttribute("data-inf-picture")) {
      event.preventDefault();
      if (!event.repeat) {
        if (target.localName === "svg") openDrawing(target);
        else openPicture(target);
      }
      return;
    }
    if (event.key !== "Escape" || !caps.escape || event.repeat || quieted === event) return;
    if (document.querySelector("dialog:modal, :popover-open")) return;
    if (target && target.tagName === "INPUT" && target.type === "search" && target.value !== "") return;
    post({ type: "escape" });
  });`;
  const FRAME_LINK_SCRIPT = `  function keyLink(target) {
    return target && target.closest ? target.closest("a[data-inf-task]") : null;
  }
  function entryLink(target) {
    return target && target.closest ? target.closest("a[data-inf-entry]") : null;
  }
  // The address the words start with, its trailing punctuation and any
  // closing bracket it did not open left out (linkify's trimTrailingUrlPunctuation).
  function addressIn(raw) {
    var address = raw;
    while (address.length > 0) {
      var last = address.charAt(address.length - 1);
      var opener = Object.prototype.hasOwnProperty.call(ADDRESS_CLOSERS, last) ? ADDRESS_CLOSERS[last] : null;
      if (ADDRESS_TRAILING.indexOf(last) < 0 && !(opener && unmatched(address, opener, last))) break;
      address = address.slice(0, -1);
    }
    return address;
  }
  function unmatched(value, open, close) {
    var depth = 0;
    for (var i = 0; i < value.length; i++) {
      if (value.charAt(i) === open) depth += 1;
      else if (value.charAt(i) === close) depth -= 1;
    }
    return depth < 0;
  }
  // The safe opener's rule (linkify's isSafeCardHref, listsPrivateSite and
  // isWrittenOutHost), and the bridge's length cap: an address either would refuse stays words.
  function opens(address) {
    if (address.length > ADDRESS_MAX) return false;
    var url;
    try { url = new URL(address); } catch (e) { return false; }
    if (url.protocol === "https:") return true;
    if (url.protocol !== "http:") return false;
    var host = url.hostname.toLowerCase();
    if (LOOPBACK_HOSTS.indexOf(host) >= 0 || host.slice(-LOCALHOST_SUFFIX.length) === LOCALHOST_SUFFIX) return true;
    return !writtenOut(host) && listed(host);
  }
  function listed(hostname) {
    var host = hostname.toLowerCase().replace(/\\.$/, "");
    if (host.length === 0) return false;
    for (var i = 0; i < addresses.sites.length; i++) {
      var site = addresses.sites[i];
      if (site.charAt(0) === "." ? host.slice(-site.length) === site : host === site) return true;
    }
    return false;
  }
  function writtenOut(hostname) {
    var host = hostname.toLowerCase().replace(/\\.$/, "");
    if (host.indexOf(":") >= 0 || host.charAt(0) === "[") return true;
    var last = host.slice(host.lastIndexOf(".") + 1);
    return /^[0-9]+$/.test(last) || /^0x[0-9a-f]*$/.test(last);
  }
  // Each address the bridge linked that no longer opens goes back to its words; answers whether any did.
  function unlinkClosed() {
    if (!document.body) return false;
    var changed = false;
    document.querySelectorAll("a[data-inf-address]").forEach(function (link) {
      if (opens(link.getAttribute("href") || "")) return;
      var parent = link.parentNode;
      if (!parent) return;
      parent.replaceChild(document.createTextNode(link.textContent || ""), link);
      changed = true;
    });
    return changed;
  }
  // Links the addresses in a text node; answers the text nodes left around them.
  function linkAddresses(node) {
    var text = node.nodeValue;
    var parts = null;
    var rest = [];
    var at = 0;
    var match;
    ADDRESS_IN_TEXT.lastIndex = 0;
    while ((match = ADDRESS_IN_TEXT.exec(text))) {
      var address = addressIn(match[0]);
      if (!address || !opens(address)) continue;
      parts = parts || document.createDocumentFragment();
      if (match.index > at) rest.push(parts.appendChild(document.createTextNode(text.slice(at, match.index))));
      var link = document.createElement("a");
      link.setAttribute("href", address);
      link.setAttribute("data-inf-address", "");
      link.textContent = address;
      parts.appendChild(link);
      at = match.index + address.length;
    }
    if (!parts) return [node];
    if (at < text.length) rest.push(parts.appendChild(document.createTextNode(text.slice(at))));
    node.parentNode.replaceChild(parts, node);
    return rest;
  }
  function linkText(node) {
    var text = node.nodeValue;
    var parts = null;
    var at = 0;
    var match;
    KEY_IN_TEXT.lastIndex = 0;
    while ((match = KEY_IN_TEXT.exec(text))) {
      var task = keys.known && keys.known[match[0]];
      var entry = !task && entries.known && Object.prototype.hasOwnProperty.call(entries.known, match[0]) ? entries.known[match[0]] : null;
      if (!task && !entry) continue;
      parts = parts || document.createDocumentFragment();
      if (match.index > at) parts.appendChild(document.createTextNode(text.slice(at, match.index)));
      if (task) {
        parts.appendChild(keyParts(match[0]));
        at = match.index + match[0].length;
        continue;
      }
      var link = document.createElement("a");
      link.setAttribute("data-inf-entry", match[0]);
      link.setAttribute("data-inf-standing", entry.tone);
      link.setAttribute("aria-label", entry.label);
      link.setAttribute("title", entry.label);
      link.setAttribute("role", "link");
      link.setAttribute("tabindex", "0");
      link.textContent = match[0];
      parts.appendChild(link);
      at = match.index + match[0].length;
    }
    if (!parts) return false;
    if (at < text.length) parts.appendChild(document.createTextNode(text.slice(at)));
    node.parentNode.replaceChild(parts, node);
    return true;
  }
  // A key as its two links (#311), each named by the whole key, so either
  // Tab stop reads as the key; the span keeps the parts on one line.
  function keyParts(key) {
    var whole = document.createElement("span");
    whole.setAttribute("data-inf-key", key);
    var cut = key.indexOf("-");
    [["project", key.slice(0, cut)], ["number", key.slice(cut)]].forEach(function (pair) {
      var part = document.createElement("a");
      part.setAttribute("data-inf-task", key);
      part.setAttribute("data-inf-key-part", pair[0]);
      part.setAttribute("role", "link");
      part.setAttribute("tabindex", "0");
      part.setAttribute("aria-label", key);
      part.textContent = pair[1];
      whole.appendChild(part);
    });
    return whole;
  }
  // A reference already linked takes its entry's words and mark as they stand now.
  function refreshEntries() {
    if (!entries.known || !document.body) return;
    var changed = false;
    document.querySelectorAll("a[data-inf-entry]").forEach(function (link) {
      var id = link.getAttribute("data-inf-entry");
      var entry = Object.prototype.hasOwnProperty.call(entries.known, id) ? entries.known[id] : null;
      if (!entry) return;
      if (link.getAttribute("data-inf-standing") !== entry.tone) {
        link.setAttribute("data-inf-standing", entry.tone);
        changed = true;
      }
      if (link.getAttribute("aria-label") !== entry.label) {
        link.setAttribute("aria-label", entry.label);
        link.setAttribute("title", entry.label);
        changed = true;
      }
    });
    // The same words in the same place: a mark is not the body changing.
    if (changed) sizeWatch.takeRecords();
  }
  // The key lit by a rest elsewhere in the window (INF-237) takes the hover mark,
  // everywhere it is written: a split key, or an author's own link to it.
  function markLit() {
    document.querySelectorAll("[data-inf-key], a[data-inf-task]:not([data-inf-key-part])").forEach(function (link) {
      var on = keys.lit !== null && (link.getAttribute("data-inf-key") || link.getAttribute("data-inf-task")) === keys.lit;
      if (on === link.hasAttribute("data-inf-lit")) return;
      if (on) link.setAttribute("data-inf-lit", "");
      else link.removeAttribute("data-inf-lit");
    });
    // A mark is not the body changing.
    sizeWatch.takeRecords();
  }
  function linkWords() {
    var named = keys.known || entries.known;
    if ((!named && !addresses.on) || !document.body) return;
    var found = [];
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (var node = walker.nextNode(); node; node = walker.nextNode()) {
      var words = node.nodeValue;
      if (!(named && words.indexOf("-") >= 0) && !(addresses.on && words.indexOf("://") >= 0)) continue;
      if (!node.parentElement || node.parentElement.closest(UNLINKED)) continue;
      found.push(node);
    }
    var linked = false;
    found.forEach(function (text) {
      var rest = addresses.on ? linkAddresses(text) : [text];
      if (rest[0] !== text) linked = true;
      if (named) rest.forEach(function (part) { if (linkText(part)) linked = true; });
    });
    if (!linked) return;
    markLit();
    // The same words in the same place: linking is not the body changing.
    sizeWatch.takeRecords();
    keyWatch.takeRecords();
    resize();
  }
  // An author link longer than the bridge can carry becomes its own words, so it never looks openable.
  function flattenLongLinks() {
    if (!document.body) return false;
    var changed = false;
    document.querySelectorAll("a[href]").forEach(function (link) {
      var href = link.getAttribute("href") || "";
      if (href.length <= ADDRESS_MAX) return;
      var parent = link.parentNode;
      if (!parent) return;
      while (link.firstChild) parent.insertBefore(link.firstChild, link);
      parent.removeChild(link);
      changed = true;
    });
    return changed;
  }
  // The browser can pause anywhere in the body it is reading, even inside a word, and goes on filling the node it paused in:
  // moving that node drops the words still to come, and splitting its text links a cut address or key. So links wait for the whole body.
  function rewriteLinks() {
    if (document.readyState === "loading") return;
    if (flattenLongLinks()) {
      keyWatch.takeRecords();
      sizeWatch.takeRecords();
    }
    linkWords();
  }
  var keyWatch = new MutationObserver(function () {
    rewriteLinks();
    tagPictures();
    if (decorateDemos()) {
      // A demo the body's own script added: its button is part of that change.
      keyWatch.takeRecords();
    }
  });
  function decorateBody() {
    rewriteLinks();
    decorateDemos();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", decorateBody, { once: true });
  else decorateBody();
  keyWatch.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  function keyOf(link) {
    return link.getAttribute("data-inf-task");
  }
  // Only the two parts the window knows; an author's own link is the number part.
  function partOf(link) {
    return link.getAttribute("data-inf-key-part") === "project" ? "project" : "number";
  }
  function sameKey(one, other) {
    return !!one && !!other && one !== other && keyOf(one) === keyOf(other) && one.parentNode === other.parentNode;
  }
  function openKey(link) {
    post({ type: "task", gesture: "open", key: keyOf(link), part: partOf(link) });
  }
  function openEntry(link) {
    post({ type: "entry", id: link.getAttribute("data-inf-entry") });
  }
  function leaveKey() {
    var link = keys.rested;
    if (!link) return;
    keys.rested = null;
    post({ type: "task", gesture: "leave", key: keyOf(link) });
  }
  function restKey(link) {
    keys.rested = link;
    var box = link.getBoundingClientRect();
    post({ type: "task", gesture: "rest", key: keyOf(link), part: partOf(link), box: { top: box.top, right: box.right, bottom: box.bottom, left: box.left } });
  }
  function quietKey() {
    if (!keys.rested) return false;
    keys.quiet = keys.rested;
    leaveKey();
    return true;
  }
  document.addEventListener("pointerover", function (event) {
    var link = keyLink(event.target);
    // Coming in from outside the frame: the host has let go of whatever
    // rested, and the pointer has left any key it was asked to keep quiet.
    if (!event.relatedTarget) keys.quiet = null;
    // From one part of a key to its other part: the next rest replaces this one.
    if (link !== keys.rested && !(sameKey(link, keys.rested) && link !== keys.quiet)) leaveKey();
    if (!link || link === keys.quiet) return;
    restKey(link);
  });
  document.addEventListener("pointerout", function (event) {
    var link = keyLink(event.target);
    if (!link || (event.relatedTarget && link.contains(event.relatedTarget))) return;
    if (link === keys.quiet) keys.quiet = null;
    // Onto the key's other part, whose pointerover rests there instead.
    if (link === keys.rested && sameKey(link, keyLink(event.relatedTarget))) return;
    if (link === keys.rested) leaveKey();
  });
  document.addEventListener("pointerdown", function (event) {
    if (keyLink(event.target)) quietKey();
  }, true);
  var quieted = null;
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && quietKey()) quieted = event;
    var link = keyLink(event.target);
    if (event.key === "Enter" && link && link === event.target) {
      event.preventDefault();
      openKey(link);
    }
    var reference = entryLink(event.target);
    if (event.key === "Enter" && reference && reference === event.target) {
      event.preventDefault();
      openEntry(reference);
    }
  }, true);`;
  const DIAGRAM_WORDS_WAIT_MS = 500;
  const FRAME_PICTURE_SCRIPT = `  var STRIP_SHOWN = ${PICTURE_STRIP_SHOWN};
  function groupPictures(group) {
    var pictures = [];
    for (var i = 0; i < group.children.length; i++) {
      if (group.children[i].tagName === "IMG") pictures.push(group.children[i]);
    }
    return pictures;
  }
  // The pictures of one part of the body, in reading order: its own pictures and
  // drawings, never a drawing inside another.
  function partPictures(holder) {
    var found = holder.querySelectorAll("img, svg");
    var pictures = [];
    for (var i = 0; i < found.length; i++) {
      if (!found[i].parentElement || !found[i].parentElement.closest("svg")) pictures.push(found[i]);
    }
    return pictures;
  }
  // The part of the body a picture is in, when the host marked its parts, and
  // which of that part's pictures it is: a place marked in the viewer is a note
  // on that part.
  function withPart(element, picture) {
    var holder = element.closest("[data-inf-target]");
    var start = holder ? holder.getAttribute("data-inf-target") : null;
    if (start === null || !/^\\d+$/.test(start)) return picture;
    picture.part = Number(start);
    if (holder !== element) {
      var of = partPictures(holder).indexOf(element);
      if (of >= 0) picture.of = of + 1;
    }
    return picture;
  }
  // The pictures a press on this one opens, and which of them it is: every
  // picture of the body a press opens, in reading order (INF-7148), so a
  // story's Before and After, each alone in its cell, are neighbours. A
  // picture inside a control and a demo's poster are never in it: a press
  // there does something else. Nor is the other theme's copy of a picture,
  // which the frame stylesheet hides (data-inf-theme). Past the most one
  // message carries, the set is the window around the pressed picture.
  var MAX_PICTURES = ${FRAME_MAX_PICTURES};
  function bodyPictures() {
    var found = document.querySelectorAll("img");
    var shownTheme = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
    var pictures = [];
    for (var i = 0; i < found.length; i++) {
      var picture = found[i];
      if (picture.closest(PICTURE_CONTROL)) continue;
      var themed = picture.closest("[data-inf-theme]");
      if (themed && themed.getAttribute("data-inf-theme") !== shownTheme) continue;
      var demo = demoOf(picture.closest("figure[data-inf-demo]"));
      if (demo && demo.poster === picture) continue;
      pictures.push(picture);
    }
    return pictures;
  }
  function pictureSet(picture) {
    var members = bodyPictures();
    var index = members.indexOf(picture);
    if (index < 0) {
      members = [picture];
      index = 0;
    }
    if (members.length > MAX_PICTURES) {
      var start = Math.min(Math.max(index - Math.floor(MAX_PICTURES / 2), 0), members.length - MAX_PICTURES);
      members = members.slice(start, start + MAX_PICTURES);
      index -= start;
    }
    return { index: index, pictures: members.map(describePicture) };
  }
  var WHERE_MAX = ${FRAME_PICTURE_WHERE_MAX};
  function wordsOf(element) {
    return (element.textContent || "").replace(/\\s+/g, " ").trim();
  }
  // What the card calls a picture's place, so the viewer can say which of two
  // near-identical pictures is After: its option's number and words, else the
  // header cell above its table column, counting spanned columns, else the
  // nearest heading before it.
  function whereOf(picture) {
    // A Before and After pair the bridge drew keeps its side's header words (FRAME_COMPARE_SCRIPT).
    var compared = picture.closest("[data-inf-compare-where]");
    var side = compared ? compared.getAttribute("data-inf-compare-where") : "";
    if (side) return side.slice(0, WHERE_MAX);
    var option = picture.closest(".inf-option");
    var heading = option ? option.querySelector("figcaption") : null;
    var offered = heading ? wordsOf(heading) : "";
    if (offered) return offered.slice(0, WHERE_MAX);
    var cell = picture.closest("td, th");
    var table = cell ? cell.closest("table") : null;
    var head = table ? table.querySelector("thead tr") || table.rows[0] : null;
    if (head && head !== cell.parentElement) {
      var column = 0;
      for (var before = cell.previousElementSibling; before; before = before.previousElementSibling) column += before.colSpan || 1;
      var at = 0;
      for (var header = head.firstElementChild; header; header = header.nextElementSibling) {
        at += header.colSpan || 1;
        if (column >= at) continue;
        var named = header.tagName === "TH" ? wordsOf(header) : "";
        if (named) return named.slice(0, WHERE_MAX);
        break;
      }
    }
    var headings = document.querySelectorAll("h1, h2, h3, h4, h5, h6");
    var nearest = "";
    for (var i = 0; i < headings.length; i++) {
      if (!(headings[i].compareDocumentPosition(picture) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
      nearest = wordsOf(headings[i]);
    }
    return nearest.slice(0, WHERE_MAX);
  }
  function describePicture(picture) {
    var described = {
      src: picture.currentSrc || picture.src,
      alt: picture.getAttribute("alt") || "",
      width: picture.naturalWidth || 0,
      height: picture.naturalHeight || 0
    };
    var where = whereOf(picture);
    if (where) described.where = where;
    return withPart(picture, described);
  }
  // The set a note's mark is shown in: the picture its place names in its part.
  function partPictureSet(holder, of) {
    var picture = of ? partPictures(holder)[of - 1] : holder;
    if (!picture) return null;
    if (picture.tagName === "IMG") {
      var demo = demoOf(picture.closest("figure[data-inf-demo]"));
      return demo && demo.poster === picture ? null : pictureSet(picture);
    }
    if (picture.namespaceURI === SVG_SPACE && outermostDrawing(picture) === picture && isDiagram(picture)) {
      return { index: 0, pictures: [drawingPicture(picture)] };
    }
    return null;
  }
  function openPicture(picture) {
    var demo = demoOf(picture.closest("figure[data-inf-demo]"));
    if (demo && demo.poster === picture) {
      showDemo(demo, false);
      return;
    }
    var set = pictureSet(picture);
    post({ type: "image", index: set.index, pictures: set.pictures });
  }
  var DEMO_SOURCE = ${JSON.stringify(FRAME_DEMO_SOURCE)};
  var DEMO_CAPTION_MAX = ${FRAME_DEMO_CAPTION_MAX};
  function demoOf(figure) {
    if (!figure || !figure.hasAttribute("data-inf-demo")) return null;
    var src = figure.getAttribute("data-inf-demo") || "";
    var poster = figure.querySelector("img");
    if (src.indexOf(DEMO_SOURCE) !== 0 || !poster) return null;
    return { figure: figure, src: src, poster: poster, sound: figure.getAttribute("data-inf-demo-sound") === "true" };
  }
  function demoMs(figure) {
    var ms = Math.round(Number(figure.getAttribute("data-inf-demo-duration")));
    return ms > 0 && ms < 600000 ? ms : 0;
  }
  function showDemo(demo, play) {
    var caption = demo.figure.querySelector("figcaption");
    var poster = demo.poster;
    post({
      type: "demo",
      src: demo.src,
      play: play,
      sound: demo.sound,
      durationMs: demoMs(demo.figure),
      caption: caption ? (caption.textContent || "").replace(/\\s+/g, " ").trim().slice(0, DEMO_CAPTION_MAX) : "",
      poster: {
        src: poster.currentSrc || poster.src,
        alt: poster.getAttribute("alt") || "",
        width: poster.naturalWidth || 0,
        height: poster.naturalHeight || 0
      }
    });
  }
  // Each verified demo gets its Play button, with the recording's length,
  // under its poster: drawn with the body, so it is part of its first drawing.
  // A figure is done only once it has its button: the parser can pause after
  // the figure's start tag, before its poster, and the next change draws it.
  function decorateDemos() {
    if (!document.body) return false;
    var figures = document.querySelectorAll("figure[data-inf-demo]:not([data-inf-demo-ready])");
    var drawn = false;
    for (var i = 0; i < figures.length; i++) {
      var demo = demoOf(figures[i]);
      if (!demo) continue;
      figures[i].setAttribute("data-inf-demo-ready", "");
      var seconds = Math.max(1, Math.round(demoMs(demo.figure) / 1000));
      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("data-inf-demo-play", "");
      button.setAttribute("aria-label", "Play the demo" + (demo.sound ? " with sound" : "") + ", " + seconds + (seconds === 1 ? " second" : " seconds"));
      button.textContent = "Play · " + seconds + " s" + (demo.sound ? " · sound" : "");
      demo.poster.insertAdjacentElement("afterend", button);
      drawn = true;
    }
    return drawn;
  }
  var PICTURE_CONTROL = "a, button, summary, label, [data-inf-action]";
  var UNSHOWN_PICTURE = ".inf-pictures > img:nth-of-type(n+7)";
  // A diagram (INF-3107): an inline drawing a press opens in the picture
  // viewer, as a picture does - the outermost drawing in a figure, or one
  // drawn the width of what holds it. A small mark beside words, a drawing
  // inside a control and one in a caption are not diagrams.
  var DRAWING_CONTROL = PICTURE_CONTROL + ", input, select, textarea, figcaption, [data-inf-tradeoff-pick]";
  // A diagram's words: its drawn text, or an HTML text box inside it.
  var DRAWING_WORDS = "text, foreignObject";
  function outermostDrawing(element) {
    var drawing = element && element.closest ? element.closest("svg") : null;
    while (drawing && drawing.parentElement && drawing.parentElement.closest("svg")) {
      drawing = drawing.parentElement.closest("svg");
    }
    return drawing;
  }
  function isDiagram(drawing) {
    if (!drawing || drawing.closest(DRAWING_CONTROL)) return false;
    var figure = drawing.closest("figure");
    if (figure && !figure.hasAttribute("data-inf-demo")) return true;
    var holder = drawing.parentElement;
    if (!holder) return false;
    var space = getComputedStyle(holder);
    if (/^(inline|contents|none)/.test(space.display)) return false;
    var room = holder.clientWidth - (parseFloat(space.paddingLeft) || 0) - (parseFloat(space.paddingRight) || 0);
    return room > 0 && drawing.getBoundingClientRect().width >= room - 1;
  }
  // The diagram as it stands, whole on its own: every element keeps the
  // look the card gave it - the theme's colors, the author's classes, the
  // stylesheet's type - written on the element, with the card's own faces
  // for the families it uses, at its own size, one unit to a pixel. No
  // script and no handler goes with it; the host shows it as a picture,
  // which runs nothing and loads nothing.
  var SVG_SPACE = "http://www.w3.org/2000/svg";
  var DRAWING_LOOK = ${JSON.stringify(DRAWING_LOOK)};
  var DRAWING_WORDS_LOOK = ${JSON.stringify(DRAWING_WORDS_LOOK)};
  function lookOf(element, names, families) {
    var computed = getComputedStyle(element);
    var look = "";
    for (var i = 0; i < names.length; i++) {
      var value = computed.getPropertyValue(names[i]);
      if (value) look += names[i] + ":" + value + ";";
    }
    computed.fontFamily.split(",").forEach(function (family) {
      families[family.trim().replace(/^["']|["']$/g, "").toLowerCase()] = true;
    });
    return look;
  }
  function facesFor(families) {
    var faces = "";
    for (var i = 0; i < document.styleSheets.length; i++) {
      var rules;
      try { rules = document.styleSheets[i].cssRules; } catch (error) { continue; }
      for (var j = 0; j < rules.length; j++) {
        var rule = rules[j];
        if (rule.type !== 5) continue;
        var family = rule.style.getPropertyValue("font-family").trim().replace(/^["']|["']$/g, "").toLowerCase();
        if (families[family]) faces += rule.cssText + "\\n";
      }
    }
    return faces;
  }
  function drawingPicture(drawing) {
    var copy = drawing.cloneNode(true);
    var from = [drawing].concat(Array.prototype.slice.call(drawing.querySelectorAll("*")));
    var to = [copy].concat(Array.prototype.slice.call(copy.querySelectorAll("*")));
    var families = {};
    var scripts = [];
    for (var i = 0; i < from.length; i++) {
      var element = to[i];
      if (element.localName === "script") { scripts.push(element); continue; }
      for (var a = element.attributes.length - 1; a >= 0; a--) {
        if (/^on/i.test(element.attributes[a].name)) element.removeAttribute(element.attributes[a].name);
      }
      element.removeAttribute("tabindex");
      element.removeAttribute("data-inf-picture");
      element.setAttribute("style", lookOf(from[i], from[i].namespaceURI === SVG_SPACE ? DRAWING_LOOK : DRAWING_WORDS_LOOK, families));
      // A still the stage part drew over shows in the picture, since the live
      // drawing beside it does not travel (docs/card-authoring.md, "The app's own stage").
      if (from[i].hasAttribute("data-inf-stage-still")) element.style.removeProperty("display");
    }
    scripts.forEach(function (script) { script.remove(); });
    var box = drawing.viewBox && drawing.viewBox.baseVal;
    var drawn = drawing.getBoundingClientRect();
    var width = box && box.width > 0 ? box.width : drawn.width;
    var height = box && box.height > 0 ? box.height : drawn.height;
    if (!(box && box.width > 0 && box.height > 0)) copy.setAttribute("viewBox", "0 0 " + width + " " + height);
    copy.setAttribute("width", String(width));
    copy.setAttribute("height", String(height));
    var faces = facesFor(families);
    if (faces) {
      var sheet = document.createElementNS(SVG_SPACE, "style");
      sheet.textContent = faces;
      copy.insertBefore(sheet, copy.firstChild);
    }
    var figure = drawing.closest("figure");
    var caption = figure ? figure.querySelector("figcaption") : null;
    var words = caption ? caption.textContent : (figure && figure.getAttribute("aria-label")) || drawing.getAttribute("aria-label") || "";
    return withPart(drawing, {
      src: ${JSON.stringify(DRAWING_SOURCE_PREFIX)} + encodeURIComponent(new XMLSerializer().serializeToString(copy)),
      alt: (words || "").replace(/\\s+/g, " ").trim().slice(0, ${FRAME_PICTURE_ALT_MAX}),
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height))
    });
  }
  function openDrawing(drawing) {
    post({ type: "image", index: 0, pictures: [drawingPicture(drawing)] });
  }
  // A mouse click on a diagram's words opens it only once a second click,
  // which would select them, has had its time (outside issue #466): a press,
  // the frame's focus leaving, or words selected meanwhile keep it shut.
  var wordsWait = null;
  function stopWaitingOnWords() {
    clearTimeout(wordsWait);
    wordsWait = null;
  }
  function openAfterWords(drawing) {
    stopWaitingOnWords();
    var was = getSelection();
    var ends = [was.anchorNode, was.anchorOffset, was.focusNode, was.focusOffset];
    wordsWait = setTimeout(function () {
      wordsWait = null;
      var now = getSelection();
      var moved = [now.anchorNode, now.anchorOffset, now.focusNode, now.focusOffset].some(function (end, at) {
        return end !== ends[at];
      });
      if (moved && String(now)) return;
      if (drawing.isConnected) openDrawing(drawing);
    }, ${DIAGRAM_WORDS_WAIT_MS});
  }
  window.addEventListener("blur", function (event) {
    if (event.target === window) stopWaitingOnWords();
  });
  function tagPictures() {
    decorateSounds();
    if (!caps.pictures || !document.body) return;
    var pictures = document.querySelectorAll("img:not([data-inf-picture]):not([tabindex])");
    var tagged = false;
    for (var i = 0; i < pictures.length; i++) {
      var picture = pictures[i];
      if (picture.closest(PICTURE_CONTROL) || picture.matches(UNSHOWN_PICTURE)) continue;
      picture.setAttribute("data-inf-picture", "");
      picture.setAttribute("tabindex", "0");
      tagged = true;
    }
    var drawings = document.querySelectorAll("svg:not([data-inf-picture]):not([tabindex])");
    for (var d = 0; d < drawings.length; d++) {
      var drawing = drawings[d];
      if (outermostDrawing(drawing) !== drawing || !isDiagram(drawing)) continue;
      drawing.setAttribute("data-inf-picture", "");
      drawing.setAttribute("tabindex", "0");
      tagged = true;
    }
    if (!tagged) return;
    // The same pictures in the same place: a stop for the keyboard is not the body changing.
    sizeWatch.takeRecords();
  }
  function moreTileIndex(group, x, y) {
    var pictures = groupPictures(group);
    if (pictures.length <= STRIP_SHOWN) return -1;
    var tile = getComputedStyle(group, "::after");
    if (tile.content === "none" || tile.display === "none") return -1;
    var last = pictures[STRIP_SHOWN - 1];
    var lastBox = last.getBoundingClientRect();
    var box = group.getBoundingClientRect();
    var width = parseFloat(tile.width) || 0;
    var height = parseFloat(tile.height) || 0;
    var left = lastBox.right + (parseFloat(getComputedStyle(group).columnGap) || 0);
    var top = lastBox.top;
    if (left + width > box.right + 0.5) {
      left = box.left;
      top = lastBox.bottom + (parseFloat(getComputedStyle(last).marginBottom) || 0);
    }
    return x >= left && x <= left + width && y >= top && y <= top + height ? STRIP_SHOWN : -1;
  }`;
  const WEBKIT_HIGHLIGHT_DELAY_MS = 120;
  const FRAME_PRESS_SCRIPT = `  var press = { held: null, released: null, acted: false, clicking: null };
  var PRESS_OWN = "input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]):not([type=reset]):not([type=image]), textarea, select, option, [contenteditable]:not([contenteditable=false]), video, audio, canvas, [draggable=true]";
  var PRESS_CONTROL = "a[href], button, label, summary, input, [role=button], [data-inf-action], [data-inf-draft], [data-inf-log], [data-inf-demo-play], img, svg";
  function takesOwnTouches(element) {
    for (var at = element; at && at.nodeType === 1; at = at.parentElement) {
      if (at.classList.contains("inf-compare-stage")) return false;
      var action = getComputedStyle(at).touchAction;
      if (action && action !== "auto" && action !== "manipulation") return true;
    }
    return false;
  }
  function pressMoved() {
    press.held = null;
    press.released = null;
  }
  function pressClick(held, at) {
    var activation = navigator.userActivation;
    if (activation && !activation.isActive && held.target.closest("[data-inf-picture], .inf-compare-stage")) return;
    press.acted = true;
    var click = new MouseEvent("click", {
      bubbles: true, cancelable: true, composed: true, view: window, detail: 1,
      screenX: at.screenX, screenY: at.screenY, clientX: at.clientX, clientY: at.clientY
    });
    press.clicking = click;
    try { held.target.dispatchEvent(click); } finally { press.clicking = null; }
  }
  window.addEventListener("pointerdown", function (event) {
    press.acted = false;
    press.held = null;
    press.released = null;
    var target = event.target;
    if (!event.isTrusted || event.pointerType === "mouse" || !event.isPrimary || !target || target.nodeType !== 1) return;
    if (target.closest(PRESS_OWN) || takesOwnTouches(target)) return;
    var control = target.closest(PRESS_CONTROL);
    var points = annotation.enabled && annotation.mode && !!annotationPart(target);
    press.held = { id: event.pointerId, at: event.timeStamp, target: target, area: control || target, control: !!control, points: points, selection: String(getSelection()), clicked: false, touched: false };
  }, true);
  window.addEventListener("pointercancel", function (event) {
    if (press.held && press.held.id === event.pointerId) press.held = null;
  }, true);
  ["touchstart", "touchmove"].forEach(function (type) {
    window.addEventListener(type, function (event) {
      if (!press.held || !event.isTrusted) return;
      if (event.defaultPrevented) press.held = null;
      else press.held.touched = true;
    }, { passive: true });
  });
  window.addEventListener("pointerup", function (event) {
    var held = press.held;
    press.held = null;
    if (!held || !event.isTrusted || event.pointerId !== held.id || held.clicked || !held.target.isConnected) return;
    if (!held.points && event.timeStamp - held.at < ${WEBKIT_HIGHLIGHT_DELAY_MS}) return;
    var under = document.elementFromPoint(event.clientX, event.clientY);
    if (!under || !held.area.contains(under)) return;
    var selection = String(getSelection());
    if (!held.control && selection && selection !== held.selection) return;
    if (held.points && selection) getSelection().removeAllRanges();
    var at = { screenX: event.screenX, screenY: event.screenY, clientX: event.clientX, clientY: event.clientY };
    if (held.touched) press.released = { held: held, at: at };
    else pressClick(held, at);
  }, true);
  window.addEventListener("touchend", function (event) {
    var released = press.released;
    press.released = null;
    if (!released || !event.isTrusted || event.defaultPrevented || released.held.clicked || !released.held.target.isConnected) return;
    pressClick(released.held, released.at);
  }, { passive: true });
  window.addEventListener("touchcancel", function () { press.released = null; }, { passive: true });
  window.addEventListener("click", function (event) {
    if (!event.isTrusted) return;
    if (press.held) press.held.clicked = true;
    if (press.released) press.released.held.clicked = true;
    if (!press.acted) return;
    press.acted = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  window.addEventListener("keydown", function () { press.acted = false; }, true);
`;
  const TERMINAL_CODE = String.raw`(?:(?:[\x1b\u241b]|\^\[|\\(?:u001[bB]|x1[bB]|0?33|e))\[[\d;:?]*[A-Za-z]|\[\d[\d;:]*m)`;
  const AFTER_CODE = String.raw`(?<=${TERMINAL_CODE}|\\[nrt])`;
  const keyFormat = (prefix, rest) => new RegExp(`(?=${prefix})(?:\\b|${AFTER_CODE})${prefix}${rest}`, "g");
  const KEY_FORMATS = {
    anthropic: keyFormat("sk-ant-", "[A-Za-z0-9_-]+"),
    openai: keyFormat("sk-", "[A-Za-z0-9_-]{10,}"),
    xai: keyFormat("xai-", "[A-Za-z0-9_-]+"),
    // GitHub's sign-in shapes: the app's own OAuth sign-in (gho_), a user's
    // app sign-in (ghu_), a server's (ghs_), a refresh (ghr_), a personal one.
    github: keyFormat("gh[opusr]_", "[A-Za-z0-9]+"),
    githubPat: keyFormat("github_pat_", "[A-Za-z0-9_]+"),
    gitlab: keyFormat("glpat-", "[A-Za-z0-9_-]+"),
    // An Atlassian API token, Bitbucket's sign-in.
    atlassian: keyFormat("ATATT", "[A-Za-z0-9_=-]+"),
    // The type is optional: PKCS #8, which cloud consoles and openssl genpkey write, names none.
    privateKey: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    awsKeyId: keyFormat("AKIA", String.raw`[0-9A-Z]{16}\b`),
    slack: keyFormat("xox[abprs]-", "[A-Za-z0-9-]+"),
    // Google's OAuth client secret, which a person may bring to the Google
    // integration (docs/secrets.md).
    googleClientSecret: keyFormat("GOCSPX-", "[A-Za-z0-9_-]+"),
    // A Google API key is always AIza and 35 more characters; the exact length
    // keeps a word that only starts with AIza readable.
    googleApiKey: keyFormat("AIza", "[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-])")
  };
  const LETTER = String.raw`\p{L}\p{N}`;
  const EMAIL_NAME = `[${LETTER}._%+-]`;
  const runPattern = (pattern, starts, reach) => ({
    pattern: new RegExp(pattern, "uy"),
    starts: new RegExp(starts, "gu"),
    reach: new RegExp(reach, "uy")
  });
  const OCTET = String.raw`(?:25[0-5]|2[0-4]\d|[01]?\d?\d)`;
  const V6_BEFORE = String.raw`(?:(?<![\p{L}\p{N}_:])|(?<=[\p{L}\p{N}_]:)|${AFTER_CODE})`;
  const V6_AFTER = String.raw`(?![\p{L}\p{N}_]|:[\p{L}\p{N}_:])`;
  const V6_GROUPS = "[0-9A-Fa-f]{1,4}(?::[0-9A-Fa-f]{1,4})*";
  const V6_SHORT = `${V6_BEFORE}${V6_GROUPS}::(?:${V6_GROUPS})?${V6_AFTER}`;
  const WHOLE_ADDRESSES = [
    new RegExp(String.raw`(?<![\d.])${OCTET}(?:\.${OCTET}){3}(?![\d.]*\d)`, "gu"),
    new RegExp(`${V6_BEFORE}(?:[0-9A-Fa-f]{1,4}:){7}[0-9A-Fa-f]{1,4}${V6_AFTER}`, "gu")
  ];
  const V6_SHORT_RUNS = /* @__PURE__ */ runPattern(
    V6_SHORT,
    `${V6_BEFORE}(?=[0-9A-Fa-f])`,
    V6_GROUPS
  );
  const LOCAL_SUFFIX = String.raw`\.(?:local|lan|internal|home\.arpa)(?![${LETTER}-]|\.[${LETTER}])`;
  const SCREEN_EMAIL = String.raw`${EMAIL_NAME}+@(?![${LETTER}.-]*${LOCAL_SUFFIX})[${LETTER}.-]+\.\p{L}{2,}`;
  const SCREEN_EMAIL_RUNS = /* @__PURE__ */ runPattern(
    SCREEN_EMAIL,
    `(?=${EMAIL_NAME})`,
    `${EMAIL_NAME}+`
  );
  const ON_SCREEN_PATTERNS = [
    ...Object.values(KEY_FORMATS).map((pattern) => ({ kind: "key", pattern })),
    { kind: "email", pattern: SCREEN_EMAIL_RUNS.pattern, runs: SCREEN_EMAIL_RUNS },
    ...WHOLE_ADDRESSES.map((pattern) => ({ kind: "address", pattern })),
    { kind: "address", pattern: V6_SHORT_RUNS.pattern, runs: V6_SHORT_RUNS }
  ];
  const ON_SCREEN_HINT = /@|\d\.\d|[0-9A-Fa-f]:[0-9A-Fa-f:]|sk-|xai-|gh[opusr]_|github_pat_|glpat-|ATATT|-----BEGIN|AKIA|xox[abprs]-|GOCSPX-|AIza/;
  const PATTERNS = JSON.stringify(
    ON_SCREEN_PATTERNS.map(
      ({ kind, pattern, runs }) => runs ? [kind, pattern.source, pattern.flags, runs.starts.source, runs.reach.source] : [kind, pattern.source, pattern.flags]
    )
  );
  const FRAME_PRIVATE_FINDER = `
  var PRIVATE_PATTERNS = ${PATTERNS}.map(function (each) {
    return { kind: each[0], pattern: new RegExp(each[1], each[2]), starts: each[3] ? new RegExp(each[3], "gu") : null, reach: each[4] ? new RegExp(each[4], "uy") : null };
  });
  var PRIVATE_HINT = new RegExp(${JSON.stringify(ON_SCREEN_HINT.source)});
  function privateRuns(text, each, all) {
    var next = 0;
    while (next <= text.length) {
      each.starts.lastIndex = next;
      var start = each.starts.exec(text);
      if (!start) return;
      each.pattern.lastIndex = start.index;
      var match = each.pattern.exec(text);
      if (match) { all.push({ kind: each.kind, start: start.index, end: start.index + match[0].length }); next = start.index + match[0].length; continue; }
      each.reach.lastIndex = start.index;
      var reach = each.reach.exec(text);
      next = start.index + Math.max(1, reach ? reach[0].length : 0);
    }
  }
  function privateDetails(text) {
    if (!PRIVATE_HINT.test(text)) return [];
    var all = [];
    PRIVATE_PATTERNS.forEach(function (each) {
      if (each.starts) { privateRuns(text, each, all); return; }
      each.pattern.lastIndex = 0;
      var match;
      while ((match = each.pattern.exec(text))) {
        if (!match[0]) { each.pattern.lastIndex++; continue; }
        all.push({ kind: each.kind, start: match.index, end: match.index + match[0].length });
      }
    });
    all.sort(function (a, b) { return a.start - b.start; });
    var joined = [];
    all.forEach(function (found) {
      var last = joined[joined.length - 1];
      var length = found.end - found.start;
      if (!last || found.start >= last.end) { found.longest = length; joined.push(found); return; }
      last.end = Math.max(last.end, found.end);
      if (length > last.longest) { last.kind = found.kind; last.longest = length; }
    });
    return joined.map(function (found) { return { kind: found.kind, start: found.start, end: found.end, text: text.slice(found.start, found.end) }; });
  }
`;
  const FRAME_PRIVATE_SCRIPT = `
  var privacy = { on: document.documentElement.hasAttribute("${FRAME_PRIVATE_ATTRIBUTE}"), words: null, found: new Map(), revealed: new Set(), showing: false, elsewhere: false, hidden: null, figures: new Set(), label: null, pointing: null, queued: false, x: 0, y: 0, pressed: null };
${FRAME_PRIVATE_FINDER}
  // Never read: code, and parts a person types in; text fields draw dots (PRIVATE_FIELDS), a list box and an editable region draw neither (docs/private-details.md). A secret of the task record has a bar of its own (record.frame.js).
  var PRIVATE_SKIP = "script,style,noscript,template,textarea,input,select,[contenteditable],[data-inf-secret]";
  var PRIVATE_FIELDS = "textarea,input:not([type]),input[type=text],input[type=email],input[type=search],input[type=url]";
  function privateReadNode(node, checked) {
    var parent = node.parentElement;
    if (!parent || (!checked && parent.closest(PRIVATE_SKIP))) { privacy.found.delete(node); return; }
    var details = privateDetails(node.data);
    if (!details.length) { privacy.found.delete(node); return; }
    privacy.found.set(node, details.map(function (detail) {
      var range = document.createRange();
      range.setStart(node, detail.start);
      range.setEnd(node, detail.end);
      detail.node = node;
      detail.range = range;
      return detail;
    }));
  }
  function privateMarkField(field) {
    var dotted = privacy.on && field !== document.activeElement && privateDetails(field.value || "").length > 0;
    if (field.hasAttribute("data-inf-private-field") !== dotted) field.toggleAttribute("data-inf-private-field", dotted);
  }
  function privateMarkFields(root) {
    if (!root.querySelectorAll) return;
    if (root.matches && root.matches(PRIVATE_FIELDS)) privateMarkField(root);
    root.querySelectorAll(PRIVATE_FIELDS).forEach(privateMarkField);
  }
  function privateReadTree(root) {
    if (root.nodeType === 3) { privateReadNode(root, false); return; }
    if (root.nodeType !== 1 || !root.isConnected) return;
    if (root.closest(PRIVATE_SKIP)) { privateMarkFields(root); return; }
    var walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        return node.nodeType === 1 ? (node.matches(PRIVATE_SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT;
      },
    });
    var node;
    while ((node = walk.nextNode())) privateReadNode(node, true);
    privateMarkFields(root);
  }
  // The window hears whether this page draws a shown detail, so its Esc hides this page's too (privateOnScreen.ts).
  function privateShowing(showing) {
    if (showing === privacy.showing) return;
    privacy.showing = showing;
    privateMarkShown();
    post({ type: "private-shown", shown: showing });
  }
  // The root says whether Esc here would hide a shown detail, as a reader outside the page can see.
  function privateMarkShown() {
    document.documentElement.toggleAttribute("data-inf-private-shown", privacy.showing || privacy.elsewhere);
  }
  // A figure's text draws its fill whatever a highlight's color says, so the bar alone leaves its words readable: a
  // figure's text element (a <text> or its <tspan>) holding a hidden detail draws no words while its bar covers the detail.
  function privateMarkFigures(lines) {
    privacy.figures.forEach(function (line) { if (!lines.has(line)) line.removeAttribute("data-inf-private-figure"); });
    lines.forEach(function (line) { if (!line.hasAttribute("data-inf-private-figure")) line.setAttribute("data-inf-private-figure", ""); });
    privacy.figures = lines;
  }
  function privatePaint() {
    if (!globalThis.CSS || !CSS.highlights) return;
    if (!privacy.on) { CSS.highlights.delete("inf-private"); privateMarkFigures(new Set()); privateShowing(false); return; }
    var bars = new Highlight();
    var lines = new Set();
    var showing = false;
    privacy.found.forEach(function (details, node) {
      if (!node.isConnected) { privacy.found.delete(node); return; }
      details.forEach(function (detail) {
        if (privacy.revealed.has(detail.text)) { showing = true; return; }
        bars.add(detail.range);
        var line = node.parentElement;
        if (line instanceof SVGElement && line.closest("text")) lines.add(line);
      });
    });
    // Above Find's own highlights, whose current match would otherwise draw the words in its color.
    bars.priority = 2;
    CSS.highlights.set("inf-private", bars);
    privateMarkFigures(lines);
    privateShowing(showing);
  }
  // A composite widget keeps the focus on itself and lights one row (aria-activedescendant): that row is the control.
  function privateControl(element) {
    if (!element || element === document.body || element === document.documentElement || element.matches(PRIVATE_SKIP)) return null;
    var lit = element.getAttribute("aria-activedescendant");
    return lit ? document.getElementById(lit) : element;
  }
  function privateChanged(records) {
    if (!privacy.on) return;
    var touched = false;
    records.forEach(function (record) {
      if (record.type === "characterData") { if (record.target.nodeType === 3) privateReadNode(record.target, false); touched = true; }
      else if (record.type === "attributes") privateMarkFields(record.target);
      else {
        record.addedNodes.forEach(privateReadTree);
        if (record.addedNodes.length || record.removedNodes.length) touched = true;
      }
    });
    if (touched) privatePaint();
  }
  function privateAt(x, y) {
    if (!privacy.on || !privacy.found.size) return null;
    var node = null, offset = 0;
    var position = document.caretPositionFromPoint ? document.caretPositionFromPoint(x, y) : null;
    if (position) { node = position.offsetNode; offset = position.offset; }
    else if (document.caretRangeFromPoint) { var caret = document.caretRangeFromPoint(x, y); if (caret) { node = caret.startContainer; offset = caret.startOffset; } }
    var details = node && privacy.found.get(node);
    if (!details) return null;
    for (var i = 0; i < details.length; i++) {
      var detail = details[i];
      if (privacy.revealed.has(detail.text) || offset < detail.start || offset > detail.end) continue;
      var boxes = detail.range.getClientRects();
      for (var j = 0; j < boxes.length; j++) {
        var box = boxes[j];
        if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return { detail: detail, box: box };
      }
    }
    return null;
  }
  function privateLabel(words, box) {
    if (!privacy.label || !privacy.label.isConnected) {
      var label = document.createElement("div");
      label.setAttribute("data-inf-private-label", "");
      label.setAttribute("aria-hidden", "true");
      label.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;padding:2px 8px;border-radius:var(--radius-s);border:1px solid var(--line-2);background:var(--bg-3);color:var(--fg-1);font-family:var(--font-ui);font-size:var(--text-sm);line-height:1.4;max-width:360px;white-space:normal";
      (document.body || document.documentElement).appendChild(label);
      privacy.label = label;
    }
    privacy.label.textContent = words;
    privacy.label.hidden = false;
    var height = privacy.label.offsetHeight, width = privacy.label.offsetWidth;
    var top = box.top - height - 6;
    if (top < 8) top = box.bottom + 6;
    var left = Math.max(8, Math.min(box.left + box.width / 2 - width / 2, innerWidth - width - 8));
    privacy.label.style.top = top + "px";
    privacy.label.style.left = left + "px";
  }
  function privateUnlabel() { if (privacy.label) privacy.label.hidden = true; }
  function privatePoint(hit) {
    var detail = hit ? hit.detail : null;
    if (detail === privacy.pointing) return;
    privacy.pointing = detail;
    document.documentElement.toggleAttribute("data-inf-private-pointing", !!detail);
    if (!detail || !privacy.words) { privateUnlabel(); return; }
    privateLabel(privacy.words.point[detail.kind], hit.box);
  }
  function privateReveal(words) {
    words.forEach(function (each) { privacy.revealed.add(each); });
    privatePoint(null);
    privatePaint();
  }
  function privateInside(element) {
    var inside = [];
    privacy.found.forEach(function (details, node) {
      if (node.isConnected && element.contains(node)) details.forEach(function (detail) { if (!privacy.revealed.has(detail.text)) inside.push(detail); });
    });
    return inside;
  }
  function privateSet(state) {
    if (!state || typeof state !== "object") return;
    if (state.words && state.words.point && state.words.focus) privacy.words = state.words;
    privacy.elsewhere = state.shown === true;
    privateMarkShown();
    // The window's count moves when its Esc hid every shown detail, this page's included.
    if (typeof state.hidden === "number" && state.hidden !== privacy.hidden) {
      var hid = privacy.hidden !== null;
      privacy.hidden = state.hidden;
      if (hid && privacy.revealed.size) { privacy.revealed.clear(); privatePaint(); }
    }
    var on = state.hide !== false;
    if (on === privacy.on) return;
    privacy.on = on;
    privacy.revealed.clear();
    privacy.found.clear();
    if (on) privateReadTree(document.documentElement);
    privatePoint(null);
    privatePaint();
    privateMarkFields(document.documentElement);
  }
  new MutationObserver(privateChanged).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["value"] });
  if (privacy.on) privateReadTree(document.documentElement);
  privatePaint();
  document.addEventListener("pointermove", function (event) {
    if (event.pointerType !== "mouse") return;
    privacy.x = event.clientX; privacy.y = event.clientY;
    if (privacy.queued || (!privacy.pointing && !privacy.found.size)) return;
    privacy.queued = true;
    requestAnimationFrame(function () { privacy.queued = false; privatePoint(privateAt(privacy.x, privacy.y)); });
  }, { passive: true });
  document.addEventListener("pointerdown", privateUnlabel, true);
  // Read at the press and its release, as the window reads its own (privateOnScreen.ts): the page may move before the click.
  window.addEventListener("pointerdown", function (event) { privacy.pressed = privateAt(event.clientX, event.clientY); }, true);
  window.addEventListener("pointerup", function (event) {
    var hit = privateAt(event.clientX, event.clientY);
    if (!hit || !privacy.pressed || hit.detail.text !== privacy.pressed.detail.text) privacy.pressed = null;
  }, true);
  window.addEventListener("click", function (event) {
    var hit = event.detail > 0 ? privacy.pressed : privateAt(event.clientX, event.clientY);
    if (!hit) return;
    // The press shows the words and does nothing else.
    event.preventDefault();
    event.stopImmediatePropagation();
    privateReveal([hit.detail.text]);
  }, true);
  window.addEventListener("keydown", function (event) {
    // Secrets wait for their own press whatever the switch says, so Esc tells the window while details show too. A
    // page no window sent its privacy to, such as a shared one, has none to tell.
    if (event.isComposing || (!privacy.on && privacy.hidden === null)) return;
    if (event.key === "Escape") {
      // Every Esc hides every shown detail, in this page and through the window in every page; Esc is taken only while
      // a shown detail is still drawn, and otherwise goes on.
      var showing = privacy.showing || privacy.elsewhere;
      privacy.revealed.clear();
      privatePaint();
      post({ type: "private-hide" });
      if (!showing) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (!privacy.on || event.key !== "Enter" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    var control = privateControl(document.activeElement);
    if (!control) return;
    var inside = privateInside(control);
    if (!inside.length) return;
    // Enter shows the words a control holds before it acts, as a click on them does.
    event.preventDefault();
    event.stopImmediatePropagation();
    privateUnlabel();
    privateReveal(inside.map(function (detail) { return detail.text; }));
  }, true);
  document.addEventListener("focusin", function (event) {
    var target = event.target;
    if (!target || target.nodeType !== 1) return;
    if (target.matches(PRIVATE_FIELDS)) { privateMarkField(target); return; }
    if (!target.matches(":focus-visible") || !privacy.words) return;
    var control = privateControl(target);
    if (!control) return;
    var inside = privateInside(control);
    if (inside.length) privateLabel(privacy.words.focus[inside[0].kind], target.getBoundingClientRect());
  }, true);
  document.addEventListener("focusout", function (event) {
    var target = event.target;
    privateUnlabel();
    if (target && target.nodeType === 1 && target.matches(PRIVATE_FIELDS)) queueMicrotask(function () { privateMarkField(target); });
  }, true);
  document.addEventListener("input", function (event) {
    var target = event.target;
    if (target && target.nodeType === 1 && target.matches(PRIVATE_FIELDS)) privateMarkField(target);
  }, true);
  var privateStyle = document.createElement("style");
  privateStyle.textContent = "::highlight(inf-private){background-color:var(--fg-3);color:transparent;-webkit-text-fill-color:transparent;text-shadow:none}[data-inf-private-field]{-webkit-text-security:disc}[data-inf-private-figure]{fill:transparent!important;stroke:transparent!important}:root[data-inf-private-pointing],:root[data-inf-private-pointing] *{cursor:pointer}";
  document.head.appendChild(privateStyle);
`;
  const BARS_TAKE_ROOM_ATTRIBUTE = "data-bars-take-room";
  const FRAME_SCROLL_BAR_SCRIPT = `
  (function () {
    var root = document.documentElement;
    var probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = "all:initial;position:fixed;inset-block-start:0;inset-inline-start:0;visibility:hidden;pointer-events:none;contain:strict;width:50px;height:50px";
    var scroller = document.createElement("div");
    scroller.style.cssText = "width:50px;height:50px;overflow:scroll";
    var room = document.createElement("div");
    room.style.cssText = "height:100%";
    scroller.appendChild(room);
    probe.attachShadow({ mode: "closed" }).appendChild(scroller);
    root.appendChild(probe);
    function read() {
      if (!scroller.offsetWidth) return;
      var takes = scroller.offsetWidth > scroller.clientWidth;
      if (takes !== root.hasAttribute("${BARS_TAKE_ROOM_ATTRIBUTE}")) root.toggleAttribute("${BARS_TAKE_ROOM_ATTRIBUTE}", takes);
    }
    read();
    new ResizeObserver(read).observe(room);
  })();`;
  const SECTION_KEY_CHARS = 199;
  const sectionKey = (name) => name.replace(/\s+/gu, "").slice(0, SECTION_KEY_CHARS);
  const SECTION_NAMED_BY = {
    details: { kind: "fold", by: "summary" },
    fieldset: { kind: "question", by: "legend" },
    figure: { kind: "figure", by: "figcaption" }
  };
  const SECTION_SILENT_TAGS = [
    "script",
    "style",
    "template",
    "noscript",
    "audio",
    "canvas",
    "iframe",
    "img",
    "object",
    "svg",
    "video"
  ];
  const FRAME_SECTION_SCRIPT = `
  var SECTION_SILENT = ${JSON.stringify(SECTION_SILENT_TAGS)};
  var SECTION_NAMED = ${JSON.stringify(SECTION_NAMED_BY)};
  function sectionSilent(element) {
    return SECTION_SILENT.indexOf(element.localName) >= 0 || element.hasAttribute("hidden");
  }
  function sectionWords(node) {
    if (node.nodeType === 3) return node.data;
    if (node.nodeType !== 1 || sectionSilent(node)) return "";
    var words = "";
    for (var at = node.firstChild; at; at = at.nextSibling) words += sectionWords(at);
    return words;
  }
  function sectionKeyOf(words) { return words.replace(/\\s+/gu, "").slice(0, ${SECTION_KEY_CHARS}); }
  // outer: the section the element stands in, or null; name: the child naming the element, whose headings are that name.
  function pageSections(element, outer, into, name) {
    for (var at = element.firstElementChild; at; at = at.nextElementSibling) {
      if (at === name || sectionSilent(at)) continue;
      if (/^h[1-6]$/.test(at.localName)) {
        var title = sectionKeyOf(sectionWords(at));
        if (title) into.push({ kind: "heading", key: title, element: at, outer: outer });
        continue;
      }
      var holder = Object.prototype.hasOwnProperty.call(SECTION_NAMED, at.localName) ? SECTION_NAMED[at.localName] : null;
      var named = null, held = outer;
      if (holder) {
        for (var child = at.firstElementChild; child && !named; child = child.nextElementSibling) if (child.localName === holder.by) named = child;
        var key = named ? sectionKeyOf(sectionWords(named)) : "";
        if (!key && at.localName === "figure") key = sectionKeyOf(at.getAttribute("aria-label") || "");
        if (key) { held = { kind: holder.kind, key: key, element: at, outer: outer }; into.push(held); }
      }
      pageSections(at, held, into, named);
    }
    return into;
  }
  // The section's words among the last read's, as offsets into them: all an element holds, or
  // from a heading to the next one as high in the same section, or that section's end.
  function sectionSpan(section, all) {
    var stop = null, level = section.element.localName;
    if (section.kind === "heading") {
      for (var i = all.indexOf(section) + 1; i < all.length && !stop; i++)
        if (all[i].kind === "heading" && all[i].outer === section.outer && all[i].element.localName <= level) stop = all[i].element;
    }
    var start = -1, end = -1;
    finding.nodes.forEach(function (node, n) {
      if (section.kind !== "heading") { if (!section.element.contains(node)) return; }
      else {
        if (!section.element.contains(node) && !(section.element.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
        if (section.outer && !section.outer.element.contains(node)) return;
        if (stop && (stop.contains(node) || stop.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
      }
      if (start < 0) start = finding.starts[n];
      end = finding.starts[n] + node.data.length;
    });
    return start < 0 ? null : { start: start, end: end };
  }
  function findSection(data) {
    var all = document.body ? pageSections(document.body, null, [], null) : [];
    var same = all.filter(function (section) { return section.kind === data.kind && section.key === data.key; });
    var section = same.length === data.of ? same[data.nth - 1] : null;
    if (!section) { post({ type: "section-found", seq: data.seq }); return; }
    // An opening fold's words slide into place (reveals.css), and no script sees that transition: these
    // open with none, so the box answered is where the section rests, and the host scrolls there.
    var opened = [];
    for (var at = section.element; at; at = at.parentElement) if (at.tagName === "DETAILS" && !at.open) {
      opened.push({ fold: at, styled: at.hasAttribute("style"), was: at.style.getPropertyValue("--dur-fast") });
      at.style.setProperty("--dur-fast", "0ms");
      at.open = true;
    }
    resize();
    requestAnimationFrame(function () {
      var element = section.element, drawn = element.isConnected && element.getClientRects().length > 0;
      opened.forEach(function (one) {
        one.fold.style.setProperty("--dur-fast", one.was);
        if (!one.styled) one.fold.removeAttribute("style");
      });
      // A section the page's own styles hide moves nothing, so its folds go back as they were.
      if (!drawn) {
        opened.forEach(function (one) { one.fold.open = false; });
        resize();
        post({ type: "section-found", seq: data.seq });
        return;
      }
      var rect = element.getBoundingClientRect();
      var span = data.read === finding.seq ? sectionSpan(section, all) : null;
      post({
        type: "section-found", seq: data.seq,
        top: Math.max(0, rect.top + window.scrollY), height: Math.max(0, rect.height),
        start: span ? span.start : undefined, end: span ? span.end : undefined
      });
    });
  }
`;
  const FRAME_SOUND_SCRIPT = `  // A clip's length as the strip's clock shows it, m:ss, and in words.
  var soundClock = function (ms) {
    var whole = Math.max(1, Math.round(ms / 1000));
    return Math.floor(whole / 60) + ":" + String(whole % 60).padStart(2, "0");
  };
  var soundWords = function (ms) {
    var whole = Math.max(1, Math.round(ms / 1000));
    var minutes = Math.floor(whole / 60);
    var seconds = whole % 60;
    var said = [];
    if (minutes) said.push(minutes + (minutes === 1 ? " minute" : " minutes"));
    if (seconds) said.push(seconds + (seconds === 1 ? " second" : " seconds"));
    return said.join(" ");
  };
  var decorateSounds = function () {
    if (!caps.sound || !document.body) return;
    var figures = document.querySelectorAll("figure[data-inf-sound]:not([data-inf-sound-ready])");
    for (var i = 0; i < figures.length; i++) {
      var figure = figures[i];
      var src = figure.getAttribute("data-inf-sound") || "";
      if (src.indexOf(${JSON.stringify(FRAME_DEMO_SOURCE)}) !== 0) continue;
      figure.setAttribute("data-inf-sound-ready", "");
      var ms = Math.round(Number(figure.getAttribute("data-inf-sound-duration")));
      ms = ms > 0 ? ms : 0;
      var button = document.createElement("button");
      button.type = "button";
      button.setAttribute("data-inf-sound-play", "");
      button.setAttribute("aria-label", ms ? "Listen, " + soundWords(ms) : "Listen");
      button.textContent = ms ? "Listen \\u00b7 " + soundClock(ms) : "Listen";
      listen.call(button, "click", function (event) {
        var at = event.currentTarget.closest("figure[data-inf-sound]");
        if (!at) return;
        var caption = at.querySelector("figcaption");
        post({
          type: "sound",
          src: at.getAttribute("data-inf-sound") || "",
          caption: caption ? (caption.textContent || "").replace(/\\s+/g, " ").trim().slice(0, ${FRAME_DEMO_CAPTION_MAX}) : "",
          durationMs: Math.max(0, Math.round(Number(at.getAttribute("data-inf-sound-duration"))) || 0)
        });
      });
      figure.insertBefore(button, figure.firstChild);
    }
  };
`;
  const FRAME_VISUAL_SCRIPT = `
  var visual = { on: false, mode: "off", vim: false, page: 400, a: null, c: null, goal: null, caret: null, cursor: null, kept: null, clicked: null, typingFrom: null, typingField: null };
  var VISUAL_ANY = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", Home: "first", End: "last", PageUp: "page-up", PageDown: "page-down" };
  var VISUAL_VIM = { w: "word", b: "back", e: "end", "0": "line-start", "$": "line-end", "{": "part-back", "}": "part", o: "swap" };
  var VISUAL_PARTS = "p,li,dt,dd,pre,blockquote,h1,h2,h3,h4,h5,h6,figcaption,summary,td,th,legend,label";
  function visualWords() {
    var walk = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
    var node, text = "", nodes = [], starts = [], block = null, shown = new Map();
    while ((node = walk.nextNode())) {
      var element = node.parentElement;
      if (!element || !node.data) continue;
      var ok = shown.get(element);
      // A charted option's label sits in a clipped 1 px box; its words on the chart stand for it.
      if (ok === undefined) { ok = findShown(element) && element.getClientRects().length > 0 && !element.closest("[data-inf-tradeoff-charted]"); shown.set(element, ok); }
      if (!ok) continue;
      // The line break between two blocks lays out at no size, and a cursor drawn there is a 0 px block at the body's top-left.
      if (!/\\S/.test(node.data)) { var drawn = document.createRange(); drawn.selectNodeContents(node); if (!drawn.getClientRects().length) continue; }
      var at = element.closest(FIND_BLOCK);
      if (nodes.length && at !== block) text += "\\n";
      block = at;
      nodes.push(node);
      starts.push(text.length);
      text += node.data;
    }
    return { text: text, nodes: nodes, starts: starts };
  }
  function visualHas(words, i) {
    for (var k = 0; k < words.nodes.length; k++) {
      if (i < words.starts[k]) return false;
      if (i < words.starts[k] + words.nodes[k].data.length) return true;
    }
    return false;
  }
  // The nearest character at or after i (step 1), or at or before it (step -1).
  function visualChar(words, i, step) {
    for (var at = i; at >= 0 && at < words.text.length; at += step) if (visualHas(words, at)) return at;
    return null;
  }
  function visualPoint(words, i) {
    for (var k = 0; k < words.nodes.length; k++) {
      var end = words.starts[k] + words.nodes[k].data.length;
      if (i >= words.starts[k] && i <= end) return { node: words.nodes[k], offset: i - words.starts[k] };
    }
    return null;
  }
  // The index a DOM boundary falls at: in a text node read, or the first read after it.
  function visualIndex(words, node, offset) {
    var k = words.nodes.indexOf(node);
    if (k >= 0) return words.starts[k] + Math.min(offset, node.data.length);
    var range = document.createRange();
    try { range.setStart(node, offset); } catch (e) { return null; }
    for (k = 0; k < words.nodes.length; k++) if (range.comparePoint(words.nodes[k], 0) >= 0) return words.starts[k];
    return words.text.length;
  }
  function visualAfter(words, i) {
    var code = words.text.charCodeAt(i);
    return code >= 0xd800 && code <= 0xdbff ? i + 2 : i + 1;
  }
  function visualIndexOf(words, point) {
    return point && point.node.isConnected ? visualIndex(words, point.node, point.offset) : null;
  }
  function visualSegments(words) {
    var out = [];
    if (globalThis.Intl && Intl.Segmenter) {
      var segments = new Intl.Segmenter(undefined, { granularity: "word" }).segment(words.text);
      for (var part of segments) if (/\\S/.test(part.segment)) out.push([part.index, part.index + part.segment.length]);
    } else {
      var run = /\\S+/g, found;
      while ((found = run.exec(words.text))) out.push([found.index, found.index + found[0].length]);
    }
    return out;
  }
  function visualLineMove(words, i, direction, granularity) {
    var point = visualPoint(words, i), selection = window.getSelection();
    if (!point || !selection) return null;
    selection.collapse(point.node, point.offset);
    selection.modify("move", direction, granularity);
    return visualIndex(words, selection.focusNode, selection.focusOffset);
  }
  function visualCharBox(words, i) {
    var start = visualPoint(words, i), end = visualPoint(words, visualAfter(words, i));
    if (!start || !end) return null;
    var range = document.createRange();
    range.setStart(start.node, start.offset); range.setEnd(end.node, end.offset);
    var rects = range.getClientRects();
    return rects.length ? rects[rects.length - 1] : range.getBoundingClientRect();
  }
  function visualPartStarts(words) {
    var parts = annotationParts();
    if (!parts.length) parts = Array.from(document.body.querySelectorAll(VISUAL_PARTS)).filter(function (el) { return el.getClientRects().length; });
    var starts = [];
    parts.forEach(function (el) {
      var range = document.createRange(); range.selectNodeContents(el);
      var at = visualChar(words, visualIndex(words, range.startContainer, range.startOffset), 1);
      if (at !== null && starts.indexOf(at) < 0) starts.push(at);
    });
    return starts.sort(function (x, y) { return x - y; });
  }
  // Vertical step that preserves visual.goal across shorter lines, as Vim's j and k do.
  function visualLineStep(words, c, dir) {
    var here = visualCharBox(words, c);
    var goalX = visual.goal !== null ? visual.goal : (here ? here.left + here.width / 2 : null);
    var target = null;
    var moved = visualLineMove(words, c, dir < 0 ? "backward" : "forward", "line");
    if (moved !== null) {
      // When selection.modify lands at the end of a shorter block, moved points at the "\\n" after it: step back onto that line.
      var cand = visualHas(words, moved)
        ? moved
        : moved > 0 && visualHas(words, moved - 1)
          ? moved - 1
          : visualChar(words, moved, 1);
      if (cand !== null && cand !== c) {
        var cBox = visualCharBox(words, cand);
        // An empty box reads top 0, which always passes going up.
        if (cBox && cBox.height && (!here || (dir > 0 ? cBox.top >= here.top + 4 : cBox.top <= here.top - 4))) target = cand;
      }
    }
    if (target === null && here) {
      for (var j = c + dir; j >= 0 && j < words.text.length; j += dir) {
        if (!visualHas(words, j)) continue;
        var jBox = visualCharBox(words, j);
        if (!jBox || !jBox.height) continue;
        if (dir > 0 ? jBox.top >= here.top + 4 : jBox.top <= here.top - 4) { target = j; break; }
      }
    }
    if (target === null) { visual.goal = goalX; return c; }
    var tBox = visualCharBox(words, target);
    if (!tBox || goalX === null) { visual.goal = goalX; return target; }
    var best = target, bestGap = Math.abs(tBox.left + tBox.width / 2 - goalX);
    for (var s = -1; s <= 1; s += 2) {
      for (var k = target + s; k >= 0 && k < words.text.length; k += s) {
        if (!visualHas(words, k)) { if (words.text[k] === "\\n") break; continue; }
        var kBox = visualCharBox(words, k);
        if (!kBox || Math.abs(kBox.top - tBox.top) >= 4) break;
        var gap = Math.abs(kBox.left + kBox.width / 2 - goalX);
        if (gap < bestGap) { bestGap = gap; best = k; }
      }
    }
    visual.goal = goalX;
    return best;
  }
  function visualSolid(words, from, step) {
    for (var at = from; at >= 0 && at < words.text.length; at += step) {
      if (visualHas(words, at) && /\\S/.test(words.text[at])) return at;
    }
    return visualChar(words, from, step);
  }
  function visualMoveTo(words, c, how) {
    var first = visualSolid(words, 0, 1), last = visualSolid(words, words.text.length - 1, -1), to = null, i;
    if (how !== "up" && how !== "down") visual.goal = null;
    if (how === "left") to = visualChar(words, c - 1, -1);
    else if (how === "right") to = visualChar(words, visualAfter(words, c), 1);
    else if (how === "first") to = first;
    else if (how === "last") to = last;
    else if (how === "up" || how === "down") {
      to = visualLineStep(words, c, how === "down" ? 1 : -1);
    } else if (how === "page-up" || how === "page-down") {
      var from = visualCharBox(words, c), at = c, dir = how === "page-down" ? 1 : -1;
      for (i = 0; i < 400; i++) {
        var next = visualLineStep(words, at, dir);
        if (next === null || next === at) break;
        at = next;
        var box = visualCharBox(words, at);
        if (from && box && Math.abs(box.top - from.top) >= visual.page) break;
      }
      visual.goal = null;
      to = at;
    } else if (how === "line-start") {
      var start = visualLineMove(words, c, "backward", "lineboundary");
      to = start === null ? null : visualChar(words, start, 1);
    } else if (how === "line-end") {
      var end = visualLineMove(words, visualAfter(words, c), "forward", "lineboundary");
      to = end === null ? null : visualChar(words, end - 1, -1);
    } else if (how === "word" || how === "back" || how === "end") {
      var segments = visualSegments(words);
      for (i = 0; i < segments.length; i++) {
        if (how === "word" && segments[i][0] > c) { to = segments[i][0]; break; }
        if (how === "end" && segments[i][1] - 1 > c) { to = segments[i][1] - 1; break; }
        if (how === "back" && segments[i][0] < c) to = segments[i][0];
      }
      if (to === null) to = how === "back" ? first : last;
      else to = visualChar(words, to, how === "end" ? -1 : 1);
    } else if (how === "part" || how === "part-back") {
      var parts = visualPartStarts(words);
      for (i = 0; i < parts.length; i++) {
        if (how === "part" && parts[i] > c) { to = parts[i]; break; }
        if (how === "part-back" && parts[i] < c) to = parts[i];
      }
      if (to === null) to = how === "part" ? last : first;
    }
    return to === null ? c : to;
  }
  function cursorReachableOptions(name, kind) {
    var options = [], all = document.getElementsByName(name);
    for (var i = 0; i < all.length; i++) if (kindOf(all[i]) === kind && reachable(all[i])) options.push(all[i]);
    return options;
  }
  function cursorOptionAt(words, c) {
    var pt = visualPoint(words, c), el = pt && pt.node.parentElement;
    if (!el) return null;
    var label = el.closest("label");
    var ctrl = label && label.control ? label.control : null;
    if (!ctrl) {
      var mark = el.closest("[data-inf-tradeoff-pick]");
      if (mark) ctrl = tradeoffChoice(mark);
    }
    if (!ctrl) {
      var part = el.closest("[data-inf-plan-part]");
      if (part) ctrl = part.querySelector('input[type="checkbox"], input[type="radio"]');
    }
    if (!ctrl || !ctrl.name || !reachable(ctrl)) return null;
    var kind = kindOf(ctrl);
    if (kind !== "radio" && kind !== "checkbox") return null;
    return { control: ctrl, kind: kind, name: ctrl.name, options: cursorReachableOptions(ctrl.name, kind) };
  }
  function cursorQuestionAt(words, c) {
    var opt = cursorOptionAt(words, c);
    var list = askable();
    if (opt) {
      for (var i = 0; i < list.length; i++) if (list[i].name === opt.name) return { index: i, group: list[i], opt: opt };
    }
    var pt = visualPoint(words, c), el = pt && pt.node.parentElement;
    if (!el) return null;
    var label = el.closest("label");
    if (label && label.control && label.control.name) {
      for (var j = 0; j < list.length; j++) if (list[j].name === label.control.name) return { index: j, group: list[j], opt: null };
    }
    var holder = el.closest('fieldset, [role="group"], [role="radiogroup"]');
    if (holder) {
      for (var k = 0; k < list.length; k++) {
        if (list[k].controls.some(function (ctrl) { return holderOf(ctrl) === holder; })) return { index: k, group: list[k], opt: null };
      }
    }
    return null;
  }
  function cursorFieldAt(words, c) {
    var opt = cursorOptionAt(words, c);
    if (opt && isWriteIn(opt.control) && opt.control.checked) {
      var wf = form.fields.get(opt.control);
      if (wf && !wf.hidden && !wf.disabled) return wf;
    }
    var pt = visualPoint(words, c), el = pt && pt.node.parentElement;
    if (!el) return null;
    var label = el.closest("label");
    var ctrl = label && label.control ? label.control : el.closest("input, textarea, select");
    if (!ctrl || ctrl.disabled || boxless(ctrl)) return null;
    var kind = kindOf(ctrl);
    if (kind === "text" || kind === "select") return ctrl;
    return null;
  }
  function cursorActionAt(words, c) {
    var pt = visualPoint(words, c), el = pt && pt.node.parentElement;
    if (!el) return null;
    return el.closest("a[href], button, [data-inf-action], [data-inf-draft], [data-inf-log], [data-inf-task], [data-inf-entry], summary");
  }
  // The words a tradeoff chart draws for a charted option, where the cursor lands in its place.
  function chartMarkOf(control) {
    if (!control.hasAttribute("data-inf-tradeoff-charted")) return null;
    var scope = control.closest("fieldset") || document;
    var marks = scope.querySelectorAll("[data-inf-tradeoff-pick]");
    for (var i = 0; i < marks.length; i++) if (tradeoffChoice(marks[i]) === control) return marks[i].querySelector("[data-inf-tradeoff-words]") || marks[i];
    return null;
  }
  function cursorControlStart(words, control) {
    var target = chartMarkOf(control) || (control.labels && control.labels[0]) || holderOf(control) || control;
    var range = document.createRange();
    range.selectNodeContents(target);
    var idx = visualChar(words, visualIndex(words, range.startContainer, range.startOffset), 1);
    if (idx !== null) {
      while (idx < words.text.length && visualHas(words, idx) && !/\\S/.test(words.text[idx])) idx++;
      if (visualHas(words, idx)) return idx;
    }
    return visualChar(words, 0, 1);
  }
  // Draw the solid --accent cursor block at character c; focus stays on the card or its body.
  function cursorDraw(words, c, extra) {
    if (visual.caret) { visual.caret.remove(); visual.caret = null; }
    var selection = window.getSelection();
    if (selection && selection.rangeCount && !selection.isCollapsed) selection.removeAllRanges();
    var pt = visualPoint(words, c), box = visualCharBox(words, c);
    if (!pt || !box) return false;
    visual.on = true; visual.mode = "cursor"; visual.a = null; visual.c = pt;
    if (!visual.cursor) {
      visual.cursor = document.createElement("div");
      visual.cursor.setAttribute("data-inf-cursor", "");
      visual.cursor.setAttribute("aria-hidden", "true");
      document.documentElement.appendChild(visual.cursor);
    }
    var parentEl = pt.node.parentElement;
    var style = visual.cursor.style;
    style.left = box.left + window.scrollX + "px";
    style.top = box.top + window.scrollY + "px";
    style.width = Math.max(box.width, 6) + "px";
    style.height = box.height + "px";
    style.lineHeight = box.height + "px";
    if (parentEl) {
      var cs = getComputedStyle(parentEl);
      style.fontFamily = cs.fontFamily;
      style.fontSize = cs.fontSize;
      style.fontWeight = cs.fontWeight;
    }
    var ch = words.text.slice(c, visualAfter(words, c));
    visual.cursor.textContent = /\\S/.test(ch) ? ch : " ";
    var opt = cursorOptionAt(words, c);
    var fld = !form.locked ? cursorFieldAt(words, c) : null;
    var msg = { type: "visual-moved", top: Math.max(0, box.top + window.scrollY), height: Math.max(0, box.height), mode: "cursor", options: opt ? Math.min(opt.options.length, 9) : 0, field: !!(fld && fld.tagName !== "SELECT") };
    if (extra && extra.focus) msg.focus = extra.focus;
    if (extra && extra.carry) msg.carry = true;
    post(msg);
    return true;
  }
  // The selection drawn from the two characters, each inside it, its moving end at c.
  function visualDraw(words, a, c, extra) {
    if (visual.cursor) { visual.cursor.remove(); visual.cursor = null; }
    var selection = window.getSelection();
    var base = visualPoint(words, c >= a ? a : visualAfter(words, a));
    var extent = visualPoint(words, c >= a ? visualAfter(words, c) : c);
    if (!selection || !base || !extent) return false;
    selection.setBaseAndExtent(base.node, base.offset, extent.node, extent.offset);
    visual.on = true; visual.mode = "visual";
    visual.a = visualPoint(words, a); visual.c = visualPoint(words, c);
    var box = visualCharBox(words, c);
    if (!visual.caret) {
      visual.caret = document.createElement("div");
      visual.caret.setAttribute("data-inf-visual-caret", "");
      visual.caret.setAttribute("aria-hidden", "true");
      document.documentElement.appendChild(visual.caret);
    }
    if (box) {
      var style = visual.caret.style;
      style.left = (c >= a ? box.right : box.left - 2) + window.scrollX + "px";
      style.top = box.top + window.scrollY + "px";
      style.height = box.height + "px";
      var msg = { type: "visual-moved", top: Math.max(0, box.top + window.scrollY), height: Math.max(0, box.height), mode: "visual", options: 0 };
      if (extra && extra.focus) msg.focus = extra.focus;
      post(msg);
    }
    selectedAnnotation();
    return true;
  }
  // Words an earlier mode left selected are not the pointer's: v starts on the find match or the words in view instead.
  function visualKeptStill(range) {
    var kept = visual.kept;
    return !!kept && kept.compareBoundaryPoints(Range.START_TO_START, range) === 0 && kept.compareBoundaryPoints(Range.END_TO_END, range) === 0;
  }
  function visualNodeBox(node) {
    var range = document.createRange();
    range.selectNodeContents(node);
    return range.getBoundingClientRect();
  }
  // Scan in document order, not by halving: side-by-side columns or SVG labels put later nodes higher,
  // so box edges are not sorted by node order.
  // visualWords already reads every element's box, so one more box per node keeps the same order of cost.
  function visualFirstInView(words, top) {
    for (var k = 0; k < words.nodes.length; k++) {
      if (visualNodeBox(words.nodes[k]).bottom <= top) continue;
      var start = words.starts[k], end = start + words.nodes[k].data.length;
      for (var i = start; i < end; i++) {
        if (!/\\S/.test(words.text[i])) continue;
        var box = visualCharBox(words, i);
        if (box && box.bottom > top) return i;
      }
    }
    return visualSolid(words, 0, 1);
  }
  function visualLastInView(words, bottom) {
    for (var k = words.nodes.length - 1; k >= 0; k--) {
      if (visualNodeBox(words.nodes[k]).top > bottom) continue;
      var start = words.starts[k], end = start + words.nodes[k].data.length;
      for (var i = end - 1; i >= start; i--) {
        if (!/\\S/.test(words.text[i])) continue;
        var box = visualCharBox(words, i);
        if (box && box.bottom <= bottom) return i;
      }
    }
    return visualSolid(words, 0, 1);
  }
  function visualStart(data) {
    var words = visualWords(), a = null, c = null;
    var wantMode = data.mode === "cursor" ? "cursor" : "visual";
    visual.vim = data.vim === true;
    visual.page = Number(data.page) > 0 ? Number(data.page) : 400;
    visual.goal = null;
    visual.typingFrom = null; visual.typingField = null;
    if (wantMode === "cursor" && data.atWordsEnd === true) {
      var keptEnd = visual.kept && visual.kept.endContainer.isConnected ? visual.kept : null;
      if (keptEnd) {
        c = visualChar(words, visualIndex(words, keptEnd.endContainer, keptEnd.endOffset) - 1, -1);
      }
      if (c === null) {
        var selEnd = window.getSelection();
        if (selEnd && selEnd.rangeCount && document.body && document.body.contains(selEnd.anchorNode)) {
          var sr = selEnd.getRangeAt(0);
          c = visualChar(words, visualIndex(words, sr.endContainer, sr.endOffset) - 1, -1);
        }
      }
      if (c === null) c = visualFirstInView(words, Number(data.top) || 0);
      visual.kept = null;
      visual.clicked = null;
      if (c === null) { post({ type: "visual-exit" }); return; }
      cursorDraw(words, c);
      return;
    }
    if (wantMode === "visual" && visual.mode === "cursor") {
      var curAt = visualIndexOf(words, visual.c);
      if (curAt !== null && visualHas(words, curAt)) {
        a = curAt;
        c = data.initialMove ? visualMoveTo(words, curAt, data.initialMove) : curAt;
        if (document.activeElement === document.body || !document.activeElement) { document.body.tabIndex = -1; document.body.focus({ preventScroll: true }); }
        visualDraw(words, a, c, { focus: "frame" });
        return;
      }
    }
    var selection = window.getSelection();
    var lit = annotation.mode && annotation.current && !annotation.current.span ? document.querySelector('[data-inf-target="' + annotation.current.start + '"]') : null;
    if (lit) {
      var part = document.createRange(); part.selectNodeContents(lit);
      a = c = visualChar(words, visualIndex(words, part.startContainer, part.startOffset), 1);
      // Point at hands over to the words: it ends as its own Escape ends it.
      annotation.mode = false; annotation.current = null; paintAnnotations();
      post({ type: "point-exit" });
    } else if (wantMode === "visual" && selection && selection.rangeCount && !selection.isCollapsed && document.body && document.body.contains(selection.anchorNode) && !visualKeptStill(selection.getRangeAt(0))) {
      var range = selection.getRangeAt(0);
      var low = visualChar(words, visualIndex(words, range.startContainer, range.startOffset), 1);
      var high = visualChar(words, visualIndex(words, range.endContainer, range.endOffset) - 1, -1);
      var backward = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset;
      a = backward ? high : low; c = backward ? low : high;
    } else if (wantMode === "visual" && finding.current && finding.current.startContainer.isConnected) {
      a = visualChar(words, visualIndex(words, finding.current.startContainer, finding.current.startOffset), 1);
      c = visualChar(words, visualIndex(words, finding.current.endContainer, finding.current.endOffset) - 1, -1);
    } else if (visual.clicked && visual.clicked.node.isConnected) {
      var cl = visualIndexOf(words, visual.clicked);
      a = c = cl !== null ? visualChar(words, cl, 1) : null;
    } else if (selection && selection.rangeCount && selection.isCollapsed && document.body && document.body.contains(selection.anchorNode) && !visualKeptStill(selection.getRangeAt(0))) {
      var cr = selection.getRangeAt(0);
      a = c = visualChar(words, visualIndex(words, cr.startContainer, cr.startOffset), 1);
    }
    if (a === null || c === null) {
      a = c = visualFirstInView(words, Number(data.top) || 0);
    }
    if (a === null || c === null) { post({ type: "visual-exit" }); return; }
    visual.clicked = null;
    if (wantMode === "cursor") {
      if (data.initialMove) c = visualMoveTo(words, c, data.initialMove);
      cursorDraw(words, c);
      return;
    }
    if (document.activeElement === document.body || !document.activeElement) { document.body.tabIndex = -1; document.body.focus({ preventScroll: true }); }
    visualDraw(words, a, c);
  }
  function visualLeaveToCursor(atIndex) {
    var words = visualWords();
    var c = atIndex !== undefined && atIndex !== null ? atIndex : visualIndexOf(words, visual.c);
    if (visual.caret) { visual.caret.remove(); visual.caret = null; }
    window.getSelection()?.removeAllRanges();
    if (annotation.current && annotation.current.span) { annotation.current = null; paintAnnotations(); }
    visual.kept = null;
    visual.goal = null;
    if (c === null || !visualHas(words, c)) { visualEnd(false, true); return; }
    cursorDraw(words, c, { focus: "card" });
  }
  // keep: the selection stays drawn, as when / opens find or the note popover opens.
  function visualEnd(keep, tell) {
    if (!visual.on) return;
    visual.on = false; visual.mode = "off"; visual.a = null; visual.c = null; visual.goal = null;
    if (visual.caret) { visual.caret.remove(); visual.caret = null; }
    if (visual.cursor) { visual.cursor.remove(); visual.cursor = null; }
    var selection = window.getSelection();
    visual.kept = keep && selection && selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    if (!keep) {
      window.getSelection()?.removeAllRanges();
      if (annotation.current && annotation.current.span) { annotation.current = null; paintAnnotations(); }
    }
    if (tell) post({ type: "visual-exit" });
  }
  // n and N: in visual mode, moving end jumps to match's end; in cursor mode, cursor jumps to match's start.
  function visualToMatch(range) {
    var words = visualWords();
    if (visual.mode === "cursor") {
      var start = visualChar(words, visualIndex(words, range.startContainer, range.startOffset), 1);
      if (start !== null) { visual.goal = null; cursorDraw(words, start); }
      return;
    }
    var a = visualIndexOf(words, visual.a);
    var c = visualChar(words, visualIndex(words, range.endContainer, range.endOffset) - 1, -1);
    if (a === null || c === null) return;
    visualDraw(words, a, c);
  }
  // V: Point at lights the part holding the cursor or moving end, and the mode ends there.
  function visualToPart() {
    var point = visual.c, el = point && point.node.isConnected ? annotationPart(point.node, true) : null;
    visualEnd(false, true);
    if (!el) return;
    annotation.index = annotationParts().indexOf(el);
    annotation.current = { start: Number(el.getAttribute("data-inf-target")) };
    paintAnnotations();
    el.scrollIntoView({ block: "nearest" });
  }
  function visualAct(how) {
    var words = visualWords();
    if (visual.mode === "cursor") {
      var cur = visualIndexOf(words, visual.c);
      if (cur === null || !visualHas(words, cur)) { visualEnd(false, true); return; }
      cursorDraw(words, visualMoveTo(words, cur, how));
      return;
    }
    var a = visualIndexOf(words, visual.a), c = visualIndexOf(words, visual.c);
    if (a === null || c === null || !visualHas(words, a) || !visualHas(words, c)) { visualEnd(false, true); return; }
    if (how === "swap") { visual.goal = null; visualDraw(words, c, a); }
    else visualDraw(words, a, visualMoveTo(words, c, how));
  }
  function cursorEnterTyping(words, field, fromIndex) {
    visual.typingFrom = visualPoint(words, fromIndex);
    visual.typingField = field;
    field.focus({ preventScroll: true });
    var rect = field.getBoundingClientRect();
    post({ type: "visual-moved", top: Math.max(0, rect.top + window.scrollY), height: Math.max(0, rect.height), focus: "frame" });
    visualEnd(false, true);
  }
  function cursorStepQuestion(step, fromButtons, top, focusCard) {
    var list = askable();
    if (!list.length) return;
    var words = visualWords();
    var to = -1;
    if (fromButtons) {
      to = step > 0 ? 0 : list.length - 1;
    } else {
      var cur = visual.mode === "cursor" ? visualIndexOf(words, visual.c) : null;
      var qHere = cur !== null ? cursorQuestionAt(words, cur) : null;
      if (qHere) {
        to = qHere.index + step;
      } else {
        var from = cur !== null ? cur : visualFirstInView(words, Number(top) || 0);
        if (step > 0) {
          to = list.length;
          for (var i = 0; i < list.length; i++) {
            var s = cursorControlStart(words, landing(list[i]));
            if (s !== null && from !== null && s > from) { to = i; break; }
          }
          if (to === list.length && cur === null) to = 0;
        } else {
          to = 0;
          for (var j = list.length - 1; j >= 0; j--) {
            var p = cursorControlStart(words, landing(list[j]));
            if (p !== null && from !== null && p < from) { to = j; break; }
          }
        }
      }
    }
    if (to >= list.length) {
      post({ type: "visual-moved", top: 0, height: 0, focus: "buttons" });
      visualEnd(false, true);
      return;
    }
    if (to < 0) to = 0;
    var group = list[to];
    useQuestion(group.name);
    var control = landing(group);
    for (var ancestor = control.parentElement; ancestor; ancestor = ancestor.parentElement) if (ancestor.tagName === "DETAILS") ancestor.open = true;
    resize();
    words = visualWords();
    var landAt = cursorControlStart(words, control);
    if (landAt === null) return;
    visual.goal = null;
    cursorDraw(words, landAt, fromButtons || focusCard ? { focus: "card" } : undefined);
  }
  function cursorScroll(data) {
    if (visual.mode !== "cursor") return;
    var words = visualWords(), c = visualIndexOf(words, visual.c);
    if (c === null) return;
    var box = visualCharBox(words, c);
    var top = Number(data.top) || 0, page = Number(data.page) > 0 ? Number(data.page) : visual.page;
    if (box && box.top >= top - 1 && box.bottom <= top + page + 1) return;
    var next = null;
    if (!box || box.top < top - 1) {
      next = visualFirstInView(words, top);
    } else {
      next = visualLastInView(words, top + page + 1);
      if (next !== null) {
        var lineTop = visualCharBox(words, next).top;
        while (next > 0 && visualHas(words, next - 1)) {
          var pb = visualCharBox(words, next - 1);
          if (!pb || Math.abs(pb.top - lineTop) >= 4) break;
          next--;
        }
      }
    }
    if (next !== null) { visual.goal = null; cursorDraw(words, next, { carry: true }); }
  }
  // A cursor key sent by the window while focus stays on the card or its body.
  function cursorKey(data) {
    if (visual.mode !== "cursor") return;
    // The captain's own key, which the presses made for it below do not say.
    form.acted = true;
    if (Number(data.page) > 0) visual.page = Number(data.page);
    var words = visualWords(), c = visualIndexOf(words, visual.c);
    if (c === null || !visualHas(words, c)) { visualEnd(false, true); return; }
    var key = data.key, shift = data.shift === true, repeat = data.repeat === true;
    if (key === "Escape") { if (!repeat) visualEnd(false, true); return; }
    if (shift && (key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown")) {
      var next = visualMoveTo(words, c, VISUAL_ANY[key]);
      if (document.activeElement === document.body || !document.activeElement) { document.body.tabIndex = -1; document.body.focus({ preventScroll: true }); }
      visualDraw(words, c, next, { focus: "frame" });
      return;
    }
    if (key.length === 1 && key >= "1" && key <= "9" && !form.locked) {
      var qInfo = cursorQuestionAt(words, c);
      if (qInfo) {
        var kind = qInfo.opt ? qInfo.opt.kind : (qInfo.group.controls[0] ? kindOf(qInfo.group.controls[0]) : "");
        if (kind === "radio" || kind === "checkbox") {
          var opts = cursorReachableOptions(qInfo.group.name, kind);
          var chosen = opts[Number(key) - 1];
          if (chosen) {
            if (!repeat) {
              if (kind === "checkbox" || !chosen.checked) chosen.click();
            }
            var dest = cursorControlStart(words, chosen);
            if (isWriteIn(chosen) && chosen.checked) {
              var wf = form.fields.get(chosen);
              if (wf) { cursorEnterTyping(words, wf, dest !== null ? dest : c); return; }
            }
            if (dest !== null) cursorDraw(words, dest);
            return;
          }
        }
      }
    }
    var opt = cursorOptionAt(words, c);
    if (key === " " && opt && !form.locked) {
      if (!repeat) {
        if (opt.kind === "checkbox" || !opt.control.checked) opt.control.click();
        if (isWriteIn(opt.control) && opt.control.checked) {
          var swf = form.fields.get(opt.control);
          if (swf) { cursorEnterTyping(words, swf, c); return; }
        }
      }
      cursorDraw(words, c);
      return;
    }
    if (key === "Enter") {
      if (repeat) return;
      if (opt && !form.locked) {
        if (opt.kind === "checkbox") { cursorStepQuestion(1, false, data.top); return; }
        if (!opt.control.checked) opt.control.click();
        if (isWriteIn(opt.control)) {
          var ewf = form.fields.get(opt.control);
          if (ewf) { cursorEnterTyping(words, ewf, c); return; }
        }
        cursorStepQuestion(1, false, data.top);
        return;
      }
      var field = cursorFieldAt(words, c);
      if (field && !form.locked) {
        if (field.tagName === "SELECT") {
          cursorEnterTyping(words, field, c);
          try { if (typeof field.showPicker === "function") field.showPicker(); } catch (e) {}
        } else {
          cursorEnterTyping(words, field, c);
        }
        return;
      }
      var action = cursorActionAt(words, c);
      if (action) {
        if (action.matches("a[href], [data-inf-task], [data-inf-entry], [data-inf-log]")) {
          var ar = action.getBoundingClientRect();
          post({ type: "visual-moved", top: Math.max(0, ar.top + window.scrollY), height: Math.max(0, ar.height), focus: "frame" });
          action.click();
          cursorDraw(words, c, { focus: "card" });
        } else {
          action.click();
        }
        return;
      }
      return;
    }
    if (key === "i" && !form.locked) {
      var iField = cursorFieldAt(words, c);
      if (iField && iField.tagName !== "SELECT") {
        if (!repeat) cursorEnterTyping(words, iField, c);
        return;
      }
    }
    var how = VISUAL_ANY[key] || (visual.vim && Object.prototype.hasOwnProperty.call(VISUAL_VIM, key) ? VISUAL_VIM[key] : null);
    if (!how && key === "h") how = "left";
    else if (!how && key === "j") how = "down";
    else if (!how && key === "k") how = "up";
    else if (!how && key === "l") how = "right";
    else if (!how && key === "G") how = "last";
    if (how && how !== "swap") visualAct(how);
  }
  // A movement command's key from the host, while the mode is on (pressMove).
  function visualMove(key) {
    if (key === "Escape") {
      if (visual.mode === "visual") visualLeaveToCursor();
      else visualEnd(false, true);
    } else if (VISUAL_ANY[key]) visualAct(VISUAL_ANY[key]);
  }
  window.addEventListener("keydown", function (event) {
    if (!event.isTrusted || event.isComposing) return;
    // Returning from typing in a field entered from the cursor: Esc puts the cursor back; Enter in a one-line field goes on.
    if (visual.typingField && event.target === visual.typingField) {
      var tk = event.key;
      if (tk === "Escape" && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!event.repeat) {
          var fromPt = visual.typingFrom, fld = visual.typingField;
          visual.typingFrom = null; visual.typingField = null;
          fld.blur();
          var tWords = visualWords(), backAt = visualIndexOf(tWords, fromPt);
          cursorDraw(tWords, backAt !== null ? backAt : visualChar(tWords, 0, 1), { focus: "card" });
        }
        return;
      }
      if (tk === "Enter" && !event.shiftKey && !event.metaKey && !event.ctrlKey && !event.altKey && visual.typingField.tagName !== "TEXTAREA") {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!event.repeat) {
          var efld = visual.typingField;
          visual.typingFrom = null; visual.typingField = null;
          efld.blur();
          cursorStepQuestion(1, false, 0, true);
        }
        return;
      }
      return;
    }
    if (visual.mode !== "visual" || event.composedPath().some(typingControl)) return;
    var key = event.key, bare = !event.metaKey && !event.ctrlKey && !event.altKey, how = null;
    if (key === "Escape" || (event.ctrlKey && !event.metaKey && !event.altKey && (key === "[" || event.code === "BracketLeft"))) how = "leave";
    else if (bare && VISUAL_ANY[key]) how = VISUAL_ANY[key];
    else if (bare && key === "y") how = "copy";
    else if (bare && visual.vim && Object.prototype.hasOwnProperty.call(VISUAL_VIM, key)) how = VISUAL_VIM[key];
    else if (bare && !event.shiftKey && (key === "Enter" || key === "Tab") && annotation.enabled) how = "annotate";
    if (!how) return;
    // The bridge's own press and interaction listeners come after this one: say both before the key stops here.
    framePressed(event); post({ type: "interaction" });
    event.preventDefault(); event.stopImmediatePropagation();
    if (how === "leave") { if (!event.repeat) visualLeaveToCursor(); }
    else if (how === "copy") {
      if (!event.repeat) {
        var cWords = visualWords(), ca = visualIndexOf(cWords, visual.a), cc = visualIndexOf(cWords, visual.c);
        document.execCommand("copy");
        visualLeaveToCursor(ca !== null && cc !== null ? Math.min(ca, cc) : cc);
      }
    }
    else if (how === "annotate") { if (!event.repeat && selectedAnnotation(true, true)) visualEnd(true, true); }
    else visualAct(how);
  }, true);
  // Leaving the body ends visual mode with the words still selected: find, the popover, command search.
  window.addEventListener("blur", function () {
    visual.typingFrom = null; visual.typingField = null;
    if (visual.mode === "visual") visualEnd(true, true);
  });
  document.addEventListener("pointerdown", function (event) {
    if (!event.isTrusted) return;
    visual.typingFrom = null; visual.typingField = null;
    if (visual.mode === "visual") { visualEnd(true, true); visual.kept = null; }
    else if (visual.mode === "cursor") { visualEnd(false, true); }
  }, true);
  document.addEventListener("pointerup", function (event) {
    if (!event.isTrusted) return;
    setTimeout(function () {
      var sel = window.getSelection();
      if (sel && sel.rangeCount && sel.isCollapsed && document.body && document.body.contains(sel.anchorNode)) {
        visual.clicked = { node: sel.anchorNode, offset: sel.anchorOffset };
      }
    });
  }, true);
  var visualStyle = document.createElement("style");
  visualStyle.textContent = "[data-inf-visual-caret]{position:absolute;width:2px;border-radius:1px;background:var(--accent);pointer-events:none;z-index:2147483647}[data-inf-cursor]{position:absolute;background:var(--accent);color:var(--bg-0);border-radius:2px;pointer-events:none;white-space:pre;text-align:center;overflow:hidden;z-index:2147483647}";
  document.head.appendChild(visualStyle);
`;
  const CLASSIC_WEBRTC_GUARD = "delete this.RTCPeerConnection;delete this.webkitRTCPeerConnection;";
  function transferReadValue(previous, next) {
    const reuse = [];
    const compact = (before, after, key) => {
      if (!Array.isArray(before)) return after;
      const positions = /* @__PURE__ */ new Map();
      before.forEach((item, index) => {
        if (item !== null && typeof item === "object") positions.set(item, index);
      });
      const added = [];
      const indices = after.map((item) => {
        const index = item !== null && typeof item === "object" ? positions.get(item) : void 0;
        if (index !== void 0) return index;
        return -added.push(item);
      });
      if (added.length === after.length) return after;
      reuse.push({ key, indices });
      return added;
    };
    let value = next;
    if (Array.isArray(next)) {
      value = compact(previous, next, null);
    } else if (next && typeof next === "object" && previous && typeof previous === "object") {
      const fields = { ...next };
      for (const [key, field] of Object.entries(fields)) {
        if (Array.isArray(field)) {
          fields[key] = compact(previous[key], field, key);
        }
      }
      if (reuse.length) value = fields;
    }
    return reuse.length ? { value, reuse } : { value };
  }
  const READ_VALUE_DECODER = `function (previous, message) {
  var value = message.value;
  (message.reuse || []).forEach(function (array) {
    var before = array.key === null ? previous : previous[array.key];
    var added = array.key === null ? value : value[array.key];
    var items = array.indices.map(function (index) {
      return index >= 0 ? before[index] : added[-index - 1];
    });
    if (array.key === null) value = items;
    else Object.defineProperty(value, array.key, { value: items, enumerable: true, writable: true, configurable: true });
  });
  return value;
}`;
  const FRAME_BRIDGE_SCRIPT = `${CLASSIC_WEBRTC_GUARD}(function () {
  var VERSION = ${FRAME_BRIDGE_VERSION};
  var LABEL_MAX = ${CARD_QUESTION_LABEL_MAX};
  var ANSWERS_MAX = ${CARD_MAX_ANSWERS};
  var NAME_MAX = ${CARD_ANSWER_NAME_MAX};
  var OPENED = ${JSON.stringify(OPENED_TEXT_ANSWER)};
  var LAST_QUESTION = ${JSON.stringify(LAST_QUESTION_ANSWER)};
  var QUESTIONS_MAX_BYTES = ${CARD_QUESTIONS_MAX_BYTES};
  var WRITTEN_MAX = ${CARD_WRITTEN_MAX};
  var WRITTEN_COUNT_FROM = ${Math.ceil(COMPOSER_COUNT_FROM * CARD_WRITTEN_MAX)};
  ${FRAME_ANNOTATION_SCRIPT}
  ${FRAME_FIND_SCRIPT}
  ${FRAME_SECTION_SCRIPT}
  ${FRAME_VISUAL_SCRIPT}
  ${FRAME_PRIVATE_SCRIPT}
${FRAME_SCROLL_BAR_SCRIPT}
  var nextId = 1;
  var pending = {};
  var subscriptions = {};
  var receiveReadValue = ${READ_VALUE_DECODER};
  var themeListeners = [];
  var stateListeners = [];
  var storeListeners = [];
  var state = null;
  var birthState = null;
  var stateSeen = false;
  var sized = false;
  var initialized = false;
  var documentId = Date.now().toString(36) + Math.random().toString(36).slice(2);
  var capped = new WeakSet();
  var theme = document.documentElement.getAttribute("data-theme") || "dark";
  var form = { on: false, locked: false, fill: null, late: [], filling: false, applying: false, acted: false, settings: new Map(), staged: {}, appliers: {}, waiting: {}, unshown: {}, touched: {}, opened: {}, first: new WeakMap(), last: "", steps: undefined, fields: new WeakMap(), counts: new WeakMap(), current: null };
  var KEY_IN_TEXT = new RegExp(${JSON.stringify(`${TASK_KEY_IN_TEXT}|${KNOWLEDGE_ID_IN_TEXT}`)}, "g");
  var UNLINKED = "a, button, summary, input, select, option, textarea, script, style, svg, [role=button], [data-inf-action], [data-inf-draft], [contenteditable]";
  var ADDRESS_IN_TEXT = new RegExp(${JSON.stringify(URL_IN_TEXT)}, "gi");
  var ADDRESS_TRAILING = ${JSON.stringify(URL_TRAILING_PUNCTUATION)};
  var ADDRESS_CLOSERS = ${JSON.stringify(URL_CLOSERS)};
  var LOOPBACK_HOSTS = ${JSON.stringify(LOOPBACK_HOSTS)};
  var LOCALHOST_SUFFIX = ${JSON.stringify(LOCALHOST_SUFFIX)};
  var ADDRESS_MAX = ${FRAME_LINK_HREF_MAX};
  var keys = { known: null, rested: null, quiet: null, lit: null };
  var entries = { known: null };
  var addresses = { on: false, sites: [] };
  var caps = { pictures: false, escape: false, expand: false, sound: false, capture: false };
  var held = { element: null, start: null, end: null, direction: null };
  var listen = EventTarget.prototype.addEventListener;
  // A hook in another spelling of the app's code names - Firstmate 3000's
  // data-fm-action, fm-mono - reads as this build's own too, so a card
  // written before the Infinitary rename works here (src/shared/codeNames.ts). Every
  // element is read as it arrives and again as such an attribute changes; the
  // author's own attributes and classes stay as written.
  var OWN = ${JSON.stringify(OWN_SPELLING)};
  var OTHERS = ${JSON.stringify(SPELLINGS.filter((spelling) => spelling !== OWN_SPELLING))};
  function ownHook(name) {
    for (var i = 0; i < OTHERS.length; i++) {
      var prefix = "data-" + OTHERS[i] + "-";
      if (name.indexOf(prefix) === 0) return "data-" + OWN + "-" + name.slice(prefix.length);
    }
    return null;
  }
  function respell(element, changed) {
    if (!element || element.nodeType !== 1) return;
    var names = changed ? [changed] : Array.prototype.map.call(element.attributes, function (a) { return a.name; });
    names.forEach(function (name) {
      var own = ownHook(name);
      if (!own) return;
      // Written only when it differs: a write records a change even when the
      // value is the same, which would wake this observer again for ever.
      var value = element.getAttribute(name);
      if (value === null) {
        if (element.hasAttribute(own)) element.removeAttribute(own);
      } else if ((changed || !element.hasAttribute(own)) && element.getAttribute(own) !== value) {
        element.setAttribute(own, value);
      }
    });
    if (element.classList && (!changed || changed === "class")) {
      Array.prototype.slice.call(element.classList).forEach(function (token) {
        for (var i = 0; i < OTHERS.length; i++) {
          var mine = OWN + "-" + token.slice(OTHERS[i].length + 1);
          if (token.indexOf(OTHERS[i] + "-") === 0 && !element.classList.contains(mine)) element.classList.add(mine);
        }
      });
    }
  }
  function respellTree(node) {
    if (node.nodeType !== 1) return;
    respell(node);
    if (node.firstElementChild) Array.prototype.forEach.call(node.querySelectorAll("*"), function (child) { respell(child); });
  }
  respellTree(document.documentElement);
  new MutationObserver(function (records) {
    records.forEach(function (record) {
      if (record.type === "attributes") {
        if (record.attributeName === "class" || ownHook(record.attributeName)) respell(record.target, record.attributeName);
      } else {
        Array.prototype.forEach.call(record.addedNodes, respellTree);
      }
    });
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true });
${FRAME_HOLD_SCRIPT}
  function capFigures() {
    if (!sized) return;
    var figures = document.querySelectorAll('svg[width="100%"]');
    for (var i = 0; i < figures.length; i++) {
      var figure = figures[i];
      if (figure.parentElement && figure.parentElement.closest("svg")) continue;
      if (figure.style.maxWidth && !capped.has(figure)) continue;
      var box = figure.viewBox && figure.viewBox.baseVal;
      if (!box || !(box.width > 0)) continue;
      var cap = box.width + "px";
      if (figure.style.maxWidth !== cap) figure.style.maxWidth = cap;
      capped.add(figure);
    }
  }
  // Resolves at a frame on which no font face is still loading: a face
  // still loading is awaited, and the next frame looks again.
  function fontsIn() {
    return new Promise(function (resolve) {
      requestAnimationFrame(function look() {
        var loading = [];
        document.fonts.forEach(function (face) {
          if (face.status === "loading") loading.push(face.loaded.then(null, function () {}));
        });
        if (!loading.length) { resolve(); return; }
        Promise.all(loading).then(function () { requestAnimationFrame(look); });
      });
    });
  }
  function post(message) {
    message.fm = VERSION;
    message.document = documentId;
    parent.postMessage(message, "*");
  }
  var pendingMarkup;
  function refreshMarkup(html) {
    // The initial refresh can arrive before the original parser finishes.
    // Let it finish before morphing, including when no body exists yet.
    if (document.readyState === "loading") {
      pendingMarkup = html;
      return;
    }
    pendingMarkup = undefined;
    if (!document.body) return;
    var next = document.createElement("template");
    next.innerHTML = html;
    morphChildren(document.body, next.content);
  }
${FRAME_EXPAND_SCRIPT}${FRAME_SOUND_SCRIPT}
  document.addEventListener("DOMContentLoaded", function () {
    if (pendingMarkup === undefined) return;
    var html = pendingMarkup;
    pendingMarkup = undefined;
    refreshMarkup(html);
  }, { once: true });
  function blank(node) {
    return node.nodeType === 3 && node.nodeValue.trim() === "";
  }
  function morphChildren(into, from) {
    var at = into.firstChild;
    var source = from.firstChild;
    while (source) {
      var following = source.nextSibling;
      if (!at) {
        into.appendChild(source);
      } else if (at.nodeType === source.nodeType && at.nodeName === source.nodeName) {
        if (at.nodeType === 1) {
          morphAttributes(at, source);
          morphChildren(at, source);
        } else if (at.nodeValue !== source.nodeValue) {
          at.nodeValue = source.nodeValue;
        }
        at = at.nextSibling;
      } else if (blank(at)) {
        // Whitespace the document was written with goes, and the same
        // source meets the next node: the markup around it is not new.
        var gone = at;
        at = at.nextSibling;
        into.removeChild(gone);
        continue;
      } else if (blank(source)) {
        into.insertBefore(source, at);
      } else {
        var replaced = at;
        at = at.nextSibling;
        into.replaceChild(source, replaced);
      }
      source = following;
    }
    while (at) {
      var rest = at.nextSibling;
      into.removeChild(at);
      at = rest;
    }
  }
  function morphAttributes(element, source) {
    var i;
    for (i = element.attributes.length - 1; i >= 0; i--) {
      var name = element.attributes[i].name;
      // A reader owns a keyed disclosure's open state through live refreshes.
      // A new identity (for example a changed version or evidence) resets it.
      if (name === "open" && element.tagName === "DETAILS" &&
          element.hasAttribute("data-inf-disclosure") &&
          element.getAttribute("data-inf-disclosure") === source.getAttribute("data-inf-disclosure")) continue;
      if (!source.hasAttribute(name)) element.removeAttribute(name);
    }
    for (i = 0; i < source.attributes.length; i++) {
      var attribute = source.attributes[i];
      if (element.getAttribute(attribute.name) !== attribute.value) element.setAttribute(attribute.name, attribute.value);
    }
  }
  // Android's WebView (Chromium 133) keeps a copy of each accessibility node
  // it has handed out, and an element that held nothing and is given its first
  // content does not clear its parent's copy: TalkBack keeps reading the parent
  // as empty while the content is on screen. Any change to aria-hidden makes
  // Chromium drop the element's whole accessibility subtree and build it again
  // from the document; "false" hides nothing, and the attribute is back as it
  // was before anything draws.
  function rebuildAccessibility(element) {
    var was = element.getAttribute("aria-hidden");
    element.setAttribute("aria-hidden", "false");
    if (was === null) element.removeAttribute("aria-hidden");
    else element.setAttribute("aria-hidden", was);
  }
  function bridgeError(code, message) {
    var error = new Error(message);
    error.name = "FrameBridgeError";
    error.code = code;
    return error;
  }
  function request(verb, payload) {
    return new Promise(function (resolve, reject) {
      var id = nextId++;
      pending[id] = { resolve: resolve, reject: reject };
      var message = { type: "request", id: id, verb: verb };
      for (var key in payload) message[key] = payload[key];
      post(message);
    });
  }
${FRAME_CAPTURE_SCRIPT}  // A window this page is or made, however deep. A sender gone since has no source, and counts as another's.
  function ownWindow(source) {
    for (var at = source; at; at = at.parent) {
      if (at === window) return true;
      if (at === at.parent) return false;
    }
    return false;
  }
  window.addEventListener("message", function (event) {
    // Another card or a panel wrote to this document: nothing in it may hear that, so this listens in the capture phase, ahead of the document's own (docs/live-prototype-security.md, "Camera and microphone").
    if (event.isTrusted && event.source !== parent && !ownWindow(event.source)) event.stopImmediatePropagation();
    if (event.source !== parent) return;
    var data = event.data;
    if (!data || data.fm !== VERSION || typeof data.type !== "string") return;
    if (data.type === "initialize") {
      if (data.document !== documentId) return;
      var born = document.readyState === "loading"
        ? new Promise(function (resolve) { document.addEventListener("DOMContentLoaded", resolve, { once: true }); })
        : Promise.resolve();
      // A host whose pictures can arrive long after the body (a phone's
      // come over its connection) has the drawing wait only for the fonts
      // its layout asked for: WebKit resolves document.fonts.ready only
      // after the page's load event, which waits for every picture
      // (INF-1562).
      var latePictures = data.latePictures === true;
      var rebuild = data.rebuildAccessibility === true;
      born.then(function () {
        capFigures();
        if (document.body) document.body.getBoundingClientRect();
        return latePictures ? fontsIn() : document.fonts.ready;
      }).then(function () {
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          initialized = true;
          if (rebuild) {
            rebuildsFills = true;
            rebuildAccessibility(document.documentElement);
            // The flip changes nothing drawn, so it is neither a live change nor a reason to measure again.
            sizeWatch.takeRecords();
          }
          resize();
        }); });
      });
    } else if (data.type === "response") {
      if (data.document !== documentId) return;
      var waiter = pending[data.id];
      if (!waiter) return;
      delete pending[data.id];
      if (data.ok) waiter.resolve(data.result);
      else waiter.reject(bridgeError(data.error.code, data.error.message));
    } else if (data.type === "data") {
      var subscription = subscriptions[data.sub];
      if (!subscription) return;
      if (data.error) {
        if (subscription.onError) subscription.onError(bridgeError(data.error.code, data.error.message));
      } else {
        subscription.value = receiveReadValue(subscription.value, data);
        subscription.onValue(subscription.value);
      }
    } else if (data.type === "capture") {
      if (data.document !== documentId) return;
      if (data.permissions) setPermissions(data.permissions);
      if (data.devicesChanged === true) devicesChanged();
    } else if (data.type === "ping") {
      post({ type: "pong", seq: data.seq });
    } else if (data.type === "state") {
      if (!stateSeen) {
        stateSeen = true;
        birthState = data.state;
      }
      state = data.state;
      stateListeners.slice().forEach(function (listener) { listener(state); });
    } else if (data.type === "store") {
      storeListeners.slice().forEach(function (listener) { listener(data.key); });
    } else if (data.type === "form") {
      form.fill = Array.isArray(data.fill) ? data.fill : null;
      form.locked = data.readOnly === true;
      if (hold) hold.form = true;
      else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startForm);
      else startForm();
    } else if (data.type === "fill") {
      // Another window's change to the draft: applied to the body on screen,
      // and to one whose form has not started, such as a held page, as it starts.
      if (form.locked || !Array.isArray(data.answers)) return;
      if (form.on) fillForm(data.answers, true);
      else form.late = form.late.concat(data.answers);
    } else if (data.type === "tasks") {
      var known = {};
      var any = false;
      (Array.isArray(data.keys) ? data.keys : []).forEach(function (key) {
        if (typeof key === "string") { known[key] = true; any = true; }
      });
      keys.known = any ? known : null;
      rewriteLinks();
    } else if (data.type === "sites") {
      addresses.sites = (Array.isArray(data.sites) ? data.sites : []).filter(function (site) { return typeof site === "string"; });
      if (document.readyState === "loading") return;
      if (unlinkClosed()) {
        sizeWatch.takeRecords();
        keyWatch.takeRecords();
      }
      rewriteLinks();
    } else if (data.type === "lit") {
      keys.lit = typeof data.key === "string" ? data.key : null;
      markLit();
    } else if (data.type === "entries") {
      var named = {};
      var some = false;
      (Array.isArray(data.entries) ? data.entries : []).forEach(function (entry) {
        if (entry && typeof entry.id === "string" && typeof entry.label === "string") {
          named[entry.id] = { label: entry.label, tone: entry.tone === "ok" || entry.tone === "warn" ? entry.tone : "none" };
          some = true;
        }
      });
      entries.known = some ? named : null;
      if (document.readyState !== "loading") refreshEntries();
      rewriteLinks();
    } else if (data.type === "keys") {
      caps.pictures = data.pictures === true;
      caps.escape = data.escape === true;
      caps.expand = data.expand === true;
      caps.sound = data.sound === true;
      caps.capture = data.capture === true;
      addresses.on = data.addresses === true;
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tagPictures, { once: true });
      else tagPictures();
      rewriteLinks();
    } else if (data.type === "expanded") {
      var back = expandable()[data.index];
      var detail;
      try { detail = back && JSON.parse(data.state); } catch (e) { return; }
      // What the captain moved in the part's full-screen copy is theirs here too.
      form.acted = true;
      if (back) back.dispatchEvent(new CustomEvent("inf-expanded", { detail: detail }));
    } else if (data.type === "focus") {
      returnFocus();
    } else if (data.type === "move") {
      pressMove(data.key);
    } else if (data.type === "annotation") {
      if (data.document !== documentId) return;
      // Point at turned on in visual mode (V) lights the part holding the moving end, after the rest below.
      var pointFromVisual = visual.on && data.mode === true && !annotation.mode;
      annotation.enabled = true; annotation.mode = data.mode === true;
      annotation.queued = data.queued || []; annotation.current = data.current || null;
      paintAnnotations();
      if (data.focus) { window.getSelection()?.removeAllRanges(); document.body.tabIndex = -1; document.body.focus(); }
      else if (data.clear) window.getSelection()?.removeAllRanges();
      if (pointFromVisual) visualToPart();
    } else if (data.type === "visual") {
      if (data.document !== documentId) return;
      if (data.on === true) visualStart(data);
      else if (data.leaveToCursor === true && visual.mode === "visual") visualLeaveToCursor();
      else visualEnd(false, true);
    } else if (data.type === "cursor-key") {
      if (data.document !== documentId) return;
      cursorKey(data);
    } else if (data.type === "cursor-scroll") {
      if (data.document !== documentId) return;
      cursorScroll(data);
    } else if (data.type === "cursor-question") {
      if (data.document !== documentId) return;
      cursorStepQuestion(data.step === -1 ? -1 : 1, data.fromButtons === true, data.top);
    } else if (data.type === "annotate-selection") {
      // The phone's own Annotate in the selection's menu: the words selected now open the popover with its comment ready.
      if (data.document === documentId) selectedAnnotation(true);
    } else if (data.type === "reveal") {
      if (data.document !== documentId || !Number.isSafeInteger(data.seq) || !Number.isSafeInteger(data.start)) return;
      var stamp = document.querySelector("[data-inf-revision-offer]");
      if (!stamp || stamp.getAttribute("data-inf-revision-offer") !== data.offerId) return;
      var target = annotationAt(data.start);
      if (!target) { post({ type: "revealed", seq: data.seq, offerId: data.offerId }); return; }
      var held = data.span ? annotationRange(target, data.span) : null;
      var ancestor = held ? held.startContainer.parentElement : target.parentElement;
      while (ancestor) { if (ancestor.tagName === "DETAILS") ancestor.open = true; ancestor = ancestor.parentElement; }
      resize();
      requestAnimationFrame(function () {
        if (!target.isConnected) { post({type: "revealed", seq: data.seq, offerId: data.offerId}); return; }
        var range = data.span ? annotationRange(target, data.span) : null;
        if (data.span && !range) { post({type: "revealed", seq: data.seq, offerId: data.offerId}); return; }
        var rect = (range || target).getBoundingClientRect();
        if (!target.getClientRects().length) { post({type: "revealed", seq: data.seq, offerId: data.offerId}); return; }
        document.querySelectorAll("[data-inf-revision-highlight]").forEach(function (el) { el.removeAttribute("data-inf-revision-highlight"); });
        if (range && globalThis.CSS && CSS.highlights) {
          CSS.highlights.set("inf-point-reveal", new Highlight(range));
          setTimeout(function () { CSS.highlights.delete("inf-point-reveal"); }, 1000);
        } else {
          target.setAttribute("data-inf-revision-highlight", "");
          setTimeout(function () { target.removeAttribute("data-inf-revision-highlight"); }, 1000);
        }
        if (data.keyboard) { if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1"); target.focus({preventScroll: true}); }
        // A note on a place opens the viewer at its picture: the host asks which pictures that is.
        var shown = caps.pictures && Number.isSafeInteger(data.picture) && data.picture >= 0 ? partPictureSet(target, data.picture) : null;
        post({ type: "revealed", seq: data.seq, offerId: data.offerId, top: rect.top + window.scrollY, height: rect.height, index: shown ? shown.index : undefined, pictures: shown ? shown.pictures : undefined });
      });
    } else if (data.type === "find-read") {
      if (data.document !== documentId || !Number.isSafeInteger(data.seq) || data.seq < 1) return;
      readFind(data.seq);
    } else if (data.type === "find-mark") {
      if (data.document !== documentId || !Number.isSafeInteger(data.seq) || data.seq < 1 || !Number.isSafeInteger(data.mark) || data.mark < 1) return;
      markFind(data);
    } else if (data.type === "find-section") {
      if (data.document !== documentId || !Number.isSafeInteger(data.seq) || data.seq < 1 || typeof data.key !== "string") return;
      findSection(data);
    } else if (data.type === "question") {
      if (!Number.isSafeInteger(data.seq) || data.seq < 1) return;
      stepQuestion(data.step === -1 ? -1 : 1, data.unpicked === true, data.wrap === true, data.restart === true, data.keyboard === true, data.seq);
    } else if (data.type === "question-key") {
      pressQuestionKey(data.key, data.shift === true);
    } else if (data.type === "collect") {
      readForm(data.seq);
      if (data.focusUnpicked) focusUnpicked();
    } else if (data.type === "width") {
      sized = true;
      document.documentElement.setAttribute("data-width", String(data.width));
      if (data.maximized === "reading" || data.maximized === "preview") {
        document.documentElement.setAttribute("data-inf-maximized", data.maximized);
      } else {
        document.documentElement.removeAttribute("data-inf-maximized");
      }
      capFigures();
    } else if (data.type === "inset") {
      // The box the card's chrome holds over this document's top right: the
      // stylesheet's [data-inf-inset] spacer keeps the first lines clear of it.
      var box = document.documentElement.style;
      box.setProperty("--inf-inset-width", Math.max(0, Number(data.width) || 0) + "px");
      box.setProperty("--inf-inset-height", Math.max(0, Number(data.height) || 0) + "px");
    } else if (data.type === "text-scale") {
      // A phone's Text Size changed while this page shows: its own rule reads the factor (docs/ios.md, "Text size").
      if (typeof data.scale === "number" && isFinite(data.scale) && data.scale > 0) {
        document.documentElement.style.setProperty("--inf-text-scale", String(data.scale));
      }
    } else if (data.type === "press-moved") {
      // A phone's own scroller or swipe took the finger's press (FRAME_PRESS_SCRIPT).
      pressMoved();
    } else if (data.type === "activate") {
      activate();
    } else if (data.type === "markup") {
      // A new revision ends visual mode, since the words it moved through are gone.
      visualEnd(false, true);
      if (typeof data.html === "string") refreshMarkup(data.html);
    } else if (data.type === "theme") {
      // The message also carries the window's privacy, which moves on every Esc; the look and inf.onTheme change only
      // when the theme or the color sheet does (docs/card-authoring.md).
      var changed = data.theme !== theme;
      theme = data.theme;
      if (document.documentElement.getAttribute("data-theme") !== theme) document.documentElement.setAttribute("data-theme", theme);
      if (document.body && document.body.getAttribute("data-theme") !== theme) document.body.setAttribute("data-theme", theme);
      // The window's color theme (docs/themes.md): one sheet, last in the head, over the birth rule.
      if (typeof data.colors === "string") {
        var sheet = document.getElementById("inf-color-theme");
        if (!sheet) {
          sheet = document.createElement("style");
          sheet.id = "inf-color-theme";
        }
        if (sheet.textContent !== data.colors) {
          sheet.textContent = data.colors;
          changed = true;
        }
        if (document.head && sheet.parentNode !== document.head) document.head.appendChild(sheet);
      }
      if (changed) themeListeners.slice().forEach(function (listener) { listener(theme); });
      // The window's choice on personal details rides with its look (FRAME_PRIVATE_SCRIPT).
      privateSet(data.private);
    }
  }, true);
  var fm = {
    version: VERSION,
    get theme() { return theme; },
    get state() { return state; },
    get birthState() { return birthState; },
    onTheme: function (listener) {
      themeListeners.push(listener);
      return function () {
        themeListeners = themeListeners.filter(function (l) { return l !== listener; });
      };
    },
    onState: function (listener) {
      stateListeners.push(listener);
      return function () {
        stateListeners = stateListeners.filter(function (l) { return l !== listener; });
      };
    },
    subscribe: function (read, args, onValue, onError) {
      var sub = nextId++;
      subscriptions[sub] = { onValue: onValue, onError: onError };
      var ready = request("subscribe", { sub: sub, read: read, args: args === undefined ? {} : args });
      ready.catch(function () { delete subscriptions[sub]; });
      return {
        ready: ready,
        unsubscribe: function () {
          if (!subscriptions[sub]) return Promise.resolve();
          delete subscriptions[sub];
          return request("unsubscribe", { sub: sub });
        }
      };
    },
    action: function (id, value) {
      return request("action", value === undefined ? { action: String(id) } : { action: String(id), value: value });
    },
    fetch: function (alias, req) {
      return request("fetch", { alias: String(alias), request: req });
    },
    store: function (req) {
      return request("store", req);
    },
    // A data file the card's own body names by \`src\` (docs/card-authoring.md,
    // "Data by reference"): the host answers its text, never another file.
    data: function (src) {
      return request("data", { src: String(src) });
    },
    // A binary file the card's own body names (docs/card-authoring.md, "Code
    // and binary files by reference"): its bytes, as an ArrayBuffer the
    // script owns.
    bytes: function (src) {
      return request("bytes", { src: String(src) });
    },
    onStore: function (listener) {
      storeListeners.push(listener);
      return function () {
        storeListeners = storeListeners.filter(function (l) { return l !== listener; });
      };
    },
    // One of the body's own drawings in the picture viewer, as it stands, when
    // its script asks: a playable preview's drawings are its controls, which a
    // press opens nothing from (INF-3107), so its own Full screen asks here.
    picture: function (drawing) {
      if (!caps.pictures || !drawing || drawing.localName !== "svg") return;
      post({ type: "image", index: 0, pictures: [drawingPicture(drawing)], asked: true });
    },
    // A part full screen, and its state in the copy (FRAME_EXPAND_SCRIPT).
    expand: expandPart,
    expanded: expandedState,
    stage: function (name, value, apply) {
      var json = value === undefined ? undefined : JSON.stringify(value);
      if (json === undefined) delete form.staged[String(name)];
      else form.staged[String(name)] = json;
      // The function to apply a setting stays until the setting is unstaged.
      if (json === undefined) delete form.appliers[String(name)];
      else if (typeof apply === "function") form.appliers[String(name)] = apply;
      if (form.on) readForm();
    }
  };
  Object.freeze(fm);
  // The same bridge under every spelling's name: window.inf, and window.fm
  // for a body written before the Infinitary rename.
  ${SPELLINGS.map((spelling) => `window.${spelling} = fm;`).join(" ")}
  ${SPELLINGS.map(
    (spelling) => `window.${spelling}Action = function (id) { fm.action(id).catch(function () {}); };`
  ).join(" ")}
${FRAME_PICTURE_SCRIPT}
${FRAME_COMPARE_SCRIPT}${FRAME_PRESS_SCRIPT}
${FRAME_COPY_SCRIPT}  var pressed = { ends: [], x: 0, y: 0, mouse: false, drag: null };
  function selectionEnds(selection) {
    return [selection.anchorNode, selection.anchorOffset, selection.focusNode, selection.focusOffset];
  }
  function movedFromPress(event) {
    return Math.hypot(event.clientX - pressed.x, event.clientY - pressed.y) > 4;
  }
  function selectionMoved(ends) {
    return ends.some(function (end, at) { return end !== pressed.ends[at]; });
  }
  document.addEventListener("pointerdown", function (event) {
    stopWaitingOnWords();
    var mouse = event.pointerType === "mouse";
    var drawing = mouse && event.isTrusted && event.button === 0 && caps.pictures && !event.target.closest?.(DRAWING_CONTROL)
      ? outermostDrawing(event.target) : null;
    pressed = {
      ends: selectionEnds(getSelection()), x: event.clientX, y: event.clientY, mouse: mouse,
      drag: isDiagram(drawing)
        ? { drawing: drawing, pointer: event.pointerId, range: null, backward: false, overWords: !!event.target.closest(DRAWING_WORDS) }
        : null
    };
  }, true);
  // Past the label, on a shape, Chromium may clear an SVG text selection or move its moving end to
  // other words in the box, such as the heading above. It extends the selection only after a move's
  // event, so the range an event reads is the last move's: keep it when that move was over words,
  // and put it back at a release on a shape, before annotation reads the release.
  document.addEventListener("pointermove", function (event) {
    var drag = pressed.drag;
    if (!drag || !event.isTrusted || event.pointerId !== drag.pointer || event.buttons !== 1) return;
    var overWords = drag.overWords;
    drag.overWords = !!(event.target.closest && event.target.closest(DRAWING_WORDS));
    if (!overWords) return;
    var selection = getSelection();
    if (selection.isCollapsed || !selectionMoved(selectionEnds(selection))) return;
    var range = selection.getRangeAt(0);
    if (!drag.drawing.contains(range.startContainer) || !drag.drawing.contains(range.endContainer)) {
      drag.range = null;
      return;
    }
    drag.range = range.cloneRange();
    drag.backward = selection.anchorNode === range.endContainer && selection.anchorOffset === range.endOffset;
  }, true);
  document.addEventListener("pointercancel", function (event) {
    if (event.isTrusted && pressed.drag?.pointer === event.pointerId) pressed.drag = null;
  }, true);
  document.addEventListener("pointerup", function (event) {
    var drag = pressed.drag;
    if (!drag || !event.isTrusted || event.pointerId !== drag.pointer) return;
    pressed.drag = null;
    var range = drag.range;
    if (!range || range.collapsed || !movedFromPress(event) || !event.target.closest
      || event.target.closest(DRAWING_WORDS + ", " + DRAWING_CONTROL)
      || outermostDrawing(event.target) !== drag.drawing) return;
    var selection = getSelection();
    if (!drag.drawing.contains(range.startContainer) || !drag.drawing.contains(range.endContainer)) return;
    var start = [range.startContainer, range.startOffset], end = [range.endContainer, range.endOffset];
    selection.setBaseAndExtent(...(drag.backward ? end.concat(start) : start.concat(end)));
  }, true);
  document.addEventListener("click", function (event) {
    // Selection change notices are queued apart from a gesture; the click must read the ends in place.
    // Only mouse travel counts: a held touch can move farther than this and still be a press.
    var selecting = (pressed.mouse && movedFromPress(event)) || selectionMoved(selectionEnds(getSelection()));
    var target = event.target;
    var action = target && target.closest ? target.closest("[data-inf-action]") : null;
    if (action) {
      event.preventDefault();
      window.infAction(action.getAttribute("data-inf-action"));
      return;
    }
    var draft = target && target.closest ? target.closest("[data-inf-draft]") : null;
    if (draft) {
      event.preventDefault();
      post({ type: "draft", text: draft.getAttribute("data-inf-draft"), starter: draft.getAttribute("data-welcome-starter") || undefined });
      return;
    }
    var log = target && target.closest ? target.closest("[data-inf-log]") : null;
    if (log) {
      event.preventDefault();
      post({
        type: "log",
        src: log.getAttribute("data-inf-log") || "",
        name: (log.textContent || "").replace(/\\s+/g, " ").trim().slice(0, ${FRAME_LOG_NAME_MAX}),
        bytes: Math.max(0, Math.round(Number(log.getAttribute("data-inf-log-bytes"))) || 0)
      });
      return;
    }
    var task = keyLink(target);
    if (task) {
      event.preventDefault();
      openKey(task);
      return;
    }
    var reference = entryLink(target);
    if (reference) {
      event.preventDefault();
      openEntry(reference);
      return;
    }
    var link = target && target.closest ? target.closest("a[href]") : null;
    if (link) {
      event.preventDefault();
      var href = link.getAttribute("href") || "";
      // Longer than the bridge's link message: the window would drop it, so the press does nothing here too.
      if (href.length > ADDRESS_MAX) return;
      post({ type: "link", href: href });
      return;
    }
    if (event.defaultPrevented || !target || !target.closest) return;
    var play = target.closest("[data-inf-demo-play]");
    if (play) {
      var playing = demoOf(play.closest("figure[data-inf-demo]"));
      if (playing) showDemo(playing, true);
      return;
    }
    var picture = target.closest("img");
    if (picture) {
      if (picture.closest("button, summary, label")) return;
      openPicture(picture);
      return;
    }
    if (caps.pictures && !target.closest(DRAWING_CONTROL)) {
      var drawing = outermostDrawing(target);
      if (drawing && isDiagram(drawing)) {
        // The browser sends a drag's release to the drawing both ends sit in as a click: words that press selected stay, and nothing opens.
        // Words selected before it do not count.
        if (selecting && String(getSelection())) return;
        // A mouse click on its words may be the first of a double- or triple-click that selects them.
        // A finger's tap and a script's click, which counts no clicks, open it at once.
        if (pressed.mouse && event.detail > 0 && target.closest(DRAWING_WORDS)) {
          if (event.detail === 1) openAfterWords(drawing);
          return;
        }
        openDrawing(drawing);
        return;
      }
    }
    if (target.classList.contains("inf-pictures")) {
      var more = moreTileIndex(target, event.clientX, event.clientY);
      if (more >= 0) openPicture(groupPictures(target)[more]);
    }
  });
  // A middle press fires auxclick, never click, and the sandbox (no allow-popups) blocks the browser's
  // own new tab, so without this a middle click on a web link does nothing (#1623). Only a web link
  // opens this way; the controls the click handler takes first keep their own press.
  document.addEventListener("auxclick", function (event) {
    if (event.button !== 1) return;
    var target = event.target;
    if (!target || !target.closest || target.closest("[data-inf-action], [data-inf-draft], [data-inf-log]")
      || keyLink(target) || entryLink(target)) return;
    var link = target.closest("a[href]");
    if (!link) return;
    event.preventDefault();
    var href = link.getAttribute("href") || "";
    if (href.length > ADDRESS_MAX) return;
    post({ type: "link", href: href });
  });
${FRAME_FORM_SCRIPT}
  var lastReported = "";
  var resizeQueued = false;
  var liveChange = false;
  // Whether the page scrolls a list of its own, as it says itself.
  function scrollsItself() {
    return document.querySelector("[data-inf-scrolls]") !== null;
  }
  function reading(height, width, line) {
    return height + ":" + width + ":" + line + ":" + initialized + ":" + (hold !== null) + ":" + scrollsItself();
  }
  // The width a card's facts take on one line, their page's own edges with
  // them, so the window can tell whether every fact fits beside the buttons.
  // Laid out at that width for the moment of the reading: a state cut by an
  // ellipsis or wrapped to a second line reads whole. None for facts that say
  // why something needs the captain, which take lines of their own.
  function factsLine() {
    var strip = document.querySelector("body > .inf-facts:only-child");
    if (!strip || !strip.querySelector(".inf-foot-line")) return undefined;
    if (strip.querySelector(".inf-foot-line ~ *")) return undefined;
    var edges = document.documentElement.clientWidth - strip.getBoundingClientRect().width;
    var kept = strip.style.width;
    strip.style.width = "max-content";
    var line = Math.ceil(strip.getBoundingClientRect().width + edges);
    strip.style.width = kept;
    if (!strip.getAttribute("style")) strip.removeAttribute("style");
    // The reading's own two edits are no change of the page.
    sizeWatch.takeRecords();
    return line;
  }
  function resize() {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(function () {
      resizeQueued = false;
      capFigures();
      if (!document.body) return;
      refreshSteps();
      var height = document.body.getBoundingClientRect().height;
      var width = document.documentElement.clientWidth;
      var line = factsLine();
      var read = reading(height, width, line);
      if (read === lastReported) return;
      lastReported = read;
      var message = { type: "resize", height: height, width: width, initialized: initialized, live: liveChange, scrolls: scrollsItself() };
      if (line !== undefined) message.line = line;
      // A held page's drawing: prepared, its own behavior not started.
      if (hold) message.held = true;
      post(message);
      liveChange = false;
    });
  }
  // A released page reports its drawing at once, without waiting for a
  // frame: a hidden frame's frames are throttled, and the stage shows the
  // card on this report. What its scripts changed is that drawing.
  function reportDrawing() {
    capFigures();
    if (!initialized || !document.body) {
      lastReported = "";
      resize();
      return;
    }
    sizeWatch.takeRecords();
    var height = document.body.getBoundingClientRect().height;
    var width = document.documentElement.clientWidth;
    var line = factsLine();
    lastReported = reading(height, width, line);
    liveChange = false;
    var message = { type: "resize", height: height, width: width, initialized: true, live: false, scrolls: scrollsItself() };
    if (line !== undefined) message.line = line;
    post(message);
  }
  // From the first drawing on, for a host that asked for the rebuild.
  var rebuildsFills = false;
  // Words replaced in one step, such as a ticking clock's, are no first content.
  function firstContent(record) {
    return record.addedNodes.length > 0 && !record.removedNodes.length && !record.previousSibling && !record.nextSibling;
  }
  var sizeWatch = new MutationObserver(function (records) {
    if (rebuildsFills && records.some(firstContent)) {
      rebuildAccessibility(document.documentElement);
      sizeWatch.takeRecords();
    }
    if (initialized && !settling) liveChange = true;
    resize();
  });
  sizeWatch.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
${FRAME_LINK_SCRIPT}
${FRAME_KEYBOARD_SCRIPT}
  function typingControl(node) {
    return node && node.nodeType === 1 && (node.isContentEditable || node.matches(${JSON.stringify(TYPING_CONTROL_SELECTOR)}));
  }
  window.addEventListener("focusin", function (event) {
    post({ type: "typing", typing: event.composedPath().some(typingControl) });
  }, true);
  function reportTypingFocus() {
    if (!document.hasFocus()) return;
    var active = document.activeElement;
    while (active && active.shadowRoot && active.shadowRoot.activeElement) active = active.shadowRoot.activeElement;
    var typing = !active;
    for (var node = active; node && !typing; node = node.parentNode || node.host) typing = !!typingControl(node);
    post({ type: "typing", typing: typing });
  }
  window.addEventListener("focusout", function () {
    // Null relatedTarget also occurs when an editing control is blurred into the body.
    queueMicrotask(reportTypingFocus);
  }, true);
  // Observe at capture, offer after every handler: a body's own used key stays its own.
  window.addEventListener("keydown", function (event) {
    var typing = event.composedPath().some(typingControl);
    setTimeout(function () {
      if (!event.isTrusted || event.defaultPrevented || event.isComposing || event.keyCode === 229 || !document.hasFocus()) return;
      if (typing) return;
      post({ type: "key", press: { key: event.key, code: event.code, meta: event.metaKey, ctrl: event.ctrlKey, alt: event.altKey, shift: event.shiftKey, composing: false, repeat: event.repeat } });
    });
  }, true);
  document.addEventListener("scroll", leaveKey, true);
  new ResizeObserver(resize).observe(document.documentElement);
  window.addEventListener("resize", resize);
  window.addEventListener("load", resize);
  ["click", "focusin", "input", "keydown"].forEach(function (type) {
    document.addEventListener(type, function () { post({ type: "interaction" }); }, true);
  });
  // The window's focus moving between two frames passes the page by: each
  // frame says when its own window gains or loses it. Heard before any
  // script of the body's and sent through what the bridge held from its
  // start, so the body cannot keep its frame from saying it.
  var host = window.parent;
  var apply = Reflect.apply;
  var targetOf = Object.getOwnPropertyDescriptor(Event.prototype, "target").get;
  ["focus", "blur"].forEach(function (type) {
    window.addEventListener(type, function (event) {
      if (apply(targetOf, event, []) !== window) return;
      host.postMessage({ fm: VERSION, type: "focused", document: documentId, focused: type === "focus" }, "*");
      if (type === "focus") reportTypingFocus();
    }, true);
  });
  // A press beginning in the frame passes the page by too: the frame says
  // so, the same way, before the press's own click or key is sent.
  var repeatOf = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, "repeat").get;
  window.addEventListener("pointerdown", function () {
    host.postMessage({ fm: VERSION, type: "pressed", document: documentId }, "*");
  }, true);
  // Visual mode's key listener, ahead of this one, says the press itself (FRAME_VISUAL_SCRIPT).
  function framePressed(event) {
    if (apply(repeatOf, event, [])) return;
    host.postMessage({ fm: VERSION, type: "pressed", document: documentId }, "*");
  }
  window.addEventListener("keydown", framePressed, true);
  // The captain's own presses, on a channel no script of the body's can speak on: the page takes the first one, sent
  // here before the body runs (framePress.ts). A Tab may move focus on to the next frame, unless it is kept here.
  // In a scope of its own: one more name in this script's could replace a function another part calls.
  (function () {
    var presses = new MessageChannel();
    var say = MessagePort.prototype.postMessage;
    var later = window.setTimeout;
    var keyOf = Object.getOwnPropertyDescriptor(KeyboardEvent.prototype, "key").get;
    var stampOf = Object.getOwnPropertyDescriptor(Event.prototype, "timeStamp").get;
    var wallClock = Date.now;
    var clock = performance.now.bind(performance);
    var queue = window.queueMicrotask;
    var scripted = false;
    // With the wall-clock time of the event, which a busy frame says late, and whether a script brought it about.
    function tell(word, event, byScript) { apply(say, presses.port1, [[word, wallClock() - (clock() - apply(stampOf, event, [])), byScript === true]]); }
    presses.port1.onmessage = function (event) { tell("said", event); };
    window.addEventListener("pointerdown", function (event) { if (event.isTrusted) tell("press", event); }, true);
    window.addEventListener("keydown", function (event) { if (!event.isTrusted) return; if (apply(keyOf, event, []) !== "Tab") tell("key", event); else {
      tell("tab", event);
      later(function () { if (event.defaultPrevented) tell("kept", event); });
    } }, true);
    window.addEventListener("focusin", function (event) { if (event.isTrusted) tell("kept", event); }, true);
    // A microtask runs between two listeners only when no script is running, so one still waiting at the second listener
    // means a script moved this focus and the captain did not.
    window.addEventListener("focus", function () { scripted = true; apply(queue, window, [function () { scripted = false; }]); }, true);
    ["focus", "blur"].forEach(function (type) {
      window.addEventListener(type, function (event) { if (event.isTrusted && apply(targetOf, event, []) === window) tell(type, event, scripted); }, true);
    });
    parent.postMessage({ fm: VERSION, document: documentId, type: "ready", reuseReads: true }, "*", [presses.port2]);
  })();
})();`;
  const FRAME_BRIDGE_SHA256 = "sha256-99wOKRVc86pXTFTruxWc41xdSZtOhR7QFYcLrdoBpMU=";
  const VOTE_QUESTIONS_MAX = 200;
  const VOTE_OPTIONS_MAX = 64;
  const VOTE_WORD_MAX = 200;
  const voteWordSchema = string().max(VOTE_WORD_MAX);
  discriminatedUnion("type", [
    strictObject({
      infVotes: literal(1),
      type: literal("questions"),
      questions: array(
        strictObject({
          name: voteWordSchema.min(1),
          many: boolean(),
          options: array(strictObject({ value: voteWordSchema.min(1), label: voteWordSchema })).max(VOTE_OPTIONS_MAX)
        })
      ).max(VOTE_QUESTIONS_MAX)
    }),
    strictObject({
      infVotes: literal(1),
      type: literal("press"),
      name: voteWordSchema.min(1),
      value: voteWordSchema.min(1)
    }),
    strictObject({
      infVotes: literal(1),
      type: literal("act"),
      act: _enum(["unvote", "why", "name"]),
      name: voteWordSchema.min(1),
      part: strictObject({
        start: number$1().int().nonnegative(),
        kind: literal("question"),
        excerpt: voteWordSchema
      }).optional()
    })
  ]);
  const APP_FRAME_SCHEME = "app-frame";
  const FRAME_LIB_HOST = "lib";
  const FRAME_LIB_BOOT = "boot.mjs";
  const BUILTIN_FRAME_PANELS = [
    "activity",
    "automation",
    "knowledge",
    "now",
    "batches-panel"
  ];
  function frameLibUrl(file, host = FRAME_LIB_HOST) {
    return `${APP_FRAME_SCHEME}://${host}/${file}`;
  }
  const FRAME_SANDBOX_TOKENS = ["allow-scripts"];
  const FRAME_SANDBOX = FRAME_SANDBOX_TOKENS.join(" ");
  const FRAME_FONT_SOURCE = `${APP_FRAME_SCHEME}:`;
  const SRCDOC_FONT_SOURCE = `${APP_FRAME_SCHEME}://fonts`;
  const FRAME_IMAGE_SOURCE = `data: ${APP_FRAME_SCHEME}:`;
  const WEB_ASSEMBLY_SOURCE = "'wasm-unsafe-eval'";
  function frameCsp(scriptHashes = [], fontSource = FRAME_FONT_SOURCE, webAssembly = false) {
    const scripts = [
      ...[FRAME_BRIDGE_SHA256, ...scriptHashes].map((hash) => `'${hash}'`),
      ...webAssembly ? [WEB_ASSEMBLY_SOURCE] : []
    ].join(" ");
    return `default-src 'none'; style-src 'unsafe-inline'; font-src ${fontSource}; img-src ${FRAME_IMAGE_SOURCE}; script-src ${scripts}`;
  }
  frameCsp();
  frameCsp([], SRCDOC_FONT_SOURCE);
  function panelScriptSources(mountHost, libHost = FRAME_LIB_HOST) {
    return [`${APP_FRAME_SCHEME}://${libHost}/`, `${APP_FRAME_SCHEME}://${mountHost}/`];
  }
  function panelFrameCsp(inlineHashes, mountHost, libHost = FRAME_LIB_HOST) {
    const scripts = [
      ...[FRAME_BRIDGE_SHA256, ...inlineHashes].map((hash) => `'${hash}'`),
      ...panelScriptSources(mountHost, libHost)
    ].join(" ");
    return `default-src 'none'; style-src 'unsafe-inline'; font-src ${FRAME_FONT_SOURCE}; img-src ${FRAME_IMAGE_SOURCE}; script-src ${scripts}`;
  }
  const PANEL_READ_NAMES = [
    "computers.resources",
    "quota.snapshot",
    "tasks.board",
    "tasks.detail",
    "tasks.search",
    "tasks.asks",
    "feed.recent",
    "forge.changes",
    "automation.list",
    "automation.kept",
    "batches.list",
    "knowledge.collections",
    "knowledge.graph",
    "knowledge.concepts",
    "knowledge.directions",
    "knowledge.findings",
    "knowledge.entry",
    "knowledge.direction",
    "settings.current"
  ];
  const SQL_VIEW_NAME_PATTERN = /^v_[a-z][a-z0-9_]*_v[1-9][0-9]*$/;
  const sqlViewNameSchema = string().regex(SQL_VIEW_NAME_PATTERN, {
    message: "a versioned view name, such as v_usage_v1"
  });
  const SQL_LIMITS = {
    /** UTF-8 bytes of SQL text. */
    textBytes: 4096,
    params: 32,
    /** UTF-8 bytes of one string param. */
    paramBytes: 4096
  };
  function utf8Bytes(text2) {
    return new TextEncoder().encode(text2).byteLength;
  }
  const sqlParamSchema = union([
    string().refine((value) => utf8Bytes(value) <= SQL_LIMITS.paramBytes, "a param is at most 4 KB"),
    number$1().finite(),
    _null()
  ]);
  const sqlTextSchema = string().min(1).refine((value) => utf8Bytes(value) <= SQL_LIMITS.textBytes, "a query is at most 4 KB");
  const sqlQuerySchema = strictObject({
    sql: sqlTextSchema,
    params: array(sqlParamSchema).max(SQL_LIMITS.params).optional()
  });
  strictObject({
    sql: sqlTextSchema,
    params: array(sqlParamSchema).max(SQL_LIMITS.params).optional(),
    views: array(sqlViewNameSchema).max(64)
  });
  const SQL_REFUSAL_CODES = [
    "sql_view_not_declared",
    "sql_not_readonly",
    "sql_invalid",
    "sql_timeout",
    "sql_too_large"
  ];
  const sqlValueSchema = union([string(), number$1(), _null()]);
  const sqlRowsSchema = object({
    columns: array(string()),
    rows: array(record(string(), sqlValueSchema)),
    truncated: boolean(),
    elapsedMs: number$1()
  });
  const sqlRefusalSchema = object({
    refused: _enum(SQL_REFUSAL_CODES),
    message: string()
  });
  union([sqlRefusalSchema, sqlRowsSchema]);
  function sameSqlAnswer(a, b) {
    if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
    const left = a;
    const right = b;
    if ("refused" in left || "refused" in right) {
      return left.refused === right.refused && left.message === right.message;
    }
    return left.truncated === right.truncated && JSON.stringify(left.columns) === JSON.stringify(right.columns) && JSON.stringify(left.rows) === JSON.stringify(right.rows);
  }
  const PANEL_CARD_WIDTHS = ["regular", "wide", "full"];
  const panelCardWidthSchema = _enum(PANEL_CARD_WIDTHS);
  const PANEL_CARD_HEIGHTS = ["content", "fill"];
  const panelCardHeightSchema = _enum(PANEL_CARD_HEIGHTS);
  const PANEL_CARD_DATA_MAX_BYTES = 3072;
  const PANEL_CARD_KEPT_MAX_BYTES = 4096;
  const PANEL_NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
  const panelNameSchema = string().min(1).max(32).regex(PANEL_NAME_PATTERN, "kebab-case");
  const PANEL_CARD_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}$/;
  const panelCardIdSchema = string().regex(PANEL_CARD_ID_PATTERN, "a plain id");
  const panelCardTitleSchema = string().min(1).max(80);
  const storeValueSchema = lazy(
    () => union([
      _null(),
      boolean(),
      number$1().finite(),
      string(),
      array(storeValueSchema),
      record(string(), storeValueSchema)
    ])
  );
  const panelCardDataSchema = storeValueSchema.refine(
    (value) => JSON.stringify(value).length <= PANEL_CARD_DATA_MAX_BYTES,
    `a card's data is at most ${PANEL_CARD_DATA_MAX_BYTES} bytes of JSON`
  );
  const panelCardKeptSchema = storeValueSchema.refine(
    (value) => new TextEncoder().encode(JSON.stringify(value)).byteLength <= PANEL_CARD_KEPT_MAX_BYTES,
    `a card keeps at most ${PANEL_CARD_KEPT_MAX_BYTES} bytes of JSON`
  );
  const panelCardEmitSchema = strictObject({
    id: panelCardIdSchema.optional(),
    view: panelNameSchema,
    title: panelCardTitleSchema,
    width: panelCardWidthSchema.optional(),
    height: panelCardHeightSchema.optional(),
    data: panelCardDataSchema.optional()
  });
  const FRAME_TEMPLATE_MAX_BYTES = 524288;
  const FRAME_TITLE_MAX = 120;
  function withoutClosingTag(tag) {
    const closing = new RegExp(`</${tag}`, "i");
    return (text2) => !closing.test(text2);
  }
  const frameTemplateSchema = strictObject({
    /** Body markup. Scripts inside it never run: only `script` is hash-pinned. */
    html: string().max(FRAME_TEMPLATE_MAX_BYTES).refine(withoutClosingTag("body"), "a </body> tag"),
    /** The template's script, run inside the frame after the markup is parsed. */
    script: string().min(1).max(FRAME_TEMPLATE_MAX_BYTES).refine(withoutClosingTag("script"), "a <\/script> tag").optional()
  });
  const cardFrameTemplateSchema = strictObject({
    html: string().max(FRAME_TEMPLATE_MAX_BYTES)
  });
  const frameThemeSchema = _enum(["dark", "light"]);
  const frameMountBaseSchema = strictObject({
    /** Names the frame in the host's chrome and in its document title. */
    title: string().min(1).max(FRAME_TITLE_MAX),
    theme: frameThemeSchema,
    /** The design system's frame stylesheet: tokens, fonts, base rules. */
    style: string().max(FRAME_TEMPLATE_MAX_BYTES).refine(withoutClosingTag("style"), "a </style> tag")
  });
  const pluginFrameMountRequestSchema = frameMountBaseSchema.extend({
    template: frameTemplateSchema,
    kind: _undefined().optional()
  });
  const cardFrameMountRequestSchema = frameMountBaseSchema.extend({
    template: cardFrameTemplateSchema,
    /**
     * An agent-authored card body whose own inline script runs (WI-16). It is
     * served from a host of its own, `app-frame://card-<id>/`, so the browser
     * gives it a site - and a renderer process - of its own.
     */
    kind: literal("card"),
    /**
     * The card is shared as a link: its document also runs the author's vote drawing (`FRAME_VOTE_AUTHOR_SCRIPT`), which
     * draws counts beside the card's options and picks nothing (docs/card-links.md, "What came in from the link").
     */
    votes: literal(true).optional()
  });
  const panelModuleSchema = discriminatedUnion("source", [
    strictObject({
      source: literal("builtin"),
      id: _enum(BUILTIN_FRAME_PANELS),
      view: string().regex(PANEL_NAME_PATTERN).optional()
    }),
    strictObject({
      source: literal("installed"),
      id: personalIdSchema,
      /** The compiled graph's content hash (the compiler's 16 hex). */
      version: string().regex(/^[0-9a-f]{16}$/),
      /**
       * One of its card views (`cards/<view>.tsx`) instead of its panel: the
       * document draws that card for the stack (docs/ui-plugins.md, "A
       * panel's cards"), from the same compiled graph.
       */
      view: string().regex(PANEL_NAME_PATTERN).optional()
    }),
    strictObject({
      /**
       * One of the captain's own panels (INF-2205 piece C): drawn here like
       * any other, never in the app's own window. The shell reads its compiled
       * graph out of the personal compile cache, asked of the core for exactly
       * this version - the panel on its rail, or its draft (`draft`) while a
       * crewmate builds it.
       */
      source: literal("personal"),
      id: personalIdSchema,
      version: string().regex(/^[0-9a-f]{16}$/),
      draft: literal(true).optional(),
      view: string().regex(PANEL_NAME_PATTERN).optional()
    })
  ]);
  const panelFrameConfigSchema = strictObject({
    id: string().min(1).max(64).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/),
    reads: array(_enum(PANEL_READ_NAMES)).max(PANEL_READ_NAMES.length),
    sql: array(sqlViewNameSchema).max(64),
    /**
     * Set when the document draws one of the panel's cards: the card's id,
     * which the runtime hands the view as `card.id`. Its data is pushed as
     * view state, so a revised card is heard without a new document.
     */
    card: strictObject({ id: panelCardIdSchema }).optional(),
    /**
     * The captain agreed it may move his tasks: the runtime hands it
     * `tasks`, whose one action the host declared for this mount alone.
     */
    moves: boolean().optional(),
    /**
     * The captain agreed it may change named settings (`actions`): the
     * runtime hands it `settings`, whose one action the host declared for this
     * mount alone; the window and the core check each change.
     */
    settings: boolean().optional(),
    /**
     * The panel may have background work of its own (`server.ts`, the
     * captain's own panels only): the runtime hands it an `invoke` that asks
     * the host's `server.invoke` action, which the host declared for this
     * mount alone. Absent, `invoke` rejects at once.
     */
    server: boolean().optional(),
    /**
     * The window hands its sound down to the document (FRAME_ALLOW_WITH_SOUND):
     * the runtime loads the panel's module only once the window's first view
     * state is here, which its press comes ahead of (`pressForSound`).
     */
    sound: literal(true).optional()
  });
  const panelFrameMountRequestSchema = frameMountBaseSchema.extend({
    /**
     * A panel written in the plugin shape, drawn in the frame realm: the shell
     * serves the lib and the panel's modules to a document of its own at
     * `app-frame://panel-<id>/`.
     */
    kind: literal("panel"),
    panel: panelModuleSchema,
    config: panelFrameConfigSchema
  });
  union([
    cardFrameMountRequestSchema,
    panelFrameMountRequestSchema,
    pluginFrameMountRequestSchema
  ]);
  const frameMountSchema = object({
    mountId: string().min(1).max(64),
    /** Where the iframe loads the document from. */
    url: string().startsWith(`${APP_FRAME_SCHEME}://`)
  });
  const PANEL_MOUNT_REFUSALS = [
    "other-version",
    "first-mate-out-of-reach",
    "not-served-now",
    "too-large",
    "no-entry",
    "too-many-open"
  ];
  const panelMountRefusalSchema = _enum(PANEL_MOUNT_REFUSALS);
  const frameMountRefusedSchema = strictObject({ refused: panelMountRefusalSchema });
  union([frameMountSchema, frameMountRefusedSchema]);
  const PANEL_MOUNT_HOST_PREFIX = "panel-";
  function panelMountHost(mountId) {
    return `${PANEL_MOUNT_HOST_PREFIX}${mountId}`;
  }
  function panelMountUrl(mountId) {
    return `${APP_FRAME_SCHEME}://${panelMountHost(mountId)}/`;
  }
  function frameFontUrl(file) {
    return `${APP_FRAME_SCHEME}://fonts/${file}`;
  }
  function escapeAttribute(text2) {
    return text2.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
  }
  const FRAME_LOCALE_ATTRIBUTE = "data-locale";
  function languageAttributes(language = PhoneCardCatalog_current.currentLanguage()) {
    const locale = PhoneCardCatalog_current.regionalLocale(language);
    const [copy, copied] = PhoneCardCatalog_current.inLanguage(language, () => [m.cardNoteCopy(), m.cardNoteCopied()]);
    return `lang="${escapeAttribute(language)}" dir="${textDirection(language)}"${locale ? ` ${FRAME_LOCALE_ATTRIBUTE}="${escapeAttribute(locale)}"` : ""} ${FRAME_COPY_WORD_ATTRIBUTE}="${escapeAttribute(copy)}" ${FRAME_COPIED_WORD_ATTRIBUTE}="${escapeAttribute(copied)}"`;
  }
  const PANEL_ROOT_ID = "inf-panel-root";
  const PANEL_CONFIG_ID = "inf-panel-config";
  function scriptSafeJson(value) {
    return JSON.stringify(value).replaceAll("<", "\\u003c").replaceAll(">", "\\u003e").replaceAll("&", "\\u0026");
  }
  function buildPanelDocument(parts) {
    const theme = escapeAttribute(parts.theme);
    return [
      "<!doctype html>",
      `<html ${languageAttributes(parts.language)} data-theme="${theme}"${parts.private ? ` ${FRAME_PRIVATE_ATTRIBUTE}` : ""}>`,
      "<head>",
      `<meta http-equiv="Content-Security-Policy" content="${escapeAttribute(parts.csp)}">`,
      '<meta charset="utf-8">',
      `<title>${escapeAttribute(parts.title)}</title>`,
      `<style>${parts.style}</style>`,
      `<script>${FRAME_BRIDGE_SCRIPT}<\/script>`,
      `<script type="importmap">${parts.importMap}<\/script>`,
      `<script type="application/json" id="${PANEL_CONFIG_ID}">${scriptSafeJson(parts.config)}<\/script>`,
      `<script type="module" src="${frameLibUrl(FRAME_LIB_BOOT, parts.libHost)}" integrity="${escapeAttribute(parts.bootIntegrity)}"><\/script>`,
      "</head>",
      `<body data-theme="${theme}">`,
      `<div id="${PANEL_ROOT_ID}"></div>`,
      "</body>",
      "</html>"
    ].join("\n");
  }
  const PANEL_SERVER_ACTION = "server.invoke";
  const PANEL_FILES_SHOW_ACTION = "files.show";
  const PANEL_INTEGRATIONS_ACTION = "integrations";
  const PANEL_DRAFT_MAX = 500;
  const PANEL_CARD_ACTIONS = ["cards.emit", "cards.close", "cards.open"];
  const PANEL_CARD_VIEW_ACTIONS = [...PANEL_CARD_ACTIONS, "card.keep"];
  const PANEL_POINT_ACTIONS = [
    "point.openTask",
    "point.openRecord",
    "point.peekTask",
    "point.showCard",
    "point.aim",
    "point.focusProject"
  ];
  const PANEL_DRAFT_ACTION = "point.draft";
  const PANEL_OPEN_SETTINGS_ACTION = "point.openSettings";
  const panelDraftSchema = string().max(PANEL_DRAFT_MAX).refine((text2) => text2.trim().length > 0 && !/[\r\n]/.test(text2));
  const PANEL_LINE_PEEK_ACTION = "point.peekLine";
  const PANEL_KEPT_FILE_ID = /^[0-9a-f]{32}$/;
  const settingsSectionSchema = string().trim().min(1).max(64);
  const settingsItemSchema = string().trim().min(1).max(128).regex(/^[^\r\n]*$/);
  const settingsShowSchema = strictObject({
    section: settingsSectionSchema,
    item: settingsItemSchema.optional()
  });
  const saidTimeSchema = strictObject({ time: number$1() });
  const leafFillSchema = union([string(), number$1(), saidTimeSchema]);
  const saidPartSchema = strictObject({
    m: string(),
    a: record(string(), leafFillSchema).optional()
  });
  const saidSchema = strictObject({
    m: string(),
    a: record(string(), union([leafFillSchema, saidPartSchema])).optional()
  });
  const SAID_LIST = "[list]";
  function wordNumbered(fills) {
    const given = fills ?? {};
    const items = [];
    for (let at = 0; given[String(at)] !== void 0; at++) {
      const name = given[String(at)];
      if (typeof name !== "string") return void 0;
      const lead = `${at}.`;
      const own2 = Object.entries(given).flatMap(
        ([key, value]) => key.startsWith(lead) ? [[key.slice(lead.length), value]] : []
      );
      const item = wordSaid(own2.length ? { m: name, a: Object.fromEntries(own2) } : { m: name });
      if (item === void 0) return void 0;
      items.push(item);
    }
    return items.length ? items : void 0;
  }
  function wordList(fills) {
    const items = wordNumbered(fills);
    return items && formatList(items);
  }
  const SAID_TALLY = "[tally]";
  function wordTally(fills) {
    return wordNumbered(fills)?.join(" · ");
  }
  const SAID_WORDS = "[words]";
  const SAID_NOTED = "[noted]";
  // @__NO_SIDE_EFFECTS__
  function saidPart(m2, ...args) {
    const [a] = args;
    return a && Object.keys(a).length ? { m: m2, a } : { m: m2 };
  }
  function isMessage(name) {
    return Object.hasOwn(m.MESSAGES, name);
  }
  function fillOf(value) {
    if (typeof value === "string" || typeof value === "number") return value;
    if ("time" in value) return formatTime(value.time, { hour: "numeric", minute: "2-digit" });
    if (value.m === SAID_LIST) return wordList(value.a);
    if (value.m === SAID_TALLY) return wordTally(value.a);
    return wordSaid(value);
  }
  function wordSaid(fact) {
    if (fact.m === SAID_LIST) return wordList(fact.a);
    if (fact.m === SAID_TALLY) return wordTally(fact.a);
    if (fact.m === SAID_WORDS) {
      const words2 = fact.a?.[PhoneCardCatalog_current.currentLanguage()] ?? fact.a?.[SOURCE_LANGUAGE];
      return typeof words2 === "string" ? words2 : void 0;
    }
    if (fact.m === SAID_NOTED) {
      const text2 = wordNumbered(fact.a)?.[0];
      return text2 === void 0 ? void 0 : m.MESSAGES.feedNoted({ text: text2 });
    }
    if (!isMessage(fact.m)) return void 0;
    const given = fact.a ?? {};
    const input2 = {};
    for (const blank of m.MESSAGE_FILLS[fact.m]) {
      const value = given[blank];
      if (value === void 0) return void 0;
      const filled = fillOf(value);
      if (filled === void 0) return void 0;
      input2[blank] = filled;
    }
    const word = m.MESSAGES[fact.m];
    return word(input2);
  }
  function wordedLine(line) {
    if (!line.said) return line.text;
    return wordSaid(line.said) ?? line.text;
  }
  array(union([string(), saidSchema])).min(1);
  array(strictObject({ text: string(), said: saidSchema }));
  const taskEventKindSchema = _enum([
    "created",
    "ask",
    "answered",
    "briefed",
    "dispatched",
    "steered",
    "progress",
    "report",
    "failed",
    "card_raised",
    "card_resolved",
    "status",
    "linked",
    "unlinked",
    "moved",
    "pr_opened",
    "ci",
    "landed",
    "merged",
    "triaged",
    "note",
    "compacted",
    "interrupted",
    "decided",
    "escalated",
    "review",
    "cap_reset",
    "replied"
  ]);
  const feedLineSchema = object({
    // The kind supplies the activity line's semantic dot color and accessible label.
    kind: _enum(["info", "ok", "warn", "danger", "you"]),
    text: string(),
    at: number$1(),
    /** The task the line is about, by key; a task-less line has none. */
    taskKey: string().optional(),
    /**
     * The timeline event a task line was authored from (`report`,
     * `dispatched`, `landed`, ...); a task-less line has none. A typed fact,
     * so a reader finds a line by what happened, never by its words.
     */
    event: taskEventKindSchema.optional(),
    /**
     * The line is the first mate's computer's own words, so its "this
     * computer" (`HERE`) is that computer: a computer that controls it shows
     * the line naming that computer instead (`hereAs`; docs/view.md, "The
     * first mate's own words"). A line of the captain's or a crewmate's
     * words has none, and neither does one from a home built before it.
     */
    saidHere: literal(true).optional(),
    /**
     * The line as a fact, worded where it is shown (docs/i18n.md, "Saved
     * facts"); `text` is its English, for a reader that words nothing itself.
     * A line said as it was written, such as a crewmate's, has none.
     */
    said: saidSchema.optional()
  });
  const PANEL_SUMMARY_PARTS_MAX = 4;
  const PANEL_SUMMARY_TEXT_MAX = 32;
  const PANEL_SUMMARY_LINE_MAX = 500;
  const summarySchema = array(
    union([
      strictObject({
        text: string().min(1).max(PANEL_SUMMARY_TEXT_MAX),
        strong: boolean().optional(),
        onRest: boolean().optional()
      }),
      strictObject({ since: number$1().int().nonnegative() }),
      strictObject({
        line: string().min(1).max(PANEL_SUMMARY_LINE_MAX),
        lead: string().min(1).max(PANEL_SUMMARY_TEXT_MAX).optional(),
        tone: _enum(["info", "ok", "warn", "danger", "you"]).optional(),
        feed: feedLineSchema.strict().optional()
      })
    ])
  ).max(PANEL_SUMMARY_PARTS_MAX).refine((parts) => parts.filter((part) => "line" in part).length <= 1).nullable();
  function panelSummaryOf(parts) {
    const parsed = summarySchema.safeParse(parts);
    if (!parsed.success) {
      throw new Error(
        `rail.summarize: at most ${PANEL_SUMMARY_PARTS_MAX} parts of at most ${PANEL_SUMMARY_TEXT_MAX} characters, one of them may be a line of at most ${PANEL_SUMMARY_LINE_MAX}, any may be an age ({ since: ms }), or null`
      );
    }
    return parsed.data;
  }
  string().regex(/^[A-Za-z0-9_-]{32}$/);
  const SCHEME_URL = `${APP_FRAME_SCHEME}://`;
  const BROWSER_FRAME_BASE_GLOBAL = "__infinitaryFrameBase";
  function windowFrameBase() {
    const base = globalThis[BROWSER_FRAME_BASE_GLOBAL];
    return typeof base === "string" ? base : void 0;
  }
  function windowFrameMessage(data) {
    const base = windowFrameBase();
    return base ? deepStrings(data, (text2) => atScheme(text2, base), 0, 6) : data;
  }
  function atScheme(text2, base) {
    return text2.startsWith(base) ? `${SCHEME_URL}${text2.slice(base.length)}` : text2;
  }
  function deepStrings(value, map, depth, limit) {
    if (typeof value === "string") return map(value);
    if (depth > limit || value === null || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map((each) => deepStrings(each, map, depth + 1, limit));
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) return value;
    return Object.fromEntries(
      Object.entries(value).map(([name, each]) => [name, deepStrings(each, map, depth + 1, limit)])
    );
  }
  const REQUEST_NEEDS = {
    action: "press",
    // A read's words and the store's keys go to the first mate's computer.
    subscribe: "press",
    store: "press",
    fetch: "press",
    unsubscribe: "none",
    // Each answers only a file the body names.
    data: "none",
    bytes: "none",
    capture: "none"
  };
  const MESSAGE_NEEDS = {
    // The card's unsent answers are kept on the first mate's computer and shown on the person's others.
    answers: "held",
    draft: "press",
    copy: "press",
    link: "address",
    // Pictures, words and state another part of this window draws; what leaves from there is the person's own press.
    annotate: "none",
    image: "none",
    expand: "none",
    // Each names one of the body's own kept files, task keys or knowledge entries, checked against the body.
    demo: "none",
    sound: "none",
    log: "none",
    task: "none",
    entry: "none",
    // A key the main process saw the person press.
    key: "none",
    send: "none",
    // Where the document stands: sizes, places and yes or no.
    ready: "none",
    resize: "none",
    pong: "none",
    interaction: "none",
    focused: "none",
    pressed: "none",
    typing: "none",
    asking: "none",
    escape: "none",
    "private-shown": "none",
    "private-hide": "none",
    "point-exit": "none",
    "visual-exit": "none",
    "visual-moved": "none",
    "selection-cleared": "none",
    "pointer-down": "none",
    revealed: "none",
    questioned: "none",
    found: "none",
    "section-found": "none",
    // Words the window searches for the person's own find.
    "find-text": "none"
  };
  const requestNeeds = (verb) => REQUEST_NEEDS[verb];
  const messageNeeds = (type) => MESSAGE_NEEDS[type];
  const NO_CAPTURE = "this frame has no camera or microphone";
  const HELD_REQUEST = (
    // i18n-exempt: not shown (an error for the card's code)
    "this card has used the camera or microphone, so it sends only on the person's own press in it, once a press"
  );
  async function captureAnswer(capture, ask2, stillThere) {
    if (!capture) return { refused: NO_CAPTURE };
    try {
      const answer = await capture.ask(ask2);
      const port = "port" in answer ? answer.port : void 0;
      if (!stillThere()) port?.close();
      return { answer, transfer: port ? [port] : [] };
    } catch (caught) {
      return { refused: caught instanceof Error ? caught.message : String(caught) };
    }
  }
  function heldMessage(spec, message, asked) {
    if (message.type === "request") return null;
    const needs = messageNeeds(message.type);
    if (needs === "none" || asked) return null;
    return spec.holdSends?.(needs, message.type === "link" ? message.href : void 0) ?? null;
  }
  function heldRequest(spec, verb) {
    const needs = requestNeeds(verb);
    return needs === "none" ? null : spec.holdSends?.(needs) ?? null;
  }
  function onceAllowed(held, run) {
    if (held) void held.then(run);
    else run(true);
  }
  const boxOf = (message) => message.top !== void 0 && message.height !== void 0 ? { top: message.top, height: message.height } : void 0;
  class FrameFind {
    constructor(port, document2, answerMs) {
      this.port = port;
      this.document = document2;
      this.answerMs = answerMs;
    }
    port;
    document;
    answerMs;
    seq = 0;
    marks = 0;
    finding;
    sectionSeq = 0;
    sectioning;
    /**
     * The words the document shows, in reading order, for finding in the
     * shown card (docs/keyboard.md, "Finding in the shown card"); undefined
     * when the document is not born or does not answer. Each read starts a new
     * finding: the marks that follow name the words of this read.
     */
    read() {
      const document2 = this.document();
      if (!document2) return Promise.resolve(void 0);
      this.finding?.read?.(void 0);
      this.finding?.mark?.(void 0);
      const seq = ++this.seq;
      return new Promise((resolve) => {
        const timer = globalThis.setTimeout(() => finish(void 0), this.answerMs);
        const finish = (text2) => {
          globalThis.clearTimeout(timer);
          if (this.finding?.seq === seq) this.finding = { seq };
          resolve(text2 === void 0 ? void 0 : { seq, text: text2 });
        };
        this.finding = { seq, read: finish };
        this.port.post({ fm: FRAME_BRIDGE_VERSION, type: "find-read", document: document2, seq });
      });
    }
    /**
     * Opens a section of the page with every fold holding it, and says where it
     * sits (docs/live-voice/sections.md); undefined when the page draws no such
     * section or does not answer. `read` is the read its words are counted in,
     * 0 for none.
     */
    section(section, read) {
      const document2 = this.document();
      if (!document2) return Promise.resolve(void 0);
      this.sectioning?.resolve(void 0);
      const seq = ++this.sectionSeq;
      return new Promise((resolve) => {
        const finish = (where) => {
          globalThis.clearTimeout(timer);
          if (this.sectioning?.seq === seq) this.sectioning = void 0;
          resolve(where);
        };
        const timer = globalThis.setTimeout(() => finish(void 0), this.answerMs);
        this.sectioning = { seq, resolve: finish };
        this.port.post({
          fm: FRAME_BRIDGE_VERSION,
          type: "find-section",
          document: document2,
          seq,
          read,
          kind: section.kind,
          key: sectionKey(section.name),
          nth: section.nth,
          of: section.of
        });
      });
    }
    /**
     * Draws the matches of the read numbered `seq` - offsets into its words -
     * with `current` lit and its folded section open, and answers with the
     * current match's box in the document. No spans clears every match, and
     * `once` has the next key pressed in the page clear them.
     */
    mark(seq, spans, current, once) {
      const document2 = this.document();
      if (!document2) return Promise.resolve(void 0);
      if (spans.length > 0 && this.finding?.seq !== seq) return Promise.resolve(void 0);
      this.finding?.mark?.(void 0);
      const mark = spans.length > 0 ? seq : ++this.seq;
      return new Promise((resolve) => {
        const timer = globalThis.setTimeout(() => finish(void 0), this.answerMs);
        const finish = (box) => {
          globalThis.clearTimeout(timer);
          if (this.finding?.seq === mark && this.finding.mark === finish)
            this.finding = { seq: mark };
          resolve(box);
        };
        const markId = ++this.marks;
        this.finding = { seq: mark, mark: finish, markId };
        this.port.post({
          fm: FRAME_BRIDGE_VERSION,
          type: "find-mark",
          document: document2,
          seq: mark,
          mark: markId,
          spans,
          current,
          ...once ? { once } : {}
        });
      });
    }
    heardText(message) {
      if (this.finding?.seq === message.seq) this.finding.read?.(message.text);
    }
    heardMark(message) {
      if (this.finding?.seq === message.seq && this.finding.markId === message.mark)
        this.finding.mark?.(boxOf(message));
    }
    heardSection(message) {
      if (message.document !== this.document() || this.sectioning?.seq !== message.seq) return;
      const box = boxOf(message);
      this.sectioning.resolve(
        box && message.start !== void 0 && message.end !== void 0 ? { ...box, words: { start: message.start, end: message.end } } : box
      );
    }
    /** The frame is gone, so a section still asked for will not be answered. */
    stop() {
      this.sectioning?.resolve(void 0);
    }
  }
  function noteFrameLink(href, what) {
    console.info(`[infinitary] link ${href}: ${what}`);
  }
  function noteDroppedLinkMessage(data, why) {
    if (typeof data !== "object" || data === null || !("type" in data) || data.type !== "link")
      return;
    const href = "href" in data ? data.href : void 0;
    const shown = typeof href === "string" ? href.slice(0, 2048) : JSON.stringify(href ?? null);
    noteFrameLink(shown, `not opened, ${why}`);
  }
  function questionsOf(message) {
    if (message.questions === void 0) {
      return message.questionsGap ? { questionsGap: message.questionsGap } : {};
    }
    const questions = cardQuestionsSchema.safeParse(message.questions);
    if (!questions.success) return { questionsGap: "invalid" };
    if (cardQuestionsBytes(questions.data) > CARD_QUESTIONS_MAX_BYTES) {
      return { questionsGap: "too-large" };
    }
    return { questions: questions.data };
  }
  const steppedByView = /* @__PURE__ */ new WeakMap();
  function tasksStepped(view) {
    let stepped = steppedByView.get(view);
    if (!stepped) {
      const found = /* @__PURE__ */ new Set();
      for (const { leftOut, open: open2 } of view.repos) {
        for (const entry2 of [...leftOut, ...open2?.repair ? [open2.repair] : []]) {
          found.add(entry2.taskId);
          if (entry2.review) found.add(entry2.review.taskId);
        }
      }
      stepped = found;
      steppedByView.set(view, stepped);
    }
    return stepped;
  }
  function taskMovesBatches(event, held) {
    if (event.type === "task_event") return event.kind === "moved";
    if (event.type !== "task_changed") return false;
    if (!held) return true;
    const stepped = tasksStepped(held);
    return stepped.has(event.taskId) || event.reviewOf != null && stepped.has(event.reviewOf);
  }
  const TASK_KEYS_PER_READ = 500;
  function sortBoardTasks(tasks) {
    return [...tasks].sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
  }
  function linkKey(link) {
    return `${link.fromId} ${link.toId} ${link.type}`;
  }
  function sortBoardLinks(links) {
    return [...links].sort((a, b) => linkKey(a).localeCompare(linkKey(b)));
  }
  function applyTaskBoardDelta(board, delta) {
    if (delta.seq <= board.seq) return board;
    if (delta.baseSeq !== board.seq) return null;
    const rows = new Map(board.tasks.map((task) => [task.id, task]));
    for (const id of delta.removed) rows.delete(id);
    for (const task of delta.upserts) rows.set(task.id, task);
    const links = new Map(board.links.map((link) => [linkKey(link), link]));
    for (const link of delta.links.removed) links.delete(linkKey(link));
    for (const link of delta.links.added) links.set(linkKey(link), link);
    const next = {
      seq: delta.seq,
      at: delta.at,
      projects: delta.projects,
      tasks: sortBoardTasks([...rows.values()]),
      links: sortBoardLinks([...links.values()])
    };
    if (board.closedLeftOut) {
      const gone = /* @__PURE__ */ new Set([...delta.removed, ...delta.upserts.map((task) => task.id)]);
      const done = {};
      for (const [projectId, ids] of Object.entries(board.closedLeftOut.done)) {
        const left = ids.filter((id) => !gone.has(id));
        if (left.length > 0) done[projectId] = left;
      }
      next.closedLeftOut = { done };
    }
    return next;
  }
  function boardDeltaMovesRecord(delta, id, held) {
    if (!held || delta.removed.length > 0) return true;
    const named = /* @__PURE__ */ new Set([id, ...held.blockedBy, ...held.blocks]);
    const under = /* @__PURE__ */ new Set([id]);
    for (const part of [...held.parts ?? [], ...held.partsUnderFinished ?? []]) {
      named.add(part.id);
      under.add(part.id);
    }
    for (const other of [
      held.parentId,
      held.replacedBy,
      held.reviewOf,
      held.waitChain?.on,
      held.waitChain?.end,
      held.basis?.ref
    ])
      if (other) named.add(other);
    for (const row of held.activityLog) {
      for (const line of [row, ...row.folded ?? []]) if (line.from) named.add(line.from.id);
    }
    return delta.upserts.some(
      (row) => named.has(row.id) || named.has(row.key) || row.parentId !== null && under.has(row.parentId)
    ) || [...delta.links.added, ...delta.links.removed].some(
      (link) => link.fromId === id || link.toId === id
    );
  }
  function cardsMoveRecord(cards, before, id, held) {
    if (!held || !before) return true;
    const listed = new Set(held.cards.map((card) => card.id));
    const own2 = (all) => JSON.stringify(all.filter((card) => card.taskId === id || listed.has(card.id)));
    return own2(cards) !== own2(before);
  }
  function threadMovesRecord(thread, held) {
    return !held || held.cards.some((card) => card.id === thread.cardId);
  }
  function responseMovesRecord(taskId, id, held) {
    if (!held || taskId === id) return true;
    const parts = held.parts ?? [];
    const underFinished = held.partsUnderFinished ?? [];
    return underFinished.length > 0 || parts.some((part) => part.id === taskId || part.status === "open" || part.status === "active");
  }
  const FIRSTMATE_SESSION_ID = "firstmate";
  const FEED_EVENT_TYPES = [
    "task_event",
    "firstmate_note",
    "memory_noted",
    "personalized",
    "user_turn",
    "repo_setup",
    "repo_configured",
    "repo_runs_on",
    "repo_unregistered",
    "device_joined",
    "device_setup",
    "device_update",
    "device_connection",
    "device_left",
    "device_ability",
    "device_scheduler",
    "device_reset_removal",
    "server_silent",
    "stop_unasked",
    "device_signed_in",
    "device_signed_out",
    "turn_failed"
  ];
  const feedTypes = new Set(FEED_EVENT_TYPES);
  function isFeedEvent(event) {
    return feedTypes.has(event.type);
  }
  function writesFeedLine(event) {
    switch (event.type) {
      case "task_event":
        return event.feed;
      case "personalized":
        return !event.run?.withdrawn;
      case "turn_failed":
        return event.taskId === FIRSTMATE_SESSION_ID && !event.paused;
      default:
        return true;
    }
  }
  function feedRunOf(event) {
    return event.type === "personalized" || event.type === "device_setup" || event.type === "device_update" ? event.run : void 0;
  }
  function changesFeed(event) {
    return isFeedEvent(event) && writesFeedLine(event) || feedRunOf(event)?.withdrawn === true;
  }
  const RESOURCE_DEMAND_RENEW_MS = 5e3;
  function panelComputerResources(view) {
    return {
      computers: view.computers.map((computer) => ({
        computerId: computer.computerId,
        label: computer.label,
        reading: panelReading(computer.reading)
      }))
    };
  }
  function panelReading(reading) {
    if (reading.status !== "fresh") return reading;
    const { graphics, memory } = reading.observation;
    const { memoryPressure } = memory;
    return {
      status: "fresh",
      ageMs: reading.ageMs,
      ...reading.disks ? {
        disks: reading.disks.map(({ startup, name, freeBytes, totalBytes }) => ({
          name: startup ? m.devicesStartupDisk() : name,
          freeBytes,
          totalBytes
        }))
      } : {},
      ...reading.memoryUsedBytes === void 0 ? {} : { memoryUsedBytes: reading.memoryUsedBytes },
      observation: {
        status: "sampled",
        epoch: reading.observation.epoch,
        sequence: reading.observation.sequence,
        sampleMs: reading.observation.sampleMs,
        cpu: {
          logicalCpus: reading.observation.cpu.logicalCpus,
          idleFraction: reading.observation.cpu.idleFraction
        },
        memory: {
          totalBytes: memory.totalBytes,
          ...memoryPressure === void 0 ? {} : { memoryPressure }
        },
        ...graphics ? { graphics: { busyFraction: graphics.busyFraction } } : {}
      }
    };
  }
  const PANEL_SETTING_NAMES = [
    "theme",
    "font",
    "window-wash",
    "window-size",
    "crew-model-names",
    "crew-labels",
    "ambient-music",
    "notifications",
    "cost-limit",
    "summary-point",
    "personal-resources",
    "panels-switch"
  ];
  const panelSettingNameSchema = _enum(PANEL_SETTING_NAMES);
  const panelSettingNamesSchema = array(panelSettingNameSchema).min(1).max(PANEL_SETTING_NAMES.length);
  const transcriptHeld = (read) => typeof read === "object" && read !== null && read.unchanged === true;
  const transcriptTail = (read) => typeof read === "object" && read !== null && typeof read.from === "number";
  function withTail(held, tail) {
    const shift = tail.earlier - held.earlier;
    if (tail.taskId !== held.taskId || tail.base !== held.revision || shift < 0 || shift + tail.from > held.lines.length)
      return null;
    return {
      taskId: tail.taskId,
      earlier: tail.earlier,
      lines: [...held.lines.slice(shift, shift + tail.from), ...tail.lines],
      revision: tail.revision
    };
  }
  function transcriptAfter(held, read) {
    if (transcriptHeld(read)) return read.revision === held.revision ? held : null;
    if (transcriptTail(read)) return withTail(held, read);
    return read;
  }
  const USAGE_PERIODS = ["7d", "30d", "all"];
  const usagePeriodSchema = _enum(USAGE_PERIODS);
  const USAGE_SCOPES = ["all", "task", "firstmate", "other"];
  const usageScopeSchema = _enum(USAGE_SCOPES);
  const usageQuerySchema = strictObject({
    period: usagePeriodSchema,
    scope: usageScopeSchema
  });
  const USAGE_TASKS_MAX = 5e3;
  const usageTaskSortSchema = _enum(["newest", "highest-cost"]);
  const usageTasksQuerySchema = strictObject({
    period: usagePeriodSchema,
    scope: usageScopeSchema,
    limit: number$1().int().min(1).max(USAGE_TASKS_MAX),
    sort: usageTaskSortSchema.optional()
  });
  const usageTaskCostsQuerySchema = strictObject({ period: usagePeriodSchema });
  const USAGE_WRAPPED_PERIODS = ["year", "30d", "all"];
  const usageWrappedQuerySchema = strictObject({
    period: _enum(USAGE_WRAPPED_PERIODS)
  });
  const WRAPPED_POLL_MS = 10 * 6e4;
  function entry(definition) {
    return definition;
  }
  const noArgs = strictObject({});
  const sessionArgs = strictObject({ id: string().min(1).max(128) });
  const taskArgs = strictObject({ id: string().min(1).max(64) });
  const KNOWLEDGE_EVENTS = /* @__PURE__ */ new Set([
    "knowledge_changed",
    "repo_setup",
    "repo_configured",
    "repo_unregistered"
  ]);
  const OBSERVE_RELOAD_EVENTS = /* @__PURE__ */ new Set([
    "turn_end",
    "turn_failed",
    "task_started",
    "task_finished",
    "task_report",
    "firstmate_state",
    "auth_reconnect_required"
  ]);
  const CREWMATE_EVENTS = /* @__PURE__ */ new Set([
    "tool_start",
    "tool_end",
    "turn_end",
    "turn_failed",
    "task_finished",
    "task_changed",
    "task_event"
  ]);
  const CREWMATE_LIVE_EVENTS = /* @__PURE__ */ new Set([
    "assistant_delta",
    "tool_start",
    "tool_end",
    "turn_end",
    "turn_failed",
    "task_finished",
    "task_changed"
  ]);
  const taskIdOf = (event) => "taskId" in event && typeof event.taskId === "string" ? event.taskId : void 0;
  const OBSERVE_LIVE_EVENTS = /* @__PURE__ */ new Set([
    "assistant_delta",
    "tool_start",
    "tool_end",
    "turn_end",
    "turn_failed"
  ]);
  const readCatalog = {
    "computers.resources": entry({
      channel: "inf:computers:resources",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        valueFromPush: "inf:computers:resources",
        // Renew the shared core source's demand lease, never sample per subscription.
        pollMs: RESOURCE_DEMAND_RENEW_MS
      },
      description: "Current CPU, memory and disk space readings for the computers that run work, with age or why unavailable."
    }),
    "observe.sessions": entry({
      channel: "inf:observe:sessions",
      args: noArgs,
      toRequest: () => [],
      invalidate: { events: (event) => OBSERVE_RELOAD_EVENTS.has(event.type), pollMs: 2e3 },
      description: "Every agent session Observe lists (development and alpha builds; docs/dev-observe.md)."
    }),
    "observe.session": entry({
      channel: "inf:observe:detail",
      args: sessionArgs,
      toRequest: (args) => [args.id],
      invalidate: {
        // A summary's usage arrives on a tool_end, after which no turn_end may follow for a while;
        // Observe also counts the calls of a summary only it records (`observed`).
        events: (event, args) => OBSERVE_RELOAD_EVENTS.has(event.type) || event.type === "tool_end" && (event.usage !== void 0 || event.observed !== void 0) && event.taskId === args.id
      },
      description: "One session's header and transcript, read from its file."
    }),
    "observe.live": entry({
      channel: "inf:observe:live",
      args: sessionArgs,
      toRequest: (args) => [args.id],
      invalidate: {
        events: (event, args) => OBSERVE_LIVE_EVENTS.has(event.type) && "taskId" in event && event.taskId === args.id
      },
      description: "One session's in-flight turn: text and tool calls not yet in its file."
    }),
    // Settings → Automation (docs/automation.md): a rule changes by a feed
    // line (create, save, pause, resume, delete), the Scheduler's own or the
    // trail of a catalog change; next runs and history move with the clock,
    // so the read also refreshes while the section is open.
    "automation.list": entry({
      channel: "inf:automation:list",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        events: (event) => event.type === "firstmate_note" || event.type === "personalized",
        pollMs: 3e4
      },
      description: "Every automation rule: its name, state, schedule, prompt and next run."
    }),
    // Kept running (docs/leftover-programs.md, "Kept running"): a close keeps
    // a job and writes its timeline line; a Remove's trail is a feed line.
    "automation.kept": entry({
      channel: "inf:automation:kept",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        events: (event) => event.type === "firstmate_note" || event.type === "task_event" || event.type === "task_finished" || event.type === "task_landed",
        pollMs: 3e4
      },
      description: "The jobs kept running past their task's close: each one's label, computer, account, task and last check."
    }),
    // The Batches panel (docs/forge.md, "The Batches panel"): the record moves
    // on its own event, the checks reading on another, and a project coming,
    // going or changing how its changes go moves which projects are listed.
    // A left-out change's next step moves with a task record - a review
    // opening or closing, an approval carried to a new version - and a task's
    // key and title come with it; most task changes are of other tasks, or of
    // changes that wait on nothing of their task's (`taskMovesBatches`).
    "batches.list": entry({
      channel: "inf:batches:list",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        events: (event, _args, held) => event.type === "repo_batch" || event.type === "batch_checks" || event.type === "repo_setup" || event.type === "repo_configured" || event.type === "repo_unregistered" || taskMovesBatches(event, held),
        // A finished batch leaves Last day a day after it ended, with no event.
        pollMs: 6e4,
        // A left-out change's task mostly moves nothing the panel says of it.
        sameValue: (current, next) => JSON.stringify(current) === JSON.stringify(next)
      },
      // Agents read the same answer with `tasks` and `batches` (src/core/batches/agentRead.ts).
      // i18n-exempt: read by whoever writes a panel, never shown in the app
      description: "Each project on batched pull requests: the approved changes in line, the open batch with its checks, the changes left out and the batches that ended in the last day."
    }),
    // A delivery is handled when a Firstmate turn ends, which no feed line says.
    "automation.history": entry({
      channel: "inf:automation:history",
      args: strictObject({ id: string().min(1) }),
      toRequest: (args) => [args.id],
      invalidate: {
        events: (event) => event.type === "firstmate_note" || event.type === "personalized" || event.type === "firstmate_state",
        pollMs: 3e4
      },
      description: "One automation rule's recent runs, newest first, each with where its delivery stands."
    }),
    // A rule's notes change by the captain's save, whose catalog trail is
    // read at once, or by a crewmate's report, which the poll reads.
    "automation.notes": entry({
      channel: "inf:automation:notes",
      // Every version unless only the newest is asked for.
      args: strictObject({
        id: string().min(1),
        versions: _enum(["current", "all"]).optional()
      }),
      toRequest: (args) => [args.id, args.versions ?? "all"],
      invalidate: {
        events: (event) => event.type === "personalized" || event.type === "firstmate_note",
        pollMs: 3e4
      },
      description: "One automation rule's notes, what its runs learned: the newest version, or every version newest first."
    }),
    // Settings → Usage (docs/usage.md): re-read when a model response is
    // recorded or a task changes, so the tab keeps up while it is open.
    "usage.summary": entry({
      channel: "inf:usage:summary",
      args: usageQuerySchema,
      toRequest: (args) => [args],
      invalidate: {
        events: (event) => event.type === "turn_end" || event.type === "tool_end" && event.usage !== void 0,
        pushes: ["inf:tasks", "inf:tasks:delta"]
      },
      description: "Recorded model usage by period and kind of work, in tokens and estimated dollars."
    }),
    // Read on opening and every minute: the setup lives in files and a shell the app does not watch.
    "usage.reporting": entry({
      channel: "inf:usage:reporting",
      args: noArgs,
      toRequest: () => [],
      invalidate: { pollMs: 6e4 },
      // i18n-exempt: served only to the first mate, as the read's description (src/core/pi/appReads.ts).
      description: "The host the usage report sends every model's work to, from a company's Claude Code reporting setup; claudeOnly, set only by older builds, when only Claude's own records go there; null when no host is known, which includes Claude's own client reporting straight to a company setup this app cannot read; connection is the host of the reporting connection the person added in Settings → Intelligence, which gets the same work too; connectionRefusal is why that connection's last send did not get through (unreachable, secure-connection or refused), until a send does or the person saves it again."
    }),
    "usage.tasks": entry({
      channel: "inf:usage:tasks",
      args: usageTasksQuerySchema,
      toRequest: (args) => [args],
      invalidate: {
        events: (event) => event.type === "turn_end" || event.type === "tool_end" && event.usage !== void 0,
        pushes: ["inf:tasks", "inf:tasks:delta"]
      },
      description: "Tasks with recorded usage by period and kind of work, ordered by creation time or estimated cost, and their count."
    }),
    "usage.taskCosts": entry({
      channel: "inf:usage:task-costs",
      args: usageTaskCostsQuerySchema,
      toRequest: (args) => [args],
      invalidate: {
        events: (event) => event.type === "turn_end" || event.type === "tool_end" && event.usage !== void 0,
        pushes: ["inf:tasks", "inf:tasks:delta"]
      },
      // i18n-exempt: served only to the first mate, as the read's description (src/core/pi/appReads.ts).
      description: "Each task finished in a period, and in the week before it, with what it and its reviews spent in tokens and estimated dollars."
    }),
    // Usage's Wrapped numbers also count answered cards and merged changes,
    // so a card's answer re-reads them too.
    "usage.wrapped": entry({
      channel: "inf:usage:wrapped",
      args: usageWrappedQuerySchema,
      toRequest: (args) => [args],
      // Read on open and on a period change, then slowly: it scans the period's
      // ledger records and resolved cards (tests/helpers/statementWalks.ts), too
      // much to repeat after every response, and a picture to post needs no
      // up-to-the-minute count.
      invalidate: { pollMs: WRAPPED_POLL_MS },
      // i18n-exempt: served only to the first mate, as the read's description (src/core/pi/appReads.ts).
      description: "What the crew did over a period (this year, the last 30 days or all time), counts and measures only: tasks finished, changes merged, decisions the captain made and how many kept or changed the recommended choice, the weekday with most tasks finished, each model's whole-percent share of crew time, tokens, the estimated dollars Usage shows, estimated crew time, the most tasks working at once, the longest run of days with a finished task, and tasks finished each day. A number with nothing recorded is absent."
    }),
    // The captain's own panels, as the app has them mounted right now
    // (talk-to-personalize Step 5). Observe's Panels group: not a session -
    // a mount has no transcript - but the one place a dev can see what
    // compiled, what is on a rail, what a server module exported, and which
    // one refused. The push IS the snapshot the core pushes on every
    // reconcile, so the read takes it as its value.
    "personal.mounts": entry({
      channel: "inf:plugins:personal:list",
      args: noArgs,
      toRequest: () => [],
      invalidate: { valueFromPush: "inf:plugins:personal" },
      description: "The personal panels the core has mounted, with their state (dev-only)."
    }),
    "quota.snapshot": entry({
      channel: "inf:quota:snapshot",
      args: noArgs,
      toRequest: () => [],
      invalidate: { pushes: ["inf:quota"] },
      description: "The latest quota reading across signed-in accounts."
    }),
    "feed.recent": entry({
      channel: "inf:feed:recent",
      args: noArgs,
      toRequest: (_args, grant) => grant.panel ? [{ panel: true }] : [],
      invalidate: { events: changesFeed },
      description: "The persisted activity feed, oldest first."
    }),
    "crew.counts": entry({
      channel: "inf:crew:counts",
      args: noArgs,
      toRequest: () => [],
      invalidate: { events: (event) => event.type === "crew_counts" },
      description: "Live crew strip counts."
    }),
    "repos.list": entry({
      channel: "inf:repos:list",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        events: (event) => event.type === "repo_setup" || event.type === "repo_configured" || event.type === "repo_runs_on" || event.type === "repo_batch" || event.type === "repo_unregistered"
      },
      description: "The managed fleet. Setup, settings and removal are `app_change` lines shared with Settings."
    }),
    "update.status": entry({
      channel: "inf:update:status",
      args: noArgs,
      toRequest: () => [],
      invalidate: { pollMs: 6e4 },
      description: "Whether a newer release is available."
    }),
    // The task protocol (task-system P3). The board rides its own push, and
    // the push carries the board itself - the snapshot the core rebuilt from
    // SQLite after the commit, equal to a fresh read by construction
    // (taskProtocol.push.test.ts) - so a subscriber takes the pushed value as it
    // lands (P4: the now panel paints a row within one coalescing window of
    // the write) rather than re-reading on every task event; a detail
    // re-reads only when ITS task changes or gains a timeline event.
    "tasks.board": entry({
      channel: "inf:tasks:board",
      // `closed: false` asks for the board without its closed rows: a reader
      // that has no use for them yet, so a view's first read stays light.
      args: strictObject({ closed: literal(false).optional() }),
      toRequest: (args) => args.closed === false ? [{ closed: false }] : [],
      narrows: {
        args: { closed: false },
        asksLess: (args) => args.closed === false,
        lesser: (value) => value.closedLeftOut !== void 0
      },
      invalidate: {
        presentation: true,
        valueFromPush: "inf:tasks",
        // A newer board, or the whole board where a lesser one is held, is news.
        sameValue: (current, next) => {
          const held = current;
          const read = next;
          if (held.seq !== read.seq) return held.seq > read.seq;
          return held.closedLeftOut === void 0 || read.closedLeftOut !== void 0;
        },
        // After the first push the core pushes what changed; the executor
        // folds it onto the board it holds, and a gap re-reads.
        deltaFromPush: {
          channel: "inf:tasks:delta",
          apply: (current, delta) => applyTaskBoardDelta(current, delta)
        }
      },
      description: "The live task board: open, underway, and recently closed work. `closed: false` leaves out the closed rows a reader has no use for yet."
    }),
    "tasks.detail": entry({
      channel: "inf:tasks:detail",
      args: taskArgs,
      toRequest: (args, grant) => grant.panel ? [args.id, { panel: true }] : [args.id],
      // A shown record has two readers, the record card and its body's frame.
      shared: true,
      invalidate: {
        presentation: true,
        pushes: ["inf:tasks"],
        // Most board changes are other tasks'; a record re-reads on those
        // that touch a row it names (`boardDeltaMovesRecord`). A card closing
        // or leaving changes the record's Cards row too, and its thread the
        // replies its timeline lists, for the record's own cards.
        pushesWhen: [
          {
            channel: "inf:cards",
            moves: (cards, args, held, before) => cardsMoveRecord(
              cards,
              before,
              args.id,
              held
            )
          },
          {
            channel: "inf:cards:thread",
            moves: (thread, _args, held) => threadMovesRecord(thread, held)
          },
          {
            channel: "inf:tasks:delta",
            moves: (delta, args, held) => boardDeltaMovesRecord(delta, args.id, held)
          }
        ],
        // Its own browser's fact moves on every command the crewmate runs,
        // and so does its Now line, which a card's thread shows while the
        // crewmate works on the captain's reply (INF-990 friction 3). Its
        // family spend moves on a model response of a task under it, and
        // every crewmate's model request ends a turn (`responseMovesRecord`).
        events: (event, args, held) => event.type === "personalized" || event.type === "repo_configured" || (event.type === "turn_end" || event.type === "tool_end" && event.usage !== void 0) && responseMovesRecord(event.taskId, args.id, held) || (event.type === "task_changed" || event.type === "task_event" || event.type === "task_browser" || event.type === "tool_start" || event.type === "tool_end") && event.taskId === args.id
      },
      description: "One task in full: goal, the captain's words, graph, report, timeline, delivery."
    }),
    // The task card's Crewmate tab (docs/task-card-tabs.md, "The Crewmate
    // tab"): the crewmate's sessions as a transcript, re-read when the task
    // or its crewmate's calls move, and each second while it shows, since a
    // call's result lands in the session after the call's own event. A
    // re-read names the revision it holds, so an answer whose sessions and
    // record did not move carries no lines and is not delivered again, and
    // one that moved carries only the lines from the first that differs; a
    // home without those answers sends the whole transcript, which
    // `sameValue` drops when it did not move.
    "tasks.crewmate": entry({
      channel: "inf:tasks:crewmate",
      args: taskArgs,
      toRequest: (args, _grant, held) => held === void 0 ? [args.id] : [args.id, held],
      held: {
        of: (current) => current.revision,
        after: (current, answer) => transcriptAfter(current, answer)
      },
      invalidate: {
        events: (event, args) => CREWMATE_EVENTS.has(event.type) && taskIdOf(event) === args.id,
        pollMs: 1e3,
        sameValue: (current, next) => current.revision === next.revision
      },
      description: "One task's crewmate session as a transcript: its words, calls, blocks and what it was told."
    }),
    // What the crewmate is writing in its running turn, before its session holds it.
    "tasks.crewmate.live": entry({
      channel: "inf:tasks:crewmate:live",
      args: taskArgs,
      toRequest: (args) => [args.id],
      invalidate: {
        events: (event, args) => CREWMATE_LIVE_EVENTS.has(event.type) && taskIdOf(event) === args.id,
        sameValue: (current, next) => current.text === next.text && current.since === next.since
      },
      description: "What one task's crewmate is writing in its running turn, and since when."
    }),
    // Typed text finds closed work the board no longer lists (FI3-579 piece
    // 3). Re-read when the board changes, so a dropped task appears at once.
    "tasks.search": entry({
      channel: "inf:tasks:search",
      args: strictObject({ query: string().max(200) }),
      toRequest: (args) => [args.query],
      invalidate: { pushes: ["inf:tasks", "inf:tasks:delta"] },
      description: "Closed work older than the board's window, or dropped, that typed words find anywhere in its record, each with where they matched."
    }),
    // Your asks (docs/task-board.md, "Your asks"): re-read when the board
    // moves, since its rows are the board's, and on `task_asks`, which the
    // home sends when a release fact or its own catch-up moved the answer. An
    // answer with the seq already held says nothing new; any other seq
    // replaces it, since a home that restarted, updated or moved counts again.
    "tasks.asks": entry({
      channel: "inf:tasks:asks",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        pushes: ["inf:tasks", "inf:tasks:delta"],
        events: (event) => event.type === "task_asks",
        sameValue: (current, next) => current.seq === next.seq
      },
      // i18n-exempt: served only to the first mate, as the read's description (src/core/pi/appReads.ts).
      description: "Your asks: each followed message of yours whose own work holds a task the board lists, newest first, with its work's ids and where merged work stands in a release."
    }),
    // The tasks the window's words name by exact key, live or closed at any
    // age (INF-3896): one request for every key the board does not list.
    "tasks.keys": entry({
      channel: "inf:tasks:keys",
      args: strictObject({
        keys: array(string().min(1).max(64)).min(1).max(TASK_KEYS_PER_READ)
      }),
      toRequest: (args) => [args.keys],
      invalidate: { pushes: ["inf:tasks", "inf:tasks:delta"] },
      description: "Recorded tasks, live or closed at any age, with exactly these keys."
    }),
    "projects.list": entry({
      channel: "inf:projects:list",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        presentation: true,
        pushes: ["inf:tasks", "inf:tasks:delta"],
        events: (event) => event.type === "repo_setup" || event.type === "repo_configured" || event.type === "repo_runs_on" || event.type === "repo_batch" || event.type === "repo_unregistered"
      },
      description: "Scratch plus every project the managed repositories belong to, with live counts."
    }),
    // The person's open proposed changes where their projects live (git
    // integration PR 1.2), read through the app's own sign-in: one request,
    // re-read when a sign-in changes and every five minutes while a panel
    // shows it. Not signed in, it answers empty and says so.
    "forge.changes": entry({
      channel: "inf:forges:changes",
      args: noArgs,
      toRequest: () => [],
      invalidate: { pushes: ["inf:forges"], pollMs: 3e5 },
      description: "Your open pull requests where your projects live, newest first, with their checks."
    }),
    // Knowledge (docs/knowledge.md, "The browser"), in alpha and development
    // builds only: the collections and their counts, a bounded graph of one
    // collection's concepts, its Concepts and Findings a page at a time, and
    // one entry whole. Scoped as Firstmate's reads are; a stable build refuses
    // each before it opens the collection. Re-read after a write and when a
    // project comes or goes; a finding's sources are checked again then.
    "knowledge.collections": entry({
      channel: "inf:knowledge:collections",
      args: noArgs,
      toRequest: () => [],
      invalidate: {
        events: (event) => KNOWLEDGE_EVENTS.has(event.type)
      },
      description: "Each knowledge collection, private first, with its concepts, findings and directions counted."
    }),
    "knowledge.graph": entry({
      channel: "inf:knowledge:graph",
      args: knowledgeGraphArgsSchema,
      toRequest: (args) => [args],
      invalidate: { events: (event) => KNOWLEDGE_EVENTS.has(event.type) },
      description: "One collection's concepts and their connections, at most 75 and 200, with what was left out."
    }),
    "knowledge.concepts": entry({
      channel: "inf:knowledge:concepts",
      args: knowledgeConceptsArgsSchema,
      toRequest: (args) => [args],
      invalidate: { events: (event) => KNOWLEDGE_EVENTS.has(event.type) },
      description: "A page of one collection's concepts, by name or as typed words find them."
    }),
    "knowledge.findings": entry({
      channel: "inf:knowledge:findings",
      args: knowledgeFindingsArgsSchema,
      toRequest: (args) => [args],
      invalidate: { events: (event) => KNOWLEDGE_EVENTS.has(event.type) },
      description: "A page of one collection's findings with their standing, filtered for rechecking or differing evidence."
    }),
    "knowledge.entry": entry({
      channel: "inf:knowledge:entry",
      args: knowledgeEntryArgsSchema,
      toRequest: (args) => [args],
      invalidate: { events: (event) => KNOWLEDGE_EVENTS.has(event.type) },
      description: "One concept or finding whole: its evidence, checks, history and declared uses."
    }),
    "knowledge.directions": entry({
      channel: "inf:knowledge:directions",
      args: knowledgeDirectionsArgsSchema,
      toRequest: (args) => [args],
      invalidate: {
        events: (event) => KNOWLEDGE_EVENTS.has(event.type)
      },
      description: "Standing directions for one project, with their origin, never ordinary findings."
    }),
    "knowledge.direction": entry({
      channel: "inf:knowledge:direction",
      args: knowledgeDirectionArgsSchema,
      toRequest: (args) => [args],
      invalidate: {
        events: (event) => KNOWLEDGE_EVENTS.has(event.type)
      },
      description: "One standing direction and its paged edit history, read-only."
    }),
    // The entries a card body names, for its references, and what one task's
    // work declared it used, for its record: re-read after a write, as the
    // browser's are.
    "knowledge.refs": entry({
      channel: "inf:knowledge:refs",
      args: knowledgeRefsArgsSchema,
      toRequest: (args) => [args],
      invalidate: { events: (event) => KNOWLEDGE_EVENTS.has(event.type) },
      description: "The concepts and findings among the ids a card names, with where each stands."
    }),
    "knowledge.uses": entry({
      channel: "inf:knowledge:uses",
      args: knowledgeUsesArgsSchema,
      toRequest: (args) => [args],
      invalidate: { events: (event) => KNOWLEDGE_EVENTS.has(event.type) },
      description: "What one task's work declared it used: each revision it relied on beside the current one."
    }),
    // The captain's preferences (talk-to-personalize Step 1): the theme and
    // the rail layout the host applies to the window. Written by the window's
    // own controls and by the Firstmate's `personalize` tool alike; every
    // write pushes the whole value, so the read takes the push as its own.
    "shell.preferences": entry({
      channel: "inf:shell:preferences",
      args: noArgs,
      toRequest: () => [],
      invalidate: { valueFromPush: "inf:shell:preferences" },
      description: "The theme, the rail layout, and the panels switch the host applies for the captain."
    }),
    // The app settings a panel may read (primitives/live-reads.md,
    // "settings.current"): each named action catalog line's panel value, and
    // never a line without one. A look change pushes the whole preferences;
    // every other catalog change leaves a `personalized` line.
    "settings.current": entry({
      channel: "inf:settings:current",
      args: strictObject({ names: panelSettingNamesSchema }),
      toRequest: (args) => [args.names],
      invalidate: {
        pushes: ["inf:shell:preferences"],
        events: (event) => event.type === "personalized",
        sameValue: (current, next) => JSON.stringify(current) === JSON.stringify(next)
      },
      // i18n-exempt: told to a panel's author and the crew, never shown in the window
      description: "The current value of each named app setting a panel may read: look, sound and a few switches."
    }),
    // The record, through SQL (plugin data surface, Phase B; src/shared/sql.ts):
    // a read-only query over the published views the plugin's grant names -
    // the host adds the grant, so a subscriber passes the query alone and a
    // plugin with no grant reaches nothing. Live the way the captain's B3
    // decided: after any app event (and a quota reading, which is not one)
    // the host re-runs it on the 40 ms coalescing tick, the query process
    // answers from what it has unless the database's `data_version` moved,
    // and an answer that says the same thing is not delivered again.
    sql: entry({
      channel: "inf:sql:query",
      args: sqlQuerySchema,
      toRequest: (args, grant) => [{ ...args, views: [...grant.sql ?? []] }],
      invalidate: {
        events: () => true,
        pushes: ["inf:quota"],
        sameValue: sameSqlAnswer
      },
      description: "A read-only SQL query over the published views of the app's record."
    })
  };
  const COALESCE_MS = 40;
  class ReadSubscriptionError extends Error {
    constructor(code, message) {
      super(message);
      this.code = code;
      this.name = "ReadSubscriptionError";
    }
    code;
  }
  class ReadExecutor {
    constructor(api, catalog = readCatalog) {
      this.api = api;
      this.catalog = catalog;
    }
    api;
    catalog;
    /** The running pushed reads, by name and request, while any reader holds one. */
    shared = /* @__PURE__ */ new Map();
    /**
     * Starts one subscription. Throws synchronously when the read is not in
     * the catalog or the args do not parse; every later failure reaches
     * `listener.onError`. The returned function stops it. `grant` is the
     * plugin's, from its manifest, added by the host that binds it - never
     * something the subscriber passes.
     */
    subscribe(name, rawArgs, listener, grant = {}) {
      const entry2 = Object.hasOwn(this.catalog, name) ? this.catalog[name] : void 0;
      if (!entry2) throw new ReadSubscriptionError("read_unknown", `no read named "${name}"`);
      const parsed = entry2.args.safeParse(rawArgs);
      if (!parsed.success) {
        throw new ReadSubscriptionError("bad_args", `"${name}" args: ${parsed.error.message}`);
      }
      const args = parsed.data;
      const readName = name;
      const { invalidate } = entry2;
      const { narrows } = entry2;
      const asksLess = narrows?.asksLess(args) ?? false;
      const whole = asksLess ? entry2.args.parse({}) : args;
      const key = invalidate.valueFromPush || invalidate.deltaFromPush || entry2.shared ? `${name}\0${JSON.stringify(entry2.toRequest(whole, grant))}` : void 0;
      let source = key === void 0 ? void 0 : this.shared.get(key);
      if (!source) {
        source = this.open(readName, entry2, whole, grant, () => {
          if (key !== void 0) this.shared.delete(key);
        });
        if (key !== void 0) this.shared.set(key, source);
      }
      return source.join(listener, asksLess);
    }
    /** One read's run, held value and invalidations, handed to every reader joined to it. */
    open(readName, entry2, args, grant, closed) {
      const listeners = /* @__PURE__ */ new Set();
      const wholeReaders = /* @__PURE__ */ new Set();
      const { narrows } = entry2;
      const readArgs = () => narrows && wholeReaders.size === 0 ? narrows.args : args;
      const each = (send) => {
        for (const listener of [...listeners]) {
          try {
            send(listener);
          } catch (caught) {
            queueMicrotask(() => {
              throw caught;
            });
          }
        }
      };
      let disposed = false;
      let inFlight = false;
      let inFlightLesser = false;
      let dirty = false;
      let welcome;
      let failed = false;
      let retry = false;
      let resynced = false;
      let timer;
      let delivered = 0;
      let epoch = 0;
      let passedOver = [];
      let current;
      let hasValue = false;
      let heldUnfit = false;
      const deliver = (value) => {
        delivered += 1;
        epoch += 1;
        current = value;
        hasValue = true;
        failed = false;
        const shown = this.api.present?.(readName, value, grant) ?? value;
        each((listener) => listener.onValue(shown));
      };
      const { sameValue } = entry2.invalidate;
      const run = () => {
        timer = void 0;
        if (disposed) return;
        if (inFlight) {
          dirty = true;
          return;
        }
        inFlight = true;
        retry = false;
        const forResync = resynced;
        resynced = false;
        inFlightLesser = narrows !== void 0 && wholeReaders.size === 0;
        passedOver = [];
        const started = delivered;
        const held = entry2.held && hasValue && !heldUnfit ? entry2.held.of(current) : void 0;
        heldUnfit = false;
        const input2 = readArgs();
        const round = welcome;
        const read = () => round ? this.api.read(readName, input2, grant, held, round) : this.api.read(readName, input2, grant, ...held === void 0 ? [] : [held]);
        welcome = void 0;
        const result = round ? round.ask(entry2.channel, entry2.toRequest(input2, grant, held), read) : read();
        result.then((value) => {
          if (disposed) return;
          if (started !== delivered) {
            if (forResync) resynced = true;
            if (failed || forResync || wantsWhole()) dirty = true;
            return;
          }
          let next = value;
          if (held !== void 0 && entry2.held) {
            next = entry2.held.after(current, value);
            if (next === current && !failed) return;
            if (next === null) {
              heldUnfit = true;
              dirty = true;
              return;
            }
          }
          if (hasValue && !failed && sameValue?.(current, next)) return;
          deliver(next);
          if (passedOver.some((moves) => moves(next))) dirty = true;
        }).catch((caught) => {
          if (!disposed) {
            failed = true;
            if (retry) dirty = true;
            const error2 = {
              code: "read_failed",
              message: caught instanceof Error ? caught.message : String(caught)
            };
            each((listener) => listener.onError(error2));
          }
        }).finally(() => {
          inFlight = false;
          passedOver = [];
          if (dirty && !disposed) {
            dirty = false;
            schedule();
          }
        });
      };
      const schedule = () => {
        if (disposed || timer !== void 0) return;
        timer = setTimeout(run, COALESCE_MS);
      };
      const refresh = () => {
        welcome = void 0;
        schedule();
      };
      const heard = (moves) => {
        if (moves(hasValue ? current : void 0)) refresh();
        else if (inFlight) passedOver.push(moves);
      };
      const wantsWhole = () => narrows !== void 0 && wholeReaders.size > 0 && hasValue && narrows.lesser(current);
      const detach = [];
      const { invalidate } = entry2;
      if (this.api.onPresentation && invalidate.presentation) {
        detach.push(
          this.api.onPresentation(() => {
            if (disposed || !hasValue) return;
            epoch += 1;
            const shown = this.api.present?.(readName, current, grant) ?? current;
            each((listener) => listener.onValue(shown));
          })
        );
      }
      if (invalidate.events) {
        const accepts = invalidate.events;
        detach.push(this.api.onEvent((event) => heard((held) => accepts(event, args, held))));
      }
      for (const channel of invalidate.pushes ?? []) {
        detach.push(this.api.onPush(channel, refresh));
      }
      for (const { channel, moves } of invalidate.pushesWhen ?? []) {
        let last;
        detach.push(
          this.api.onPush(channel, (payload) => {
            const before = last;
            last = payload;
            heard((held) => moves(payload, args, held, before));
          })
        );
      }
      if (invalidate.valueFromPush) {
        detach.push(
          this.api.onPush(invalidate.valueFromPush, (payload) => {
            if (disposed || hasValue && sameValue?.(current, payload)) return;
            welcome = void 0;
            deliver(payload);
          })
        );
      }
      if (invalidate.deltaFromPush) {
        const { apply } = invalidate.deltaFromPush;
        detach.push(
          this.api.onPush(invalidate.deltaFromPush.channel, (payload) => {
            if (disposed) return;
            const next = hasValue ? apply(current, payload) : null;
            if (next === null) {
              refresh();
              return;
            }
            if (next !== current) {
              welcome = void 0;
              deliver(next);
            }
          })
        );
      }
      if (invalidate.pollMs) {
        const poll = setInterval(refresh, invalidate.pollMs);
        detach.push(() => clearInterval(poll));
      }
      if (this.api.onResync)
        detach.push(
          this.api.onResync((round) => {
            welcome = round;
            resynced = true;
            schedule();
          })
        );
      if (this.api.onRetryFailed) {
        detach.push(
          this.api.onRetryFailed((round) => {
            if (inFlight) retry = true;
            else if (failed) {
              welcome = round;
              schedule();
            }
          })
        );
      }
      const stop = () => {
        if (disposed) return;
        disposed = true;
        if (timer !== void 0) clearTimeout(timer);
        for (const detachOne of detach) detachOne();
        closed();
      };
      return {
        join: (subscriber, asksLess = false) => {
          const listener = {
            onValue: (value) => subscriber.onValue(value),
            onError: (error2) => subscriber.onError(error2)
          };
          const first = listeners.size === 0;
          listeners.add(listener);
          if (narrows && !asksLess) {
            wholeReaders.add(listener);
            if (!first && inFlight && inFlightLesser) dirty = true;
            else if (wantsWhole()) refresh();
          }
          if (first) {
            run();
          } else if (hasValue) {
            const joined = epoch;
            queueMicrotask(() => {
              if (disposed || !listeners.has(listener) || epoch !== joined) return;
              listener.onValue(this.api.present?.(readName, current, grant) ?? current);
            });
          } else if (!inFlight) {
            refresh();
          }
          return () => {
            wholeReaders.delete(listener);
            if (listeners.delete(listener) && listeners.size === 0) stop();
          };
        }
      };
    }
  }
  class FrameSubscriptions {
    constructor(executor, post, reuseReads, delivered = () => {
    }) {
      this.executor = executor;
      this.post = post;
      this.reuseReads = reuseReads;
      this.delivered = delivered;
    }
    executor;
    post;
    reuseReads;
    delivered;
    live = /* @__PURE__ */ new Map();
    /** The read each live subscription names, so a declaration that drops it ends it. */
    named = /* @__PURE__ */ new Map();
    /** Each live subscription as asked, with its last delivered value. */
    asked = /* @__PURE__ */ new Map();
    /** Subscriptions the host ended because their read is no longer declared. */
    revoked = /* @__PURE__ */ new Set();
    get size() {
      return this.live.size;
    }
    /** Starts one subscription, or says why not. */
    subscribe(declaration, request) {
      if (!declaration.reads.includes(request.read)) {
        return {
          code: "read_not_declared",
          // i18n-exempt: not shown (a console line, or an error for the panel's code)
          message: `plugin "${declaration.pluginId}" does not declare the read "${request.read}"`
        };
      }
      if (this.live.has(request.sub)) {
        return { code: "bad_request", message: `subscription ${request.sub} already exists` };
      }
      if (this.live.size >= FRAME_MAX_SUBSCRIPTIONS) {
        return {
          code: "too_many_subscriptions",
          // i18n-exempt: not shown (a console line, or an error for the panel's code)
          message: `a frame may hold ${FRAME_MAX_SUBSCRIPTIONS} subscriptions`
        };
      }
      const sub = request.sub;
      const grant = isAppPlugin(declaration.pluginId) ? declaration.grant ?? {} : { ...declaration.grant, panel: true };
      const asked = { read: request.read, args: request.args, grant, last: void 0 };
      let previous;
      let stop;
      try {
        stop = this.executor.subscribe(
          request.read,
          request.args,
          {
            onValue: (value) => {
              if (!this.live.has(sub)) return;
              const transfer = this.reuseReads() ? transferReadValue(previous, value) : { value };
              previous = value;
              asked.last = value;
              this.post({ fm: FRAME_BRIDGE_VERSION, type: "data", sub, ...transfer });
              this.delivered();
            },
            onError: (error2) => {
              if (this.live.has(sub))
                this.post({ fm: FRAME_BRIDGE_VERSION, type: "data", sub, error: error2 });
            }
          },
          grant
        );
      } catch (caught) {
        if (caught instanceof ReadSubscriptionError)
          return { code: caught.code, message: caught.message };
        return {
          code: "read_failed",
          message: caught instanceof Error ? caught.message : String(caught)
        };
      }
      this.live.set(sub, stop);
      this.named.set(sub, request.read);
      this.asked.set(sub, asked);
      return void 0;
    }
    /** Every read held live now, as asked, with the value each last delivered. */
    liveReads() {
      return [...this.asked.values()].map((read) => ({ ...read }));
    }
    /** Ends one subscription the frame asked to stop, or says why not. */
    unsubscribe(sub) {
      if (this.revoked.delete(sub)) return void 0;
      const stop = this.live.get(sub);
      if (!stop) return { code: "subscription_unknown", message: `no subscription ${sub}` };
      this.live.delete(sub);
      this.named.delete(sub);
      this.asked.delete(sub);
      stop();
      return void 0;
    }
    /**
     * The frame's declaration changed from `before` to `after`: each
     * subscription whose read it no longer names, or a `sql` read whose views
     * changed, ends at once, and the frame's `onError` hears why while it
     * keeps what it drew.
     */
    redeclared(before, after) {
      const viewsMoved = viewsOf(after.grant) !== viewsOf(before.grant);
      for (const [sub, read] of this.named) {
        if (after.reads.includes(read) && !(read === "sql" && viewsMoved)) continue;
        this.live.get(sub)?.();
        this.live.delete(sub);
        this.named.delete(sub);
        this.asked.delete(sub);
        this.revoked.add(sub);
        this.post({
          fm: FRAME_BRIDGE_VERSION,
          type: "data",
          sub,
          error: {
            code: "read_not_declared",
            // i18n-exempt: not shown (a console line, or an error for the panel's code)
            message: `"${read}" is no longer a read this frame may use`
          }
        });
      }
    }
    /** Ends every subscription: the frame's document was replaced or stopped. */
    drop() {
      for (const stop of this.live.values()) stop();
      this.live.clear();
      this.named.clear();
      this.asked.clear();
      this.revoked.clear();
    }
  }
  function viewsOf(grant) {
    return (grant?.sql ?? []).join(",");
  }
  function byteLength(value) {
    const text2 = JSON.stringify(value) ?? "";
    return new TextEncoder().encode(text2).byteLength;
  }
  function plainAnswer(answer) {
    if (answer === void 0) return void 0;
    try {
      const text2 = JSON.stringify(answer);
      return text2 === void 0 ? void 0 : JSON.parse(text2);
    } catch {
      return void 0;
    }
  }
  function widthMessage(width, maximized) {
    return { fm: FRAME_BRIDGE_VERSION, type: "width", width, ...maximized ? { maximized } : {} };
  }
  const CARD_DATA_HOST = "data";
  const CARD_CODE_HOST = "code";
  const CARD_BINARY_HOST = "binary";
  const CARD_LIBRARY_HOSTS = { js: CARD_CODE_HOST, bin: CARD_BINARY_HOST };
  const DATA_FILE_NAME = /^([A-Za-z0-9_-]{1,64})-([0-9a-f]{32})\.json$/;
  const LIBRARY_FILE_NAME = /^([A-Za-z0-9_-]{1,64})-([0-9a-f]{32})\.(js|bin)$/;
  function parseCardDataFileName(name) {
    const match = DATA_FILE_NAME.exec(name);
    if (!match) return void 0;
    const [, taskId, hex] = match;
    if (!taskId || !hex) return void 0;
    return { taskId, id: `${taskId}-${hex}`, fileName: name };
  }
  function cardDataName(src) {
    const prefix = `${APP_FRAME_SCHEME}://${CARD_DATA_HOST}/`;
    if (!src.startsWith(prefix)) return void 0;
    const name = src.slice(prefix.length);
    return parseCardDataFileName(name) ? name : void 0;
  }
  function parseCardLibraryFileName(name) {
    const match = LIBRARY_FILE_NAME.exec(name);
    if (!match) return void 0;
    const [, taskId, hex, kind] = match;
    if (!taskId || !hex || !kind) return void 0;
    return { taskId, id: `${taskId}-${hex}`, hex, kind, fileName: name };
  }
  function cardLibraryName(src, kind) {
    const prefix = `${APP_FRAME_SCHEME}://${CARD_LIBRARY_HOSTS[kind]}/`;
    if (!src.startsWith(prefix)) return void 0;
    const name = src.slice(prefix.length);
    return parseCardLibraryFileName(name)?.kind === kind ? name : void 0;
  }
  function namedCardFile({ verb, src }, named, reads2) {
    const name = verb === "data" ? cardDataName(src) : cardLibraryName(src, "bin");
    const names = verb === "data" ? named.data : named.binary;
    const read = reads2[verb];
    return name && names?.has(name) && read ? () => read(name) : void 0;
  }
  const ABSENT = "absent";
  function fingerprint(value) {
    const text2 = JSON.stringify(value) ?? "";
    let h1 = 3735928559;
    let h2 = 1103547991;
    for (let i = 0; i < text2.length; i++) {
      const code = text2.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 2654435761);
      h2 = Math.imul(h2 ^ code, 1597334677);
    }
    h1 = Math.imul(h1 ^ h1 >>> 16, 2246822507) ^ Math.imul(h2 ^ h2 >>> 13, 3266489909);
    h2 = Math.imul(h2 ^ h2 >>> 16, 2246822507) ^ Math.imul(h1 ^ h1 >>> 13, 3266489909);
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  }
  class StoreSeen {
    /** Key to the fingerprint the frame last had; undefined while unknown. */
    seen = /* @__PURE__ */ new Map();
    /** A request of the frame's own was answered: what it now has. */
    answered(request, response) {
      switch (request.op) {
        case "get":
          this.seen.set(
            request.key,
            response.value === void 0 ? ABSENT : fingerprint(response.value)
          );
          return;
        case "set":
          this.seen.set(request.key, fingerprint(request.value));
          return;
        case "delete":
          this.seen.set(request.key, ABSENT);
          return;
        case "list":
          for (const entry2 of response.entries ?? []) {
            this.seen.set(entry2.key, fingerprint(entry2.value));
          }
          return;
      }
    }
    /** The frame was told the key changed; what it has of it is unknown until it reads. */
    told(key) {
      this.seen.set(key, void 0);
    }
    /** A new document has read nothing yet. */
    forget() {
      this.seen.clear();
    }
    /**
     * The keys to tell the frame of, given the whole slice as it is now: each
     * listed key whose value the frame does not have, and each key it knew of
     * that is gone, each once. Each is then counted as told at that value, so
     * a later listing tells it again only when its value moved once more.
     */
    toTell(entries) {
      const keys = [];
      const listed = /* @__PURE__ */ new Set();
      for (const entry2 of entries) {
        listed.add(entry2.key);
        const now = fingerprint(entry2.value);
        if (this.seen.get(entry2.key) === now) continue;
        this.seen.set(entry2.key, now);
        keys.push(entry2.key);
      }
      for (const [key, seen] of this.seen) {
        if (listed.has(key) || seen === ABSENT) continue;
        this.seen.set(key, ABSENT);
        keys.push(key);
      }
      return keys;
    }
  }
  const FRAME_COLLECT_TIMEOUT_MS = 1e3;
  const FRAME_WATCHDOG_INTERVAL_MS = 1e3;
  const FRAME_WATCHDOG_MISSES = 4;
  const browserTimers = {
    setInterval: (callback, ms) => globalThis.setInterval(callback, ms),
    clearInterval: (handle) => globalThis.clearInterval(handle)
  };
  const V = FRAME_BRIDGE_VERSION;
  const hostUpdates = /* @__PURE__ */ new Set();
  class FrameController {
    constructor(spec, theme, deps, port) {
      this.deps = deps;
      this.port = port;
      this.spec = spec;
      this.theme = theme;
      this.subscriptions = new FrameSubscriptions(
        deps.executor,
        (message) => this.port.post(message),
        () => this.reuseReads,
        () => this.hostUpdated()
      );
      this.find = new FrameFind(
        port,
        () => this.disposed || !this.ready ? void 0 : this.documentId,
        FRAME_COLLECT_TIMEOUT_MS
      );
    }
    deps;
    port;
    spec;
    theme;
    /** The window's choice on personal details, sent with every theme; none until a host gives one. */
    privacy;
    /** The color theme's rule last given, sent with every theme; none until a host gives one. */
    colors;
    ready = false;
    reuseReads = false;
    documentId;
    retiredDocuments = /* @__PURE__ */ new Set();
    /** Counts the documents the mount was pointed at, so an answer finds the one that asked. */
    births = 0;
    /** Whether the document has read its form: one not started yet, such as a held page's, posts no reading. */
    formRead = false;
    disposed = false;
    inFlight = 0;
    subscriptions;
    watchdog = null;
    /** Ends the wait for the page to show while the watchdog's clock is stopped; null while it runs. */
    stopAwaitingShown = null;
    pingSeq = 0;
    /**
     * The watchdog's own pings not yet judged, each with the question to the
     * main process whose answer judges it; `heard` pings come in between.
     */
    watched = [];
    answeredSeq = 0;
    /** Presses the frame said began in its window (`pressed`), counted from its birth. */
    pressed = 0;
    /** Each `heard` waiting on the pong to its own ping, by that ping's number. */
    hearing = /* @__PURE__ */ new Map();
    missed = 0;
    /** Pings this document answered in a row, until it is steady (`onSteady`). */
    kept = 0;
    steady = false;
    unborn = 0;
    /** The last question asked before the watched document was expected. */
    expectedAfter = 0;
    mainAsked = 0;
    mainAnswered = 0;
    stopStoreNotices = null;
    storeSeen = new StoreSeen();
    /** Store resyncs asked since the listing in flight began; 0 while none lists. */
    storeResyncAsks = 0;
    activated = false;
    revealSeq = 0;
    revealing;
    find;
    collectSeq = 0;
    questionSeq = 0;
    questioning;
    collecting = /* @__PURE__ */ new Map();
    get isReady() {
      return this.ready;
    }
    get subscriptionCount() {
      return this.subscriptions.size;
    }
    /** The reads the page holds live now, as it asked for them, with their last values. */
    liveReads() {
      return this.subscriptions.liveReads();
    }
    /**
     * The latest declaration; a card's actions can change between renders. A
     * read the new declaration no longer names, or a `sql` read whose views
     * changed, ends at once (a card revised without it, or a card that
     * closed): the frame's `onError` hears why, and it keeps what it drew.
     */
    update(spec) {
      const before = this.spec;
      this.spec = { ...this.spec, ...spec };
      this.subscriptions.redeclared(before, this.spec);
    }
    /** Dark or Light, and the rule that lays the window's color theme over it (docs/themes.md). */
    setTheme(theme, colors) {
      this.theme = theme;
      this.colors = colors;
      if (this.ready) this.port.post(this.themeMessage());
    }
    /** Whether the page hides personal details, sent with the theme as part of the window's look. */
    setPrivacy(privacy) {
      this.privacy = privacy;
      if (this.ready) this.port.post(this.themeMessage());
    }
    themeMessage() {
      return {
        fm: V,
        type: "theme",
        theme: this.theme,
        ...this.colors === void 0 ? {} : { colors: this.colors },
        ...this.privacy === void 0 ? {} : { private: this.privacy }
      };
    }
    /** Hands a part back its state from the full-screen copy (`inf-expanded`). */
    expanded(index, state2) {
      if (this.ready) this.port.post({ fm: V, type: "expanded", index, state: state2 });
    }
    /**
     * Pushes the host's view state. A document not yet born gets it on its
     * `ready` instead, the way the theme does, so a frame never has to ask
     * for the state it was born into.
     */
    setState(state2) {
      this.spec = { ...this.spec, state: state2 };
      if (this.ready) {
        this.port.post({ fm: V, type: "state", state: state2 });
        this.hostUpdated();
      }
    }
    hostUpdated() {
      for (const listener of hostUpdates) listener(this);
    }
    /** Pushes a card's shown size; a document not yet born gets it on its `ready`. */
    setWidth(width, maximized) {
      this.spec = { ...this.spec, ...width ? { width } : {}, maximized };
      if (this.ready && width) this.port.post(widthMessage(width, maximized));
    }
    /** Pushes the chrome's box over the document; a document not yet born gets it on its `ready`. */
    setInset(inset) {
      const before = this.spec.inset;
      if (before?.width === inset?.width && before?.height === inset?.height) return;
      this.spec = { ...this.spec, inset };
      if (this.ready && inset) this.port.post({ fm: V, type: "inset", ...inset });
    }
    /** Pushes the document's markup; a document not yet born gets it on its `ready`. */
    setMarkup(markup) {
      if (markup === this.spec.markup) return;
      this.spec = { ...this.spec, markup };
      if (this.ready && markup !== void 0) {
        this.port.post({ fm: V, type: "markup", html: markup });
        this.hostUpdated();
      }
    }
    /** Pushes the keys a card body links; a document not yet born gets them on its `ready`. */
    setTaskKeys(keys) {
      this.spec = { ...this.spec, taskKeys: keys };
      if (this.ready && keys) this.port.post({ fm: V, type: "tasks", keys: [...keys] });
    }
    /** Pushes the Private sites list a card body links by; a document not yet born gets it on its `ready`. */
    setPrivateSites(sites) {
      this.spec = { ...this.spec, privateSites: sites };
      if (this.ready && sites && this.spec.addresses)
        this.port.post({ fm: V, type: "sites", sites: [...sites] });
    }
    /** Pushes the key a rest elsewhere lights; a document not yet born gets it on its `ready`. */
    setLitKey(key) {
      if ((this.spec.litKey ?? null) === key) return;
      this.spec = { ...this.spec, litKey: key };
      if (this.ready) this.port.post({ fm: V, type: "lit", key });
    }
    /** Pushes the knowledge references a card body links; a document not yet born gets them on its `ready`. */
    setEntryRefs(refs) {
      this.spec = { ...this.spec, entryRefs: refs };
      if (this.ready && refs) this.port.post({ fm: V, type: "entries", entries: [...refs] });
    }
    /**
     * The card is shown (FI3-871): its page, and every later document of the
     * mount, releases its held scripts and animations. A document not yet
     * born gets it on its `ready`, after the rest of what it was born into.
     * Once shown, a mount stays shown.
     */
    activate() {
      if (this.disposed || this.activated) return;
      this.activated = true;
      if (this.ready) this.port.post({ fm: V, type: "activate" });
    }
    /**
     * One message from the frame. Anything outside the envelope is dropped; a
     * link says so on the console at each step (`noteFrameLink`).
     */
    receive(data) {
      if (this.disposed) {
        noteDroppedLinkMessage(data, "its frame is gone");
        return;
      }
      const parsed = frameMessageSchema.safeParse(windowFrameMessage(data));
      if (!parsed.success) {
        noteDroppedLinkMessage(data, "its message is not one the bridge sends");
        return;
      }
      const message = parsed.data;
      if (message.type === "link") noteFrameLink(message.href, "heard from its frame");
      if (message.type !== "ready" && typeof data === "object" && data !== null && "document" in data && data.document !== this.documentId) {
        if (message.type === "link")
          noteFrameLink(
            message.href,
            // i18n-exempt: not shown (a console line, or an error for the panel's code)
            "not opened, it came from a document the frame no longer shows"
          );
        return;
      }
      const asked = message.type === "answers" && message.seq !== void 0 && this.collecting.has(message.seq);
      const birth = this.births;
      onceAllowed(heldMessage(this.spec, message, asked), (allowed) => {
        if (allowed && !this.disposed && birth === this.births) this.take(message);
      });
    }
    take(message) {
      switch (message.type) {
        case "ready":
          if (message.document && this.retiredDocuments.has(message.document)) return;
          if (this.documentId !== message.document) {
            if (this.documentId !== void 0) this.spec.onPrivateShown?.(this.documentId, false);
            this.retireDocument();
            this.spec.form?.onDocumentChange?.();
          }
          this.spec.capture?.documentGone();
          this.dropSubscriptions();
          this.storeSeen.forget();
          this.births += 1;
          this.formRead = false;
          this.ready = true;
          this.reuseReads = message.reuseReads === true;
          this.documentId = message.document;
          this.spec.onReady?.();
          this.port.post(this.themeMessage());
          if (this.spec.state !== void 0) {
            this.port.post({ fm: V, type: "state", state: this.spec.state });
          }
          if (this.spec.form) {
            this.port.post({
              fm: V,
              type: "form",
              fill: this.spec.form.fill() ?? null,
              ...this.spec.form.readOnly ? { readOnly: true } : {}
            });
          }
          if (this.spec.width) this.port.post(widthMessage(this.spec.width, this.spec.maximized));
          if (this.spec.inset) this.port.post({ fm: V, type: "inset", ...this.spec.inset });
          if (this.spec.markup !== void 0)
            this.port.post({ fm: V, type: "markup", html: this.spec.markup });
          if (this.spec.onImage || this.spec.onEscape || this.spec.onExpand || this.spec.onSound || this.spec.addresses || this.spec.capture) {
            this.port.post({
              fm: V,
              type: "keys",
              pictures: this.spec.onImage !== void 0,
              escape: this.spec.onEscape !== void 0,
              ...this.spec.onExpand ? { expand: true } : {},
              ...this.spec.onSound ? { sound: true } : {},
              ...this.spec.addresses ? { addresses: true } : {},
              ...this.spec.capture ? { capture: true } : {}
            });
          }
          if (this.spec.addresses && this.spec.privateSites) {
            this.port.post({ fm: V, type: "sites", sites: [...this.spec.privateSites] });
          }
          if (this.spec.taskKeys) {
            this.port.post({ fm: V, type: "tasks", keys: [...this.spec.taskKeys] });
          }
          if (this.spec.litKey) this.port.post({ fm: V, type: "lit", key: this.spec.litKey });
          if (this.spec.entryRefs) {
            this.port.post({ fm: V, type: "entries", entries: [...this.spec.entryRefs] });
          }
          if (message.document)
            this.port.post({
              fm: V,
              type: "initialize",
              document: message.document,
              ...this.spec.rebuildsAccessibility ? { rebuildAccessibility: true } : {}
            });
          if (this.activated) this.port.post({ fm: V, type: "activate" });
          this.armWatchdog();
          this.listenToStore();
          this.spec.onBorn?.();
          return;
        case "annotate":
          if (this.spec.onAnnotation && this.spec.revision?.starts.includes(message.target.start) && (message.target.span?.endPart === void 0 || message.target.span.endPart >= message.target.start && this.spec.revision.starts.includes(message.target.span.endPart)))
            this.spec.onAnnotation(message.target, message.box, message.focus, message.keys === true);
          return;
        case "point-exit":
          this.spec.onPointExit?.();
          return;
        case "visual-exit":
          this.spec.onVisualExit?.();
          return;
        case "visual-moved":
          this.spec.onVisualMoved?.({
            top: message.top,
            height: message.height,
            ...message.mode !== void 0 ? { mode: message.mode } : {},
            ...message.options !== void 0 ? { options: message.options } : {},
            ...message.field !== void 0 ? { field: message.field } : {},
            ...message.focus !== void 0 ? { focus: message.focus } : {},
            ...message.carry === true ? { carry: true } : {}
          });
          return;
        case "selection-cleared":
          this.spec.onSelectionCleared?.();
          return;
        case "pointer-down":
          this.spec.onPointerDown?.();
          return;
        case "revealed": {
          const pending = this.revealing;
          if (!pending || message.seq !== pending.seq || message.offerId !== pending.offerId || this.spec.revision?.offerId !== pending.offerId)
            return;
          pending.resolve(
            message.top !== void 0 && message.height !== void 0 ? {
              top: message.top,
              height: message.height,
              ...message.pictures && message.index !== void 0 ? { shown: { index: message.index, pictures: message.pictures } } : {}
            } : void 0
          );
          return;
        }
        case "find-text":
          this.find.heardText(message);
          return;
        case "found":
          this.find.heardMark(message);
          return;
        case "section-found":
          this.find.heardSection(message);
          return;
        case "questioned": {
          if (message.document !== this.documentId) return;
          const where = message.end === true ? { end: true } : message.top !== void 0 && message.height !== void 0 ? { top: message.top, height: message.height } : {};
          if (message.seq === void 0) {
            this.spec.onQuestioned?.(where);
            return;
          }
          if (this.questioning?.seq === message.seq) this.questioning.resolve(where);
          return;
        }
        case "pong":
          if (message.seq > this.answeredSeq) this.answeredSeq = message.seq;
          for (const [seq, heard] of this.hearing) if (seq <= message.seq) heard(true);
          return;
        case "resize":
          if (message.document !== this.documentId) return;
          if (message.initialized && message.live) this.spec.onLiveChange?.();
          if (message.width !== 0) {
            this.spec.onResize?.(message.height, message.initialized === true);
            this.spec.onFactsLine?.(message.line);
          }
          this.spec.onScrollsItself?.(message.scrolls === true);
          if (message.initialized && message.height > 0 && message.width !== void 0 && message.width > 0) {
            this.spec.onDrawn?.(message.height, message.width, message.held === true);
          }
          return;
        case "interaction":
          if (message.document === this.documentId) this.spec.onInteraction?.();
          return;
        // The window's own focus guards read it (`guardFrameActivation`).
        case "focused":
          if (!message.focused && message.document === this.documentId)
            this.spec.onTyping?.(void 0);
          return;
        // The window's own press count reads it too (app/presses.ts).
        case "pressed":
          this.pressed += 1;
          this.spec.onPressed?.();
          return;
        case "private-shown":
          if (message.document === this.documentId)
            this.spec.onPrivateShown?.(message.document, message.shown);
          return;
        case "private-hide":
          if (message.document === this.documentId) this.spec.onPrivateHide?.();
          return;
        case "key":
          if (message.document === this.documentId) this.spec.onKey?.(message.press);
          return;
        case "typing":
          if (message.document === this.documentId) this.spec.onTyping?.(message.typing);
          return;
        case "send":
          if (message.document === this.documentId) this.spec.onSend?.(message.press, message.asks);
          return;
        case "asking":
          if (message.document === this.documentId) this.spec.onAsking?.(message.asking);
          return;
        case "expand":
          this.spec.onExpand?.(message.index, message.state);
          return;
        case "escape":
          if (message.document === this.documentId) this.spec.onEscape?.();
          return;
        case "link":
          this.spec.onLink?.(message.href);
          return;
        case "draft":
          if (message.starter) this.spec.onDraft?.(message.text, message.starter);
          else this.spec.onDraft?.(message.text);
          return;
        case "task":
          if (message.document !== this.documentId) return;
          if (!this.spec.taskKeys?.includes(message.key)) return;
          if (message.gesture === "rest" && !message.box) return;
          this.spec.onTask?.({
            gesture: message.gesture,
            key: message.key,
            part: message.part ?? "number",
            ...message.box ? { box: message.box } : {}
          });
          return;
        case "entry":
          if (message.document !== this.documentId) return;
          if (!this.spec.entryRefs?.some((ref) => ref.id === message.id)) return;
          this.spec.onEntry?.(message.id);
          return;
        case "image":
          if (message.index < message.pictures.length) {
            this.spec.onImage?.(message.index, message.pictures, void 0, message.asked === true);
          }
          return;
        case "demo": {
          const { src, poster, caption, durationMs, play } = message;
          this.spec.onDemo?.({
            src,
            poster,
            caption,
            durationMs,
            play,
            sound: message.sound === true
          });
          return;
        }
        case "sound": {
          const { src, caption, durationMs } = message;
          this.spec.onSound?.({ src, caption, durationMs });
          return;
        }
        case "log": {
          const { src, name, bytes } = message;
          this.spec.onLog?.({ src, name, bytes });
          return;
        }
        case "answers": {
          if (!this.spec.form) return;
          const { answered, of, changed, picked, defaults, steps, answers, pageSet, seq } = message;
          if (answered > of || changed > of || picked > of) return;
          if (questionAnswers(answers).length !== of) return;
          if (steps !== void 0 && steps > of) return;
          if (defaults !== void 0 && defaults > of) return;
          const reading = {
            answered,
            of,
            changed,
            picked,
            ...defaults ? { defaults } : {},
            ...steps !== void 0 ? { steps } : {},
            answers,
            ...pageSet?.length ? { pageSet } : {}
          };
          this.formRead = true;
          this.spec.form.onAnswers(reading);
          if (seq !== void 0) {
            this.collecting.get(seq)?.({ ...reading, ...questionsOf(message) });
            this.collecting.delete(seq);
          }
          return;
        }
        case "request": {
          const { id, fm: _fm, type: _type, ...rest } = message;
          const asker = { id, document: this.documentId, birth: this.births };
          const request = frameRequestSchema.safeParse(rest);
          if (!request.success) {
            this.refuse(asker, "bad_request", "malformed request");
            return;
          }
          this.handle(asker, request.data);
          return;
        }
      }
    }
    annotate(mode, queued, current, focus = false, clear = false) {
      if (!this.ready || !this.documentId || !this.spec.onAnnotation) return;
      this.port.post({
        fm: V,
        type: "annotation",
        document: this.documentId,
        mode,
        queued,
        ...current ? { current } : {},
        focus,
        ...clear ? { clear } : {}
      });
    }
    /**
     * Reveal a note's part. `picture` also asks which pictures the part's picture opens with: 0 for
     * the part itself, or which of its pictures counted from 1.
     */
    revealAnnotation(target, picture) {
      const offer = this.spec.revision?.offerId;
      return offer ? this.reveal(offer, target.start, false, target.span, picture) : Promise.resolve(void 0);
    }
    /** Reveal a known target on this exact offer; a retired or silent document answers nothing. */
    reveal(offerId, start, keyboard, span, picture) {
      if (this.disposed || !this.ready || !this.documentId || this.spec.revision?.offerId !== offerId || !this.spec.revision.starts.includes(start))
        return Promise.resolve(void 0);
      this.revealing?.resolve(void 0);
      const seq = ++this.revealSeq;
      return new Promise((resolve) => {
        const finish = (box) => {
          globalThis.clearTimeout(timer);
          if (this.revealing?.seq === seq) this.revealing = void 0;
          resolve(box);
        };
        const timer = globalThis.setTimeout(() => finish(void 0), FRAME_COLLECT_TIMEOUT_MS);
        this.revealing = { seq, offerId, resolve: finish };
        this.port.post({
          fm: V,
          type: "reveal",
          document: this.documentId,
          seq,
          offerId,
          start,
          keyboard,
          ...span ? { span } : {},
          ...picture !== void 0 ? { picture } : {}
        });
      });
    }
    /** The words the page shows ({@link FrameFind.read}). */
    findRead() {
      return this.find.read();
    }
    /** Opens a section of the page and says where it sits ({@link FrameFind.section}). */
    findSection(section, read) {
      return this.find.section(section, read);
    }
    /** Lights matches of a read, or clears them ({@link FrameFind.mark}). */
    findMark(seq, spans, current, once = false) {
      return this.find.mark(seq, spans, current, once);
    }
    /**
     * A step through a card body's questions (docs/keyboard.md, "Moving
     * between a card's questions"): where it landed, `end` past the last one,
     * an empty answer when the body asks no question it can go to, and
     * undefined when the document is not born or does not answer.
     */
    question(ask2) {
      if (this.disposed || !this.ready || !this.spec.form) return Promise.resolve(void 0);
      this.questioning?.resolve(void 0);
      const seq = ++this.questionSeq;
      return new Promise((resolve) => {
        const finish = (where) => {
          globalThis.clearTimeout(timer);
          if (this.questioning?.seq === seq) this.questioning = void 0;
          resolve(where);
        };
        const timer = globalThis.setTimeout(() => finish(void 0), FRAME_COLLECT_TIMEOUT_MS);
        this.questioning = { seq, resolve: finish };
        this.port.post({ fm: V, type: "question", seq, ...ask2 });
      });
    }
    /**
     * A fresh reading of a card body's form, for the footer click that sends
     * it: undefined when the mount watches no form, the document is not born,
     * or it does not answer within FRAME_COLLECT_TIMEOUT_MS (a wedged frame) -
     * the caller then falls back on the last reading it heard.
     */
    collect(focusUnpicked = false) {
      if (this.disposed || !this.ready || !this.spec.form) return Promise.resolve(void 0);
      this.collectSeq += 1;
      const seq = this.collectSeq;
      return new Promise((resolve) => {
        const timer = globalThis.setTimeout(() => {
          this.collecting.delete(seq);
          resolve(void 0);
        }, FRAME_COLLECT_TIMEOUT_MS);
        this.collecting.set(seq, (answers) => {
          globalThis.clearTimeout(timer);
          resolve(answers);
        });
        this.port.post({ fm: V, type: "collect", seq, focusUnpicked });
      });
    }
    /**
     * Another window's change to the card's draft (docs/card-authoring.md,
     * "Unsent picks follow you"): the bridge applies the answers by name to the
     * body on screen, and to a page whose form has not started, such as one
     * prepared off screen, as it starts. True once this document has read its
     * form, whose next reading then says what it made of them. False for a
     * mount that watches no form, a read-only body, or a document not yet
     * born, which takes the draft at its birth.
     */
    fill(answers) {
      if (this.disposed || !this.ready || !this.spec.form || this.spec.form.readOnly) return false;
      this.port.post({ fm: V, type: "fill", answers });
      return this.formRead;
    }
    /**
     * The host just gave the frame focus back (docs/keyboard.md, "Cards and
     * frames"): the document's element that last had focus takes it again,
     * with its caret. Nothing for a document not yet born.
     */
    returnFocus() {
      if (this.disposed || !this.ready) return;
      this.port.post({ fm: V, type: "focus" });
    }
    /**
     * Starts visual or cursor mode in the body, leaves visual to cursor, or
     * ends it with its selection cleared (docs/keyboard.md, "Selecting words by keys").
     * Only the host starts it.
     */
    visual(start) {
      if (this.disposed || !this.ready || !this.documentId) return;
      if (start && "leaveToCursor" in start) {
        this.port.post({
          fm: V,
          type: "visual",
          document: this.documentId,
          on: false,
          leaveToCursor: true
        });
        return;
      }
      this.port.post({
        fm: V,
        type: "visual",
        document: this.documentId,
        on: start !== null,
        ...start ?? {}
      });
    }
    /** Sends a cursor key from the window to the body's bridge while focus stays on the card. */
    cursorKey(input2) {
      if (this.disposed || !this.ready || !this.documentId) return;
      this.port.post({ fm: V, type: "cursor-key", document: this.documentId, ...input2 });
    }
    /** Carries the visible cursor into view after the card body scrolled. */
    cursorScroll(view) {
      if (this.disposed || !this.ready || !this.documentId) return;
      this.port.post({ fm: V, type: "cursor-scroll", document: this.documentId, ...view });
    }
    /** Steps between questions in cursor mode, or returns to the last/first question from buttons. */
    cursorQuestion(ask2) {
      if (this.disposed || !this.ready || !this.documentId) return;
      this.port.post({ fm: V, type: "cursor-question", document: this.documentId, ...ask2 });
    }
    /** A movement command's key: the bridge presses it on the element focused inside. */
    move(key) {
      if (this.disposed || !this.ready) return;
      this.port.post({ fm: V, type: "move", key });
    }
    /**
     * Resolves once the frame has answered a ping sent now (INF-1146). The
     * frame's messages reach the window in the order it sent them, however
     * late its process sends them, so by then the window has heard every
     * press that began in the frame before the ping reached it (`pressed`,
     * app/presses.ts). A document not yet born has begun none; one that is
     * gone, or silent for FRAME_COLLECT_TIMEOUT_MS (a wedged frame), resolves
     * it too. Resolves with whether the frame itself answered.
     */
    heard() {
      if (this.disposed || !this.ready) return Promise.resolve(false);
      this.pingSeq += 1;
      const seq = this.pingSeq;
      return new Promise((resolve) => {
        const timer = globalThis.setTimeout(() => settle2(false), FRAME_COLLECT_TIMEOUT_MS);
        const settle2 = (answered) => {
          globalThis.clearTimeout(timer);
          this.hearing.delete(seq);
          resolve(answered);
        };
        this.hearing.set(seq, settle2);
        this.port.post({ fm: V, type: "ping", seq });
      });
    }
    /** How many presses the frame has said began in its window. */
    pressesBegun() {
      return this.pressed;
    }
    dispose() {
      if (this.disposed) return;
      this.disposed = true;
      this.spec.capture?.documentGone();
      if (this.documentId !== void 0) {
        this.spec.onTyping?.(void 0);
        this.spec.onAsking?.(void 0);
        this.spec.onPrivateShown?.(this.documentId, false);
      }
      this.revealing?.resolve(void 0);
      this.questioning?.resolve(void 0);
      this.find.stop();
      for (const resolve of this.collecting.values()) resolve(void 0);
      this.collecting.clear();
      for (const heard of this.hearing.values()) heard(false);
      this.disarmWatchdog();
      this.dropSubscriptions();
      this.stopStoreNotices?.();
      this.stopStoreNotices = null;
    }
    /**
     * Tells the frame which keys of ITS slice changed, from whichever side
     * wrote them. Started once, with the first document of a store-bound
     * mount; the slice is the one the host bound, read at each change.
     */
    listenToStore() {
      if (this.stopStoreNotices || !this.spec.store || !this.deps.store) return;
      const stopChanges = this.deps.store.onChange((change) => {
        if (this.disposed || !this.ready) return;
        if (change.extensionId !== this.spec.store?.extensionId) return;
        if (change.draft === true !== (this.spec.store.draft === true)) return;
        this.storeSeen.told(change.key);
        this.port.post({ fm: V, type: "store", key: change.key });
      });
      const stopResyncs = this.deps.store.onResync?.(() => void this.resyncStore());
      this.stopStoreNotices = () => {
        stopChanges();
        stopResyncs?.();
      };
    }
    /**
     * The view read everything again, so the store changes it missed are
     * gone: the frame hears each key of its slice whose value differs from
     * what it last read, and each key it knew of that is gone, so a panel
     * drawing old data re-reads it while one already current reads nothing.
     * Each key is told once a resync; one asked while the slice is listed
     * waits and lists once more after it, so a burst of resyncs costs at most
     * two listings and tells no key twice for the same value.
     */
    async resyncStore() {
      this.storeResyncAsks += 1;
      if (this.storeResyncAsks > 1) return;
      try {
        let asked;
        do {
          asked = this.storeResyncAsks;
          const slice = this.spec.store;
          const store = this.deps.store;
          if (this.disposed || !this.ready || !slice || !store) return;
          const birth = this.births;
          const answer = await store.request({
            op: "list",
            extensionId: slice.extensionId,
            ...slice.draft ? { draft: true } : {}
          }).catch(() => void 0);
          if (!answer || this.disposed || !this.ready || birth !== this.births) return;
          for (const key of this.storeSeen.toTell(answer.entries ?? [])) {
            this.port.post({ fm: V, type: "store", key });
          }
        } while (this.storeResyncAsks !== asked);
      } finally {
        this.storeResyncAsks = 0;
      }
    }
    /**
     * The host just pointed the frame at a new document. An armed watchdog
     * starts counting at once: a document must be born (post `ready`) within
     * FRAME_WATCHDOG_MISSES intervals, because a script that wedges its frame
     * before the bridge's `ready` reaches the host would otherwise never arm
     * the ping clock at all.
     */
    expectDocument() {
      if (this.disposed) return;
      this.retireDocument();
      this.storeSeen.forget();
      this.documentId = void 0;
      this.spec.form?.onDocumentChange?.();
      this.births += 1;
      this.formRead = false;
      this.ready = false;
      this.spec.capture?.documentGone();
      this.dropSubscriptions();
      this.armWatchdog();
    }
    retireDocument() {
      this.revealing?.resolve(void 0);
      if (!this.documentId) return;
      this.spec.onTyping?.(void 0);
      this.spec.onAsking?.(void 0);
      this.retiredDocuments.add(this.documentId);
      if (this.retiredDocuments.size > 32) {
        const first = this.retiredDocuments.values().next().value;
        if (first !== void 0) this.retiredDocuments.delete(first);
      }
    }
    /**
     * A fresh document gets a fresh watchdog, ticking every interval.
     *
     * Every message between the window and a frame waits in the main process,
     * so the watchdog judges a frame only against the main process's own
     * answers (INF-935): a tick while the main process has not answered the
     * question the last tick asked judges nothing and sends nothing. A ping
     * goes out before its tick's question, so that question's answer says the
     * main process passed the ping on. A healthy frame answers at once, so its
     * answer stands in the main process ahead of the next tick's question,
     * and the answer to THAT question judges the ping: a ping is missed when
     * it is still unanswered then. Judged by the first answer alone, a main
     * process that stalls again a few milliseconds after each answer let the
     * question's answer through and held the frame's, so a healthy frame
     * missed once per stall (INF-3798). A throttled host clock only pings
     * less often - it never counts a miss the frame did not make.
     *
     * Before `ready` a tick counts the document as not yet born, once the
     * main process has answered a question asked after it was expected. Its
     * load waits on the main process at every step, so a tick at which the
     * main process has not answered starts that count again.
     *
     * A tick while the page is hidden counts nothing and sends nothing: a
     * collapsed panel, or the window while the screen is off, may not run,
     * and that is not a wedge. The streak starts again when the page shows.
     * While the window's own page is hidden the clock stops too, until it
     * shows (`page`).
     */
    armWatchdog() {
      this.disarmWatchdog();
      if (!this.spec.onUnresponsive) return;
      const timers = this.deps.timers ?? browserTimers;
      this.restartStreak();
      this.kept = 0;
      this.steady = false;
      this.watchdog = timers.setInterval(() => this.tick(), FRAME_WATCHDOG_INTERVAL_MS);
    }
    /** Forgets every miss, unborn tick and unjudged ping: counting starts from now. */
    restartStreak() {
      this.missed = 0;
      this.unborn = 0;
      this.watched = [];
      this.expectedAfter = this.mainAsked;
    }
    tick() {
      if (this.deps.paused?.()) {
        this.restartStreak();
        this.sleepWhileHidden();
        return;
      }
      if (!this.mainAnsweredLast()) {
        this.unborn = 0;
        return;
      }
      if (!this.ready) {
        if (this.mainAnswered > this.expectedAfter) {
          this.unborn += 1;
          if (this.unborn >= FRAME_WATCHDOG_MISSES) {
            this.unresponsive();
            return;
          }
        }
        this.askMain();
        return;
      }
      for (const ping of this.watched) {
        if (ping.judgedBy > this.mainAnswered) continue;
        if (this.answeredSeq >= ping.seq) {
          this.missed = 0;
          this.keep();
          continue;
        }
        this.missed += 1;
        this.kept = 0;
        if (this.missed >= FRAME_WATCHDOG_MISSES) {
          this.unresponsive();
          return;
        }
      }
      this.watched = this.watched.filter((ping) => ping.judgedBy > this.mainAnswered);
      this.pingSeq += 1;
      this.port.post({ fm: V, type: "ping", seq: this.pingSeq });
      this.askMain();
      this.watched.push({ seq: this.pingSeq, judgedBy: this.mainAsked + 1 });
    }
    /** One more ping answered in a row; a run as long as the stopping streak makes the document steady. */
    keep() {
      if (this.steady) return;
      this.kept += 1;
      if (this.kept < FRAME_WATCHDOG_MISSES) return;
      this.steady = true;
      this.spec.onSteady?.();
    }
    /**
     * Whether the main process answered the question the last tick asked.
     * Without `askMain` it is taken to answer each question by the next tick.
     */
    mainAnsweredLast() {
      if (!this.deps.askMain) this.mainAnswered = this.mainAsked;
      return this.mainAnswered >= this.mainAsked;
    }
    /** Asks the main process the next question. One question is in flight at a time. */
    askMain() {
      this.mainAsked += 1;
      const ask2 = this.deps.askMain;
      if (!ask2) return;
      const seq = this.mainAsked;
      const heard = () => {
        if (seq > this.mainAnswered) this.mainAnswered = seq;
      };
      void ask2().then(heard, heard);
    }
    unresponsive() {
      this.disarmWatchdog();
      this.ready = false;
      this.spec.capture?.documentGone();
      for (const heard of this.hearing.values()) heard(false);
      this.dropSubscriptions();
      this.spec.onUnresponsive?.();
    }
    disarmWatchdog() {
      this.stopAwaitingShown?.();
      this.stopAwaitingShown = null;
      if (this.watchdog === null) return;
      (this.deps.timers ?? browserTimers).clearInterval(this.watchdog);
      this.watchdog = null;
    }
    /**
     * Stops the clock while the window's page is hidden, and starts it again
     * once the page shows, the streak counted from then. What the document has
     * already shown of itself (`kept`, `steady`) stays, as it is the same
     * document.
     */
    sleepWhileHidden() {
      const page = this.deps.page;
      if (!page?.hidden()) return;
      this.disarmWatchdog();
      this.stopAwaitingShown = page.onShown(() => {
        this.stopAwaitingShown?.();
        this.stopAwaitingShown = null;
        this.restartStreak();
        const timers = this.deps.timers ?? browserTimers;
        this.watchdog = timers.setInterval(() => this.tick(), FRAME_WATCHDOG_INTERVAL_MS);
      });
    }
    handle(asker, request) {
      onceAllowed(heldRequest(this.spec, request.verb), (allowed) => {
        if (this.disposed || asker.birth !== this.births) return;
        if (allowed) this.answer(asker, request);
        else this.refuse(asker, "capability_not_granted", HELD_REQUEST);
      });
    }
    answer(asker, request) {
      switch (request.verb) {
        case "subscribe":
          this.answerRead(asker, this.subscriptions.subscribe(this.spec, request));
          return;
        case "unsubscribe":
          this.answerRead(asker, this.subscriptions.unsubscribe(request.sub));
          return;
        case "action":
          void this.action(asker, request);
          return;
        case "fetch":
          void this.fetch(asker, request);
          return;
        case "store":
          void this.storeRequest(asker, request);
          return;
        case "data":
        case "bytes":
          void this.fileRequest(asker, request);
          return;
        case "capture":
          void this.capture(asker, request.ask);
          return;
      }
    }
    async capture(asker, ask2) {
      if (!this.admit(asker)) return;
      const stillThere = () => this.addressed(asker) !== void 0;
      const given = await captureAnswer(this.spec.capture, ask2, stillThere);
      this.inFlight -= 1;
      if ("refused" in given) this.refuse(asker, "capability_not_granted", given.refused);
      else this.respond(asker, given.answer, given.transfer);
    }
    /** Tells the document what it may use now, or that the computer's cameras or microphones changed. */
    tellCapture(change) {
      if (this.disposed || !this.ready || !this.documentId || !this.spec.capture) return;
      this.port.post({ fm: V, type: "capture", document: this.documentId, ...change });
    }
    async fileRequest(asker, request) {
      const read = namedCardFile(request, this.spec, this.deps);
      if (!read) {
        const kind = request.verb === "data" ? "data" : "binary";
        const refused = `this frame's body names no ${kind} file at "${request.src}"`;
        this.refuse(asker, "capability_not_granted", refused);
        return;
      }
      if (!this.admit(asker)) return;
      try {
        this.respond(asker, await read());
      } catch (caught) {
        this.refuse(asker, "data_failed", caught instanceof Error ? caught.message : String(caught));
      } finally {
        this.inFlight -= 1;
      }
    }
    async storeRequest(asker, request) {
      const slice = this.spec.store;
      if (!slice || !this.deps.store) {
        this.refuse(asker, "capability_not_granted", "this frame has no store");
        return;
      }
      const { verb: _verb, ...rest } = request;
      const parsed = personalStoreRequestSchema.safeParse({
        ...rest,
        extensionId: slice.extensionId,
        ...slice.draft ? { draft: true } : {}
      });
      if (!parsed.success) {
        this.refuse(
          asker,
          "bad_request",
          // i18n-exempt: not shown (a console line, or an error for the panel's code)
          parsed.error.issues[0]?.message ?? "malformed store request"
        );
        return;
      }
      if (!this.admit(asker)) return;
      try {
        const answer = await this.deps.store.request(parsed.data);
        if (asker.birth === this.births) this.storeSeen.answered(parsed.data, answer);
        this.respond(asker, answer);
      } catch (caught) {
        this.refuse(asker, "store_failed", caught instanceof Error ? caught.message : String(caught));
      } finally {
        this.inFlight -= 1;
      }
    }
    /** A read's subscribe or unsubscribe answered: done, or refused with why. */
    answerRead(asker, refusal) {
      if (refusal) this.refuse(asker, refusal.code, refusal.message);
      else this.respond(asker);
    }
    async action(asker, request) {
      if (!this.spec.actions.includes(request.action)) {
        this.refuse(asker, "action_not_declared", `"${request.action}" is not a declared action`);
        return;
      }
      const most = request.action === PANEL_SERVER_ACTION ? PERSONAL_STORE_VALUE_MAX_BYTES : ACTION_VALUE_MAX_BYTES;
      if (request.value !== void 0 && byteLength(request.value) > most) {
        this.refuse(asker, "value_too_large", `an action value may be ${most} bytes`);
        return;
      }
      if (!this.admit(asker)) return;
      try {
        this.respond(asker, plainAnswer(await this.spec.onAction(request.action, request.value)));
      } catch (caught) {
        this.refuse(asker, "bad_request", caught instanceof Error ? caught.message : String(caught));
      } finally {
        this.inFlight -= 1;
      }
    }
    async fetch(asker, request) {
      if (!this.admit(asker)) return;
      try {
        const result = await this.deps.fetch({
          pluginId: this.spec.pluginId,
          alias: request.alias,
          request: request.request
        });
        if (result.ok) {
          this.respond(asker, result);
        } else if (result.error.code === "capability_not_granted") {
          this.refuse(asker, "capability_not_granted", result.error.message);
        } else {
          this.refuse(asker, "fetch_failed", `${result.error.code}: ${result.error.message}`);
        }
      } catch (caught) {
        this.refuse(asker, "fetch_failed", caught instanceof Error ? caught.message : String(caught));
      } finally {
        this.inFlight -= 1;
      }
    }
    admit(asker) {
      if (this.inFlight >= FRAME_MAX_IN_FLIGHT) {
        this.refuse(asker, "too_many_in_flight", `a frame may await ${FRAME_MAX_IN_FLIGHT} requests`);
        return false;
      }
      this.inFlight += 1;
      return true;
    }
    /** Where an answer goes: nowhere once the document that asked was replaced. */
    addressed(asker) {
      if (this.disposed || asker.birth !== this.births) return void 0;
      return asker.document === void 0 ? { id: asker.id } : { id: asker.id, document: asker.document };
    }
    respond(asker, result, transfer = []) {
      const to = this.addressed(asker);
      if (!to) return;
      this.port.post(
        result === void 0 ? { fm: V, type: "response", ...to, ok: true } : { fm: V, type: "response", ...to, ok: true, result },
        transfer
      );
    }
    refuse(asker, code, message) {
      const to = this.addressed(asker);
      if (!to) return;
      this.port.post({ fm: V, type: "response", ...to, ok: false, error: { code, message } });
    }
    dropSubscriptions() {
      this.subscriptions.drop();
    }
  }
  const revealsCss = `/* Shared by the shell and frame documents; no geometry or close choreography. */
[data-in-place-reveal="drift"] {
  animation: in-place-reveal var(--dur-fast) var(--ease-out);
}
[data-in-place-reveal="fade"] {
  animation: in-place-fade var(--dur-fast) var(--ease-out);
}
@keyframes in-place-reveal {
  from {
    opacity: 0;
    transform: translateY(calc(-1 * var(--space-1)));
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
@keyframes in-place-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}
/* Native details owns the hidden body, including bare text. No wrappers or
   author-script changes. Initial open markup has no previous style and is
   static; only a closed-to-open change transitions. Close removes transition.
   Content visibility never transitions: an opening one starts from hidden
   until the animation's first frame, and its controls cannot take focus. */
details::details-content {
  opacity: 0;
  transform: translateY(calc(-1 * var(--space-1)));
}
details[open]::details-content {
  opacity: 1;
  transform: translateY(0);
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}
`;
  const colorsCss = `/* Infinitary — color system. Dark ("deep space") is the default theme; light opts in via [data-theme="light"]. */
:root {
  --bg-0: #05070d; /* void — the opaque fallback behind --material-tint */
  --material-tint: rgba(5, 7, 13, 1); /* opaque tint mixed toward clear by wash percentage */
  --bg-1: #0a0e18; /* surface — panels, input shell */
  --bg-2: #0f1424; /* raised — cards */
  --bg-3: #161c30; /* overlay hover */
  --line-1: rgba(150, 180, 255, 0.2); /* hairline borders, set for the material */
  --line-2: rgba(150, 180, 255, 0.24); /* focused / active borders */
  --fg-1: #e9eef8; /* primary text */
  --fg-2: #98a4bd; /* secondary text */
  --fg-3: #7a86a0; /* tertiary / placeholder, lifted for the material */
  /* accent — ice cyan, the Firstmate's light */
  --accent: #7fdcff;
  --accent-strong: #38aae6;
  --accent-hover: #38aae6; /* an accent-filled control under the pointer; --on-accent reads at least 4.5:1 on it */
  --accent-dim: rgba(127, 220, 255, 0.14);
  --accent-glow: rgba(127, 220, 255, 0.35);
  --on-accent: #05070d; /* words and marks on an accent-filled control */
  /* semantic — two chromatic families only: ice cyan (calm) and ember (hot) */
  --ok: #7fdcff; /* calm cyan — done, pace ahead (same family as accent) */
  --ok-dim: rgba(127, 220, 255, 0.14);
  --hot: #ffa257; /* ember — the one hot color: energy, sun, fire */
  --hot-dim: rgba(255, 162, 87, 0.14);
  --hot-glow: rgba(255, 148, 66, 0.35);
  --warn: #ffa257; /* attention, pace behind — ember */
  --warn-dim: rgba(255, 162, 87, 0.14);
  --danger: #ff6b52; /* lava — errors, exhausted quota (hot family, redder) */
  --danger-dim: rgba(255, 107, 82, 0.12);
  --captain: #b99aff; /* violet — the captain's own activity */
  --captain-dim: rgba(185, 154, 255, 0.14);
  --idle: #5d6884; /* dormant crewmates, inactive */
  /* intelligence slots - celestial: supernova (lava) / sun / earth / moon.
     supernova sits above the sun and is the one slot the app never reaches
     for on its own. --bucket-* aliases keep older mocks working. */
  --slot-premium: #ff6b52;
  --slot-high: #ffa257;
  --slot-medium: #7fdcff;
  --slot-low: #8a93a8;
  --bucket-premium: var(--slot-premium);
  --bucket-high: var(--slot-high);
  --bucket-medium: var(--slot-medium);
  --bucket-low: var(--slot-low);
  /* wireframe characters (canvas) */
  --wire-accent: #7fdcff;
  --wire-hot: #ffa257;
  --wire-dim: #2e6a8c; /* far side — same cyan family, darker */
  --wire-boost: 1; /* @kind other */ /* alpha multiplier — raised in light theme where thin lines wash out */
  --halo-boost: var(
    --halo,
    1.2
  ); /* @kind other */ /* the Firstmate's halo, lifted so it reads over the material */
  color-scheme: dark;
}
[data-theme="light"] {
  --bg-0: #eef1f7;
  --material-tint: rgba(238, 241, 247, 1);
  --bg-1: #f7f9fc;
  --bg-2: #ffffff;
  --bg-3: #e7ecf5;
  --line-1: rgba(30, 50, 90, 0.18);
  --line-2: rgba(30, 50, 90, 0.26);
  --fg-1: #151b2b;
  --fg-2: #4d5a75;
  --fg-3: #6c7891;
  --accent: #0e8fd0;
  --accent-strong: #0a72a8;
  --accent-hover: #0c80bc; /* halfway to --accent-strong: --accent-strong itself leaves --on-accent at 3.8:1 */
  --accent-dim: rgba(14, 143, 208, 0.1);
  --accent-glow: rgba(14, 143, 208, 0.25);
  --on-accent: #05070d;
  --ok: #0e8fd0;
  --ok-dim: rgba(14, 143, 208, 0.1);
  --hot: #d97a1f;
  --hot-dim: rgba(217, 122, 31, 0.12);
  --hot-glow: rgba(217, 122, 31, 0.28);
  --warn: #d97a1f;
  --warn-dim: rgba(217, 122, 31, 0.12);
  --danger: #cf4a2e;
  --danger-dim: rgba(207, 74, 46, 0.1);
  --captain: #7254c9;
  --captain-dim: rgba(114, 84, 201, 0.12);
  --idle: #8b96ad;
  --slot-premium: #cf4a2e;
  --slot-high: #d97a1f;
  --slot-medium: #0e8fd0;
  --slot-low: #8b96ad;
  --bucket-premium: var(--slot-premium);
  --bucket-high: var(--slot-high);
  --bucket-medium: var(--slot-medium);
  --bucket-low: var(--slot-low);
  --wire-accent: #0a72a8;
  --wire-hot: #e8760a;
  --wire-dim: #82b4cf; /* far side — same cyan family, lighter/desaturated */
  --wire-boost: 1.4; /* @kind other */
  --halo-boost: var(--halo, 1.2); /* @kind other */
  color-scheme: light;
}
/* Semantic aliases — declared on BOTH theme scopes so var() re-resolves inside [data-theme="light"] (aliases declared only on :root would freeze to dark values). */
:root,
[data-theme="light"] {
  --surface-card: var(--bg-2);
  --surface-input: var(--bg-1);
  --text-body: var(--fg-1);
  --text-muted: var(--fg-2);
  --text-faint: var(--fg-3);
  --focus-ring: 0 0 0 1px var(--focus-line, var(--line-2)), 0 0 24px -6px var(--accent-glow);
  /* The same ring, drawn inside an edge that cuts it. */
  --focus-ring-inset:
    inset 0 0 0 1px var(--focus-line, var(--line-2)), inset 0 0 24px -6px var(--accent-glow);
}
`;
  const effectsCss = '/* Infinitary — radii, shadows, glow, blur, motion. */\n:root {\n  /* small controls: a 14-16px box that must read square, not round */\n  --radius-xs: calc(3px * var(--corners, 1));\n  --radius-s: calc(6px * var(--corners, 1)); /* badges, keycaps */\n  --radius-m: calc(10px * var(--corners, 1)); /* buttons, inputs */\n  --radius-l: calc(16px * var(--corners, 1)); /* cards, panels */\n  --radius-pill: var(--corners-pill, 999px); /* voice input shell, pills */\n  --shadow-1: 0 1px 2px rgba(0, 0, 0, 0.35);\n  --shadow-2: 0 8px 30px -12px rgba(0, 0, 0, 0.6);\n  --shadow-card:\n    0 12px 40px -16px rgba(0, 0, 0, 0.65),\n    0 1px 0 rgba(150, 180, 255, calc(0.06 * var(--edge-light, 1))) inset;\n  --glow-accent: 0 0 32px -8px var(--accent-glow);\n  /* solid card material (legacy acrylic token names) */\n  --acrylic-bg: var(--bg-2);\n  --acrylic-blur: none; /* @kind other */\n  --acrylic-border: var(--line-1);\n  --acrylic-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, calc(0.1 * var(--edge-light, 1))),\n    0 24px 48px -24px rgba(0, 0, 0, 0.6);\n  --blur-overlay: blur(16px); /* @kind other */\n  /* motion — 160 in place, 360 for a surface, 700 for a dissolve; the card\n     stack, popovers, summaries and button labels have their own moves below */\n  --ease-drift: cubic-bezier(0.25, 0.1, 0.25, 1); /* @kind other */\n  --ease-out: cubic-bezier(0.32, 0.72, 0, 1); /* @kind other — the glide */\n  --dur-fast: 160ms; /* @kind other */\n  --dur-med: 360ms; /* @kind other */\n  --dur-slow: 700ms; /* @kind other */\n  --dur-fade: 160ms; /* @kind other — opacity-only opt-in, also under reduced motion */\n  --dur-quick: 200ms; /* @kind other — a popover grows, a summary slides or moves, a closed card drops away */\n  --dur-page: 300ms; /* @kind other — a card pages in, or comes forward after a close */\n  --dur-arrive: 420ms; /* @kind other — a card arrives on an empty stage */\n  --dur-popover-out: 120ms; /* @kind other */\n  --dur-summary-out: 100ms; /* @kind other */\n  --delay-label: 500ms; /* @kind other — the first icon-button label waits this long */\n  --hold-key-reminder: 5000ms; /* @kind other — the key reminder shows this long after a click */\n  --move-page: 32px; /* @kind other — paging slides this far, with the arrow */\n  --move-arrive: 12px; /* @kind other */\n  --move-drop: 10px; /* @kind other — a closed card drops this far */\n  --move-stack: 8px; /* @kind other — the next card comes forward from this far up */\n  --move-summary: 8px; /* @kind other — a summary slides this far from what it describes */\n  --scale-arrive: 0.98; /* @kind other */\n  --scale-stack: 0.97; /* @kind other — a card behind the shown one */\n  --scale-pop: 0.94; /* @kind other — a popover grows from this size */\n}\n[data-theme="light"] {\n  --shadow-1: 0 1px 2px rgba(20, 30, 60, 0.1);\n  --shadow-2: 0 8px 30px -12px rgba(20, 30, 60, 0.18);\n  --shadow-card: 0 12px 40px -16px rgba(20, 30, 60, 0.22);\n  --acrylic-bg: var(--bg-2);\n  --acrylic-blur: none; /* @kind other */\n  --acrylic-border: var(--line-1);\n  --acrylic-shadow:\n    inset 0 1px 0 rgba(255, 255, 255, calc(0.9 * var(--edge-light, 1))),\n    0 12px 32px -12px rgba(20, 30, 60, 0.28), 0 2px 8px -2px rgba(20, 30, 60, 0.1);\n}\n\n/* Shared by the shell and every frame. Character motion has its own guard.\n   Only short, explicitly opted-in opacity fades survive. */\n@media (prefers-reduced-motion: reduce) {\n  :root {\n    --dur-fast: 0ms;\n    --dur-med: 0ms;\n    --dur-slow: 0ms;\n    --dur-quick: 0ms;\n    --dur-page: 0ms;\n    --dur-arrive: 0ms;\n    --dur-popover-out: 0ms;\n    --dur-summary-out: 0ms;\n  }\n}\n';
  const fontsCss = '/* Infinitary webfonts - Space Grotesk (UI/display) + JetBrains Mono (data/code).\n   Vendored locally from Google Fonts (SIL Open Font License 1.1) so the package is offline-complete.\n   Binaries live in assets/fonts/; regenerate by re-fetching the css2 URL below with a woff2-capable UA.\n   https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@300..700&family=JetBrains+Mono:ital,wght@0,300..700;1,300..700&display=swap */\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: italic;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-italic-cyrillic-ext.woff2) format("woff2");\n  unicode-range: U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: italic;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-italic-cyrillic.woff2) format("woff2");\n  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: italic;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-italic-greek.woff2) format("woff2");\n  unicode-range: U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: italic;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-italic-vietnamese.woff2) format("woff2");\n  unicode-range:\n    U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: italic;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-italic-latin-ext.woff2) format("woff2");\n  unicode-range:\n    U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: italic;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-italic-latin.woff2) format("woff2");\n  unicode-range:\n    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-normal-cyrillic-ext.woff2) format("woff2");\n  unicode-range: U+0460-052F, U+1C80-1C8A, U+20B4, U+2DE0-2DFF, U+A640-A69F, U+FE2E-FE2F;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-normal-cyrillic.woff2) format("woff2");\n  unicode-range: U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-normal-greek.woff2) format("woff2");\n  unicode-range: U+0370-0377, U+037A-037F, U+0384-038A, U+038C, U+038E-03A1, U+03A3-03FF;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-normal-vietnamese.woff2) format("woff2");\n  unicode-range:\n    U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-normal-latin-ext.woff2) format("woff2");\n  unicode-range:\n    U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;\n}\n@font-face {\n  font-family: "JetBrains Mono";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/jetbrainsmono-normal-latin.woff2) format("woff2");\n  unicode-range:\n    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;\n}\n@font-face {\n  font-family: "Space Grotesk";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/spacegrotesk-vietnamese.woff2) format("woff2");\n  unicode-range:\n    U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;\n}\n@font-face {\n  font-family: "Space Grotesk";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/spacegrotesk-latin-ext.woff2) format("woff2");\n  unicode-range:\n    U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;\n}\n@font-face {\n  font-family: "Space Grotesk";\n  font-style: normal;\n  font-weight: 300 700;\n  font-display: swap;\n  src: url(../assets/fonts/spacegrotesk-latin.woff2) format("woff2");\n  unicode-range:\n    U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD;\n}\n';
  const scrollbarsCss = "/* The one scroll bar (design skill readme, \"Scroll bars\"): every scroller in\n   the window, a card's page and a panel's page draws it, and no other sheet\n   styles a scroll bar (scripts/scroll-bars.ts). A constant bar on a Mac whose\n   own bars hide would add something to look at, so the root carries\n   `data-bars-take-room` only while the system's bars take room\n   (src/shared/scrollBars.ts). */\n:root {\n  /* The strip a bar takes from its scroller, for a view that gives it room\n     inside padding it already has; 0px while the system draws its own bars. */\n  --bar-room: 0px;\n}\n/* High contrast keeps the system's bars. */\n@media not (forced-colors: active) {\n  :root[data-bars-take-room] {\n    --bar-room: 12px;\n  }\n}\n/* In a layer, so any bar a person's own panel or card styles wins whatever\n   its selector. The drawn bar is the thumb's background, which that person's\n   own `background` replaces whole. The `:where` is needed: Chromium\n   never draws the pointer state of a plain `*::-webkit-scrollbar-thumb:hover`. */\n@layer scroll-bars {\n  @media not (forced-colors: active) {\n    :where(:root[data-bars-take-room], :root[data-bars-take-room] *)::-webkit-scrollbar {\n      width: 12px;\n      height: 12px;\n    }\n    :where(:root[data-bars-take-room], :root[data-bars-take-room] *)::-webkit-scrollbar-track,\n    :where(:root[data-bars-take-room], :root[data-bars-take-room] *)::-webkit-scrollbar-corner {\n      background: transparent;\n    }\n    :where(:root[data-bars-take-room], :root[data-bars-take-room] *)::-webkit-scrollbar-button {\n      display: none;\n      width: 0;\n      height: 0;\n    }\n    /* The background fills the thumb inside its border: the rest of the strip\n       is that clear border, still taking the press (Chromium gives a thumb no\n       padding). The inline end is the bar's outer side in either direction,\n       since a bar stands at its scroller's inline end. */\n    :where(:root[data-bars-take-room], :root[data-bars-take-room] *)::-webkit-scrollbar-thumb {\n      min-width: 32px;\n      min-height: 32px;\n      border: 0 solid transparent;\n      border-inline-start-width: calc(12px - var(--bar-width, 3px));\n      background: linear-gradient(var(--bar-color, var(--fg-3)), var(--bar-color, var(--fg-3)))\n        no-repeat;\n    }\n    :where(\n        :root[data-bars-take-room],\n        :root[data-bars-take-room] *\n      )::-webkit-scrollbar-thumb:horizontal {\n      border-inline-start-width: 0;\n      border-block-start-width: calc(12px - var(--bar-width, 3px));\n    }\n    :where(:root[data-bars-take-room], :root[data-bars-take-room] *)::-webkit-scrollbar-thumb:hover,\n    :where(\n        :root[data-bars-take-room],\n        :root[data-bars-take-room] *\n      )::-webkit-scrollbar-thumb:active {\n      border-inline-start-width: calc(12px - max(8px, var(--bar-width, 3px)));\n      background-image: linear-gradient(\n        var(--bar-color-hover, var(--fg-2)),\n        var(--bar-color-hover, var(--fg-2))\n      );\n    }\n    :where(\n        :root[data-bars-take-room],\n        :root[data-bars-take-room] *\n      )::-webkit-scrollbar-thumb:horizontal:hover,\n    :where(\n        :root[data-bars-take-room],\n        :root[data-bars-take-room] *\n      )::-webkit-scrollbar-thumb:horizontal:active {\n      border-inline-start-width: 0;\n      border-block-start-width: calc(12px - max(8px, var(--bar-width, 3px)));\n    }\n    /* A panel's page that scrolls its own list says so (data-inf-scrolls):\n       while it does, that list's bar is the one to see, and the panel around\n       it keeps the strip but draws nothing in it. */\n    :root[data-bars-take-room]\n      [data-side-panel-body]:has(iframe[data-frame-scrolls])::-webkit-scrollbar-thumb {\n      background: none;\n    }\n  }\n}\n";
  const spacingCss = "/* Infinitary — spacing scale (4px base). Generous whitespace is the default; density is the exception. */\n:root {\n  --space-1: 4px;\n  --space-2: 8px;\n  --space-3: 12px;\n  --space-4: 16px;\n  --space-5: 24px;\n  --space-6: 32px;\n  --space-7: 48px;\n  --space-8: 64px;\n  --space-9: 96px;\n  /* layout - dock rails are at least one fifth of the window, not resizable */\n  --rail-width: max(300px, 20vw);\n  /* layout - the voice input: one line is the pill, and the radius stays half of it at every height */\n  --prompt-height: calc(var(--space-7) + var(--space-1));\n  --prompt-radius: calc(var(--prompt-height) / 2 * min(1, var(--corners, 1)));\n  /* layout - a card's reply field: one line of --text-sm is the pill (2px is its hairline), and the radius stays half of it at every height */\n  --reply-height: calc(var(--text-sm) * var(--leading-body) + 2 * var(--space-2) + 2px);\n  --reply-radius: calc(var(--reply-height) / 2 * min(1, var(--corners, 1)));\n}\n";
  const typographyCss = `/* Infinitary — typography. Space Grotesk for UI and display, JetBrains Mono for data, keybinds, code. */
/* Each stack is the chosen face, then the faces for other scripts, then the
   computer's own. The faces are Infinitary's until the captain chooses a font
   in Settings → Appearance, which sets them on the document (docs/fonts.md).
   --font-text is what the crew writes on cards, and follows the app's face
   unless a reading font is chosen. */
:root {
  --font-ui-face: "Space Grotesk";
  --font-text-face: var(--font-ui-face);
  --font-mono-face: "JetBrains Mono";
  --font-ui: var(--font-ui-face), var(--font-script-ui, system-ui), system-ui, sans-serif;
  --font-text: var(--font-text-face), var(--font-script-ui, system-ui), system-ui, sans-serif;
  --font-mono:
    var(--font-mono-face), var(--font-script-mono, ui-monospace), ui-monospace, monospace;
  --text-xs: 11px; /* micro labels, uppercase tracked */
  --text-sm: 12.5px; /* secondary, metadata */
  --text-base: 14px; /* body */
  --text-md: 16px; /* card titles, input text */
  --text-lg: 20px; /* section titles */
  --text-xl: 28px; /* card headlines */
  --text-display: 44px; /* null-state greeting */
  --leading-tight: 1.15;
  --leading-body: 1.55;
  --tracking-label: 0.09em; /* uppercase micro labels */
  --tracking-display: -0.02em;
  --weight-light: 300;
  --weight-regular: 400;
  --weight-medium: 500;
  --weight-semibold: 600;
}
body {
  font-family: var(--font-ui);
  font-size: var(--text-base);
  line-height: var(--leading-body);
  color: var(--text-body);
  background: var(--bg-0);
  -webkit-font-smoothing: antialiased;
}
a {
  color: var(--accent);
  text-decoration: none;
}
a:hover {
  color: var(--accent-strong);
}

/* The languages Space Grotesk and JetBrains Mono do not draw take this
   computer's own typeface for their script, after the chosen face so Latin
   words keep it (docs/i18n.md, "Typefaces for every language"). The
   document's lang names the language (src/renderer/src/app/language.ts); the
   window and its frames put the computer's other languages' scripts after it
   (SCRIPT_FACES in src/shared/fonts.ts names the same faces). */
:root:lang(zh-Hans) {
  --font-script-ui: "PingFang SC", "Hiragino Sans GB", "Noto Sans CJK SC", "Microsoft YaHei";
  --font-script-mono: "PingFang SC", "Noto Sans Mono CJK SC";
}
:root:lang(zh-Hant) {
  --font-script-ui: "PingFang TC", "Noto Sans CJK TC", "Microsoft JhengHei";
  --font-script-mono: "PingFang TC", "Noto Sans Mono CJK TC";
}
:root:lang(ja) {
  --font-script-ui:
    "Hiragino Sans", "Hiragino Kaku Gothic ProN", "Noto Sans CJK JP", "Yu Gothic UI";
  --font-script-mono: "Hiragino Sans", "Noto Sans Mono CJK JP";
}
:root:lang(ko) {
  --font-script-ui: "Apple SD Gothic Neo", "Noto Sans CJK KR", "Malgun Gothic";
  --font-script-mono: "Apple SD Gothic Neo", "Noto Sans Mono CJK KR";
}
:root:lang(ar) {
  --font-script-ui: "Geeza Pro", "SF Arabic", "Noto Sans Arabic", "Segoe UI";
  --font-script-mono: "Geeza Pro", "Noto Sans Arabic";
}
/* Cyrillic keeps the brand's tracking: it is set letter by letter like Latin. */
:root:lang(ru) {
  --font-script-ui: "Helvetica Neue", "Segoe UI", "Noto Sans";
  --font-script-mono: "Menlo", "Consolas", "Noto Sans Mono";
}
/* Tracking spaces out Chinese, Japanese and Korean glyphs that are already
   evenly set, and breaks the joins between Arabic letters. */
:root:lang(zh-Hans),
:root:lang(zh-Hant),
:root:lang(ja),
:root:lang(ko),
:root:lang(ar) {
  --tracking-label: 0;
  --tracking-display: 0;
}
:root:lang(ar) body * {
  letter-spacing: 0;
}
`;
  const FONT_URL = /url\(\s*['"]?\.\.\/assets\/fonts\/([A-Za-z0-9._-]+)['"]?\s*\)/g;
  function frameFontFaces(css = fontsCss) {
    return css.replaceAll(FONT_URL, (_match, file) => `url(${frameFontUrl(file)})`);
  }
  const PANEL_BASE_STYLE = `
  html, body { margin: 0; padding: 0; background: transparent; }
  body {
    /* The panel body in the window is a scroll container, so the margins of
       a panel's first and last element stay inside it; the frame's body
       holds them the same way, and the height the bridge reports is the
       whole panel. */
    display: flow-root;
    font-size: var(--text-sm);
    line-height: var(--leading-body);
    color: var(--fg-2);
  }
  /* The window's own focus ring (design/styles.css), for a control in the panel. */
  :where(:focus-visible) { outline: none; box-shadow: var(--focus-ring); }
`;
  let cachedPanel;
  const PANEL_AUTO_HEIGHT_STYLE = "html { overflow-y: hidden; }";
  const PANEL_FILL_STYLE = `html, body, #${PANEL_ROOT_ID} { height: 100%; }`;
  function panelStylesheet(autoHeight = false) {
    cachedPanel ??= [
      colorsCss,
      typographyCss,
      spacingCss,
      effectsCss,
      scrollbarsCss,
      revealsCss,
      frameFontFaces(),
      PANEL_BASE_STYLE
    ].join("\n");
    return `${cachedPanel}
${autoHeight ? PANEL_AUTO_HEIGHT_STYLE : PANEL_FILL_STYLE}`;
  }
  const actionNameSchema = string().min(1).max(64).regex(/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
  const PANEL_SETTINGS_ACTION = "settings.change";
  const changeSchema = strictObject({
    action: actionNameSchema,
    value: record(string(), unknown())
  });
  function pageSettings(panel, gate, change) {
    return {
      change: async (action, value) => {
        const parsed = changeSchema.safeParse({ action, value });
        if (!parsed.success) {
          const issue2 = parsed.error.issues[0];
          throw new Error(`settings.change: ${issue2?.path.join(".") || "change"}: ${issue2?.message}`);
        }
        if (!await gate()) return { ok: false, text: m.panelChangeNotAsked() };
        try {
          return await change(panel.id, parsed.data.action, parsed.data.value);
        } catch (caught) {
          return { ok: false, text: caught instanceof Error ? caught.message : String(caught) };
        }
      }
    };
  }
  function frameSettingsAction(settings) {
    return (value) => {
      const arg = value ?? {};
      return settings.change(arg.action, arg.value);
    };
  }
  const TASK_LIFECYCLE_OPS = [
    "answer-done",
    "dismiss-question",
    "start-task",
    "start-again",
    "start-anyway",
    "stop-task",
    "continue-task",
    "drop-task",
    "queue-task",
    "unqueue-task",
    "show-card"
  ];
  const taskLifecycleOpSchema = _enum(TASK_LIFECYCLE_OPS);
  const dropTaskReviewSchema = object({
    parts: array(string().min(1).max(64)).max(64),
    waiting: array(string().min(1).max(64)).max(64),
    underway: array(string().min(1).max(64)).max(64)
  });
  const PANEL_TASKS_ACTIONS = ["tasks.run", "tasks.pin"];
  m.panelMoveNotAsked();
  const pinSchema = strictObject({
    taskId: string().min(1).max(64),
    pinned: boolean()
  });
  const pinForReal = (taskId, pinned, from) => window.infinitary.task.pin(taskId, pinned, from);
  const runSchema = strictObject({
    taskId: string().min(1).max(64),
    move: taskLifecycleOpSchema,
    review: dropTaskReviewSchema.optional()
  });
  const runForReal = (taskId, op, review, from) => window.infinitary.task.run(taskId, op, review, from);
  function panelTasks(panel, gate, run = runForReal, pin = pinForReal) {
    return {
      // A pin is checked and gated as a move is (INF-3127): only the captain's
      // own click or key in this page writes it, naming the panel.
      pin: async (taskId, pinned) => {
        const parsed = pinSchema.safeParse({ taskId, pinned });
        if (!parsed.success) {
          const issue2 = parsed.error.issues[0];
          throw new Error(`tasks.pin: ${issue2?.path.join(".") || "pin"}: ${issue2?.message}`);
        }
        if (!await gate()) return { ok: false, text: m.panelMoveNotAsked() };
        try {
          return await pin(
            parsed.data.taskId,
            parsed.data.pinned,
            panel.own ? void 0 : { panel: panel.title }
          );
        } catch (caught) {
          return { ok: false, text: caught instanceof Error ? caught.message : String(caught) };
        }
      },
      run: async (taskId, move, review) => {
        const parsed = runSchema.safeParse({
          taskId,
          move,
          ...review === void 0 ? {} : { review }
        });
        if (!parsed.success) {
          const issue2 = parsed.error.issues[0];
          throw new Error(`tasks.run: ${issue2?.path.join(".") || "move"}: ${issue2?.message}`);
        }
        if (!await gate()) return { ok: false, text: m.panelMoveNotAsked() };
        try {
          return await run(
            parsed.data.taskId,
            parsed.data.move,
            parsed.data.review,
            panel.own ? void 0 : { panel: panel.title }
          );
        } catch (caught) {
          return { ok: false, text: caught instanceof Error ? caught.message : String(caught) };
        }
      }
    };
  }
  function frameTasksAction(tasks) {
    return async (id, value) => {
      if (id === "tasks.pin") {
        const arg2 = value ?? {};
        return tasks.pin(arg2.taskId, arg2.pinned);
      }
      if (id !== "tasks.run") throw new Error(`"${id}" is not a panel's move`);
      const arg = value ?? {};
      return tasks.run(arg.taskId, arg.move, arg.review);
    };
  }
  const changesSettings = (panel) => (panel.settings?.length ?? 0) > 0;
  function panelPageActions(value) {
    const { panel, card } = value;
    return [
      ...card ? PANEL_CARD_VIEW_ACTIONS : PANEL_CARD_ACTIONS,
      ...panel.reads.includes("tasks.board") ? PANEL_POINT_ACTIONS : [],
      ...panel.reads.includes("feed.recent") ? [PANEL_LINE_PEEK_ACTION] : [],
      PANEL_DRAFT_ACTION,
      PANEL_OPEN_SETTINGS_ACTION,
      ...panel.moves ? PANEL_TASKS_ACTIONS : [],
      ...changesSettings(panel) ? [PANEL_SETTINGS_ACTION] : [],
      ...card ? [] : ["rail.summarize", "rail.show"],
      ...panel.server ? [PANEL_SERVER_ACTION] : [],
      // Only the captain's own panel keeps files, as on the desktop (`FramedPanelBody`).
      ...panel.server && panel.source === "yours" ? [PANEL_FILES_SHOW_ACTION] : [],
      // The app's own panels call no integrations, as on the desktop (`FramedPanelBody`).
      ...panel.source === "app" ? [] : [PANEL_INTEGRATIONS_ACTION]
    ];
  }
  function phonePanelChanges(panel, tapped2, send) {
    const tasks = frameTasksAction(panelTasks(
      { id: panel.id, title: panel.title, own: panel.source === "app" },
      tapped2,
      // An empty review crosses the connection as null before the panel's name (`inf:task:run`).
      (taskId, op, review, from) => send("inf:task:run", [taskId, op, review ?? null, ...from ? [from] : []]),
      (taskId, pinned, from) => send("inf:task:pin", [taskId, pinned, ...from ? [from] : []])
    ));
    const settings = frameSettingsAction(pageSettings(
      { id: panel.id },
      tapped2,
      (extensionId, action, to) => send("inf:plugins:settings:change", [extensionId, action, to])
    ));
    const changes2 = changesSettings(panel);
    return (id, value) => {
      if (panel.moves && PANEL_TASKS_ACTIONS.includes(id)) return tasks(id, value);
      if (changes2 && id === PANEL_SETTINGS_ACTION) return settings(value);
      return void 0;
    };
  }
  function pageScheme(theme) {
    document.documentElement.style.colorScheme = theme;
  }
  const PAUSE_MS = COALESCE_MS + 10;
  const pause = () => new Promise((done) => {
    setTimeout(done, PAUSE_MS);
  });
  function panelSettling(send) {
    let asked = 0;
    let newest = 0;
    const waiting = /* @__PURE__ */ new Set();
    return {
      ask(channel, args) {
        asked += 1;
        const answer = send(channel, args);
        waiting.add(answer);
        const answered = () => {
          waiting.delete(answer);
        };
        answer.then(answered, answered);
        return answer;
      },
      async settled(heard) {
        newest += 1;
        const mine = newest;
        for (; ; ) {
          await pause();
          while (waiting.size > 0) await Promise.allSettled([...waiting]);
          const before = asked;
          if (!await heard()) return false;
          await pause();
          if (!await heard() || mine !== newest) return false;
          if (asked === before) return true;
        }
      }
    };
  }
  function panelQuotaSnapshot(view) {
    if (!view) return null;
    return { fetchedAt: view.fetchedAt, providers: view.providers.map(panelQuotaProvider) };
  }
  function panelQuotaProvider(row) {
    return {
      provider: row.provider,
      label: row.label,
      ...row.panelAccountLabel === void 0 ? {} : { accountLabel: row.panelAccountLabel },
      ...row.plan === void 0 ? {} : { plan: row.plan },
      status: row.status,
      stale: row.stale,
      ...row.measuredAt === void 0 ? {} : { measuredAt: row.measuredAt },
      ...row.detail === void 0 ? {} : { detail: row.detail },
      windows: row.windows.map(panelQuotaWindow)
    };
  }
  function panelQuotaWindow(window2) {
    return {
      id: window2.id,
      label: window2.label,
      ...window2.percentRemaining === void 0 ? {} : { percentRemaining: window2.percentRemaining },
      ...window2.pace === void 0 ? {} : { pace: window2.pace },
      ...window2.resetText === void 0 ? {} : { resetText: window2.resetText },
      ...window2.resetsAtMs === void 0 ? {} : { resetsAtMs: window2.resetsAtMs },
      ...window2.windowSeconds === void 0 ? {} : { windowSeconds: window2.windowSeconds }
    };
  }
  function mergeEffectOf(action) {
    const effect = action.effect;
    if (effect?.kind === "merge") return effect;
    if (effect?.kind === "settle" && effect.mode === "merge")
      return {
        kind: "merge",
        after: "close",
        ...effect.proceedWithOpen ? { proceedWithOpen: true } : {}
      };
    if (effect?.kind === "request_merge" && typeof effect.review === "string")
      return { kind: "merge", review: effect.review, after: "continue" };
    return void 0;
  }
  function isReadyDecision(card) {
    return !card.awaiting && card.actions.length > 0 && !mergeHeldOn(card);
  }
  function mergeHeldOn(card) {
    return card.body?.includes(MERGE_HELD_MARK) === true;
  }
  const MERGE_HELD_MARK = "data-inf-merge-held";
  function stepWayBackWords(wayBack) {
    const back = stepWayBackSaid(wayBack);
    return back && wordSaid(back);
  }
  function stepWayBackSaid(wayBack) {
    switch (wayBack.kind) {
      case "event":
        return /* @__PURE__ */ saidPart("taskStatusStepBackOnEvent", { event: wayBack.event });
      case "work":
        return /* @__PURE__ */ saidPart("taskStatusStepBackOnWork", { tasks: wayBack.work.join(", ") });
      case "tag":
        return wayBack.tag ? /* @__PURE__ */ saidPart("taskStatusStepBackOnTag", { tag: wayBack.tag }) : /* @__PURE__ */ saidPart("taskStatusStepBackOnAnyTag");
      case "none":
        return void 0;
    }
  }
  function stepAsksCaptain(step) {
    return step.state !== "blocked";
  }
  function waitsOnCaptain(task) {
    if (task.answerNoteId || task.minimizedCardId) return true;
    if (task.status !== "open" && task.status !== "active") return false;
    return Boolean(
      task.waitingCardId || task.requiredAction && stepAsksCaptain(task.requiredAction)
    );
  }
  function formatDurationShort(ms) {
    const totalMinutes = Math.max(0, Math.round(ms / 6e4));
    const days = Math.floor(totalMinutes / (60 * 24));
    const hours = Math.floor(totalMinutes % (60 * 24) / 60);
    const minutes = totalMinutes % 60;
    if (days > 0) return hours > 0 ? `${days}d ${hours}h` : `${days}d`;
    if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    return `${minutes}m`;
  }
  object({
    icon: literal("minus"),
    label: string(),
    restWords: string(),
    /** The core's operation lets a view predict the same change without classifying the card again. */
    operation: _enum(["aside", "read", "hide"]).optional()
  });
  object({
    label: string(),
    restWords: string(),
    closesTask: boolean(),
    /** Absent from a core before the button was worded from the catalog, an ended card's Close included. */
    said: object({ label: saidSchema, restWords: saidSchema }).optional()
  });
  function answerWaitWords(since, now) {
    return m.taskStatusAnswerReadyWaiting({
      duration: formatDurationShort(Math.max(0, now - since))
    });
  }
  function atProviderWords(state2) {
    return state2 === "stuck" ? m.taskPostureProviderStuck() : m.taskPostureProviderRetrying();
  }
  function workPostureLabel(posture) {
    if (posture.critique)
      return posture.critique.model ? m.taskPostureCritique({ model: posture.critique.model }) : m.taskPostureCritiqueStarting();
    if (posture.advice)
      return posture.advice.model ? m.taskPostureAdvice({ model: posture.advice.model }) : m.taskPostureAdviceStarting();
    if (posture.maintainers) return m.taskPostureMaintainers();
    if (posture.putOff === "event" && posture.outside)
      return m.taskPosturePutOffEvent({ source: posture.outside });
    if (posture.putOff === "date") return m.taskPosturePutOffDate();
    if (posture.putOff === "word") return m.taskPosturePutOffWord();
    if (posture.review) {
      const { state: state2, who } = posture.review;
      if (state2 === "changes")
        return who ? m.taskPostureChangesRequested({ who }) : m.taskPostureChangesRequestedUnnamed();
      return who ? m.taskPostureReview({ who }) : m.taskPostureReviewUnnamed();
    }
    if (posture.outside) return m.taskPostureWaitingFor({ who: posture.outside });
    if (posture.reason === "checks" && posture.batch) return m.taskPostureBatchCheck();
    if (posture.atProvider) return atProviderWords(posture.atProvider);
    if (posture.crashHeld) return m.taskPostureCrashHeld();
    const reasons = {
      // The status word itself, so the reading drops it as the same words.
      turn: m.taskStatusWordWorking,
      job: m.taskPostureJob,
      checks: m.taskPostureChecks,
      guidance: m.taskPostureGuidance,
      settlement: m.taskPostureSettlement,
      "timed-wait": m.taskPostureTimedWait,
      // A supervision hold need not have a ready card; taskStatusOf owns that choice.
      captain: m.taskPostureCaptain,
      inactive: m.taskPostureInactive,
      access: m.taskPostureAccess,
      dependency: m.taskStatusBlocked,
      unobserved: m.taskPostureUnobserved
    };
    return reasons[posture.reason]();
  }
  const words = {
    backlog: m.taskStatusWordBacklog,
    queued: m.taskStatusWordQueued,
    starting: m.taskStatusWordStarting,
    working: m.taskStatusWordWorking,
    idle: m.taskStatusWordIdle,
    interrupted: m.taskStatusWordInterrupted,
    waiting: m.taskStatusWordWaiting,
    done: m.taskStatusWordDone,
    dropped: m.taskStatusWordDropped
  };
  function taskStatusOf(task, now = Date.now()) {
    const reading = (mark, reason2) => {
      const word = words[mark]();
      return { mark, word, reason: reason2 === word ? "" : reason2 };
    };
    const connecting = task.place?.reach === "connecting";
    const updating = task.place?.reach !== void 0 && task.place.updating === true;
    const catchingUpSince = task.place?.reach === "in-reach" && !updating ? task.place.catchingUpSince : void 0;
    const away = task.place?.reach !== void 0 && (task.place.reach !== "in-reach" || catchingUpSince !== void 0 || updating) ? task.place.name : null;
    const awayWords = updating ? task.place?.restarting ? m.taskStatusComputerRestarting({ computer: away ?? "" }) : m.taskStatusComputerUpdating({ computer: away ?? "" }) : catchingUpSince !== void 0 ? m.taskStatusComputerCatchingUp({
      computer: away ?? "",
      time: waitRecordedTime(catchingUpSince, now)
    }) : connecting ? m.taskStatusComputerConnecting({ computer: away ?? "" }) : task.place?.noNewWork ? m.taskStatusComputerNoNewWork({ computer: away ?? "" }) : m.taskStatusComputerOutOfReach({ computer: away ?? "" });
    const awayReading = (mark, reason2) => ({
      ...reading(mark, reason2 ?? awayWords),
      ...updating || connecting || catchingUpSince !== void 0 ? {} : { outOfReach: true }
    });
    if (task.status === "done") {
      return reading(
        "done",
        task.requiredAction?.result ?? (task.closedReason === "answered" ? m.taskStatusClosedAnswered() : "")
      );
    }
    if (task.status === "dropped") {
      return reading(
        "dropped",
        task.requiredAction?.result ?? (task.closedReason === "failed" ? m.taskStatusClosedFailed() : "")
      );
    }
    if (task.requiredAction && stepAsksCaptain(task.requiredAction))
      return reading("waiting", stepStatusWords(task.requiredAction));
    if (task.answerNoteId)
      return {
        ...reading(
          "waiting",
          task.answerSince !== void 0 ? answerWaitWords(task.answerSince, now) : m.taskStatusAnswerReady()
        ),
        ...task.answerSince !== void 0 ? { since: task.answerSince } : {}
      };
    if (task.waitingCardId) {
      return reading(
        "waiting",
        task.waitingCardMerges ? m.taskStatusWaitingMerge() : m.taskStatusDecisionReady()
      );
    }
    if (task.requiredAction) return reading("queued", stepStatusWords(task.requiredAction));
    if (task.startAttempt?.phase === "preparing" || task.startAttempt?.phase === "checking" || task.status === "active" && task.activity === "starting") {
      return reading("starting", "");
    }
    if (task.status === "active" && task.modelSwitch?.state === "switching")
      return reading("working", m.taskStatusSwitchingModel());
    if (task.status === "active" && task.backlogSince !== void 0) {
      const stop = task.backlogStop;
      const reason2 = !stop ? m.taskStatusStartedInBacklog() : stop.by === "review" ? m.taskStatusStoppedByReview({ review: stop.review ?? "", why: stop.why }) : m.taskStatusStoppedByCrewmate({ why: stop.why });
      return { ...reading("backlog", reason2), since: task.backlogSince };
    }
    if (task.startNotice && (task.status === "open" || task.status === "active")) {
      const mark = task.startPolicy === "on-request" ? "backlog" : "queued";
      return reading(mark, m.taskStatusCouldNotStart());
    }
    if (task.status === "open" && task.firstmate === "handed")
      return reading("working", m.taskStatusWithFirstmate());
    if (task.status === "open") {
      const mark = task.partsStatus ?? (task.startPolicy === "on-request" ? "backlog" : "queued");
      if (task.queueWait) return reading(mark, task.queueWait.line);
      const parts = task.children.total;
      const holds = task.flags.blocked ? m.taskStatusBlocked() : task.flags.held ? m.taskStatusHeld() : parts > 0 ? m.taskStatusPartsDoWork({ count: parts }) : null;
      if (away) return awayReading(mark, holds);
      return reading(
        mark,
        holds ?? (mark === "backlog" ? task.firstmate === "assigned" ? m.taskStatusFirstmateOnStart() : m.taskStatusStartsOnStart() : m.taskStatusStartsWhenReady())
      );
    }
    const waits = task.blockedBy ?? [];
    const dependency = task.workPosture?.reason === "dependency" && waits.length > 0;
    const chain = task.status === "active" && task.waitChain && (dependency ? waits.length === 1 && waits[0] === task.waitChain.on : task.workPosture?.reason === "inactive" && !task.workPosture.atProvider && !task.workPosture.crashHeld) ? task.waitChain : void 0;
    const reason = chain ? waitChainWords(chain, now) : dependency ? dependencyWaitWords(waits) : task.workPosture ? workPostureLabel(task.workPosture) : task.activity === "running" || task.activity === "starting" ? m.taskStatusWordWorking() : task.activity === "interrupted" ? m.taskStatusWorkInterrupted() : m.taskPostureInactive();
    if (task.workPosture?.state === "active" || !task.workPosture && (task.activity === "running" || task.activity === "starting")) {
      if (away) return awayReading("working", null);
      const wait = task.workPosture?.state === "active" ? task.workPosture.reason : void 0;
      if (wait === "checks" && task.workPosture?.batch)
        return { ...reading("working", reason), wait: "batch" };
      return wait === "checks" || wait === "job" ? { ...reading("working", reason), wait } : reading("working", reason);
    }
    if (task.activity === "interrupted") return reading("interrupted", reason);
    if (away) return awayReading("idle", null);
    if (!dependency) return reading("idle", reason);
    const since = waits.length === 1 ? task.blockedSince?.[waits[0] ?? ""] : void 0;
    return { ...reading("idle", reason), waitsOn: waits, ...since === void 0 ? {} : { since } };
  }
  function dependencyWaitWords(blockedBy) {
    return blockedBy.length === 1 ? m.taskStatusWaitingOnKey({ key: blockedBy[0] ?? "" }) : m.taskStatusWaitingOnTasks({ count: blockedBy.length });
  }
  function waitChainWords(chain, now = Date.now()) {
    const { on, end } = chain;
    if (chain.update) return end ? m.taskWaitChainUpdate({ on, end }) : m.taskWaitOnUpdate({ on });
    if (chain.until !== void 0) {
      const time2 = waitRecordedTime(chain.until, now);
      return end ? m.taskWaitChainUntil({ on, end, time: time2 }) : m.taskWaitOnUntil({ on, time: time2 });
    }
    return end ? m.taskWaitChainVia({ on, end }) : m.taskWaitOn({ on });
  }
  function waitRecordedTime(at, now) {
    const date2 = new Date(at);
    const time2 = formatTime(date2, { hour: "numeric", minute: "2-digit" });
    if (date2.toDateString() === new Date(now).toDateString()) return time2;
    return `${formatDate(date2, { month: "short", day: "numeric" })}, ${time2}`;
  }
  function stepStatusWords({ state: state2, wayBack }) {
    const back = wayBack ? stepWayBackWords(wayBack) : void 0;
    if (state2 === "deferred") return back ?? (wayBack ? m.taskStatusStepPutOff() : "");
    if (state2 === "blocked") return back ?? m.taskStatusWaitingPrerequisites();
    return "";
  }
  function recordBarOf(task) {
    if (task.status === "done") return null;
    if (task.status === "dropped") {
      return task.kind === "work" && !task.replacedBy && task.children.total === 0 ? { end: null, next: "start-again", blocked: false } : null;
    }
    if (task.answerNoteId) return { end: "stop-task", next: "answer-done", blocked: false };
    const work = task.kind === "work";
    const end = !work ? task.kind === "decision" && task.waitingCardId ? "dismiss-question" : null : isUnstartedWork(task) ? "drop-task" : task.status === "active" ? "stop-task" : null;
    const { mark } = taskStatusOf(task.partsStatus ? { ...task, partsStatus: void 0 } : task);
    const parent = task.status === "open" && task.children.total > 0;
    const backlog = task.status === "active" && task.backlogSince !== void 0;
    const blocked = !backlog && (task.blockedBy.length > 0 || task.flags.blocked);
    const startable = backlog || task.status === "open" && !parent && task.firstmate !== "handed" && (task.startPolicy === "on-request" || blocked);
    const next = mark === "waiting" ? task.waitingCardId || task.requiredAction && task.requiredAction.state !== "blocked" ? "show-card" : null : (
      // A card away for its critique or advice comes forward early from its record
      // (docs/delivery-rigor.md, "Critiquing a plan").
      task.awayCardId ? "show-card" : mark === "starting" ? "starting" : !work ? null : startable ? task.startNotice ? "try-again" : "start" : task.status === "open" && task.startPolicy === "when-ready" && !parent && task.firstmate !== "handed" && task.queueWait?.startNow ? "start-anyway" : (
        // A held turn crashed the app twice: Continue would replay it, and the
        // first mate chooses the way on (docs/inbox.md, "A turn the app stops under twice").
        mark === "interrupted" && !task.workPosture?.crashHeld ? "continue" : null
      )
    );
    return {
      end: mark === "starting" ? null : end,
      next,
      blocked: next === "starting" || (next === "start" || next === "try-again") && blocked
    };
  }
  function isUnstartedWork(task) {
    return task.kind === "work" && task.status === "open" && task.startedAt == null && task.activity == null;
  }
  const OK = Object.freeze({ ok: true });
  const no = (text2) => ({ ok: false, text: text2 });
  function keyList(keys) {
    if (keys.length === 0) return "What it waits on";
    if (keys.length === 1) return keys[0];
    return `${keys.slice(0, -1).join(", ")} and ${keys.at(-1)}`;
  }
  function taskMovesOf(task) {
    if (task.requiredAction && task.status === "open") {
      const captainOwns = no("This action waits for you, not a crewmate.");
      return {
        "answer-done": no("This is not an answer task."),
        "dismiss-question": no("This is not a question."),
        "start-task": captainOwns,
        "start-again": captainOwns,
        "start-anyway": captainOwns,
        "stop-task": captainOwns,
        "continue-task": captainOwns,
        "drop-task": no("Ask your first mate to cancel this action with a reason."),
        "queue-task": captainOwns,
        "unqueue-task": captainOwns,
        "show-card": task.requiredAction.state === "blocked" ? no("Its prerequisites have not finished.") : OK
      };
    }
    if (task.kind === "decision" && task.status === "open" && task.waitingCardId) {
      const unavailable = no("This question waits for your choice.");
      return Object.fromEntries(
        TASK_LIFECYCLE_OPS.map((op) => [
          op,
          op === "dismiss-question" || op === "show-card" ? OK : unavailable
        ])
      );
    }
    if (task.kind !== "work" || task.status !== "open" && task.status !== "active" && task.status !== "dropped") {
      return void 0;
    }
    const bar = recordBarOf(task);
    const unstarted = isUnstartedWork(task);
    const parts = task.children.total > 0;
    const started = no("It has already started.");
    const starting = bar?.next === "starting";
    const heldStart = no("It is starting.");
    const withFirstmate = task.status === "open" && task.firstmate === "handed" ? no(m.taskMoveWithFirstmate()) : null;
    const start = starting ? heldStart : withFirstmate ? withFirstmate : bar?.next === "start" || bar?.next === "try-again" ? bar.blocked ? no(`${keyList(task.blockedBy)} must finish first.`) : OK : task.status === "active" ? started : parts ? no("Its parts are the work. Start a part instead.") : bar?.next === "show-card" || task.waitingCardId ? no("It waits for your answer on its card.") : task.startPolicy === "when-ready" ? no("It is queued. It starts by itself once nothing holds it.") : no("It cannot start from here.");
    const stop = bar?.end === "stop-task" ? OK : unstarted ? no("It has not started. Drop task drops it.") : no("It cannot be stopped from here.");
    const resume = bar?.next === "continue" ? OK : no("Only interrupted work continues.");
    const drop = bar?.end === "drop-task" ? OK : task.status === "active" ? no("It has started. Stopping it drops it and keeps a copy of its work.") : no("It cannot be dropped from here.");
    const underway = task.status === "active";
    const inBacklog = underway && task.backlogSince !== void 0;
    const queueGuard = starting ? heldStart : withFirstmate ? withFirstmate : underway ? null : !unstarted ? started : parts ? no("Its parts do the work. Move a part instead.") : null;
    const queue = queueGuard ?? (underway ? no("It has already started. Start picks it up from the backlog.") : task.startPolicy === "when-ready" ? no("It is already queued.") : OK);
    const waitsForWord = underway ? inBacklog : task.startPolicy === "on-request";
    const unqueue = queueGuard ?? (waitsForWord ? no("It already waits for your word.") : OK);
    return {
      "answer-done": task.answerNoteId ? OK : no("It has no answer ready."),
      "dismiss-question": no("This is not a question."),
      "start-task": start,
      "start-again": bar?.next === "start-again" ? OK : no("Only dropped work without a replacement or parts starts again."),
      "start-anyway": bar?.next === "start-anyway" ? OK : no(m.taskMoveNoRoomWait()),
      "stop-task": stop,
      "continue-task": resume,
      "drop-task": drop,
      "queue-task": queue,
      "unqueue-task": unqueue,
      "show-card": task.waitingCardId || task.awayCardId ? OK : no("It has no card to show.")
    };
  }
  function cardMerges(card) {
    return card?.actions.some((action) => mergeEffectOf(action) !== void 0) ?? false;
  }
  const wordedPlaces = /* @__PURE__ */ new WeakMap();
  function wordedTaskPlace(task) {
    if (!task.place?.said) return task;
    const language = PhoneCardCatalog_current.currentLanguage();
    const held = wordedPlaces.get(task);
    if (held?.language === language) return held.row;
    const { said, ...place } = task.place;
    const name = typeof said.name === "string" ? said.name : wordSaid(said.name);
    const row = {
      ...task,
      place: { ...place, name: name ?? place.name, where: wordSaid(said.where) ?? place.where }
    };
    wordedPlaces.set(task, { language, row });
    return row;
  }
  function presentTask(task, cards) {
    task = wordedTaskPlace(task);
    const associated = (card) => card.taskId === task.id || card.id === task.waitingCardId;
    const authorWorking = task.status === "active" && (task.workPosture?.state === "active" || !task.workPosture && task.activity === "running" || cards.some((card) => associated(card) && card.awaiting === "answer"));
    const minimized = authorWorking ? void 0 : cards.find((card) => card.minimized && associated(card) && !mergeHeldOn(card));
    if (task.minimizedCardId !== minimized?.id) {
      const { minimizedCardId: _old, ...raw } = task;
      task = { ...raw, ...minimized ? { minimizedCardId: minimized.id } : {} };
    }
    const waitingCard = task.waitingCardId && (task.status === "open" || task.status === "active") ? cards.find(
      (card) => isReadyDecision(card) && (card.taskId === task.id || card.id === task.waitingCardId)
    ) : void 0;
    const waitingCardId = waitingCard?.id ?? null;
    if (waitingCardId === task.waitingCardId) return task;
    const { waitingCardMerges: _merges, moves: _moves, ...rest } = task;
    const presented = { ...rest, waitingCardId };
    const moves = taskMovesOf(presented);
    return {
      ...presented,
      ...cardMerges(waitingCard) ? { waitingCardMerges: true } : {},
      ...moves ? { moves } : {}
    };
  }
  function presentProjects(projects, tasks) {
    const counts = /* @__PURE__ */ new Map();
    for (const task of tasks) {
      if (waitsOnCaptain(task)) {
        counts.set(task.projectId, (counts.get(task.projectId) ?? 0) + 1);
      }
    }
    return projects.map((project) => ({
      ...project,
      counts: { ...project.counts, waitingOnYou: counts.get(project.id) ?? 0 }
    }));
  }
  function presentBoard(board, cards) {
    const tasks = board.tasks.map((task) => presentTask(task, cards));
    for (const card of cards) {
      if (!card.minimized || tasks.some((task) => task.minimizedCardId === card.id || task.id === card.taskId))
        continue;
      if (card.taskId) continue;
      tasks.push({
        id: minimizedRowId(card.id),
        key: "",
        projectId: "",
        parentId: null,
        kind: "operation",
        title: card.title,
        goal: null,
        priority: card.priority,
        status: "open",
        activity: null,
        closedReason: null,
        startPolicy: "on-request",
        flags: { blocked: false, held: false, needsYou: false, ready: false },
        blockedBy: [],
        blocks: [],
        children: { total: 0, closed: 0 },
        assignee: null,
        model: null,
        tier: null,
        repo: null,
        delivery: null,
        outcomeSummary: null,
        waitingCardId: null,
        minimizedCardId: card.id,
        createdAt: card.createdAt,
        updatedAt: card.createdAt,
        startedAt: null,
        closedAt: null
      });
    }
    return { ...board, tasks, projects: presentProjects(board.projects, tasks) };
  }
  const minimizedRowId = (cardId) => `minimized-card:${cardId}`;
  function phoneReads(ask2) {
    const listeners = /* @__PURE__ */ new Map();
    const resyncs = /* @__PURE__ */ new Set();
    function onResync(listener) {
      resyncs.add(listener);
      return () => {
        resyncs.delete(listener);
      };
    }
    function listen(channel, listener) {
      let set = listeners.get(channel);
      if (!set) {
        set = /* @__PURE__ */ new Set();
        listeners.set(channel, set);
      }
      set.add(listener);
      return () => {
        set?.delete(listener);
      };
    }
    let cards = [];
    let cardsAsked = false;
    let stacks = 0;
    const presentations = /* @__PURE__ */ new Set();
    function holdCards(value) {
      if (!Array.isArray(value)) return;
      stacks += 1;
      cards = value;
      for (const tell of presentations) tell();
    }
    async function askCards() {
      const before = stacks;
      const value = await ask2("inf:cards:list", []).catch(() => void 0);
      if (stacks === before) holdCards(value);
    }
    function needCards() {
      if (cardsAsked) return;
      cardsAsked = true;
      listen("inf:cards", holdCards);
      void askCards();
    }
    let board;
    function rememberBoard(next) {
      if (!board || next.seq > board.seq || next.seq === board.seq && (board.closedLeftOut !== void 0 || next.closedLeftOut === void 0)) board = next;
    }
    const readApi = {
      read: async (name, args, grant) => {
        const entry2 = readCatalog[name];
        if (entry2.invalidate.presentation) needCards();
        if (grant.panel && (name === "feed.recent" || name === "tasks.detail")) {
          const { panel: _named, ...recorded } = grant;
          return ask2(entry2.channel, entry2.toRequest(args, grant)).catch(() => ask2(entry2.channel, entry2.toRequest(args, recorded)));
        }
        if (name === "tasks.board" && args.closed === false) {
          return ask2(entry2.channel, entry2.toRequest(args, grant)).catch(() => ask2(entry2.channel, entry2.toRequest({}, grant)));
        }
        if (name === "projects.list") {
          const value = await ask2(entry2.channel, entry2.toRequest(args, grant));
          const boardRead = readCatalog["tasks.board"];
          rememberBoard(await ask2(boardRead.channel, boardRead.toRequest({ closed: false }, void 0)).catch(() => ask2(boardRead.channel, boardRead.toRequest({}, void 0))));
          return value;
        }
        return ask2(entry2.channel, entry2.toRequest(args, grant));
      },
      present: (name, value) => {
        if (name === "tasks.board") {
          rememberBoard(value);
          return presentBoard(value, cards);
        }
        if (name === "projects.list" && board) return presentProjects(value, presentBoard(board, cards).tasks);
        if (name === "tasks.detail") return presentTask(value, cards);
        if (name === "feed.recent") {
          return value.map(({ said, ...line }) => said ? { ...line, text: wordedLine({ text: line.text, said }) } : line);
        }
        if (name === "computers.resources") return panelComputerResources(value);
        if (name === "quota.snapshot") return panelQuotaSnapshot(value);
        return value;
      },
      onPresentation: (listener) => {
        presentations.add(listener);
        return () => {
          presentations.delete(listener);
        };
      },
      onEvent: (listener) => listen("inf:event", (payload) => listener(payload)),
      onPush: (channel, listener) => listen(channel, listener),
      onResync
    };
    return {
      executor: new ReadExecutor(readApi),
      listen,
      push(channel, payload) {
        for (const listener of [...listeners.get(channel) ?? []]) listener(payload);
      },
      resync() {
        const rerun = () => {
          for (const listener of [...resyncs]) listener();
        };
        if (cardsAsked) void askCards().then(rerun);
        else rerun();
      },
      onResync
    };
  }
  function phonePanelStore(ask2, reads2) {
    return {
      request: (request) => ask2("inf:plugins:db", [request]),
      onChange: (listener) => reads2.listen("inf:plugins:db", (payload) => listener(payload)),
      onResync: reads2.onResync
    };
  }
  function phonePressRule() {
    return "\n[data-inf-picture], .inf-compare-stage { -webkit-user-drag: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }\n";
  }
  const TEXT_SCALE_PROPERTY = "--inf-text-scale";
  function typeSizes(css = typographyCss) {
    return [...css.matchAll(/(--text-[a-z]+)\s*:\s*([\d.]+)px/g)].map((match) => [String(match[1]), Number(match[2])]);
  }
  function textScale(value) {
    return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 1;
  }
  function phoneTextRule(scale2) {
    const sizes = typeSizes();
    const scaled = sizes.map(([name, px]) => `${name}: calc(${px}px * var(${TEXT_SCALE_PROPERTY}));`).join(" ");
    const pinned = sizes.map(([name, px]) => `${name}: ${px}px;`).join(" ");
    return `
:root { ${TEXT_SCALE_PROPERTY}: ${textScale(scale2)}; ${scaled} -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
svg { ${pinned} }
`;
  }
  const COLOR_TOKENS = [
    { name: "--bg-0", dark: "#05070d", light: "#eef1f7" },
    { name: "--material-tint", dark: "rgba(5, 7, 13, 1)", light: "rgba(238, 241, 247, 1)" },
    { name: "--bg-1", dark: "#0a0e18", light: "#f7f9fc" },
    { name: "--bg-2", dark: "#0f1424", light: "#ffffff" },
    { name: "--bg-3", dark: "#161c30", light: "#e7ecf5" },
    { name: "--line-1", dark: "rgba(150, 180, 255, 0.2)", light: "rgba(30, 50, 90, 0.18)" },
    { name: "--line-2", dark: "rgba(150, 180, 255, 0.24)", light: "rgba(30, 50, 90, 0.26)" },
    { name: "--fg-1", dark: "#e9eef8", light: "#151b2b" },
    { name: "--fg-2", dark: "#98a4bd", light: "#4d5a75" },
    { name: "--fg-3", dark: "#7a86a0", light: "#6c7891" },
    { name: "--accent", dark: "#7fdcff", light: "#0e8fd0" },
    { name: "--accent-strong", dark: "#38aae6", light: "#0a72a8" },
    { name: "--accent-hover", dark: "#38aae6", light: "#0c80bc" },
    { name: "--accent-dim", dark: "rgba(127, 220, 255, 0.14)", light: "rgba(14, 143, 208, 0.1)" },
    { name: "--accent-glow", dark: "rgba(127, 220, 255, 0.35)", light: "rgba(14, 143, 208, 0.25)" },
    { name: "--on-accent", dark: "#05070d", light: "#05070d" },
    { name: "--ok", dark: "#7fdcff", light: "#0e8fd0" },
    { name: "--ok-dim", dark: "rgba(127, 220, 255, 0.14)", light: "rgba(14, 143, 208, 0.1)" },
    { name: "--hot", dark: "#ffa257", light: "#d97a1f" },
    { name: "--hot-dim", dark: "rgba(255, 162, 87, 0.14)", light: "rgba(217, 122, 31, 0.12)" },
    { name: "--hot-glow", dark: "rgba(255, 148, 66, 0.35)", light: "rgba(217, 122, 31, 0.28)" },
    { name: "--warn", dark: "#ffa257", light: "#d97a1f" },
    { name: "--warn-dim", dark: "rgba(255, 162, 87, 0.14)", light: "rgba(217, 122, 31, 0.12)" },
    { name: "--danger", dark: "#ff6b52", light: "#cf4a2e" },
    { name: "--danger-dim", dark: "rgba(255, 107, 82, 0.12)", light: "rgba(207, 74, 46, 0.1)" },
    { name: "--captain", dark: "#b99aff", light: "#7254c9" },
    { name: "--captain-dim", dark: "rgba(185, 154, 255, 0.14)", light: "rgba(114, 84, 201, 0.12)" },
    { name: "--idle", dark: "#5d6884", light: "#8b96ad" },
    { name: "--slot-premium", dark: "#ff6b52", light: "#cf4a2e" },
    { name: "--slot-high", dark: "#ffa257", light: "#d97a1f" },
    { name: "--slot-medium", dark: "#7fdcff", light: "#0e8fd0" },
    { name: "--slot-low", dark: "#8a93a8", light: "#8b96ad" },
    { name: "--wire-accent", dark: "#7fdcff", light: "#0a72a8" },
    { name: "--wire-hot", dark: "#ffa257", light: "#e8760a" },
    { name: "--wire-dim", dark: "#2e6a8c", light: "#82b4cf" }
  ];
  const hexColor = string().regex(/^#[0-9a-fA-F]{6}$/);
  const CARD_CORNER = 16;
  const LINES_TODAY = 40;
  const themeLookSchema = strictObject({
    corners: number$1().min(0).max(24).optional().describe("px at a card, 0 square to 24; smaller corners follow in proportion; 16 is usual"),
    lines: number$1().min(0).max(100).optional().describe("strength of borders and dividers, 0 none to 100 strongest; 40 is usual"),
    glow: number$1().min(0).max(100).optional().describe("light around the message box and the first mate, 0 none to 100, the usual"),
    quietText: union([literal("text"), hexColor]).optional().describe('card paragraphs and other secondary words: #rrggbb, or "text", as bright as text'),
    scrollBar: strictObject({
      width: number$1().min(2).max(12).optional().describe("px, 3 is usual"),
      color: hexColor.optional().describe("#rrggbb")
    }).optional().describe("the scroll bar's width and color, where the system shows scroll bars")
  });
  const LOOK_INPUTS = [
    "--corners",
    "--corners-pill",
    "--edge-light",
    "--halo",
    "--field-line",
    "--focus-line",
    "--bar-width",
    "--bar-color",
    "--bar-color-hover"
  ];
  record(string(), themeLookSchema);
  const BUILT_IN_THEMES = {
    "rose-pine": {
      name: "Rosé Pine",
      source: "Rosé Pine",
      seed: {
        background: "#191724",
        text: "#e0def4",
        accent: "#9ccfd8",
        hot: "#f6c177",
        danger: "#eb6f92",
        captain: "#c4a7e7"
      }
    },
    "rose-pine-moon": {
      name: "Rosé Pine Moon",
      source: "Rosé Pine",
      seed: {
        background: "#232136",
        text: "#e0def4",
        accent: "#9ccfd8",
        hot: "#f6c177",
        danger: "#eb6f92",
        captain: "#c4a7e7"
      }
    },
    "rose-pine-dawn": {
      name: "Rosé Pine Dawn",
      source: "Rosé Pine",
      seed: {
        background: "#faf4ed",
        text: "#575279",
        accent: "#56949f",
        hot: "#ea9d34",
        danger: "#b4637a",
        captain: "#907aa9"
      }
    },
    "catppuccin-latte": {
      name: "Catppuccin Latte",
      source: "Catppuccin for VSCode",
      seed: {
        background: "#eff1f5",
        text: "#4c4f69",
        accent: "#8839ef",
        hot: "#fe640b",
        danger: "#d20f39",
        captain: "#1e66f5"
      }
    },
    "catppuccin-frappe": {
      name: "Catppuccin Frappé",
      source: "Catppuccin for VSCode",
      seed: {
        background: "#303446",
        text: "#c6d0f5",
        accent: "#ca9ee6",
        hot: "#ef9f76",
        danger: "#e78284",
        captain: "#8caaee"
      }
    },
    "catppuccin-macchiato": {
      name: "Catppuccin Macchiato",
      source: "Catppuccin for VSCode",
      seed: {
        background: "#24273a",
        text: "#cad3f5",
        accent: "#c6a0f6",
        hot: "#f5a97f",
        danger: "#ed8796",
        captain: "#8aadf4"
      }
    },
    "catppuccin-mocha": {
      name: "Catppuccin Mocha",
      source: "Catppuccin for VSCode",
      seed: {
        background: "#1e1e2e",
        text: "#cdd6f4",
        accent: "#cba6f7",
        hot: "#fab387",
        danger: "#f38ba8",
        captain: "#89b4fa"
      }
    },
    "one-dark": {
      name: "One Dark",
      source: "One Dark Pro",
      seed: {
        background: "#282c34",
        text: "#abb2bf",
        accent: "#61afef",
        hot: "#d19a66",
        danger: "#e06c75",
        captain: "#c678dd"
      }
    },
    "one-light": {
      name: "One Light",
      source: "Atom One Light Theme",
      seed: {
        background: "#eaeaeb",
        text: "#383a42",
        accent: "#4078f2",
        hot: "#c18401",
        danger: "#e45649",
        captain: "#a626a4"
      }
    },
    dracula: {
      name: "Dracula",
      source: "Dracula Theme Official",
      seed: {
        background: "#282a36",
        text: "#f8f8f2",
        accent: "#bd93f9",
        hot: "#ffb86c",
        danger: "#ff5555",
        captain: "#ff79c6"
      }
    },
    "night-owl": {
      name: "Night Owl",
      source: "Night Owl",
      seed: {
        background: "#011627",
        text: "#d6deeb",
        accent: "#82aaff",
        hot: "#ffcb8b",
        danger: "#ef5350",
        captain: "#c792ea"
      }
    },
    "night-owl-light": {
      name: "Night Owl Light",
      source: "Night Owl",
      seed: {
        background: "#f0f0f0",
        text: "#403f53",
        accent: "#2aa298",
        hot: "#daaa01",
        danger: "#de3d3b",
        captain: "#994cc3"
      }
    },
    "tokyo-night": {
      name: "Tokyo Night",
      source: "Tokyo Night",
      seed: {
        background: "#1a1b26",
        text: "#c0caf5",
        accent: "#7aa2f7",
        hot: "#e0af68",
        danger: "#f7768e",
        captain: "#bb9af7"
      }
    }
  };
  function isBuiltInTheme(id) {
    return typeof id === "string" && Object.hasOwn(BUILT_IN_THEMES, id);
  }
  string().min(1).max(40).regex(/^[a-z0-9-]+$/);
  const FLOORS = {
    text: 7,
    quietText: 4.5,
    faintText: 3,
    /** Accent, hot, danger and captain, on the card surface. */
    state: 3,
    onAccent: 4.5,
    /** What a look may not hide: field outlines, the focus ring and the scroll bar, on every surface. */
    outline: 3
  };
  const APART = { accentHot: 0.12, accentDanger: 0.12, hotDanger: 0.06 };
  const SHIPPED_ON_ACCENT = "#05070d";
  const hexToRgb = (hex) => {
    const h = hex.replace("#", "");
    return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16) / 255);
  };
  const rgbToHex = (rgb) => `#${rgb.map(
    (v) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0")
  ).join("")}`;
  const linear = (v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  const gamma = (v) => v <= 31308e-7 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
  function rgbToOklab([r0, g0, b0]) {
    const r = linear(r0);
    const g = linear(g0);
    const b = linear(b0);
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m2 = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return [
      0.2104542553 * l + 0.793617785 * m2 - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m2 + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m2 - 0.808675766 * s
    ];
  }
  function oklabToRgb([L, a, b]) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m2 = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      gamma(4.0767416621 * l - 3.3077115913 * m2 + 0.2309699292 * s),
      gamma(-1.2684380046 * l + 2.6097574011 * m2 - 0.3413193965 * s),
      gamma(-0.0041960863 * l - 0.7034186147 * m2 + 1.707614701 * s)
    ];
  }
  function toLch(hex) {
    const [L, a, b] = rgbToOklab(hexToRgb(hex));
    return { L, C: Math.hypot(a, b), H: (Math.atan2(b, a) * 180 / Math.PI + 360) % 360 };
  }
  const inGamut = (rgb) => rgb.every((v) => v >= -5e-4 && v <= 1.0005);
  function fromLch({ L: given, C, H }) {
    const L = Math.min(1, Math.max(0, given));
    const at = (c) => oklabToRgb([L, c * Math.cos(H * Math.PI / 180), c * Math.sin(H * Math.PI / 180)]);
    if (inGamut(at(C))) return rgbToHex(at(C));
    let lo = 0;
    let hi = C;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (inGamut(at(mid))) lo = mid;
      else hi = mid;
    }
    return rgbToHex(at(lo));
  }
  function luminance(hex) {
    const [r, g, b] = hexToRgb(hex).map(linear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
    return (x + 0.05) / (y + 0.05);
  }
  function colorDistance(a, b) {
    const p = rgbToOklab(hexToRgb(a));
    const q = rgbToOklab(hexToRgb(b));
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  }
  const rgba = (hex, alpha) => {
    const [r, g, b] = hexToRgb(hex).map((v) => Math.round(v * 255));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  };
  function leastContrast(color, grounds) {
    return Math.min(...grounds.map((ground) => contrast(color, ground)));
  }
  function over(color, alpha, ground) {
    const under = hexToRgb(ground);
    return rgbToHex(
      hexToRgb(color).map((v, i) => v * alpha + under[i] * (1 - alpha))
    );
  }
  function lift(color, ground, floor, dark) {
    const grounds = typeof ground === "string" ? [ground] : ground;
    if (leastContrast(color, grounds) >= floor) return { color, moved: 0 };
    const c = toLch(color);
    let lo = c.L;
    let hi = dark ? 1 : 0;
    let out = color;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      const tried = fromLch({ ...c, L: mid });
      if (leastContrast(tried, grounds) >= floor) {
        hi = mid;
        out = tried;
      } else lo = mid;
    }
    return { color: out, moved: Math.abs(toLch(out).L - c.L) };
  }
  function outlineFrom(text2, surfaces, dark) {
    for (let strength = 1; strength <= 100; strength++) {
      const tried = over(text2, strength / 100, surfaces[0]);
      if (leastContrast(tried, surfaces) >= FLOORS.outline) return tried;
    }
    return lift(text2, surfaces, FLOORS.outline, dark).color;
  }
  const rounded = (value) => Math.round(value * 1e3) / 1e3;
  function lineAlpha(today, lines) {
    return lines <= LINES_TODAY ? rounded(today * lines / LINES_TODAY) : rounded(today + (0.75 - today) * (lines - LINES_TODAY) / (100 - LINES_TODAY));
  }
  function workOutTheme(seed, asked) {
    const moved = [];
    const faults = [];
    const bg = toLch(seed.background);
    const dark = bg.L < 0.6;
    const hue = bg.C < 4e-3 ? toLch(seed.accent).H : bg.H;
    const step = dark ? [0, 0.036, 0.066, 0.102] : [0, 0.023, 0.042, -0.016];
    const chroma = dark ? [1, 1.45, 2.1, 2.6] : [1, 0.6, 0.15, 1.4];
    const least = dark ? [0, 0.125, 0.16, 0.195] : [0, 0, 0, 0];
    const cap = Math.max(0.06, bg.C);
    const [bg0, bg1, bg2, bg3] = step.map(
      (d, i) => i === 0 ? seed.background.toLowerCase() : fromLch({
        L: Math.min(1, Math.max(bg.L + d, least[i])),
        C: Math.min(cap, bg.C * chroma[i]),
        H: hue
      })
    );
    const worst = dark ? bg3 : bg0;
    const text2 = toLch(seed.text);
    const textHue = text2.C < 4e-3 ? hue : text2.H;
    const hold = (name, color, floor, ground = worst) => {
      const r = lift(color, ground, floor, dark);
      if (r.moved > 4e-3) moved.push(`${name} ${color} → ${r.color} to reach ${floor}:1`);
      return r.color;
    };
    const fg1 = hold("text", seed.text, FLOORS.text);
    const fg2 = hold(
      // i18n-exempt: a theme author's report, never in the window
      "quiet text",
      fromLch({
        L: dark ? text2.L - 0.23 : text2.L + 0.243,
        C: Math.max(text2.C, 0.035),
        H: textHue
      }),
      FLOORS.quietText
    );
    const fg3 = hold(
      // i18n-exempt: a theme author's report, never in the window
      "faint text",
      fromLch({
        L: dark ? text2.L - 0.328 : text2.L + 0.348,
        C: Math.max(text2.C, 0.035),
        H: textHue
      }),
      FLOORS.faintText
    );
    const accent = hold("accent", seed.accent, FLOORS.state, bg2);
    const hot = hold("hot", seed.hot, FLOORS.state, bg2);
    const danger = hold("danger", seed.danger, FLOORS.state, bg2);
    const captain = hold("captain", seed.captain, FLOORS.state, bg2);
    const a = toLch(accent);
    const accentStrong = fromLch({
      L: a.L - (dark ? 0.148 : 0.093),
      C: a.C * (dark ? 1.3 : 0.86),
      H: a.H + (dark ? 8 : 0)
    });
    const onAccent = dark && contrast(bg0, accent) >= contrast("#ffffff", accent) ? bg0 : contrast("#ffffff", accent) >= contrast(SHIPPED_ON_ACCENT, accent) ? "#ffffff" : SHIPPED_ON_ACCENT;
    if (contrast(onAccent, accent) < FLOORS.onAccent)
      moved.push(`button words on accent reach only ${contrast(onAccent, accent).toFixed(1)}:1`);
    const accentHover = lift(
      accentStrong,
      onAccent,
      FLOORS.onAccent,
      luminance(onAccent) < luminance(accentStrong)
    ).color;
    const line = fromLch(dark ? { L: 0.777, C: 0.113, H: hue } : { L: 0.323, C: 0.076, H: hue });
    const idle = fromLch({ L: dark ? 0.519 : 0.672, C: 0.04, H: hue });
    const slotLow = fromLch({ L: dark ? 0.663 : 0.672, C: 0.034, H: hue });
    const wireDim = fromLch({ L: dark ? 0.5 : 0.744, C: a.C * (dark ? 0.8 : 0.5), H: a.H });
    if (colorDistance(accent, hot) < APART.accentHot)
      faults.push(
        `hot ${hot} is too close to accent ${accent}: a working crewmate would look like an idle one. Give hot a hue well away from accent.`
      );
    if (colorDistance(accent, danger) < APART.accentDanger)
      faults.push(
        `danger ${danger} is too close to accent ${accent}: an error would look like a link. Give danger a hue well away from accent.`
      );
    if (colorDistance(hot, danger) < APART.hotDanger)
      faults.push(
        `danger ${danger} is too close to hot ${hot}: an error would look like work in progress.`
      );
    if (contrast(fg1, bg0) < FLOORS.text)
      faults.push(
        `text cannot reach ${FLOORS.text}:1 on background ${seed.background}: make the background darker or lighter.`
      );
    const dim = dark ? 0.14 : 0.1;
    const alphas = dark ? { line1: 0.2, line2: 0.24, accentGlow: 0.35, hotGlow: 0.35 } : { line1: 0.18, line2: 0.26, accentGlow: 0.25, hotGlow: 0.28 };
    const tokens = {
      "--bg-0": bg0,
      "--material-tint": rgba(bg0, 1),
      "--bg-1": bg1,
      "--bg-2": bg2,
      "--bg-3": bg3,
      "--line-1": rgba(line, alphas.line1),
      "--line-2": rgba(line, alphas.line2),
      "--fg-1": fg1,
      "--fg-2": fg2,
      "--fg-3": fg3,
      "--accent": accent,
      "--accent-strong": accentStrong,
      "--accent-hover": accentHover,
      "--accent-dim": rgba(accent, dim),
      "--accent-glow": rgba(accent, alphas.accentGlow),
      "--ok": accent,
      "--ok-dim": rgba(accent, dim),
      "--hot": hot,
      "--hot-dim": rgba(hot, dark ? 0.14 : 0.12),
      "--hot-glow": rgba(hot, alphas.hotGlow),
      "--warn": hot,
      "--warn-dim": rgba(hot, dark ? 0.14 : 0.12),
      "--danger": danger,
      "--danger-dim": rgba(danger, dark ? 0.12 : 0.1),
      "--captain": captain,
      "--captain-dim": rgba(captain, dark ? 0.14 : 0.12),
      "--idle": idle,
      "--slot-premium": danger,
      "--slot-high": hot,
      "--slot-medium": accent,
      "--slot-low": slotLow,
      "--wire-accent": dark ? accent : accentStrong,
      "--wire-hot": hot,
      "--wire-dim": wireDim,
      "--on-accent": onAccent
    };
    const look = {};
    const surfaces = [bg0, bg1, bg2, bg3];
    const holdOnEvery = (name, color, floor) => {
      const r = lift(color, surfaces, floor, dark);
      if (r.moved > 4e-3) moved.push(`${name} ${color} → ${r.color} to reach ${floor}:1`);
      return r.color;
    };
    const { corners, lines, glow, quietText, scrollBar } = asked ?? {};
    if (corners !== void 0) {
      look["--corners"] = `${rounded(corners / CARD_CORNER)}`;
      look["--corners-pill"] = corners >= CARD_CORNER ? "999px" : `${rounded(13 * corners / CARD_CORNER)}px`;
    }
    const line1 = lines === void 0 ? alphas.line1 : lineAlpha(alphas.line1, lines);
    const drawnLine = lines === void 0 || lines <= LINES_TODAY ? line : over(fg1, (lines - LINES_TODAY) / (100 - LINES_TODAY), line);
    if (lines !== void 0) {
      look["--line-1"] = rgba(drawnLine, line1);
      look["--line-2"] = rgba(drawnLine, lineAlpha(alphas.line2, lines));
      look["--edge-light"] = `${rounded(Math.min(1, lines / LINES_TODAY))}`;
    }
    if (glow !== void 0) {
      look["--accent-glow"] = rgba(accent, rounded(alphas.accentGlow * glow / 100));
      look["--hot-glow"] = rgba(hot, rounded(alphas.hotGlow * glow / 100));
      look["--halo"] = `${rounded(1.2 * glow / 100)}`;
    }
    if ((lines !== void 0 || glow !== void 0 && glow < 100) && surfaces.some((ground) => contrast(over(drawnLine, line1, ground), ground) < FLOORS.outline)) {
      const outline = outlineFrom(fg1, surfaces, dark);
      look["--field-line"] = outline;
      look["--focus-line"] = outline;
      moved.push(
        `field outlines and the focus ring drawn in ${outline} to reach ${FLOORS.outline}:1`
      );
    }
    if (quietText !== void 0)
      look["--fg-2"] = holdOnEvery(
        "quiet text",
        quietText === "text" ? fg1 : quietText,
        FLOORS.quietText
      );
    if (scrollBar?.width !== void 0) look["--bar-width"] = `${scrollBar.width}px`;
    if (scrollBar?.color !== void 0) {
      const bar = holdOnEvery("scroll bar", scrollBar.color, FLOORS.outline);
      const at = toLch(bar);
      look["--bar-color"] = bar;
      look["--bar-color-hover"] = lift(
        fromLch({ ...at, L: at.L + (dark ? 0.12 : -0.12) }),
        surfaces,
        FLOORS.outline,
        dark
      ).color;
    }
    return { base: dark ? "dark" : "light", tokens, look, moved, faults };
  }
  const worked = /* @__PURE__ */ new Map();
  function builtInTheme(id) {
    let theme = worked.get(id);
    if (!theme) {
      theme = workOutTheme(BUILT_IN_THEMES[id].seed);
      worked.set(id, theme);
    }
    return theme;
  }
  const ownWorked = /* @__PURE__ */ new WeakMap();
  function themeOf(saved, own2 = []) {
    if (isBuiltInTheme(saved)) return builtInTheme(saved);
    const mine = own2.find((theme2) => theme2.id === saved);
    if (!mine) return null;
    const held = ownWorked.get(mine.colors);
    if (held && held.look === mine.look) return held.theme;
    const theme = workOutTheme(mine.colors, mine.look);
    ownWorked.set(mine.colors, { look: mine.look, theme });
    return theme;
  }
  function shippedTokens(base) {
    return Object.fromEntries(COLOR_TOKENS.map((token) => [token.name, token[base]]));
  }
  function themeRule(tokens, look = {}) {
    const cleared = Object.fromEntries(LOOK_INPUTS.map((name) => [name, "initial"]));
    const declarations = Object.entries({ ...cleared, ...tokens, ...look }).map(([name, value]) => `${name}: ${value};`).join(" ");
    return `:root, [data-theme="light"], [data-theme="dark"] { ${declarations} }`;
  }
  function frameThemeRule(base, saved, own2 = []) {
    const theme = themeOf(saved, own2);
    return theme?.base === base ? themeRule(theme.tokens, theme.look) : themeRule(shippedTokens(base));
  }
  function phoneThemeRule(base, theme) {
    return theme && typeof theme === "object" ? themeRule(theme) : frameThemeRule(base, theme);
  }
  function onSite(text2, site) {
    return site ? text2.replace(/app-frame:\/\/([a-z0-9-]+)\//g, (_match, host) => `https://${host}.${site}/`) : text2;
  }
  function cspOnSite(csp, site) {
    return site ? onSite(csp, site).replace(/app-frame:(?=[\s;]|$)/g, `https://*.${site}`) : csp;
  }
  function pluginIdOf(panel) {
    if (panel.source === "app") return BUILTIN_PLUGIN_ID;
    return `${panel.source === "installed" ? INSTALLED_PLUGIN_PREFIX : PERSONAL_PLUGIN_PREFIX}${panel.id}`;
  }
  const native = (message) => window.webkit.messageHandlers.panelHost.postMessage(message);
  const ask = (channel, args) => native({ type: "ask", channel, args });
  const settling = panelSettling(ask);
  const reads = phoneReads(settling.ask);
  let frame;
  let controller;
  let born = Promise.resolve();
  let input;
  let changes;
  let scale = 1;
  const sendScale = () => frame?.contentWindow?.postMessage({ fm: FRAME_BRIDGE_VERSION, type: "text-scale", scale }, "*");
  let state = { collapsed: false, shown: true, asks: {} };
  const NO_VIEW = { openTaskIds: [], shownTaskId: null, litTaskId: null, focusedProjectId: null };
  let focusedProjectId = null;
  function viewOf() {
    return input.panel.reads.includes("tasks.board") ? { ...NO_VIEW, focusedProjectId } : NO_VIEW;
  }
  function viewState() {
    if (input.card) {
      const { data, kept, revision } = input.card;
      return { card: { data, kept, revision }, view: viewOf(), keys: {} };
    }
    const askedBy = Object.fromEntries(Object.keys(state.asks).map((button) => [button, "click"]));
    return { asks: state.asks, askedBy, focus: 0, view: viewOf(), collapsed: state.collapsed, keys: {} };
  }
  function shownOf(value) {
    if (typeof value === "boolean") return value;
    if (typeof value === "object" && value !== null && typeof value.shown === "boolean") {
      return value.shown;
    }
    return void 0;
  }
  const pressed = () => document.hasFocus() && navigator.userActivation.isActive;
  const tapped = async () => pressed();
  function emitRefusal(error2) {
    const issue2 = error2.issues[0];
    const where = issue2 && issue2.path.length > 0 ? `${issue2.path.join(".")}: ` : "";
    return new Error(`cards.emit: ${where}${issue2?.message ?? "not a card"}`);
  }
  async function onCardAction(id, value) {
    switch (id) {
      case "cards.emit": {
        const parsed = panelCardEmitSchema.safeParse(value);
        if (!parsed.success) throw emitRefusal(parsed.error);
        if (!input.cardViews.includes(parsed.data.view)) {
          throw new Error(`cards.emit: "${parsed.data.view}" is not one of this panel's card views; write cards/${parsed.data.view}.tsx`);
        }
        return native({ type: "cards", op: "emit", card: parsed.data, front: pressed() });
      }
      case "cards.close": {
        const parsed = panelCardIdSchema.safeParse(value?.id);
        if (!parsed.success) throw new Error("cards.close: name the card by its id");
        await native({ type: "cards", op: "close", id: parsed.data });
        return void 0;
      }
      case "cards.open":
        return native({ type: "cards", op: "open" });
      case "card.keep": {
        if (!input.card) throw new Error("card.keep: only a card's own page keeps a place");
        const parsed = panelCardKeptSchema.safeParse(value);
        if (!parsed.success) throw new Error(`card.keep: ${parsed.error.issues[0]?.message ?? "not JSON"}`);
        await native({ type: "cards", op: "keep", id: input.card.id, kept: parsed.data });
        return void 0;
      }
      default:
        throw new Error(`"${id}" is not one of a panel's card actions`);
    }
  }
  async function onPointAction(id, value) {
    const arg = value;
    switch (id) {
      case PANEL_DRAFT_ACTION: {
        const parsed = panelDraftSchema.safeParse(arg?.text);
        if (!parsed.success) throw new Error(`point.draft: words on one line, at most ${PANEL_DRAFT_MAX} characters`);
        if (!pressed()) return false;
        return native({ type: "point", op: "draft", text: parsed.data });
      }
      case PANEL_OPEN_SETTINGS_ACTION: {
        const parsed = settingsShowSchema.safeParse({ section: arg?.section, ...arg?.item === void 0 ? {} : { item: arg.item } });
        if (!parsed.success) {
          throw new Error("point.openSettings: a Settings section's id, and an item of at most 128 characters on one line");
        }
        if (!pressed()) return false;
        return native({ type: "point", op: "settings", section: parsed.data.section, ...parsed.data.item ? { item: parsed.data.item } : {} });
      }
      case "point.openTask":
      case "point.openRecord":
        if (typeof arg?.taskId !== "string" || !pressed()) return false;
        return native({ type: "point", op: id === "point.openTask" ? "task" : "record", taskId: arg.taskId });
      case "point.showCard":
        if (typeof arg?.cardId !== "string" || !pressed()) return false;
        return native({ type: "point", op: "card", cardId: arg.cardId });
      case "point.peekTask":
      case PANEL_LINE_PEEK_ACTION:
        return void 0;
      default:
        return false;
    }
  }
  async function onAction(id, value) {
    const { panel } = input;
    const changed = changes?.(id, value);
    if (changed) return changed;
    if (id === PANEL_SERVER_ACTION && panel.server) {
      const call = value;
      if (typeof call?.action !== "string" || call.action.length === 0 || call.action.length > 64) throw new Error("server.invoke: an action name");
      const result = await ask("inf:plugins:invoke", [panel.id, call.action, call.input ?? null]);
      if (!result.ok) throw new Error(result.error ?? "The panel's background work refused.");
      return result.result;
    }
    if (id === PANEL_FILES_SHOW_ACTION && panel.server && panel.source === "yours") {
      const fileId = value?.id;
      if (typeof fileId !== "string" || !PANEL_KEPT_FILE_ID.test(fileId)) throw new Error("files.show: a kept file's id");
      if (!pressed()) return false;
      return await native({ type: "files", op: "show", id: fileId }) === true;
    }
    if (id === PANEL_INTEGRATIONS_ACTION && panel.source !== "app") return ask("inf:plugins:integrations", [panel.id, value]);
    if (id.startsWith("cards.") || id === "card.keep") return onCardAction(id, value);
    if (id.startsWith("point.")) return onPointAction(id, value);
    if (id === "rail.show") {
      if (!panel.decides) throw new Error('rail.show: say "presence": { "code": true } in manifest.json to decide');
      const shown = shownOf(value);
      if (shown === void 0) throw new Error("rail.show: true or false");
      void native({ type: "shown", shown }).catch(() => {
      });
      return void 0;
    }
    if (id === "rail.summarize") {
      const parts = (panelSummaryOf(value) ?? []).map((part) => {
        if (!("line" in part)) return part;
        const { feed: _feed, ...line } = part;
        return line;
      });
      void native({ type: "summary", parts }).catch(() => {
      });
      return void 0;
    }
    throw new Error(`"${id}" is not something a panel can do on this phone yet.`);
  }
  window.addEventListener("message", (event) => {
    if (!frame || event.source !== frame.contentWindow) return;
    controller?.receive(event.data);
  });
  window.phonePanel = {
    async mount(value) {
      PhoneCardCatalog_current.setCurrentLanguage(value.language ?? "en");
      input = value;
      changes = phonePanelChanges(value.panel, tapped, ask);
      focusedProjectId = value.focusedProjectId ?? null;
      scale = textScale(value.textScale);
      const { panel, mount, card } = value;
      const boot = value.lib[FRAME_LIB_BOOT];
      if (!boot) throw new Error("The panel library has no boot module.");
      const entry2 = card ? `cards/${card.view}.mjs` : "panel.mjs";
      if (!value.files[entry2]) throw new Error(`This panel's code has no entry: ${entry2}`);
      const site = value.site;
      const at = (url) => onSite(url, site);
      const integrity = {};
      for (const [path, pin] of Object.entries(value.lib)) integrity[at(frameLibUrl(path))] = pin;
      for (const [path, pin] of Object.entries(value.files)) integrity[at(`${panelMountUrl(mount)}${path}`)] = pin;
      const imports = {};
      if (site) {
        for (const path of Object.keys(value.lib)) imports[frameLibUrl(path)] = at(frameLibUrl(path));
        for (const path of Object.keys(value.files)) imports[`${panelMountUrl(mount)}${path}`] = at(`${panelMountUrl(mount)}${path}`);
      }
      const importMap = scriptSafeJson({ imports, integrity });
      const [hash] = await native({ type: "hash", scripts: [importMap] });
      const csp = cspOnSite(panelFrameCsp([hash], panelMountHost(mount)), site);
      const config2 = {
        id: panel.id,
        reads: panel.reads,
        sql: panel.sql,
        ...card ? { card: { id: card.id } } : {},
        ...panel.moves ? { moves: true } : {},
        ...panel.server ? { server: true } : {},
        ...changesSettings(panel) ? { settings: true } : {}
      };
      const fill = card ? card.height === "fill" : panel.size === "fill";
      const built = buildPanelDocument({
        csp,
        theme: value.theme,
        title: card ? card.title : panel.title,
        style: `${onSite(panelStylesheet(!fill), site)}${phoneTextRule(scale)}${phonePressRule()}${phoneThemeRule(value.theme, value.colorTheme)}`,
        importMap,
        config: { ...config2, module: at(`${panelMountUrl(mount)}${entry2}`) },
        bootIntegrity: boot
      });
      const boots = `src="${frameLibUrl(FRAME_LIB_BOOT)}"`;
      const body = site ? built.replace(boots, `src="${at(frameLibUrl(FRAME_LIB_BOOT))}"`) : built;
      await native({ type: "document", body, csp });
      state = { collapsed: value.collapsed, shown: true, asks: {} };
      pageScheme(value.theme);
      const store = phonePanelStore(settling.ask, reads);
      frame = document.createElement("iframe");
      frame.title = card ? card.title : panel.title;
      frame.setAttribute("sandbox", FRAME_SANDBOX);
      frame.style.cssText = `display:block;width:100%;height:${fill ? "100%" : "48px"};border:0;background:transparent`;
      let onBorn = () => {
      };
      born = new Promise((done) => {
        onBorn = done;
      });
      controller = new FrameController(
        {
          pluginId: pluginIdOf(panel),
          reads: [...panel.reads, ...panel.sql.length ? ["sql"] : []],
          grant: { sql: panel.sql },
          actions: panelPageActions(value),
          onAction: (id, actionValue) => onAction(id, actionValue),
          onResize: (height) => {
            if (fill || !frame) return;
            frame.style.height = `${Math.max(0, Math.ceil(height))}px`;
            void native({ type: "height", height: Math.max(0, Math.ceil(height)) }).catch(() => {
            });
          },
          onBorn: () => onBorn(),
          onDrawn: (height) => {
            sendScale();
            void native({ type: "drawn", height: Math.max(0, Math.ceil(height)) }).catch(() => {
            });
          },
          onUnresponsive: () => {
            void native({ type: "unresponsive" }).catch(() => {
            });
          },
          onSteady: () => {
            void native({ type: "steady" }).catch(() => {
            });
          },
          store: { extensionId: panel.id },
          state: viewState(),
          rebuildsAccessibility: value.rebuildsAccessibility
        },
        value.theme,
        {
          executor: reads.executor,
          fetch: (call) => ask("inf:plugins:fetch", [call]),
          store,
          // A folded panel, or one on a tab that is not showing, keeps running out of sight and is never stopped for missed pings.
          paused: () => !card && state.collapsed || !state.shown || document.hidden
        },
        { post: (message) => frame?.contentWindow?.postMessage(message, "*") }
      );
      controller.setTheme(value.theme, phoneThemeRule(value.theme, value.colorTheme));
      controller.expectDocument();
      frame.src = at(panelMountUrl(mount));
      document.body.replaceChildren(frame);
    },
    theme(value, colorTheme) {
      pageScheme(value);
      controller?.setTheme(value, phoneThemeRule(value, colorTheme));
    },
    state(value) {
      state = { collapsed: value.collapsed, shown: value.shown, asks: value.asks ?? state.asks };
      if (value.focusedProjectId !== void 0) focusedProjectId = value.focusedProjectId;
      controller?.setState(viewState());
    },
    card(value) {
      if (!input.card) return;
      input = { ...input, card: { ...input.card, ...value } };
      controller?.setState(viewState());
    },
    pushes(list) {
      for (const { channel, payload } of list) reads.push(channel, payload);
    },
    resync() {
      reads.resync();
    },
    settle(mark) {
      void born.then(() => settling.settled(async () => await controller?.heard() === true)).then((settled) => settled ? native({ type: "settled", mark }) : void 0).catch(() => {
      });
    },
    // The device's Text Size changed while the panel shows: it redraws at it in place.
    textScale(value) {
      scale = textScale(value);
      sendScale();
    },
    // The finger on the panel moved on the screen as the column's scroller takes it: the press does nothing.
    pressMoved() {
      frame?.contentWindow?.postMessage({ fm: FRAME_BRIDGE_VERSION, type: "press-moved" }, "*");
    }
  };
  void native({ type: "loaded" }).catch(() => {
  });
})(PhoneCardCatalog.current, PhoneCardCatalog.catalog);
