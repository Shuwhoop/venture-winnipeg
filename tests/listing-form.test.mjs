import test from "node:test";
import assert from "node:assert/strict";

const form = await import(
  new URL("../lib/admin/listing-form.ts", import.meta.url).href
);

test("coordinates come from plain text and Google Maps links, preferring the pin", () => {
  assert.deepEqual(form.parseCoordinates("49.89571, -97.14338"), {
    latitude: 49.89571,
    longitude: -97.14338
  });
  assert.deepEqual(
    form.parseCoordinates(
      "https://www.google.com/maps/place/Burton+Cummings+Theatre/@49.8950,-97.1440,17z/data=!3m1!4b1!4m6!3m5!1s0x0:0x0!8m2!3d49.89571!4d-97.14338"
    ),
    { latitude: 49.89571, longitude: -97.14338 }
  );
  assert.deepEqual(
    form.parseCoordinates("https://www.google.com/maps/@49.8996,-97.1367,18z"),
    { latitude: 49.8996, longitude: -97.1367 }
  );
  assert.equal(form.parseCoordinates("https://maps.app.goo.gl/abc123"), null);
  assert.equal(form.isShortMapsLink("https://maps.app.goo.gl/abc123"), true);
  assert.equal(form.parseCoordinates("not a place"), null);
  assert.equal(form.parseCoordinates("120, 400"), null);
});

test("Winnipeg bounds flag pins that landed somewhere else", () => {
  assert.equal(form.isInWinnipeg({ latitude: 49.8957, longitude: -97.1434 }), true);
  assert.equal(form.isInWinnipeg({ latitude: 43.65, longitude: -79.38 }), false);
});

test("a one-row CSV escapes commas and quotes and drops empty columns", () => {
  const csv = form.buildCsv({
    name: 'Joe\'s "Best" Pizza, Exchange',
    address_line1: "123 Main St",
    neighbourhood: ""
  });

  assert.equal(
    csv,
    'name,address_line1\n"Joe\'s ""Best"" Pizza, Exchange",123 Main St'
  );
});

test("CSV type is detected from the header row", () => {
  assert.equal(form.detectCsvEntityType("title,venue_name,start_at\nX,Y,Z"), "event");
  assert.equal(form.detectCsvEntityType("﻿name,address_line1,latitude\nA,B,1"), "place");
  assert.equal(form.detectCsvEntityType("foo,bar\n1,2"), null);
});

test("event times use Winnipeg's fixed UTC-5 offset and roll past midnight", () => {
  assert.equal(
    form.buildWinnipegTimestamp("2026-12-05", "19:30"),
    "2026-12-05T19:30:00-05:00"
  );
  assert.equal(form.buildWinnipegTimestamp("Dec 5", "19:30"), null);
  assert.equal(
    form.buildEventEnd("2026-12-31", "21:00", "01:00"),
    "2027-01-01T01:00:00-05:00"
  );
  assert.equal(
    form.buildEventEnd("2026-12-05", "19:30", "21:25"),
    "2026-12-05T21:25:00-05:00"
  );
  assert.equal(form.buildEventEnd("2026-12-05", "19:30", ""), null);
});

test("weekly hours mark closed days and stay empty when no hours were given", () => {
  const hours = JSON.parse(form.buildWeeklyHours("11:00", "02:00", ["monday"]));

  assert.deepEqual(hours.monday, { closed: true });
  assert.deepEqual(hours.friday, { open: "11:00", close: "02:00" });
  assert.equal(form.buildWeeklyHours("", "", []), "");
});

test("importer messages are sorted onto the matching form field", () => {
  const grouped = form.groupMessagesByField([
    "ERROR: venue_slug or venue_name must match an existing Venture place.",
    "ERROR: latitude must be between -90 and 90.",
    "Opening hours are missing."
  ]);

  assert.deepEqual(grouped.venue_name, [
    "venue_slug or venue_name must match an existing Venture place."
  ]);
  assert.deepEqual(grouped.location, ["latitude must be between -90 and 90."]);
  assert.deepEqual(grouped.general, ["Opening hours are missing."]);
});

test("slugs are readable and ASCII-only", () => {
  assert.equal(form.slugifyTitle("Café Ça & Co!"), "cafe-ca-and-co");
});
