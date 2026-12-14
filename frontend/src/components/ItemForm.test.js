import assert from "node:assert/strict";
import test from "node:test";
import { validateItem } from "../utils/itemValidation.js";

test("validateItem odrzuca pusty numer inwentarzowy", () => {
  assert.deepEqual(
    validateItem({ inventory_number: "   ", purchase_price: null }),
    ["Numer inwentarzowy jest wymagany."]
  );
});

test("validateItem odrzuca numer zaczynający się od myślnika", () => {
  assert.deepEqual(
    validateItem({ inventory_number: "-INV-001", purchase_price: null }),
    ["Numer inwentarzowy nie może zaczynać się od myślnika."]
  );
});

test("validateItem odrzuca ujemną cenę", () => {
  assert.deepEqual(
    validateItem({ inventory_number: "INV-001", purchase_price: -1 }),
    ["Cena nie może być ujemna."]
  );
});

test("validateItem akceptuje poprawne dane", () => {
  assert.deepEqual(
    validateItem({ inventory_number: "INV-001", purchase_price: 0 }),
    []
  );
});
