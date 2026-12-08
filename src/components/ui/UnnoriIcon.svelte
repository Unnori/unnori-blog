<script lang="ts">
import { getIconPaths, type IconId } from "./icon-types";

let {
	name,
	class: className = "",
}: {
	name: IconId;
	class?: string;
} = $props();

const paths = $derived(getIconPaths(name));
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	viewBox="0 0 256 256"
	width="1em"
	height="1em"
	fill="currentColor"
	aria-hidden="true"
	class={`shrink-0 ${className}`.trim()}
>
	{#each paths as [d, opacity]}
		<path d={d} opacity={opacity} />
	{/each}
</svg>
