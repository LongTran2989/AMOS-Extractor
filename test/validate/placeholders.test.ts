import { test } from "node:test";
import assert from "node:assert/strict";
import { substitutePlaceholders } from "../../src/validate/placeholders.ts";

test("known placeholders get their stand-ins, inside the quotes the file already has", () => {
  assert.equal(
    substitutePlaceholders("WHERE wp_header.wpno = '<INSERT_WPNO_HERE>' OR wp_header.wpno = '<INSERT_WPNO_HERE>'"),
    "WHERE wp_header.wpno = 'placeholder' OR wp_header.wpno = 'placeholder'",
  );
  assert.equal(substitutePlaceholders("WHERE bohi_version.primkey = '<INSERT_EVENT_PERFNO_HERE>'"), "WHERE bohi_version.primkey = '0'");
  assert.equal(substitutePlaceholders("WHERE wp_header.description LIKE '<INSERT_WP_DESC_HERE>'"), "WHERE wp_header.description LIKE 'placeholder%'");
});

test("unknown placeholders are left alone", () => {
  assert.equal(substitutePlaceholders("SELECT '<SOMETHING_ELSE>'"), "SELECT '<SOMETHING_ELSE>'");
});
