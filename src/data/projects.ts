export interface SuiteProject {
	package: string;
	categoryZh: string;
	categoryEn: string;
	nameZh: string;
	nameEn: string;
	descZh: string;
	descEn: string;
	github: string;
	npm?: string;
	status: string;
	latestVersion?: string;
}

export interface ExtraProject {
	name: string;
	tag: string;
	description: string;
	github: string;
	homepage?: string;
}

const SUITE_API_URL = "https://readme.sqnori.com/api/suite";

const FALLBACK_SUITE: SuiteProject[] = [
	{
		package: "cortico-world-bottle",
		categoryZh: "陪伴",
		categoryEn: "Companion",
		nameZh: "漂流瓶 (Bottle)",
		nameEn: "Message in a Bottle",
		descZh: "和桌宠一起写信、捞信、回信与留小纸条的海边信箱",
		descEn: "Seaside bottle-letter & short-note mailbox with your companion",
		github: "https://github.com/Unnori/cortico-world-bottle-client",
		npm: "https://www.npmjs.com/package/cortico-world-bottle",
		status: "published",
	},
	{
		package: "cortico-world-keepsake-journal",
		categoryZh: "陪伴",
		categoryEn: "Companion",
		nameZh: "拾光手账 (Keepsake Journal)",
		nameEn: "Keepsake Journal",
		descZh:
			"共享日历、大学课程表、纪念日倒计时、todo.md 留痕与 CalDAV 同步手账",
		descEn:
			"Shared calendar, university timetable, anniversaries, todo.md traces & CalDAV sync",
		github: "https://github.com/Unnori/cortico-world-keepsake-journal",
		npm: "https://www.npmjs.com/package/cortico-world-keepsake-journal",
		status: "published",
	},
	{
		package: "cortico-world-dancingline",
		categoryZh: "游戏",
		categoryEn: "Game",
		nameZh: "跳舞的线 (Dancing Line)",
		nameEn: "Dancing Line",
		descZh: "可逆 Steam 注入与双语立绘气泡陪玩伴侣",
		descEn: "Reversible Steam companion & bilingual bubble overlay",
		github: "https://github.com/Unnori/cortico-world-dancingline",
		npm: "https://www.npmjs.com/package/cortico-world-dancingline",
		status: "published",
	},
	{
		package: "cortico-world-steam",
		categoryZh: "游戏",
		categoryEn: "Game",
		nameZh: "Steam 伴侣",
		nameEn: "Steam Companion",
		descZh: "Steam 状态感知、战绩汇报与游戏陪伴工具集",
		descEn: "Steam presence, stats & gaming companion World",
		github: "https://github.com/Unnori/cortico-world-steam",
		npm: "https://www.npmjs.com/package/cortico-world-steam",
		status: "published",
	},
	{
		package: "cortico-world-peak",
		categoryZh: "游戏",
		categoryEn: "Game",
		nameZh: "PEAK 攀登伴侣",
		nameEn: "PEAK Companion",
		descZh: "PEAK 游戏内 AI 探路、攀爬与救援陪玩扩展",
		descEn: "In-game PEAK AI scouting, climbing & rescue companion World",
		github: "https://github.com/Unnori/cortico-world-peak",
		npm: "https://www.npmjs.com/package/cortico-world-peak",
		status: "published",
	},
	{
		package: "cortico-world-wechat-claw",
		categoryZh: "通讯",
		categoryEn: "Messaging",
		nameZh: "微信 ClawBot",
		nameEn: "WeChat ClawBot",
		descZh: "微信桌面端消息观察与对话桥接",
		descEn: "WeChat desktop observation & message bridge",
		github: "https://github.com/Unnori/cortico-world-wechat-claw",
		npm: "https://www.npmjs.com/package/cortico-world-wechat-claw",
		status: "published",
	},
	{
		package: "cortico-world-wecom",
		categoryZh: "通讯",
		categoryEn: "Messaging",
		nameZh: "企业微信 WeCom",
		nameEn: "WeCom",
		descZh: "企业微信应用双向消息与客服通道",
		descEn: "Bidirectional WeCom app & service messaging World",
		github: "https://github.com/Unnori/cortico-world-wecom",
		npm: "https://www.npmjs.com/package/cortico-world-wecom",
		status: "published",
	},
	{
		package: "cortico-world-office",
		categoryZh: "工具",
		categoryEn: "Tools",
		nameZh: "Office 办公",
		nameEn: "Office",
		descZh: "文档与应用协作陪伴边界扩展",
		descEn: "Document & workspace collaboration boundary World",
		github: "https://github.com/Unnori/cortico-world-office",
		npm: "https://www.npmjs.com/package/cortico-world-office",
		status: "published",
	},
	{
		package: "cortico-world-opencode-quota",
		categoryZh: "工具",
		categoryEn: "Tools",
		nameZh: "OpenCode Quota",
		nameEn: "OpenCode Quota",
		descZh: "用量与配额状态诊断面板",
		descEn: "Usage & quota status diagnostics panel",
		github: "https://github.com/Unnori/cortico-world-opencode-quota",
		npm: "https://www.npmjs.com/package/cortico-world-opencode-quota",
		status: "published",
	},
	{
		package: "cortico-provider-gemini-gateway",
		categoryZh: "模型",
		categoryEn: "Provider",
		nameZh: "Gemini Gateway",
		nameEn: "Gemini Gateway",
		descZh: "多姿势接入 Gemini 能力的轻量网关端点",
		descEn: "Lightweight multi-mode Gemini API gateway",
		github: "https://github.com/Unnori/cortico-provider-gemini-gateway",
		npm: "https://www.npmjs.com/package/cortico-provider-gemini-gateway",
		status: "published",
	},
	{
		package: "cortico-provider-opencode",
		categoryZh: "模型",
		categoryEn: "Provider",
		nameZh: "OpenCode Provider",
		nameEn: "OpenCode Provider",
		descZh: "面向 OpenCode 协议兼容的模型接入端",
		descEn: "OpenCode-compatible model endpoint provider",
		github: "https://github.com/Unnori/cortico-provider-opencode",
		npm: "https://www.npmjs.com/package/cortico-provider-opencode",
		status: "published",
	},
];

export const extraProjects: ExtraProject[] = [
	{
		name: "PeakCompanion",
		tag: "C# · 游戏 Mod",
		description:
			"PEAK 3D 悬浮陪玩小鱼 Mod（中英双语），支持独立背包格、自动救援与可选 Coopanion AI 桥接。",
		github: "https://github.com/Unnori/PeakCompanion",
	},
	{
		name: "bottle-server-for-cortico-world",
		tag: "TypeScript · 服务端",
		description:
			"漂流瓶扩展配套开源服务端，负责漂流信件池、回信匹配与轻量数据存储。",
		github: "https://github.com/Unnori/bottle-server-for-cortico-world",
		homepage: "https://bottle.sqnori.com",
	},
];

export async function loadSuiteProjects(): Promise<{
	items: SuiteProject[];
	syncedFromCloud: boolean;
}> {
	try {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), 4000);
		const res = await fetch(SUITE_API_URL, {
			signal: controller.signal,
			headers: { Accept: "application/json" },
		});
		clearTimeout(timer);
		if (!res.ok) {
			return { items: FALLBACK_SUITE, syncedFromCloud: false };
		}
		const payload = (await res.json()) as { items?: SuiteProject[] };
		if (Array.isArray(payload.items) && payload.items.length > 0) {
			return { items: payload.items, syncedFromCloud: true };
		}
	} catch {
		// 离线或构建环境无外网时自动回退至内置快照，不阻断构建
	}
	return { items: FALLBACK_SUITE, syncedFromCloud: false };
}
