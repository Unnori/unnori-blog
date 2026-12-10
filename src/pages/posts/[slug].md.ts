import type { APIRoute, GetStaticPaths } from "astro";
import type { CollectionEntry } from "astro:content";
import { getSortedPosts } from "@utils/content-utils";
import { formatDateToYYYYMMDD } from "@utils/date-utils";
import { licenseConfig, profileConfig } from "@/config";

export const getStaticPaths: GetStaticPaths = async () => {
	const posts = await getSortedPosts();
	return posts.map((entry) => ({
		params: { slug: entry.slug },
		props: { entry },
	}));
};

export const GET: APIRoute = ({ props, site }) => {
	const entry = props.entry as CollectionEntry<"posts">;
	const base = site ?? new URL("https://blog.sqnori.com/");
	const canonicalUrl = new URL(`posts/${entry.slug}/`, base).href;
	const published = formatDateToYYYYMMDD(entry.data.published);
	const updated = entry.data.updated
		? formatDateToYYYYMMDD(entry.data.updated)
		: null;

	const metaLines = [
		`# ${entry.data.title}`,
		"",
		`- Author: ${profileConfig.name}`,
		`- Published: ${published}`,
		updated ? `- Updated: ${updated}` : null,
		entry.data.category ? `- Category: ${entry.data.category}` : null,
		entry.data.tags?.length ? `- Tags: ${entry.data.tags.join(", ")}` : null,
		`- Canonical: ${canonicalUrl}`,
		licenseConfig.enable ? `- License: ${licenseConfig.name} (${licenseConfig.url})` : null,
		"",
		"---",
		"",
		entry.body.trim(),
		"",
	].filter((line) => line !== null);

	return new Response(metaLines.join("\n"), {
		headers: {
			"Content-Type": "text/markdown; charset=utf-8",
			"Cache-Control": "public, max-age=600",
		},
	});
};
