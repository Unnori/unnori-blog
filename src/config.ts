import type {
	AnnouncementConfig,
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
	subtitle: "折腾实录、踩坑笔记，偶尔记点日常",
	lang: "zh_CN",
	themeColor: {
		hue: 352, // 云纪樱花玫瑰粉，与全站 V3 炭墨/素纸手账体系统一；访客仍可自由切换主题色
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
	// 留空以自动启用 src/constants/icon.ts 中预设的 32/128/180/192 明暗双色 PNG（Q 版大头合层紫底版）
	favicon: [],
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
	bio: "写点 Cortico 桌宠扩展和顺手的自用小工具，能跑稳的都开源分享",
	links: [
		{
			name: "GitHub",
			icon: "github-logo",
			url: "https://github.com/Unnori",
		},
		{
			name: "扩展传送门",
			icon: "cube",
			url: "https://readme.sqnori.com/suite",
		},
		{
			name: "漂流瓶",
			icon: "envelope-open",
			url: "https://bottle.sqnori.com",
		},
		{
			name: "爱发电",
			icon: "heart",
			url: "https://ifdian.net/a/nori-studio",
		},
		{
			name: "RSS 订阅",
			icon: "rss",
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
 * 仓库 Unnori/unnori-blog 已开启 Discussions 并绑定 Announcements 分类；
 * 访客留言前需确保仓库已安装 Giscus GitHub App（https://github.com/apps/giscus）。
 */
export const giscusConfig: GiscusConfig = {
	enable: true,
	repo: "Unnori/unnori-blog",
	repoId: "R_kgDOWIobTA",
	category: "Announcements",
	categoryId: "DIC_kwDOWIobTM4DMyOj",
	mapping: "pathname",
	strict: "0",
	reactionsEnabled: "1",
	emitMetadata: "0",
	inputPosition: "top",
	lang: "zh-CN",
};

/**
 * 侧边栏小窝公告 / 近况看板配置
 * 支持随时将 enable 改为 false 关闭展示，或直接修改正文与跳转入口。
 */
export const announcementConfig: AnnouncementConfig = {
	enable: true,
	title: "小窝近况",
	badge: "便签",
	statusText: "夜猫子折腾中",
	statusTone: "sakura",
	content:
		"最近主要在整理之前搓的 Cortico 扩展和排错笔记，想到哪写到哪。评论区已经接好了 Giscus，想串门换友链的话随时在下面留个链接。",
	link: {
		label: "去友链页看看",
		url: "/friends/",
	},
};
