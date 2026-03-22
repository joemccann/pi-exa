import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

describe("package.json", () => {
	const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf-8"));

	it("has required fields", () => {
		assert.ok(pkg.name, "name is required");
		assert.ok(pkg.version, "version is required");
		assert.ok(pkg.description, "description is required");
		assert.ok(pkg.license, "license is required");
		assert.ok(pkg.author, "author is required");
	});

	it("has pi-package keyword", () => {
		assert.ok(
			Array.isArray(pkg.keywords) && pkg.keywords.includes("pi-package"),
			"keywords must include 'pi-package'"
		);
	});

	it("has pi manifest", () => {
		assert.ok(pkg.pi, "pi manifest is required");
		assert.ok(
			Array.isArray(pkg.pi.extensions) && pkg.pi.extensions.length > 0,
			"pi.extensions must list at least one extension"
		);
		assert.ok(
			Array.isArray(pkg.pi.skills) && pkg.pi.skills.length > 0,
			"pi.skills must list at least one skill path"
		);
	});

	it("has type: module", () => {
		assert.strictEqual(pkg.type, "module");
	});

	it("lists pi core packages as peerDependencies", () => {
		const peers = pkg.peerDependencies || {};
		assert.ok(peers["@mariozechner/pi-coding-agent"], "must peer-depend on pi-coding-agent");
		assert.ok(peers["@sinclair/typebox"], "must peer-depend on typebox");
		assert.ok(peers["@mariozechner/pi-ai"], "must peer-depend on pi-ai");
	});

	it("does not bundle pi core packages in dependencies", () => {
		const deps = pkg.dependencies || {};
		assert.ok(!deps["@mariozechner/pi-coding-agent"], "must not depend on pi-coding-agent");
		assert.ok(!deps["@sinclair/typebox"], "must not depend on typebox");
		assert.ok(!deps["@mariozechner/pi-ai"], "must not depend on pi-ai");
	});

	it("has files array for npm publishing", () => {
		assert.ok(Array.isArray(pkg.files), "files array is required for clean publishes");
		assert.ok(pkg.files.includes("extensions/"), "files must include extensions/");
		assert.ok(pkg.files.includes("skills/"), "files must include skills/");
		assert.ok(pkg.files.includes("README.md"), "files must include README.md");
	});
});
