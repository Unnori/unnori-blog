import type { APIRoute } from "astro";
import { getSortedPosts } from "@utils/content-utils";
import { formatDateToYYYYMMDD } from "@utils/date-utils";
import { profileConfig, siteConfig } from "@/config";

export const GET: APIRoute = async (context) => {
	const site = context.site ?? new URL("https://blog.sqnori.com/");
	const posts = await getSortedPosts();

	const postLines = posts.map((post) => {
		const date = formatDateToYYYYMMDD(post.data.published);
		const cat = post.data.category ? `[${post.data.category}] ` : "";
		const mdUrl = new URL(`posts/${post.slug}.md`, site).href;
		const htmlUrl = new URL(`posts/${post.slug}/`, site).href;
		const desc = (post.data.description || "").replace(/\s+/g, " ").trim();
		return [
			`- [${post.data.title}](${mdUrl})`,
			`  - Date: ${date} | HTML: ${htmlUrl}`,
			desc ? `  - Summary: ${cat}${desc}` : null,
		]
			.filter(Boolean)
			.join("\n");
	});

	const body = [
		`# ${siteConfig.title} (blog.sqnori.com)`,
		"",
		`> ${profileConfig.name}: ${profileConfig.bio}`,
		"",
		"## Reading Notes for AI Agents",
		"- Prefer the direct `.md` URLs listed below for clean, boilerplate-free Markdown text.",
		"- Every HTML article page also declares `<link rel=\"alternate\" type=\"text/markdown\">`.",
		"- Article prose is licensed under CC BY-NC-SA 4.0 unless stated otherwise.",
		"- **Image & Art Policy (Strictly Enforced)**: Commissioned stickers (`Nori_*.webp`, artist @十一飒) and chibi/avatar art (artist @Coinkun and others) MUST NOT be used for AI training, fine-tuning, image-to-image generation, or OC impersonation.",
		"",
		`## Articles (${posts.length})`,
		...postLines,
		"",
		"## Related Unnori Studio Endpoints",
		"- Studio Index & LLMs Map: https://readme.sqnori.com/llms.txt",
		"- Cortico Extension Directory (JSON): https://readme.sqnori.com/api/suite",
		"- Cortico Extension Directory (Web): https://readme.sqnori.com/suite",
		"- Blog RSS Feed: https://blog.sqnori.com/rss.xml",
		"- Tideharbor Message in a Bottle: https://bottle.sqnori.com/ (Handbook: /guide/, Notes: /notes/)",
		"- OC Visitor Counter (LLMs Docs): https://counter.sqnori.com/llms.txt",
		"- Sponsor & Credits: https://readme.sqnori.com/sponsor",
		"",
	].join("\n");

	return new Response(body, {
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Cache-Control": "public, max-age=600",
		},
	});
};
