import { strict as assert } from "node:assert";
import { createServer, type Server } from "node:net";
import test from "node:test";
import { apkHasManifest, scanApk } from "../../src/lib/apk-inspection";
import { canDownload, toOfficialUrl } from "../../src/lib/download-policy";
import { boundedJson, InputError, requestIsSameOrigin } from "../../src/lib/http-input";
import { redirectDestination } from "../../src/lib/path";
import { analyzeSeo } from "../../src/lib/seo-analysis";
import { isCanonicalIndexable, jsonLd, pageMetadata } from "../../src/lib/seo";

function fixtureZip(name: string) {
  const fileName = Buffer.from(name);
  const contents = Buffer.from("Archive structure test fixture");
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt32LE(contents.length, 18);
  local.writeUInt32LE(contents.length, 22);
  local.writeUInt16LE(fileName.length, 26);
  const directory = Buffer.alloc(46);
  directory.writeUInt32LE(0x02014b50, 0);
  directory.writeUInt32LE(contents.length, 20);
  directory.writeUInt32LE(contents.length, 24);
  directory.writeUInt16LE(fileName.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 8);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(directory.length + fileName.length, 12);
  end.writeUInt32LE(local.length + fileName.length + contents.length, 16);
  return Buffer.concat([local, fileName, contents, directory, fileName, end]);
}

test("APK inspection requires a manifest in a well-formed archive", () => {
  const archive = fixtureZip("AndroidManifest.xml");
  assert.equal(apkHasManifest(archive), true);
  assert.equal(apkHasManifest(fixtureZip("info.txt")), false);
  assert.equal(apkHasManifest(fixtureZip("../AndroidManifest.xml")), false);
  assert.equal(apkHasManifest(archive.subarray(0, 34)), false);
  const malformed = Buffer.from(archive);
  malformed.writeUInt32LE(0x10000000, malformed.length - 6);
  assert.equal(apkHasManifest(malformed), false);
});

test("hosted APK delivery depends on verified rights, scan, and promoted object", () => {
  const ready = {
    kind: "HOSTED", isActive: true, authorizationEvidence: "Verified developer agreement",
    distributionVerifiedAt: new Date(), scanStatus: "CLEAN", scannedAt: new Date(),
    objectKey: "releases/test/file.apk", sha256: "a".repeat(64),
  };
  const app = { authorizationNote: "Developer verified distribution", distributionVerifiedAt: new Date() };
  assert.equal(canDownload(ready, app), true);
  assert.equal(canDownload(ready), false);
  assert.equal(canDownload({ ...ready, scanStatus: "ERROR" }, app), false);
  assert.equal(canDownload({ ...ready, objectKey: "quarantine/test/file.apk" }, app), false);
  assert.equal(canDownload({ ...ready, isActive: false }, app), false);
  assert.equal(canDownload({ ...ready, scannedAt: null }, app), false);
  assert.equal(canDownload({ ...ready, distributionVerifiedAt: null }, app), false);
});

test("external download links require public HTTPS and explicit verification", () => {
  const trusted = "https://play.google.com/store/apps/details?id=org.videolan.vlc";
  const external = {
    kind: "EXTERNAL", isActive: true, authorizationEvidence: "Official Play listing",
    distributionVerifiedAt: new Date(), scanStatus: "NOT_APPLICABLE", externalUrl: trusted,
  };
  assert.equal(canDownload(external), true);
  assert.equal(canDownload({ ...external, authorizationEvidence: "" }), false);
  assert.equal(canDownload({ ...external, scanStatus: "CLEAN" }), false);
  for (const url of [
    "//droidfield.invalid", "http://play.google.com", "javascript:alert(0)",
    "https://127.0.0.1/private", "https://host.internal", "https://user@play.google.com",
  ]) assert.equal(toOfficialUrl(url), null);
});

test("ClamAV protocol treats clean, detection and scan errors as separate outcomes", async () => {
  const priorHost = process.env.CLAMAV_HOST;
  const priorPort = process.env.CLAMAV_PORT;
  const responses = ["stream: OK\0", "stream: TestMarker FOUND\0", "stream: scanner timeout ERROR\0"];
  const fixture = fixtureZip("AndroidManifest.xml");
  const server = createServer((connection) => {
    let received = Buffer.alloc(0);
    connection.on("data", (chunk) => {
      received = Buffer.concat([received, chunk]);
      if (received.length < 18 + fixture.length) return;
      assert.equal(received.subarray(0, 10).toString(), "zINSTREAM\0");
      assert.equal(received.readUInt32BE(10), fixture.length);
      assert.equal(received.subarray(14, 14 + fixture.length).equals(fixture), true);
      assert.equal(received.readUInt32BE(14 + fixture.length), 0);
      connection.end(responses.shift() ?? "");
    });
  });
  await listen(server);
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  process.env.CLAMAV_HOST = "127.0.0.1";
  process.env.CLAMAV_PORT = String(address.port);
  try {
    assert.equal(await scanApk(fixture), "CLEAN");
    assert.equal(await scanApk(fixture), "INFECTED");
    assert.equal(await scanApk(fixture), "ERROR");
  } finally {
    if (priorHost === undefined) delete process.env.CLAMAV_HOST;
    else process.env.CLAMAV_HOST = priorHost;
    if (priorPort === undefined) delete process.env.CLAMAV_PORT;
    else process.env.CLAMAV_PORT = priorPort;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

function listen(server: Server) {
  return new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
}

test("request inputs enforce same-origin and reject oversized JSON", async () => {
  const url = "http://localhost:3000/api/forms/contact";
  const headers = { Origin: "http://localhost:3000", "Content-Type": "application/json" };
  const request = new Request(url, { method: "POST", headers, body: '{"email":"owner@domain.example"}' });
  assert.equal(requestIsSameOrigin(request), true);
  await assert.rejects(boundedJson(request, 8), (error) => error instanceof InputError && error.status === 413);
  assert.equal(requestIsSameOrigin(new Request(url, { headers: { Origin: "https://elsewhere.invalid" } })), false);
});

test("SEO excludes noindex and noncanonical URLs and safely serializes markup", () => {
  assert.equal(isCanonicalIndexable("/apps/sample"), true);
  assert.equal(isCanonicalIndexable("/apps/sample", { robots: "NoIndex, follow" }), false);
  assert.equal(isCanonicalIndexable("/apps/sample", { canonicalUrl: "/apps/canonical" }), false);
  const { robots } = pageMetadata({ title: "Results" }, "/search", { noindex: true });
  assert.equal(typeof robots === "object" && robots?.index, false);
  assert.equal(jsonLd({ contents: "</script><script>" }).includes("<"), false);
});

test("SEO analysis surfaces metadata problems and honors switchable checks", () => {
  const output = analyzeSeo({ slug: "Android App", title: "Example", duplicateTitle: true, checks: { external: false } });
  assert.ok(output.score >= 0 && output.score < 100);
  assert.equal(output.checks.some((check) => check.id === "external"), false);
  assert.equal(output.checks.find((check) => check.id === "duplicate")?.passed, false);
  assert.equal(output.checks.find((check) => check.id === "slug")?.passed, false);
});

test("configured redirects accept a local path and reject unsafe destinations", () => {
  assert.equal(redirectDestination("/games?sort=updated"), "/games?sort=updated");
  for (const target of ["//other.example", "/\\other.example", "https://other.example", "/admin", "/api/search", "/apps%0d"]) {
    assert.equal(redirectDestination(target), null);
  }
});
