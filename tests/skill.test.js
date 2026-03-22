import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SKILLS_DIR = join(ROOT, "skills");

describe("skill structure", () => {
	it("skills directory exists", () => {
		assert.ok(existsSync(SKILLS_DIR), "skills/ directory must exist");
	});

	it("has at least one skill directory", () => {
		const entries = readdirSync(SKILLS_DIR, { withFileTypes: true });
		const dirs = entries.filter((e) => e.isDirectory());
		assert.ok(dirs.length > 0, "must have at least one skill subdirectory");
	});
});

describe("exa-search skill", () => {
	const skillDir = join(SKILLS_DIR, "exa-search");
	const skillFile = join(skillDir, "SKILL.md");

	it("skill directory exists", () => {
		assert.ok(existsSync(skillDir), "exa-search/ directory must exist");
	});

	it("SKILL.md exists", () => {
		assert.ok(existsSync(skillFile), "SKILL.md must exist");
	});

	const content = existsSync(skillFile)
		? readFileSync(skillFile, "utf-8")
		: "";

	it("has valid frontmatter with name", () => {
		const match = content.match(/^---\n([\s\S]*?)\n---/);
		assert.ok(match, "SKILL.md must have YAML frontmatter");
		assert.ok(
			match[1].includes("name: exa-search"),
			"frontmatter name must be 'exa-search'"
		);
	});

	it("has valid frontmatter with description", () => {
		const match = content.match(/^---\n([\s\S]*?)\n---/);
		assert.ok(match, "SKILL.md must have YAML frontmatter");
		assert.ok(
			match[1].includes("description:"),
			"frontmatter must include description"
		);
		// Extract description value
		const descMatch = match[1].match(/description:\s*(.+)/);
		assert.ok(descMatch, "description must have a value");
		assert.ok(
			descMatch[1].length >= 10,
			"description must be meaningful (>= 10 chars)"
		);
		assert.ok(
			descMatch[1].length <= 1024,
			"description must be <= 1024 chars per Agent Skills spec"
		);
	});

	it("name matches directory name", () => {
		const match = content.match(/name:\s*(\S+)/);
		assert.ok(match, "must have name in frontmatter");
		assert.strictEqual(
			match[1],
			"exa-search",
			"frontmatter name must match directory name"
		);
	});

	it("name follows naming rules (lowercase, hyphens, no leading/trailing hyphens)", () => {
		const match = content.match(/name:\s*(\S+)/);
		const name = match[1];
		assert.ok(/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(name), "name must be lowercase with hyphens");
		assert.ok(!name.includes("--"), "name must not have consecutive hyphens");
	});

	it("mentions EXA_API_KEY requirement", () => {
		assert.ok(
			content.includes("EXA_API_KEY"),
			"SKILL.md must mention the EXA_API_KEY requirement"
		);
	});

	it("documents all three tools", () => {
		assert.ok(content.includes("exa_search"), "must document exa_search");
		assert.ok(content.includes("exa_find_similar"), "must document exa_find_similar");
		assert.ok(content.includes("exa_get_contents"), "must document exa_get_contents");
	});
});
