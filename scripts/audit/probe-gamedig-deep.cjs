const m = require("gamedig");
const GD = m.GameDig;

const info = {
  moduleKeys: Object.keys(m),
  gdType: typeof GD,
  topQueryType: typeof m.query,
  defaultType: typeof m.default,
};

if (typeof GD === "function") {
  info.staticQueryType = typeof GD.query;
  info.prototypeQueryType = GD.prototype ? typeof GD.prototype.query : "no-prototype";
  info.staticOwnNames = Object.getOwnPropertyNames(GD).slice(0, 40);
  info.prototypeOwnNames = GD.prototype ? Object.getOwnPropertyNames(GD.prototype).slice(0, 40) : [];

  try {
    const inst = new GD();
    info.instanceType = typeof inst;
    info.instanceQueryType = typeof inst.query;
    info.instanceProtoNames = Object.getOwnPropertyNames(Object.getPrototypeOf(inst)).slice(0, 40);
  } catch (e) {
    info.instanceError = e && e.message ? e.message : String(e);
  }
} else if (GD && typeof GD === "object") {
  info.objectQueryType = typeof GD.query;
  info.objectKeys = Object.keys(GD).slice(0, 40);
}

if (m.default && typeof m.default === "object") {
  info.defaultKeys = Object.keys(m.default).slice(0, 40);
  info.defaultQueryType = typeof m.default.query;
  info.defaultGameDigType = typeof m.default.GameDig;
}

console.log(JSON.stringify(info, null, 2));