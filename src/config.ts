import type {
	ExpressiveCodeConfig,
	GiscusConfig,
	LicenseConfig,
	NavBarConfig,
	ProfileConfig,
	SiteConfig,
} from "./types/config";
import { LinkPreset } from "./types/config";

export const siteConfig: SiteConfig = {
	title: "云纪的小窝",
	subtitle: "记录折腾、灵感与日常的小角落",
	lang: "zh_CN",
	themeColor: {
		hue: 265, // 柔和薰衣草蓝紫，呼应 Unnori 套件色系；访客仍可自由切换主题色
		fixed: false,
	},
	banner: {
		enable: false,
		src: "",
		position: "center",
		credit: {
			enable: false,
			text: "",
			url: "",
		},
	},
	toc: {
		enable: true,
		depth: 3,
	},
	favicon: [
		{
			src: "/favicon/favicon-light.svg",
			theme: "light",
			sizes: "any",
		},
		{
			src: "/favicon/favicon-dark.svg",
			theme: "dark",
			sizes: "any",
		},
	],
};

export const navBarConfig: NavBarConfig = {
	links: [
		LinkPreset.Home,
		LinkPreset.Archive,
		{
			name: "作品",
			url: "/projects/",
		},
		{
			name: "友链",
			url: "/friends/",
		},
		LinkPreset.About,
		{
			name: "GitHub",
			url: "https://github.com/Unnori",
			external: true,
		},
	],
};

export const profileConfig: ProfileConfig = {
	avatar: "assets/images/avatar.webp",
	name: "云纪 (Unnori)",
	bio: "做点有趣小工具，陪桌宠探索世界 ✦",
	links: [
		{
			name: "GitHub",
			icon: "fa6-brands:github",
			url: "https://github.com/Unnori",
		},
		{
			name: "扩展传送门",
			icon: "fa6-solid:cubes",
			url: "https://readme.sqnori.com/suite",
		},
		{
			name: "漂流瓶",
			icon: "fa6-solid:envelope-open-text",
			url: "https://bottle.sqnori.com",
		},
		{
			name: "爱发电",
			icon: "fa6-solid:heart",
			url: "https://ifdian.net/a/nori-studio",
		},
		{
			name: "RSS 订阅",
			icon: "fa6-solid:rss",
			url: "/rss.xml",
		},
	],
};

export const licenseConfig: LicenseConfig = {
	enable: true,
	name: "CC BY-NC-SA 4.0",
	url: "https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans",
};

export const expressiveCodeConfig: ExpressiveCodeConfig = {
	theme: "github-dark",
};

/**
 * Giscus 评论配置（基于 GitHub Discussions，零后端免费运行）
 * 启用方式：
 * 1. 将本博客推上 GitHub 公开仓库（如 Unnori/unnori-blog），在仓库 Settings -> Features 勾选 Discussions
 * 2. 访问 https://giscus.app/zh-CN 绑定仓库并获取 repoId 与 categoryId
 * 3. 将下面四个字段填好、enable 改为 true 即可在所有文章页与友链页自动开启评论
 */
export const giscusConfig: GiscusConfig = {
	enable: false,
	repo: "Unnori/unnori-blog",
	repoId: "",
	category: "Announcements",
	categoryId: "",
	mapping: "pathname",
	strict: "0",
	reactionsEnabled: "1",
	emitMetadata: "0",
	inputPosition: "top",
	lang: "zh-CN",
};
