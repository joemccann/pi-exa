/**
 * pi-exa — Exa AI semantic search extension for pi
 *
 * Registers tools:
 *   - exa_search: Semantic web search via Exa API
 *   - exa_find_similar: Find pages semantically similar to a URL
 *   - exa_get_contents: Extract clean content from URLs via Exa
 *
 * Requires EXA_API_KEY environment variable.
 */

import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";
import { Type } from "@sinclair/typebox";
import { StringEnum } from "@mariozechner/pi-ai";

// ---------------------------------------------------------------------------
// Exa API client
// ---------------------------------------------------------------------------

const EXA_API_BASE = "https://api.exa.ai";

interface ExaResult {
	title: string;
	url: string;
	id: string;
	publishedDate?: string;
	author?: string;
	score?: number;
	text?: string;
	highlights?: string[];
	summary?: string;
}

interface ExaSearchResponse {
	requestId: string;
	results: ExaResult[];
	autopromptString?: string;
}

interface ExaContentsResponse {
	requestId: string;
	results: ExaResult[];
}

function getApiKey(): string {
	const key = process.env.EXA_API_KEY;
	if (!key) {
		throw new Error(
			"EXA_API_KEY environment variable is not set. " +
				"Get your API key at https://dashboard.exa.ai/api-keys"
		);
	}
	return key;
}

async function exaFetch<T = ExaSearchResponse>(
	endpoint: string,
	body: Record<string, unknown>,
	signal?: AbortSignal
): Promise<T> {
	const apiKey = getApiKey();

	const res = await fetch(`${EXA_API_BASE}${endpoint}`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"x-api-key": apiKey,
		},
		body: JSON.stringify(body),
		signal,
	});

	if (!res.ok) {
		const text = await res.text();
		throw new Error(`Exa API error (${res.status}): ${text}`);
	}

	return (await res.json()) as T;
}

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

function formatResults(results: ExaResult[], autoprompt?: string): string {
	if (!results || results.length === 0) {
		return "No results found.";
	}

	const lines: string[] = [];

	if (autoprompt) {
		lines.push(`Autoprompt: ${autoprompt}`);
		lines.push("");
	}

	for (let i = 0; i < results.length; i++) {
		const r = results[i];
		lines.push(`[${i + 1}] ${r.title || "(no title)"}`);
		lines.push(`    URL: ${r.url}`);
		if (r.publishedDate) lines.push(`    Published: ${r.publishedDate}`);
		if (r.author) lines.push(`    Author: ${r.author}`);
		if (r.score !== undefined) lines.push(`    Score: ${r.score.toFixed(4)}`);
		if (r.summary) lines.push(`    Summary: ${r.summary}`);

		if (r.highlights && r.highlights.length > 0) {
			lines.push("    Highlights:");
			for (const h of r.highlights) {
				lines.push(`      · ${h}`);
			}
		}

		if (r.text) {
			const maxLen = 3000;
			const truncated =
				r.text.length > maxLen ? r.text.slice(0, maxLen) + "…" : r.text;
			lines.push(`    Text: ${truncated}`);
		}

		lines.push("");
	}

	return lines.join("\n");
}

// ---------------------------------------------------------------------------
// Shared parameter builders
// ---------------------------------------------------------------------------

function buildContents(params: {
	includeText?: boolean;
	includeSummary?: boolean;
	includeHighlights?: boolean;
	maxTextCharacters?: number;
}): Record<string, unknown> | undefined {
	const contents: Record<string, unknown> = {};
	if (params.includeHighlights !== false) contents.highlights = true;
	if (params.includeSummary) contents.summary = true;
	if (params.includeText) {
		contents.text = { maxCharacters: params.maxTextCharacters ?? 3000 };
	}
	return Object.keys(contents).length > 0 ? contents : undefined;
}

// ---------------------------------------------------------------------------
// Extension entry point
// ---------------------------------------------------------------------------

export default function (pi: ExtensionAPI) {
	// Check for API key at load time (warn, don't block)
	pi.on("session_start", async (_event, ctx) => {
		if (!process.env.EXA_API_KEY) {
			ctx.ui.notify(
				"pi-exa: EXA_API_KEY not set — Exa tools will fail until configured. " +
					"Get a key at https://dashboard.exa.ai/api-keys",
				"warn"
			);
		}
	});

	// =======================================================================
	// Tool: exa_search
	// =======================================================================
	pi.registerTool({
		name: "exa_search",
		label: "Exa Search",
		description:
			"Search the web using Exa's semantic search API. Finds pages by meaning, " +
			"not just keywords. Returns results with optional full text, highlights, " +
			"and AI-generated summaries. Supports domain filtering, date ranges, " +
			"content categories, and multiple search modes including deep reasoning.",
		promptSnippet:
			"Semantic web search via Exa AI — find pages by meaning, get text/summaries/highlights",
		promptGuidelines: [
			"Use exa_search for semantic web searches when the user needs meaning-based results beyond keyword matching.",
			"Use the category parameter to narrow results (e.g. 'research paper', 'news', 'company').",
			"Set includeText to true when you need page content for analysis. Use highlights for quick excerpts.",
			"Use includeDomains to restrict to specific sites (e.g. ['arxiv.org', 'github.com']).",
			"For complex research questions, use type 'deep' for multi-step reasoning search.",
		],
		parameters: Type.Object({
			query: Type.String({ description: "Natural language search query" }),
			numResults: Type.Optional(
				Type.Number({
					description: "Number of results to return (default: 10, max: 100)",
				})
			),
			type: Type.Optional(
				StringEnum(["auto", "fast", "neural", "deep"] as const, {
					description:
						"Search type: auto (default), fast (sub-350ms), neural (embedding-based), deep (multi-step reasoning)",
				})
			),
			category: Type.Optional(
				StringEnum(
					[
						"company",
						"research paper",
						"news",
						"tweet",
						"personal site",
						"financial report",
					] as const,
					{ description: "Filter results by content category" }
				)
			),
			includeDomains: Type.Optional(
				Type.Array(Type.String(), {
					description:
						"Only include results from these domains (e.g. ['github.com', 'arxiv.org'])",
				})
			),
			excludeDomains: Type.Optional(
				Type.Array(Type.String(), {
					description: "Exclude results from these domains",
				})
			),
			startPublishedDate: Type.Optional(
				Type.String({
					description: "ISO 8601 date — only return results published after this date",
				})
			),
			endPublishedDate: Type.Optional(
				Type.String({
					description: "ISO 8601 date — only return results published before this date",
				})
			),
			includeText: Type.Optional(
				Type.Boolean({
					description: "Return full page text content (default: false)",
				})
			),
			includeSummary: Type.Optional(
				Type.Boolean({
					description: "Return AI-generated summary of each result (default: false)",
				})
			),
			includeHighlights: Type.Optional(
				Type.Boolean({
					description:
						"Return query-relevant excerpts from each result (default: true)",
				})
			),
			maxTextCharacters: Type.Optional(
				Type.Number({
					description:
						"Maximum characters for text content per result (default: 3000)",
				})
			),
		}),

		async execute(_toolCallId, params, signal, onUpdate, _ctx) {
			onUpdate?.({
				content: [{ type: "text", text: `Searching Exa: "${params.query}"…` }],
			});

			const body: Record<string, unknown> = {
				query: params.query,
				numResults: params.numResults ?? 10,
			};

			if (params.type) body.type = params.type;
			if (params.category) body.category = params.category;
			if (params.includeDomains) body.includeDomains = params.includeDomains;
			if (params.excludeDomains) body.excludeDomains = params.excludeDomains;
			if (params.startPublishedDate)
				body.startPublishedDate = params.startPublishedDate;
			if (params.endPublishedDate)
				body.endPublishedDate = params.endPublishedDate;

			const contents = buildContents(params);
			if (contents) body.contents = contents;

			const response = await exaFetch<ExaSearchResponse>(
				"/search",
				body,
				signal
			);
			const formatted = formatResults(
				response.results,
				response.autopromptString
			);

			return {
				content: [{ type: "text", text: formatted }],
				details: {
					resultCount: response.results.length,
					requestId: response.requestId,
				},
			};
		},
	});

	// =======================================================================
	// Tool: exa_find_similar
	// =======================================================================
	pi.registerTool({
		name: "exa_find_similar",
		label: "Exa Find Similar",
		description:
			"Find web pages semantically similar to a given URL. Useful for competitor " +
			"analysis, finding related content, discovering alternatives, or " +
			"'more like this' exploration.",
		promptSnippet:
			"Find pages similar to a URL via Exa AI — competitor analysis, related content discovery",
		promptGuidelines: [
			"Use exa_find_similar when the user provides a URL and wants related or competing pages.",
			"Combine with includeDomains to find similar content on specific sites.",
		],
		parameters: Type.Object({
			url: Type.String({
				description: "URL to find semantically similar pages for",
			}),
			numResults: Type.Optional(
				Type.Number({
					description: "Number of results to return (default: 10, max: 100)",
				})
			),
			includeDomains: Type.Optional(
				Type.Array(Type.String(), {
					description: "Only include results from these domains",
				})
			),
			excludeDomains: Type.Optional(
				Type.Array(Type.String(), {
					description: "Exclude results from these domains",
				})
			),
			startPublishedDate: Type.Optional(
				Type.String({
					description: "ISO 8601 date — only results published after this",
				})
			),
			endPublishedDate: Type.Optional(
				Type.String({
					description: "ISO 8601 date — only results published before this",
				})
			),
			includeText: Type.Optional(
				Type.Boolean({ description: "Return full page text (default: false)" })
			),
			includeSummary: Type.Optional(
				Type.Boolean({
					description: "Return AI summary of each result (default: false)",
				})
			),
			includeHighlights: Type.Optional(
				Type.Boolean({
					description: "Return relevant excerpts (default: true)",
				})
			),
			excludeText: Type.Optional(
				Type.String({
					description: "Exclude results containing this text",
				})
			),
		}),

		async execute(_toolCallId, params, signal, onUpdate, _ctx) {
			onUpdate?.({
				content: [
					{ type: "text", text: `Finding pages similar to: ${params.url}…` },
				],
			});

			const body: Record<string, unknown> = {
				url: params.url,
				numResults: params.numResults ?? 10,
			};

			if (params.includeDomains) body.includeDomains = params.includeDomains;
			if (params.excludeDomains) body.excludeDomains = params.excludeDomains;
			if (params.startPublishedDate)
				body.startPublishedDate = params.startPublishedDate;
			if (params.endPublishedDate)
				body.endPublishedDate = params.endPublishedDate;
			if (params.excludeText) body.excludeText = params.excludeText;

			const contents = buildContents(params);
			if (contents) body.contents = contents;

			const response = await exaFetch<ExaSearchResponse>(
				"/findSimilar",
				body,
				signal
			);
			const formatted = formatResults(response.results);

			return {
				content: [{ type: "text", text: formatted }],
				details: {
					resultCount: response.results.length,
					requestId: response.requestId,
				},
			};
		},
	});

	// =======================================================================
	// Tool: exa_get_contents
	// =======================================================================
	pi.registerTool({
		name: "exa_get_contents",
		label: "Exa Get Contents",
		description:
			"Extract clean, parsed content from one or more URLs using Exa's content " +
			"extraction. Returns text, highlights, and/or summaries. More reliable " +
			"than raw scraping for many sites.",
		promptSnippet:
			"Extract clean page content from URLs via Exa — text, highlights, summaries",
		promptGuidelines: [
			"Use exa_get_contents when you need clean text from URLs that may be hard to scrape.",
			"Pass multiple URLs at once for efficiency — they are fetched in a single API call.",
		],
		parameters: Type.Object({
			urls: Type.Array(Type.String(), {
				description: "One or more URLs to extract content from",
				minItems: 1,
			}),
			includeText: Type.Optional(
				Type.Boolean({
					description: "Return full page text (default: true)",
				})
			),
			includeSummary: Type.Optional(
				Type.Boolean({
					description: "Return AI summary (default: false)",
				})
			),
			includeHighlights: Type.Optional(
				Type.Boolean({
					description: "Return key excerpts (default: false)",
				})
			),
			maxTextCharacters: Type.Optional(
				Type.Number({
					description: "Max characters per page (default: 5000)",
				})
			),
		}),

		async execute(_toolCallId, params, signal, onUpdate, _ctx) {
			onUpdate?.({
				content: [
					{
						type: "text",
						text: `Extracting content from ${params.urls.length} URL(s)…`,
					},
				],
			});

			const contents: Record<string, unknown> = {};
			const wantText = params.includeText !== false; // default true for this tool
			if (wantText) {
				contents.text = {
					maxCharacters: params.maxTextCharacters ?? 5000,
				};
			}
			if (params.includeSummary) contents.summary = true;
			if (params.includeHighlights) contents.highlights = true;

			const body: Record<string, unknown> = {
				ids: params.urls,
				contents,
			};

			const response = await exaFetch<ExaContentsResponse>(
				"/contents",
				body,
				signal
			);
			const formatted = formatResults(response.results);

			return {
				content: [{ type: "text", text: formatted }],
				details: {
					resultCount: response.results.length,
					requestId: response.requestId,
				},
			};
		},
	});
}
