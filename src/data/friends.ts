export interface FriendLink {
	name: string;
	url: string;
	avatar: string;
	description: string;
	tag?: string;
}

/**
 * 友链名单
 * 目前暂保持留白，等博客打磨顺眼并与朋友打过招呼后再逐个加入。
 * 新增时直接按以下格式追加对象即可：
 *
 * {
 *   name: "朋友昵称",
 *   url: "https://example.com/",
 *   avatar: "https://example.com/avatar.png",
 *   description: "一句简介",
 *   tag: "技术 / 日常",
 * }
 */
export const friendLinks: FriendLink[] = [];

/**
 * 本站友链名片信息（方便未来与朋友互换友链时直接复制）
 */
export const mySiteCard = {
	name: "云纪的小窝",
	url: "https://blog.sqnori.com/",
	avatar: "https://blog.sqnori.com/avatar.webp",
	description: "民科折腾党，写点桌宠扩展、开源小工具和踩坑笔记",
	rss: "https://blog.sqnori.com/rss.xml",
} as const;
