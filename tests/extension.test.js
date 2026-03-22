import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");

describe("extension structure", () => {
	const extPath = join(ROOT, "extensions", "index.ts");

	it("extensions/index.ts exists", () => {
		assert.ok(existsSync(extPath), "extensions/index.ts must exist");
	});

	const content = existsSync(extPath) ? readFileSync(extPath, "utf-8") : "";

	it("exports a default function", () => {
		assert.ok(
			content.includes("export default function"),
			"must export default function"
		);
	});

	it("imports ExtensionAPI from pi-coding-agent", () => {
		assert.ok(
			content.includes('@mariozechner/pi-coding-agent'),
			"must import from @mariozechner/pi-coding-agent"
		);
	});

	it("imports Type from typebox", () => {
		assert.ok(
			content.includes('@sinclair/typebox'),
			"must import from @sinclair/typebox"
		);
	});

	it("imports StringEnum from pi-ai", () => {
		assert.ok(
			content.includes("StringEnum"),
			"must use StringEnum for Google API compatibility"
		);
	});

	it("registers exa_search tool", () => {
		assert.ok(
			content.includes('name: "exa_search"'),
			"must register exa_search tool"
		);
	});

	it("registers exa_find_similar tool", () => {
		assert.ok(
			content.includes('name: "exa_find_similar"'),
			"must register exa_find_similar tool"
		);
	});

	it("registers exa_get_contents tool", () => {
		assert.ok(
			content.includes('name: "exa_get_contents"'),
			"must register exa_get_contents tool"
		);
	});

	it("has promptSnippet for each tool", () => {
		const snippetCount = (content.match(/promptSnippet/g) || []).length;
		assert.ok(snippetCount >= 3, `expected >= 3 promptSnippets, got ${snippetCount}`);
	});

	it("has promptGuidelines for each tool", () => {
		const guideCount = (content.match(/promptGuidelines/g) || []).length;
		assert.ok(guideCount >= 3, `expected >= 3 promptGuidelines, got ${guideCount}`);
	});

	it("uses EXA_API_KEY env var", () => {
		assert.ok(
			content.includes("EXA_API_KEY"),
			"must reference EXA_API_KEY environment variable"
		);
	});

	it("uses correct Exa API base URL", () => {
		assert.ok(
			content.includes("https://api.exa.ai"),
			"must use https://api.exa.ai"
		);
	});

	it("passes abort signal to fetch", () => {
		assert.ok(
			content.includes("signal"),
			"must pass abort signal for cancellation support"
		);
	});

	it("sends x-api-key header", () => {
		assert.ok(
			content.includes("x-api-key"),
			"must send x-api-key header to Exa API"
		);
	});

	it("handles API errors", () => {
		assert.ok(
			content.includes("!res.ok") || content.includes("res.ok"),
			"must check response status"
		);
		assert.ok(
			content.includes("throw new Error"),
			"must throw on API errors"
		);
	});

	it("warns on missing API key at session start", () => {
		assert.ok(
			content.includes("session_start"),
			"must check for API key on session_start"
		);
	});

	it("streams progress via onUpdate", () => {
		assert.ok(
			content.includes("onUpdate"),
			"must use onUpdate for streaming progress"
		);
	});
});
