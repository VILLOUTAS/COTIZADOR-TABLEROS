import test from "node:test";
import assert from "node:assert/strict";

import {
  cutDimensions,
  optimize,
  validateRut,
} from "../src/logic.js";

const material = {
  plateLength: 2800,
  plateWidth: 2070,
  netPrice: 50000,
};

const edges = [
  { id: "pvc-1", thickness: 1, price: 500 },
];

function piece(overrides = {}) {
  return {
    id: "p1",
    code: "P-001",
    name: "Costado",
    length: 720,
    width: 560,
    quantity: 1,
    grain: "longitudinal",
    edges: { top: "pvc-1", right: "pvc-1", bottom: null, left: null },
    notes: "",
    ...overrides,
  };
}

test("valida un RUT chileno con módulo 11", () => {
  assert.equal(validateRut("12.345.678-5"), true);
  assert.equal(validateRut("12.345.678-9"), false);
});

test("descuenta el tapacanto según el lado", () => {
  assert.deepEqual(cutDimensions(piece(), edges), {
    cutLength: 719,
    cutWidth: 559,
  });
});

test("genera franjas longitudinales y subtotales separados", () => {
  const result = optimize(
    material,
    [piece({ quantity: 2 })],
    edges,
    { kerf: 2, cutRate: 900, bandingRate: 650 },
  );
  assert.equal(result.plates.length, 1);
  assert.equal(result.plates[0].strips.length, 1);
  assert.equal(result.plates[0].pieces.length, 2);
  assert.equal(result.summary.boardSubtotal, 50000);
  assert.ok(result.summary.edgeSubtotal > 0);
  assert.ok(result.summary.cuttingSubtotal > 0);
  assert.ok(result.summary.bandingSubtotal > 0);
  assert.equal(
    Math.round(result.summary.total),
    Math.round(result.summary.net * 1.19),
  );
});
