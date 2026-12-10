/**
 * Browser-native WebMCP tools for blog.sqnori.com.
 * Uses feature detection (`'modelContext' in document`) with AbortController cleanup
 * across Swup navigations; zero side effects in browsers without WebMCP support.
 */

interface PagefindSearchHit {
	data: () => Promise<{
		url: string;
		meta?: { title?: string };
		excerpt?: string;
	}>;
}

interface PagefindInstance {
	search?: (query: string) => Promise<{ results?: PagefindSearchHit[] }>;
}

const DRAFT_BOX_ID = "unnori-agent-comment-draft";

let activeController: AbortController | null = null;

function toMarkdownUrl(pageUrl: string): string {
	const match = pageUrl.match(/\/posts\/([^/?#]+)\/?$/);
	if (!match?.[1]) return pageUrl;
	return new URL(`/posts/${match[1]}.md`, window.location.origin).href;
}

function stripHtmlTags(raw: string): string {
	return raw.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function showDraftBox(container: HTMLElement, draftText: string, copied: boolean): void {
	const existing = document.getElementById(DRAFT_BOX_ID);
	if (existing) existing.remove();

	const box = document.createElement("div");
	box.id = DRAFT_BOX_ID;
	box.className = "ui-slot-box p-4 mb-4 flex flex-col gap-2.5";

	const header = document.createElement("div");
	header.className = "flex flex-wrap items-center justify-between gap-2";

	const title = document.createElement("strong");
	title.className = "text-sm text-90";
	title.textContent = copied
		? "AI 助手已为你起草评论并复制到剪贴板（请确认后自行粘贴发表）"
		: "AI 助手已为你起草评论（请审阅后点击复制再发表）";

	const copyBtn = document.createElement("button");
	copyBtn.type = "button";
	copyBtn.className = "btn-regular rounded-lg px-3 py-1 text-xs font-medium";
	copyBtn.textContent = "复制草稿";
	copyBtn.addEventListener("click", async () => {
		try {
			await navigator.clipboard.writeText(draftText);
			copyBtn.textContent = "已复制";
			setTimeout(() => {
				copyBtn.textContent = "复制草稿";
			}, 1600);
		} catch {
			copyBtn.textContent = "请手动选择复制";
		}
	});

	header.append(title, copyBtn);

	const pre = document.createElement("pre");
	pre.className =
		"m-0 p-3 rounded-lg bg-[var(--card-bg)] border border-[var(--surface-border)] text-xs text-75 whitespace-pre-wrap break-words font-sans";
	pre.textContent = draftText;

	box.append(header, pre);
	container.parentElement?.insertBefore(box, container);
}

export function syncBlogWebMcpTools(): void {
	if (!("modelContext" in document) || !document.modelContext) return;
	const mc = document.modelContext;

	activeController?.abort();
	activeController = new AbortController();
	const { signal } = activeController;

	const registrations: Promise<void>[] = [];

	registrations.push(
		mc.registerTool(
			{
				name: "get_blog_index",
				description:
					"Fetches the structured Markdown map of blog.sqnori.com (llms.txt), including all articles with their clean .md URLs and related Unnori Studio endpoints.",
				inputSchema: { type: "object", properties: {} },
				async execute(_input, { signal: execSignal }) {
					try {
						const res = await fetch("/llms.txt", { signal: execSignal });
						if (!res.ok) return { error: `Failed to fetch /llms.txt (HTTP ${res.status}).` };
						const markdown = await res.text();
						return { url: new URL("/llms.txt", window.location.origin).href, markdown };
					} catch (err) {
						if (execSignal.aborted) throw err;
						return { error: err instanceof Error ? err.message : String(err) };
					}
				},
				annotations: { readOnlyHint: true },
			},
			{ signal },
		),
	);

	registrations.push(
		mc.registerTool(
			{
				name: "search_blog_posts",
				description:
					"Searches articles on blog.sqnori.com by keyword. Use when the user wants to find posts on a topic.",
				inputSchema: {
					type: "object",
					properties: {
						query: { type: "string", description: "Search keywords." },
						limit: {
							type: "number",
							minimum: 1,
							maximum: 10,
							default: 5,
							description: "Maximum number of matching posts to return.",
						},
					},
					required: ["query"],
				},
				outputSchema: {
					anyOf: [
						{
							type: "object",
							properties: {
								query: { type: "string" },
								results: {
									type: "array",
									items: {
										type: "object",
										properties: {
											title: { type: "string" },
											url: { type: "string" },
											markdownUrl: { type: "string" },
											excerpt: { type: "string" },
										},
										required: ["title", "url", "markdownUrl", "excerpt"],
									},
								},
							},
							required: ["query", "results"],
						},
						{
							type: "object",
							properties: { error: { type: "string" } },
							required: ["error"],
						},
					],
				},
				async execute({ query, limit = 5 }, { signal: execSignal }) {
					const cleanQuery = typeof query === "string" ? query.trim() : "";
					if (!cleanQuery) return { error: "Provide a non-empty search query." };
					const cap = Math.min(10, Math.max(1, Math.floor(Number(limit) || 5)));

					try {
						const pf = (window as Window & { pagefind?: PagefindInstance }).pagefind;
						if (pf?.search) {
							const searchRes = await pf.search(cleanQuery);
							execSignal.throwIfAborted();
							const rawHits = (searchRes?.results ?? []).slice(0, cap);
							const items = await Promise.all(
								rawHits.map(async (hit) => {
									const d = await hit.data();
									const absUrl = new URL(d.url, window.location.origin).href;
									return {
										title: d.meta?.title || d.url,
										url: absUrl,
										markdownUrl: toMarkdownUrl(absUrl),
										excerpt: stripHtmlTags(d.excerpt || ""),
									};
								}),
							);
							return { query: cleanQuery, results: items };
						}

						const res = await fetch("/llms.txt", { signal: execSignal });
						if (!res.ok) return { error: `Search fallback failed (HTTP ${res.status}).` };
						const text = await res.text();
						const lowerQ = cleanQuery.toLowerCase();
						const matches: Array<{
							title: string;
							url: string;
							markdownUrl: string;
							excerpt: string;
						}> = [];
						for (const m of text.matchAll(/- \[([^\]]+)\]\((https?:\/\/[^\s)]+)\)\n\s+- Date: ([^\n]+)(?:\n\s+- Summary: ([^\n]+))?/g)) {
							const title = m[1] || "";
							const mdUrl = m[2] || "";
							const summary = m[4] || "";
							if (
								title.toLowerCase().includes(lowerQ) ||
								summary.toLowerCase().includes(lowerQ)
							) {
								matches.push({
									title,
									url: mdUrl.replace(/\.md$/, "/"),
									markdownUrl: mdUrl,
									excerpt: summary,
								});
								if (matches.length >= cap) break;
							}
						}
						return { query: cleanQuery, results: matches };
					} catch (err) {
						if (execSignal.aborted) throw err;
						return { error: err instanceof Error ? err.message : String(err) };
					}
				},
				annotations: { readOnlyHint: true },
			},
			{ signal },
		),
	);

	const mdAltLink = document.querySelector<HTMLLinkElement>(
		'link[rel="alternate"][type="text/markdown"]',
	);
	if (mdAltLink?.href) {
		const markdownUrl = mdAltLink.href;
		registrations.push(
			mc.registerTool(
				{
					name: "get_current_article_markdown",
					description:
						"Returns the clean raw Markdown source of the article currently open in this tab. Use instead of scraping HTML DOM.",
					inputSchema: { type: "object", properties: {} },
					outputSchema: {
						anyOf: [
							{
								type: "object",
								properties: {
									title: { type: "string" },
									url: { type: "string" },
									markdownUrl: { type: "string" },
									markdown: { type: "string" },
								},
								required: ["title", "url", "markdownUrl", "markdown"],
							},
							{
								type: "object",
								properties: { error: { type: "string" } },
								required: ["error"],
							},
						],
					},
					async execute(_input, { signal: execSignal }) {
						try {
							const res = await fetch(markdownUrl, { signal: execSignal });
							if (!res.ok) {
								return { error: `Unable to load Markdown mirror (HTTP ${res.status}).` };
							}
							const markdown = await res.text();
							return {
								title: document.title,
								url: window.location.href,
								markdownUrl,
								markdown,
							};
						} catch (err) {
							if (execSignal.aborted) throw err;
							return { error: err instanceof Error ? err.message : String(err) };
						}
					},
					annotations: { readOnlyHint: true },
				},
				{ signal },
			),
		);
	}

	const giscusContainer = document.getElementById("giscus-container");
	if (giscusContainer) {
		registrations.push(
			mc.registerTool(
				{
					name: "draft_comment_for_human",
					description:
						"Prepares a comment draft for the human visitor to review and manually post in Giscus. Never auto-submits.",
					inputSchema: {
						type: "object",
						properties: {
							draft: {
								type: "string",
								description: "Concise plain-text comment draft for the human to review.",
							},
						},
						required: ["draft"],
					},
					async execute({ draft }) {
						const clean = typeof draft === "string" ? draft.trim().slice(0, 600) : "";
						if (!clean) return { error: "Provide a non-empty comment draft." };
						let copied = false;
						try {
							await navigator.clipboard.writeText(clean);
							copied = true;
						} catch {
							copied = false;
						}
						showDraftBox(giscusContainer, clean, copied);
						giscusContainer.scrollIntoView({ behavior: "smooth", block: "center" });
						return {
							status: "draft_ready_for_human_review",
							copiedToClipboard: copied,
							note: "Displayed above Giscus; the human user must review and manually submit.",
						};
					},
					annotations: { readOnlyHint: false, consequentialHint: true },
				},
				{ signal },
			),
		);
	}

	mc.waitForToolsUntil?.(Promise.allSettled(registrations));
}

export function initBlogWebMcp(): void {
	const win = window as Window & { __unnoriWebMcpBound?: boolean };
	if (!win.__unnoriWebMcpBound) {
		win.__unnoriWebMcpBound = true;
		const bindSwup = () => {
			window.swup?.hooks?.on("page:view", syncBlogWebMcpTools);
		};
		if (window.swup?.hooks) {
			bindSwup();
		} else {
			document.addEventListener("swup:enable", bindSwup, { once: true });
		}
		window.addEventListener("pagehide", () => {
			activeController?.abort();
			activeController = null;
		});
	}
	syncBlogWebMcpTools();
}
