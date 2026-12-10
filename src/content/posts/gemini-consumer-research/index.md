---
title: "拆解 Gemini 消费端：上下文档位、隐式缓存与官方订阅通道实测"
published: 2026-12-10T02:00:00+08:00
updated: 2026-12-10T11:50:00+08:00
description: "先理清 Google AI 四大生态的边界，再结合官方文档、社区 Issue 与 24.5 小时本地遥测，拆解 Gemini 消费端档位、隐式 KV-Cache 规律以及官方 30 天 Ultra 订阅试点与消费端条款差异。"
tags: ["Gemini", "消费端研究", "KV Cache", "OAuth", "实测分析"]
category: "技术调研"
draft: false
lang: "zh_CN"
---

前两天写完[手搓 Provider 下篇](/posts/cortico-provider-part-2/)之后，群里冒出几个更具体的问题：在[下篇](/posts/cortico-provider-part-2/)用 45K 语料跑过 4 轮短测能省额度，可挂进桌宠日常、拖着两三百 KB 历史连续跑一整天，到底能不能真省下来、响应速度有没有变化？社区里常吐槽的缓存命中飘忽、无痕串记忆和莫名断流，背后又有没有共通机制？

为了直接用数据回答，我在 `cortico-provider-gemini-gateway` 的 `v0.2.18` 研发线上挂了一个本地遥测开关，记录了本机 2026 年 12 月 9 日 01:14 至 12 月 10 日 01:44 共 24.5 小时的 689 行真实采样，包含 1 个 Ultra 和 2 个 Pro 账号，并对照 Google 官方文档、条款与 GitHub Issue 整理成这篇实测记录。由于消费端接口不下发原始 Token 数，文里的缓存省额均按同账号冷启动基准单价折算，私域地址与账号标识已做脱敏。

最后提前剧透一篇后续安排：后面我还会单写一篇面向入门读者的《认识 Gemini》科普文章，专门讲怎么上手接触它、Gemini 是个什么样的模型，以及下文表格里这几个渠道在实际选用时各有什么差异。本篇先把焦点收紧在消费端本身的底层实测与条款对比上。

## 一、先理清边界：Gemini 消费端与 Google 其余三大生态

在进入实测之前，先把名称理清楚。群里经常有人因为都在用同一张 `Google AI Ultra` 会员卡，下意识以为网页端、AI Studio、IDE 甚至云平台背后归同一个系统管。正如群里有人提到过的，Google 内部推进 AI Studio、消费端 Gemini 和 Antigravity 本来就分属不同部门与技术栈；即使个人订阅账单把几项权益打进了同一个套餐包，底层接口、配额池和数据条款依然各自独立。

| 官方产品与入口 | 社区常见叫法 | 定位与演进 | 计费与数据条款底座 | 与本文的关系 |
| :--- | :--- | :--- | :--- | :--- |
| [Gemini 消费端 / Gemini Apps](https://gemini.google/about/) | Gemini 网页端、Gemini App、消费端、Robin | 面向个人日常使用的对话与助手体系 | 个人账号 Free 到 Ultra 订阅，遵循 Gemini Apps Privacy Hub | **第 2 到第 5 节主体** |
| [Google AI Studio](https://aistudio.google.com/) 与 [Gemini Developer API](https://ai.google.dev/) | AIS、AI Studio、官 Key、口语误称的 Gemini AI Studio | 开发者网页沙盒与直连 REST / SDK 接口 | 按 API Key 分 Free / Unpaid 与绑结算后的 Paid Tier | 独立开发者线，第 6 节拿新出的 `peruserquota` 来对比 |
| [Gemini Enterprise](https://cloud.google.com/gemini) 与 [Gemini platform](https://cloud.google.com/gemini/platform) | Vertex、Vertex AI、GCP、企业版、Agent Platform | 原 Agentspace 并入 Gemini Enterprise，原 Vertex AI 演进为 Gemini Enterprise Agent Platform 与 Gemini platform | 绑 Google Cloud 项目与结算账号，走 `aiplatform.googleapis.com` | 企业云体系，与本文消费端路径无关 |
| [Google Antigravity](https://antigravity.google/) | 反重力、AGY、Antigravity、误拆写的 Anti Gravity | 面向工程开发的多 Agent IDE、桌面 App、CLI `agy` 与 SDK | 吃 Google AI 订阅提额或 API Key，遵循 Antigravity 附加条款 | 独立编程平台，不与网页端共用配额池 |

需要特别挑明两处容易混淆的点。第一，Google Cloud 企业云在 2026 年完成了一轮更名整合：原有的 Google Agentspace 并入 **Gemini Enterprise**，原有 **Vertex AI** 控制台跳转至 **Gemini platform**，官方文档路径仍可见过渡全称 **Gemini Enterprise Agent Platform**，老用户习惯喊的 `Vertex` 或 `GCP` 渠道指的都是这一条。第二，根据 [Google AI 订阅官方说明页](https://gemini.google/subscriptions/)，个人买 `Google AI Pro` 或 `Ultra` 时会打包获得 Gemini App、Antigravity 提额与 AI Studio 额度，但这只是账单层捆绑，后端互不互通。

本文第 2 到第 5 节研究的对象全部落在第一类的 **Gemini 消费端**，典型代表是浏览器里的 [Gemini 网页端](https://gemini.google.com/)、手机端 **Gemini App** 以及本文网关挂载的桌面助手协议通道 **Robin**。网页端与 App 属于官方第一方客户端，Robin 复用同一套消费端服务与订阅分档但属于非官方第三方桌面协议接入，与上面另外三大官方渠道不在同一条线上。至于各个模型怎么选、这几条渠道日常上手有何差别，留待下一篇《认识 Gemini》展开。

:::important[开篇重点结论：订阅通票归通票，底层四套体系各自独立]
`Google AI Pro` 和 `Ultra` 在账单层跨端打包权益，但消费端 Gemini、Google AI Studio、企业平台 Vertex / Gemini Enterprise 与反重力 Antigravity 各自维护独立的接口、配额池和条款。本文前五节专注拆解包含网页端、App 与 Robin 在内的 Gemini 消费端，第 6 节再引入 AI Studio 刚推出的官方订阅 OAuth 方案做横向对比。
:::

## 二、消费端底座：套餐档位、上下文红线与路由机制

拆消费端最容易犯的错误，是拿开发者 API 的 1M 上下文默认心智套到消费级账号上。

### 1. 上下文窗口与五小时 / 周双窗口实测倍数

11 月底排查一位群友的识图故障时，模型始终看不到图片。我起初误以为是免费账号上下文触顶截掉了末尾提问：

> 你先别输出了，我可能知道原因了，对方的账户是免费账户，而免费账户里的Gemini上下文窗口只有64K，当这个人的上下文过大时，是不是最新一轮，也就是最靠下面的那一段对话会被模型直接无视？如果你刚刚的排查没有查出任何问题来，那说明问题就是这个。

核对诊断包的本地估算记录后立刻推翻了这个猜想：模型完整看到了底部提问，发图轮次也根本没出现单图 `+258` token 增量，真因是界面隐藏开关未和下层配置同步，图片在本地被静音丢弃。核查 Google 官方文档 [Gemini Apps limits & feature availability](https://support.google.com/gemini/answer/16275805?hl=en) 后，消费端四个档位的官方上限与本地 `GetUserStatus` 实测数据对比如下：

| 消费端订阅层级 | 官方上下文上限 | 官方配额倍数描述 | 重置周期 | 本地网关 `GetUserStatus` 与 `gemini-4-neon` 冷启实测 |
| :--- | :--- | :--- | :--- | :--- |
| Free 无付费订阅 | 32K tokens | 标准基线 | 5 小时刷新至周上限 | `launch_free_policy` 仅下发 `mode 6` |
| Google AI Plus | 128K tokens | 标准基线的 2 倍 | 5 小时刷新至周上限 | 归入 `TIER_PLUS / TIER_LITE`，提示 128K 上限 |
| Google AI Pro | 1M tokens | 标准基线的 4 倍 | 5 小时刷新至周上限 | 两号 `TIER1` 冷启中位周耗 `0.0600%` 与 `0.0619% / 100KB` |
| Google AI Ultra | 1M tokens | Pro 的 5 倍或 20 倍 | 5 小时刷新至周上限 | `#850fe103` 冷启中位周耗 `0.0137% / 100KB` |

手头 `TIER_NEON` 档 Ultra 账号的冷启周容量实测约为 Pro 的 4.4 倍，接近官方“5 倍或 20 倍”的基准线。反映到 300 KB 文本冷启上，Pro 单轮吃掉 `3.55%–3.67%` 的 5 小时额度却只耗掉约 `0.18%` 周额度，5 小时短窗远比周窗口吃紧；Ultra 同体量单轮只扣 `0.88%` 5 小时额度和 `0.04%` 周额度。这也是我们在 `v0.2.18` 趋势图里把 Pro 与 Ultra 拆开、默认按等权轮数叠画的原因。

### 2. 下发列表不等于真实路由，文案也常与降级无关

`GetUserStatus` 的目录展示与真实策略权限写在不同字段里，`field 17` 管目录展示，`field 34` 才决定生效策略。11 月 30 日实测一个 Free 账号时，服务端目录仅下发 1 条 `mode 6` 对应的 `gemini-3.5-flash-lite`，但跳过目录直发 `mode 1` 请求，回包依然正常返回 `resolvedModeCategory: 1` 与 `Used 4 Hydrogen model`；只有硬发 `mode 3` 才会触发 `downgradeReason: 5` 回退到 `4 Hydrogen`。

把文案当降级判据同样容易误伤。`mode 6` 在无 `fallback`、无 `downgradeReason` 且 `resolvedModeCategory` 仍为 `6` 时，回包就会出现 `"Used auto model selection"`。社区 [PR #4](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/4) 也抓到 `4 Neon` 请求 `mode 3` 返回 `downgradeReason=8` 时，多数情况下 `resolvedModeCategory` 仍为 `3`，只是思考深度被从 High 钳位到 Low 或 Medium，并非跨模型降级。开源仓库 [HanaokaYuzu/Gemini-API#374](https://github.com/HanaokaYuzu/Gemini-API/issues/374) 记录的 `4 Argon` 切换路由与 [#373](https://github.com/HanaokaYuzu/Gemini-API/issues/373) 的权限错位也印证了消费端策略处于动态微调中，客户端只能以实际回传的 `resolvedModeCategory` 与明确降级字段为准。

:::important[本节重点结论：套餐短窗倍差达 4 倍以上，目录展示不可充当降级硬判据]
Pro 档在 5 小时窗口承受的扣减远重于 Ultra，混档统计必须按套餐拆算；同时模型展示目录与真实放行策略彼此独立，客户端应依据 `resolvedModeCategory` 与明确降级标识做路由调度。
:::

## 三、消费端外壳下的隐形层：幽灵工具、无痕边界与伪装 200

消费端接口并非裸模型推理端点，外层始终套着一层客户端看不到也摘不掉的产品级外壳。

### 1. 关不掉的内置工具清单与 `"sheet"` 卡流特征

12 月 6 日排查发现，哪怕网关在请求里设置了 `field 15 = 1` 禁用内置扩展，模型收到的上下文里依然包含 `drive_mcp`、`sheets_agent`、`docs_agent`、`gmail_mcp` 和 `calendar_mcp` 入口，只是附带一条处于 `UNAVAILABLE` 状态的禁用声明。也就是说，服务端每轮都在客户端消息前拼接了应用侧提示词和内置工具表。

紧接着在 12 月 8 日排查出的单字 `"sheet"` 卡流问题证实了服务端存在对请求内容的隐式监听。从 6 天、951 轮日志来看：关闭本地 `office` 扩展时连续 30 轮全部正常闭合；热启该扩展后 4 天内 546 轮全部卡死在尾部。将 250 KB 负载二分精简到 1.4 KB 跑 14 组探针，得到边界如下：

| 探针输入形态 | 载荷大小 | `completed` 信号 | `cid` 与 `r2` 游标 | 实测结果 |
| :--- | :--- | :--- | :--- | :--- |
| 带工具结构，JSON 属性含 `"sheet"` 或 `"Sheet"` | 1.4 KB | 无 | 无 | 13.5 秒超时截断 |
| 带工具结构，系统或用户文本含独立词 `sheet` | 1.3 KB | 无 | 无 | 13.5 秒超时截断 |
| 带工具结构，JSON Unicode 转义 `"\u0073heet"` | 1.4 KB | `+22 ms` | `+447 ms` | 正常闭合 |
| 带工具结构，纯文本零宽拆词 `s\u200Bheet` | 1.4 KB | `+370 ms` | `+437 ms` | 正常闭合 |
| 带工具结构，复数 `"sheets"` 或 `"worksheet"` | 1.4 KB | `+11` 到 `+283 ms` | `+435` 到 `+543 ms` | 正常闭合 |
| 带工具结构，16 个同族词 `doc / slides / gmail` 等 | 2.0 KB | `+385 ms` | `+460 ms` | 正常闭合 |
| 无工具结构的 40 字节裸聊包含 `sheet` | 40 B | `+119 ms` | `+676 ms` | 正常闭合 |

显然只要携带工具协议结构，后端表格相关逻辑就会被独立词 `sheet` 误触挂起。`v0.2.17` 通过对进线 JSON 做 RFC 8259 转义 `\u0073heet`、对纯文本做零宽拆词并在流式出口还原，245 KB 表格上下文即恢复正常闭合。

### 2. `temporaryChat` 隔绝什么，又保留什么

[HanaokaYuzu/Gemini-API#360](https://github.com/HanaokaYuzu/Gemini-API/issues/360) 指出网页端光开 `temporary` 标记只会隐藏左侧历史栏，仍需补齐抑制记忆字段才能阻断读取个人跨对话记忆。另一方面，我们在 `v0.2.16` 之后确认单个无痕会话内部仍维护服务端状态：开启 `temporaryChat: true` 并透传 `field 4` 游标时，边栏零记录但同一通会话可仅传增量尾部。本机 24.5 小时 186 条样本里，逻辑上下文总量为 `54.49 MB`，实际发出的请求文本为 `19.94 MB`，上行传输节省 `35.59 MB`，压缩率 `65.3%`。

### 3. 塞进 HTTP 200 正文里的拒答与异常模板

消费端后端遇到安全拦截或瞬时异常时常直接返回 HTTP 200 正常流并把英文提示写进正文：一类是 `"I'm just a language model and can't help with that."` 及带 `[guidelines](https://gemini.google/policy-guidelines/)` 的整段替换，另一类是 `"I encountered an error..."`、`"Sorry, something went wrong..."` 以及 [PR #14](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/14) 补充的 `"I'm having trouble [with that] right now..."`。[HanaokaYuzu/Gemini-API#364](https://github.com/HanaokaYuzu/Gemini-API/issues/364) 也抓到了同样藏在 200 里的 `card_content` 错误块；[#363](https://github.com/HanaokaYuzu/Gemini-API/issues/363) 遇到的思考静默期超时也与我们一致：因为 `4 Neon` 高思考有 `5%–7%` 正常请求会安静等待 `65–135` 秒，[PR #3](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/3) 的 60 秒首包超时在 [PR #5](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/5) 中改为了默认关闭并保留 180 秒上限。

:::important[本节重点结论：消费端接口附带应用层外壳，并不等同于裸模型 API]
消费端会自行注入产品侧系统指令与工具清单，并在特定词叠加工具结构时影响流式状态机；`temporaryChat` 隔绝历史列表却在同一会话内留存推理状态；异常与拒答则多以 HTTP 200 正文卡片形式返回。
:::

## 四、24.5 小时本地遥测拆解：隐式 KV-Cache 的四条硬规律

为清理混合模型、多轮打包或跨重置点污染，`robin-quota-telemetry.jsonl` 共 689 行原始记录覆盖 193 轮调用，按仅保留正常完结、同为 `gemini-4-neon` 且基准有效的单轮标准清洗，剔除 4 轮 `gemini-4-hydrogen`、4 条打包记录、11 条异常终态、3 条基准零差值以及 Ultra 上 1 条受外部并发干扰的 `0.3367%` 跳变后，保留 **163 条** 纯净单轮样本。省额基准按各账号冷启动每 100 KB 中位周耗折算预期全价扣减，`#b24874dc` 有 2 条冷启跨 5 小时重置点，其 5 小时均值按其余 9 条计算。

| 账号与套餐 | 干净样本 冷启与续接 | 冷启中位周耗与单价 | `depth ≥ 3` 缓存命中率 | 命中单轮中位周耗与降幅 | 续接轮实省周额度 | 整周期净省周额度 | 5 小时均耗变化 冷启到续接 | 中位首字延迟 冷启到命中 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `#b2aca1de` Pro | 11 / 44 | `0.1806%` / `0.0600%` | `27/36` 即 `75.0%` | `0.0171%` 降 `90.5%` | 省 `58.4%`，实耗 `3.1755%` 对预计 `7.6273%` | 净省 `46.8%` | `3.55%` → `1.37%` | `9.86s` → `6.67s` |
| `#850fe103` Ultra | 25 / 49 | `0.0402%` / `0.0137%` | `19/33` 即 `57.6%` | `0.0047%` 降 `88.3%` | 省 `38.4%`，实耗 `1.1842%` 对预计 `1.9235%` | 净省 `25.1%` | `0.88%` → `0.45%` | `9.73s` → `9.78s` |
| `#b24874dc` Pro | 11 / 23 | `0.1879%` / `0.0619%` | `7/16` 即 `43.8%` | `0.0257%` 降 `86.3%` | 省 `19.0%`，实耗 `3.2507%` 对预计 `4.0144%` | 净省 `12.8%` | `3.67%` → `2.87%` | `9.86s` → `9.37s` |

对照 Google 官方 [Gemini Context Caching 文档](https://ai.google.dev/gemini-api/docs/caching) 与社区实验，这 163 条样本呈现出四条清晰规律。

### 规律一：双峰悬崖与 95% 折扣模型

将 `depth ≥ 3` 各轮实际周耗除以同体量冷启预期，三个账号在 `0.22×–0.88×` / `0.32×–0.80×` / `0.45×–0.85×` 区间内均为 **0 条** 样本：`#b2aca1de` 命中全在 `0.072×–0.220×`、未命中全在 `0.882×–1.226×`；`#850fe103` 命中全在 `0.063×–0.315×`、未命中在 `0.797×–1.137×`；`#b24874dc` 命中在 `0.109×–0.451×`、未命中在 `0.855×–1.018×`。不存在半命中状态，符合 [Gemini 4 隐式缓存规则](https://aistudio.google.com/docs/caching)：

> Cached input tokens cost 95% less on Gemini 4 models and up to 90% less on Gemini 3 and 2.5 models.
>
> On Gemini 4, every request recomputes a trailing 2,050-token window at the standard input rate. Gemini caches the full previous request only when the new turn adds at least 2,050 tokens.

译文：Gemini 4 模型对命中缓存的输入 Token 给予 95% 折扣，Gemini 3 和 2.5 模型最高给予 90% 折扣。在 Gemini 4 上，每次请求都会按标准输入费率重新计算末尾一段 2,050 tokens 的窗口；只有当新一轮新增内容达到至少 2,050 tokens 时，Gemini 才会完整缓存前一轮请求。

增量不足 2,050 tokens 时末尾窗口会回溯按原价重算，加上长思考与输出均不打折，因此单轮总成本在低输出时贴近 `0.07×–0.095×`，长输出时上浮到 `0.22×–0.45×`。

### 规律二：`depth=2` 首轮续接预热门槛

三个账号全部 31 轮 `depth=2` 续接里，只要前置冷启正常扣费，缓存命中率为 **0/29**；仅有 2 次低扣费的前置冷启均对应零变化异步入账。进入 `depth ≥ 3` 后命中率跃升至 `43.8%–75.0%`。这与官方通道复现高度一致：[google-antigravity/antigravity-cli#1533](https://github.com/google-antigravity/antigravity-cli/issues/1533) 实测前三轮为 `Turn 0: 0` → `Turn 1: 0` → `Turn 2: 31,528 cached` 且偶发 `+701` 隐藏 Token 穿仓；[googleapis/python-genai#1880](https://github.com/googleapis/python-genai/issues/1880) 也测出 `Call 1: 0`、`Call 2: 0`、`Call 3: 9,183 cached` 的两轮门槛。因此刚摸到 `depth=2` 就结束或因 4 张图触发 `media-limit` 重置的短链几乎省不到额度，`#b24874dc` 净省偏低正是这个原因。

### 规律三：区域副本 LRU 与 12 小时 SSD 落盘，不存在固定 TTL

将 `#b2aca1de` 的时间统一还原为北京时间后发现规律并不随“夜间统一低峰”固定走：在北京时间 `23:49–00:44` 一段 229–250 KB 对话里，停顿 `4 分 39 秒` 即回冷；而在 `03:05:06–04:50:27` 亚太集群凌晨低峰期间，连续 8 轮间隔 15 分钟发包却全部命中在 `0.0146%–0.0191%`，其中 6 轮首字延迟压在 `5.6s` 内。反之 Ultra `#850fe103` 在白天高频时段命中全在 `7–108` 秒间隔以内，超 2 分钟多半回冷。

这印证了官方说明的“内存尽量保留、驱逐后由 Gemini 4 加密落盘至耐用 SSD 最多 12 小时，并随副本负载调度”：命中率取决于会话亲和路由能否回打同一副本以及当前区域集群显存压力。[tejachavali/prefixwise#291](https://github.com/tejachavali/prefixwise/issues/291) 整理了该 12 小时 SSD 机制；[NousResearch/hermes-agent#164198](https://github.com/NousResearch/hermes-agent/issues/164198) 指出误把隐式缓存当成 30 分钟固定窗口触发空轮询或强行压缩反而毁掉缓存；[BerriAI/litellm#55208](https://github.com/BerriAI/litellm/issues/55208) 与 [magpie-community/plugins#731](https://github.com/magpie-community/plugins/issues/731) 也证明漏传请求体 `session_id` / `thread_id` 会直接丢掉亲和命中。所以网关选择放宽空闲 TTL 至 30 分钟并锁死健康账号粘性。

### 规律四：从 Token 0 开始的前缀只追加原则

Gemini 4 内部序列化顺序为 `thinking_level` 与内置工具、`tools`、`system_instruction`、最后是对话历史。哪怕改动最靠前的一字节，后续整段缓存即作废。[googleapis/js-genai#2230](https://github.com/googleapis/js-genai/issues/2230) 验证了思考等级从 `MEDIUM` 切 `LOW` 再切回会导致缓存掉回 `0`；[teamchong/pxpipe#373](https://github.com/teamchong/pxpipe/issues/373) 的 A/B 实验显示开启每轮滚动折叠旧历史虽压低了字数，却让缓存命中率从 `83.7%` 跌到 `4.1%`，17 轮折算有效输入成本反而涨了 `+70.9%`。因此我们在 `historyMedia` 仅在达 18 MiB 软上限时才整块头截断而不每轮滑窗剔图，且在 `robin-session-cache.ts` 里故意把 `reasoning_content` 排除在前缀哈希之外。

:::important[本节重点结论：24.5 小时实测验证的 Gemini 4 隐式缓存边界]
连续多轮工作流在消费端能吃下接近九成的单轮缓存折扣，前提是同时满足四点：跨越 `depth=2` 预热门槛、维持至少 2,050 tokens 增量以避免末尾重算放大占比、保持代理出口与账号粘性回打同区副本、以及从 `thinking_level` 和 `tools` 起严格只追加不中途篡改前缀。
:::

## 五、把无状态宿主接进有状态通道：尾帧竞态与工程取舍

将这套有状态续接塞进桌面宿主 `Cortico` 时主要解决了两处边界竞态。

第一是流尾游标滞后。在 280 KB 真实上下文上抓取原始帧序时，正文于 `7,514 ms` 吐完，`completed: true` 在 `7,838 ms` 到达，而带着 `cid` 与 `r2` 的游标帧直到 `8,791 ms` 才送达，比完成信号晚了 **`+953 ms`**，险些触发原本 1,000 ms 的流尾截断。[PR #12](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/12) 改为仅在开启续接且游标未到时将收尾宽限拉长至 6,000 ms，游标齐备即刻放行。

第二是严格区分真相源与一次性缓存票。本地 `session-main.jsonl` 与工作区文件为唯一真相源：经 [PR #13](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/13) 验证的无损确定性转义才推进游标，遇到启发式修复、截断、满 25 轮、累计 4 图或主号 5h 额度低于 10% 切号时直接销毁游标冷轮转。[PR #14](https://github.com/Unnori/cortico-provider-gemini-gateway/pull/14) 则仅择优合入了故障文案覆盖、无输出前 502 重试与缺 `cid` 游标失效保护。日常使用按稳态、连续工具链与低频闲聊三条线取舍即可：低频碎片闲聊基本无法吃满预热红利，不必硬开续接。

:::tip[工程落地边界：本地会话历史为唯一真相源，服务端游标仅作一次性加速票]
围绕游标收齐做动态宽限即可避开流尾竞态；一旦遇截断、格式非确定修复或账号切换，直接销毁游标重建能避免把长期记忆锁死在易变的消费端状态里。
:::

## 六、官方订阅试点对比：30 天 Ultra 直连试点与条款对照

最近社区讨论最多的 Nous Research 官方 Hermes `google` 插件与 OpenClaw 订阅直连，在本篇初稿刚写完几个小时后迎来了 Google 官方正式定调。就在北京时间 12 月 9 日傍晚插件刚露头时，官方跳转页还在报 404，大量 Ultra 用户也还被 OAuth Testing 模式拦截在 `403 access_denied` 门外；到了北京时间 12 月 10 日清晨 06:30 也就是 UTC `2026-12-09T22:30`，Google DeepMind 在官方博客发布了 [Try your Google AI Ultra plan in eligible coding agents](https://blog.google/innovation-and-ai/technology/developers-tools/google-ai-ultra-eligible-coding-agents/)，原本 404 的 `https://ai.dev/connect` 目标页 [Use your Google AI Ultra plan in eligible coding agents](https://aistudio.google.com/docs/google-ai-plan-in-other-apps) 同步上线，Google AI Studio 团队核心成员 Logan Kilpatrick 也在 X 账号 `@OfficialLoganK` 上宣布开启为期 **30 天的试点项目**，有效期至 **2027 年 1 月 9 日**。

新公告一出，之前遗留的几个悬念基本落了地：白名单那几款合作工具已经解除公开测试拦截，但此前查出来的几项硬限制非但仍在，新文档还把非官方工具的禁令写得更明晰。下文中的完整官方条款原文与中文译文均已收入折叠栏，需要核查原字句时可直接点击展开。

### 1. 正统官方协议与本机 ES256 DPoP 硬约束

根据 [NousResearch/hermes-official-plugins/google](https://github.com/NousResearch/hermes-official-plugins/tree/main/google) 源码，其请求 Desktop OAuth 2.0 权限 `https://www.googleapis.com/auth/generative-language.peruserquota` 与 PKCE，推理端走原生无状态 `v1beta/interactions:createPerUserQuota`，固定 `store: false`、上下文 `1,048,576` tokens、单次输出上限 `65,536` tokens。

登录换票必须为每台设备生成 RFC 9449 ES256 P-256 密钥对，`DPoP` 签名头只挂在 `POST https://oauth2.googleapis.com/token` 上并在推理时被插件主动剥除；refresh token 硬设定为 `604_800` 秒有效期即 7 天过期无静默续期，且 Google 新文档同样要求设备开启 NTP 自动对时。接口本身支持 `4,096` tokens 起的隐式前缀缓存，但 Google Search 联网搜索、服务端 Deep Research、File Search、生图与语音合成都不支持。

<details>
<summary>展开查看插件官方指南原文与译文：7 天重登、设备绑定与能力边界</summary>

> Google AI Ultra plan sign-in grants expire 7 days after sign-in with no silent renewal.

译文：Google AI Ultra 订阅的登录授权会在签发 7 天后过期，且不提供后台静默续期。

> Never sign in on your laptop and scp or copy credential files to a remote VM. Sign-in credentials are cryptographically bound to the device where you enroll, so credentials copied from another machine are rejected by Google.

译文：不要在笔记本上完成登录后用 scp 或直接拷贝的方式把凭据文件复制到远程虚拟机。登录凭据已与完成注册的那台设备进行了密码学绑定，从另一台机器复制过去的凭据会被 Google 拒绝。

> Supports stateless streaming tool loops, signed reasoning step replay, inline multimodal inputs (images, PDFs, audio, and video), server-side code_execution and url_context, and automatic implicit prefix caching starting at 4,096 tokens. Features not supported on per-user quota (Google Search grounding, server-side Deep Research, File Search, image generation, and TTS) require a Gemini API key.

译文：支持无状态流式工具循环、签名推理步骤回放、内联多模态输入含图像与 PDF 音视频、服务端 `code_execution` 与 `url_context`，以及从 4,096 tokens 起算的自动隐式前缀缓存。`per-user quota` 通路不支持的功能含 Google Search 联网搜索、服务端 Deep Research、File Search、图像生成与语音合成，这些功能仍需使用 Gemini API Key。

</details>

### 2. 试点面向 7 款合作工具开闸，但一般第三方白名单依然关门

随着 Logan 在 X 官宣以及 Google 官网指南上线，截至 **2027 年 1 月 9 日** 的这轮 **30 天试点** 对入选首批名单的 **Amp**、**fx**、**Hermes Agent**、**omp**、**OpenClaw**、**OpenCode** 与 **Pi** 共 7 款编码工具开放免排队接入；北京时间 12 月 10 日上午 10:04，OpenClaw 仓库维护者也在 [openclaw/openclaw#210913](https://github.com/openclaw/openclaw/issues/210913) 关闭了此前的 `403 access_denied` 阻塞工单，确认 Google 侧已向符合条件的 Ultra 账户放行。我自己也刚刚下载安装了 OpenCode 客户端并用个人 **Google AI Ultra 5x** 账号实测，里面确实提供了订阅登录入口，授权后可以直接拉通模型对话与调用，不再被此前的测试白名单拦下。

不过对于不在这 7 款名单里的个人桌面端与自建项目，局面并没有放开：Google 官方人员 `Payal_Sharma2` 于 12 月 8 日在 [开发者论坛 #208483](https://discuss.ai.google.dev/t/requesting-oauth-client-authorization-for-generative-language-peruserquota-ideal-windows-desktop-ide/208483) 明确表示不开放自助审批，[论坛 #209101](https://discuss.ai.google.dev/t/requesting-oauth-client-authorization-for-generative-language-peruserquota-personal-gemini-client/209101) 实测未授权 Client ID 调 `createPerUserQuota` 仍会报 `404 “Method not found”`。Google 新发布的官方试点指南更明确写死：禁止在未列入名单的应用、非官方插件或代理里使用该权限，违者可能被永久收回该功能权限；同时不得跨端借用 Antigravity 令牌。另外 `https://aistudio.google.com/docs/connect-with-gemini` 目前仍返回 404，[Gemini API 更新日志](https://ai.google.dev/gemini-api/docs/changelog) 截至 12 月 8 日尚未录入该条。

<details>
<summary>展开查看 Google 官方试点指南、开发者论坛与 GitHub Issue 原文及译文</summary>

> Use your personal Google AI Ultra plan to access Gemini 4 models inside eligible third-party coding tools and agents. During this fixed 30-day pilot (through January 9, 2027), Ultra subscribers receive an added monthly allowance with zero impact on existing usage limits in the Gemini app, Google AI Studio, or Google Antigravity.

译文：使用个人 Google AI Ultra 订阅即可在符合条件的第三方编码工具和 Agent 中调用 Gemini 4 模型。在这场固定 30 天试点期间截至 2027 年 1 月 9 日，Ultra 订阅用户将获得一笔额外月度额度，且对 Gemini 应用、Google AI Studio 和 Google Antigravity 现有额度没有影响。

> No. Only connect your Google AI Ultra plan to the officially listed eligible apps on this page (Amp, fx from Vercel, Hermes Agent, omp, OpenClaw, OpenCode, and Pi). Using unlisted apps, unofficial plugins, or proxies violates our Terms of Service and may result in permanent loss of access to this feature. For any other coding tool, connect a Gemini API key.

译文：不支持。只可在该页面官方列出的合规应用中连接个人 Google AI Ultra 订阅，即 Amp、Vercel 出品的 fx、Hermes Agent、omp、OpenClaw、OpenCode 和 Pi。在未列出的应用、非官方插件或代理中使用该通路违反服务条款，可能导致永久失去该功能使用权限；其他编码工具请连接 Gemini API Key。

> Self-serve OAuth client allowlisting for generative-language.peruserquota and v1beta/interactions:createPerUserQuota is not publicly available for general third-party app onboarding.

译文：面向 `generative-language.peruserquota` 与 `v1beta/interactions:createPerUserQuota` 的自助 OAuth 客户端白名单目前并未面向一般第三方应用接入公开开放。

> Under the Google Antigravity Additional Terms of Service, third-party clients cannot use Antigravity consumer OAuth credentials or proxy Antigravity model endpoints.

译文：根据 Google Antigravity 附加服务条款，第三方客户端不得使用 Antigravity 消费端 OAuth 凭据，也不得将 Antigravity 模型端点用作代理后端。

> Google AI Ultra plan sign-in is now live for eligible Google AI Ultra accounts. The tester-only restriction behind `Error 403: access_denied` no longer applies, and no OpenClaw update is needed to sign in.

译文：Google AI Ultra 订阅登录现已向符合条件的用户正式开放，此前触发 `Error 403: access_denied` 的仅限测试人员限制已解除，无需更新 OpenClaw 即可直接登录。

> Google AI Ultra sign-in isn't open for general availability yet — we'll announce when it's available for everyone. Closing this in the meantime.

译文：来自此前 12 月 8 日 [NousResearch/hermes-agent#166172](https://github.com/NousResearch/hermes-agent/issues/166172) 试点放开前的历史记录：Google AI Ultra 登录功能尚未向所有用户全面开放，待全面开放时我们会另行公告，在此期间先关闭该 Issue。

</details>

### 3. Ultra 5x 与 20x 均可用，配额属于独立于既有三池的第四个共享月池

新版官方试点文档把订阅资格与配额池界线进一步写实了。首先在档位资格上，根据 [Google AI 订阅官方说明页](https://gemini.google/subscriptions/)，个人 Ultra 分为每月 99.99 美元的 `Google AI Ultra 5x` 与每月 199.99 美元的 `Google AI Ultra 20x` 两档，而新上线的试点指南仅要求个人 `@gmail.com` 账号下拥有有效 `Google AI Ultra` 独立订户或家庭组付费管理员资格，并未把入门档的 `5x` 挡在门外。这次我拿自己的 `Ultra 5x` 账号在 OpenCode 上直接登通并跑出正常响应，也实证了本轮试点面向全档个人 Ultra 开放，并非只有 20x 档才有权使用；至于 `5x` 与 `20x` 在这套第三方通道里的实际额度池是否同池等量或按档缩放，Google 目前尚未公布具体数字，我接下来也会开始高强度持续调用这组 Ultra 5x 配额，等摸清真实耐久度后再补充实测记录。另一方面，排除门槛依然明确：`Google AI Pro`、`Plus`、`Google Family` 家庭组里的非付费共享成员以及 `Workspace`、`Education`、`Google AI Ultra for Business` 账号全部不在试点名单内，同时新文档确认目前依然没有余量查询表，`A usage meter is coming soon`。

其次是不少朋友关心的配额池归属问题：这笔试点额度到底是不是独立于原有体系之外的第四个池子。前文第 1 节已经梳理过，Ultra 订户原本名下对应三个各自结算的配额池，分别是消费端 `Gemini Apps`、`Google AI Studio` 以及作为主力高周限额编程平台的 **Google Antigravity**。对照官方试点指南与 Google DeepMind 公告的原文措辞来看，Google 反复将这次试点配额定义为 `added monthly allowance`、`separate monthly allowance` 与 `one shared monthly third-party quota allowance`，并且明文承诺对 Gemini App、Google AI Studio 和 Antigravity 的既有额度做到 `zero impact` 与 `without touching your core Google AI limits`。从这一整组并列且排他的官方表述可以直接推断：这次试点划出来的确实是一笔**独立于既有三个池子之外的第 4 个月度配额池**。在 OpenCode 或 Hermes 里把这第 4 个池子用到限流时，消费端网页、AI Studio 与 Antigravity 的原有配额都不会被连带扣减；不过反过来，第 4 个池子内部并没有按工具分仓，Amp、fx、Hermes Agent、omp、OpenClaw、OpenCode、Pi 这 7 款工具以及 `Hydrogen`、`Neon`、`Carbon`、`3.5 Flash-Lite` 全部试点模型都共用这一份月度第三方共享池，用光后只能改接 Gemini API Key，官方同时也明确重度日常编程的主力依然留给周限额更高的 Google Antigravity。

<details>
<summary>展开查看官方试点资格、独立第 4 配额池与余量状态原文及译文</summary>

> Connecting an eligible third-party app requires a personal Google AI Ultra subscription on a personal Google Account (`@gmail.com`) held directly by the individual subscriber or the paying family plan manager. Shared Google Family group plans are not eligible during the pilot.

译文：连接合规第三方应用需要由个人订户本人或家庭组付费管理员名下的个人 `@gmail.com` Google 账号持有有效 Google AI Ultra 订阅；试点期间共享的 Google Family 家庭组成员不具备资格。

> For heavy, everyday coding, Google Antigravity remains the primary home for your Google AI Ultra plan, with our highest weekly usage limits and deepest Gemini 4 integration. During this pilot, you receive an added monthly allowance so you can try Gemini 4 models in eligible third-party coding agents without touching your core Google AI limits.

译文：面对高强度的日常编码场景，Google Antigravity 依然是 Google AI Ultra 订阅的核心阵地，拥有最高的每周使用限额与最深度的 Gemini 4 集成；而在本次试点期间，你会获得一笔额外增加的月度额度，用于在不触动核心 Google AI 既有额度的前提下在合规第三方编码 Agent 中体验 Gemini 4 模型。

> Ultra subscribers receive a separate monthly allowance to try our latest Gemini 4 models in eligible apps — with no impact on existing usage limits in Google Antigravity, the Gemini app, or Google AI Studio.

译文：摘自 Google DeepMind 官方博客公告：Ultra 订阅用户将获得一笔独立划出的月度额度，用于在合规应用中体验最新的 Gemini 4 模型，对 Google Antigravity、Gemini 应用或 Google AI Studio 的现有使用限额没有影响。

> **One shared pool across eligible apps and models**: All available models and connected eligible apps draw from one shared monthly third-party quota allowance.

译文：合规应用与模型共用单一共享池，所有可用模型与已连接的合规应用均从同一份月度第三方配额额度中扣减。

> No. Usage in eligible third-party apps draws from an added monthly allowance shared across Amp, fx from Vercel, Hermes Agent, omp, OpenClaw, OpenCode, and Pi. Hitting a limit in an eligible app has zero impact on your existing usage limits in the Gemini app, Google AI Studio, or Google Antigravity.

译文：针对“第三方应用用量是否计入 Gemini 应用、Google AI Studio 或 Google Antigravity 限额”的官方问答：不会计入，在合规第三方应用中的用量是从一笔额外增加的月度额度中扣除，该额度在 Amp、Vercel 出品的 fx、Hermes Agent、omp、OpenClaw、OpenCode 与 Pi 之间共享，在合规应用中触及上限对 Gemini 应用、Google AI Studio 或 Google Antigravity 的既有使用限额没有任何影响。

> A usage meter is coming soon. All available models and connected eligible apps share one monthly third-party quota allowance. If you use up your allowance, connect a Gemini API key at any time to continue.

译文：用量指示表即将推出。所有可用模型与已连接的合规应用共享同一份月度第三方配额额度；用尽后可随时改接 Gemini API Key 继续使用。

> An active Google AI Ultra subscription on a personal Google Account (view Google AI plans). Non-Ultra subscriptions (such as Google AI Pro) are not eligible for plan sign-in.

译文：个人 Google 账号上需拥有处于有效期的 Google AI Ultra 订阅。非 Ultra 订阅例如 Google AI Pro 不具备使用该方案登录的资格。

> A fork's own client will not receive Google AI Ultra plan access unless Google approves it

译文：除非获得 Google 批准，否则分支或衍生项目自建的客户端不会拿到 Google AI Ultra 订阅接入权限。

</details>

### 4. 即使官宣落地 30 天试点，数据依然按免费服务条款处理

Google 新上线的试点说明页亲自证实了这一点：无论你是不是每月付费订阅的 Ultra 用户，通过这 7 款试点工具发出的请求在数据隐私上全部遵循 `Gemini API Additional Terms of Service` 里的 **`Unpaid Services`**，提示词、代码上下文与工具调用可能被记录用于产品和模型改进并由人工审阅，官方明文要求不得用来传输涉密或受监管企业代码；想要商用数据保护，仍必须换回关联 Google Cloud Billing 的付费 API Key。不过同时官方也划清了授权边界：该 OAuth 连接仅授予推理权限，不会读取 Gmail、Google Drive、Gemini 网页对话或 Cloud Billing 数据。

<details>
<summary>展开查看官方试点数据条款与 Unpaid / Paid Services 条款原文及译文</summary>

> *   **Data terms**: Requests made with your Google AI Ultra plan in eligible third-party apps follow the [Gemini API Additional Terms of Service for Unpaid Services](https://aistudio.google.com/docs/terms#unpaid-services). Prompts, code context, tool calls, and responses may be logged and used to improve and develop Google products and models.
> *   **Commercial data governance**: Do not send confidential or regulated enterprise code using a personal Google AI Ultra plan. Connect a paid [Gemini API key](https://aistudio.google.com/apikey) backed by Google Cloud Billing under the [Paid Services terms](https://aistudio.google.com/docs/terms#paid-services) instead.

译文：数据条款方面，在合规第三方应用里通过 Google AI Ultra 订阅发出的请求适用 `Gemini API` 的 `Unpaid Services` 附加服务条款，提示词、代码上下文、工具调用和回复可能会被记录并用于改进与开发 Google 产品及模型。商业数据治理方面，切勿通过个人 Google AI Ultra 订阅发送机密或受监管的企业代码，请改用关联 Google Cloud 结算账号并适用 `Paid Services` 条款的付费 Gemini API Key。

> Any Services that are offered free of charge like direct interactions with Google AI Studio or unpaid quota in Gemini API are unpaid Services (the "**Unpaid Services**").
>
> When you use Unpaid Services, including, for example, Google AI Studio and the unpaid quota on Gemini API, Google uses the content you submit to the Services and any generated responses to provide, improve, and develop Google products and services and machine learning technologies, including Google's enterprise features, products, and services, consistent with our Privacy Policy.
>
> To help with quality and improve our products, human reviewers may read,annotate, and process your API input and output. Google takes steps to protect your privacy as part of this process. This includes disconnecting this data from your Google Account, API key, and Cloud project before reviewers see or annotate it. **Do not submit sensitive, confidential, or personal information to the Unpaid Services.**

译文：摘自 Effective March 23, 2026 版 [Gemini API Additional Terms of Service](https://ai.google.dev/gemini-api/terms#unpaid-services)：任何免费提供的服务例如直接使用 Google AI Studio 或 Gemini API 中的免费额度都属于未付费服务，简称“Unpaid Services”。当你使用 Unpaid Services 时，Google 会遵循隐私政策，使用你提交给服务的内容及生成的回复，来提供、改进并开发 Google 产品、服务及机器学习技术，这同样包括 Google 的企业级特性、产品与服务。为保障质量与改进产品，人工审核员可能会阅读、标注并处理你的 API 输入与输出；Google 会在这一流程中采取隐私保护措施，包括在审核员看到或标注数据前将这部分数据与你的 Google 账号、API Key 及 Cloud 项目解除关联。切勿向 Unpaid Services 提交敏感、机密或个人信息。

> Your access to Gemini API is a "Paid Service" only when accessing the API through a Cloud Project associated with an active billing account.

译文：仅当你通过已关联有效结算账号的 Cloud 项目访问 Gemini API 时，你对 Gemini API 的访问才属于“Paid Service”。

</details>

### 5. 与我们日常消费端通道的条款对照

不少人只知道 30 天官方试点走了 `Unpaid Services`，却不清楚消费端本身的数据条款处于什么位置。核对 [Gemini Apps Privacy Hub](https://support.google.com/gemini/answer/13594961?hl=en) 与 [Google Antigravity Additional Terms of Service](https://antigravity.google/terms/) 可知：消费端个人账号默认同样会把对话用于模型改进与人工抽审，区别在于消费端网页、App 与 Antigravity 官网明文留出了关闭训练与无痕会话开关，而官方 30 天试点划入 `Unpaid Services` 后没有提供对应开关。以下折叠栏附上了两份条款的对应原文；下文表格则直接汇总四条通道的现实差异。

<details>
<summary>展开查看消费端 Gemini Apps 隐私中心与 Antigravity 服务条款原文及译文</summary>

> Your future chats won’t be used to train generative AI models, unless you provide feedback. Future chats will be reviewed and used to improve Google services in other ways, and to protect Google, its users, and the public. Chats reviewed by service providers are separated from your account and kept for up to 3 years.

译文：除非你主动提交反馈，否则你之后的对话不会被用于训练生成式 AI 模型。不过之后的对话仍会被审阅并用于以其他方式改进 Google 服务，同时用于保护 Google、用户与公众；经服务提供商人工审阅过的对话会在与你的账号剥离后最多保留 3 年。

> Temporary chats and chats you have when your History setting is off are retained with your account for around two months and used to:
>
> *   respond to you, using the last 24 hours of your chat as context, and
> *   help protect Google, our users, and the public. For example, Google stores your chats with your account for around two months so they are available in case of a potential system failure.
>
> Temporary chats are not used to train Google’s AI models. If History is off and you don’t submit feedback, Google also does not use your future chats to train generative AI models.

译文：无痕临时对话以及在你关闭 History 设置后的对话，仍会随你的账号保留大约两个月，用于使用最近 24 小时对话作上下文给你回复，以及保护 Google、用户与公众，例如防止潜在系统故障时仍可回溯保护；临时对话不会被用于训练 Google 的 AI 模型，而在关闭 History 且不提交反馈时，Google 也不会拿你之后的对话去训练生成式 AI 模型。

> **We use Interactions to evaluate, develop, and improve Google and Alphabet research, products, services and machine learning technologies.** Interactions are collected and used in accordance with this Agreement and the Privacy Policy. Google employees and contractors may access, view, review and use Interactions. Please don’t submit confidential information or any data you wouldn’t want a reviewer to see or Google to use to improve our products, services and machine-learning technologies. If you don’t want your Interactions used in this way, navigate to settings to change your preference on how such data is used. Even when your Telemetry is toggled off, Google still uses your data to provide the service, process any feedback and help keep Antigravity safe.

译文：我们会使用你的交互数据来评估、开发并改进 Google 与 Alphabet 的研究、产品、服务及机器学习技术，且 Google 员工与承包商可能会查看、审阅并使用这些交互数据，切勿提交机密信息或不希望审阅人员看到的数据。如果你不希望交互数据被以这种方式使用，可以前往设置修改对应的数据使用偏好；即使关闭遥测 Telemetry，Google 仍会使用你的数据以提供服务、处理反馈并保障 Antigravity 安全。

> Do not abuse, harm, interfere with, or disrupt the Service. This includes, but is not limited to: (a) using entitlements or credentials (such as OAuth tokens) provided by the Antigravity service directly within third-party software, tools, or services outside the official Antigravity runtime; (b) modifying or bypassing the Antigravity runtime, or repurposing the Antigravity harness to act as a raw model proxy for an external agent loop or inference backend; or (c) sharing, pooling, or reselling individual entitlements across multiple users.

译文：不得滥用、损害、干扰或破坏本服务，包括但不限于：不得在官方 Antigravity 运行时之外的第三方软件、工具或服务中直接使用 Antigravity 服务提供的权限或 OAuth 令牌等凭据；不得修改或绕过 Antigravity 运行时，也不得将其改造为面向外部 Agent 循环或推理后端的原始模型代理；不得跨多用户共享、拼池或转售个人权限。

</details>

| 对比维度 | 官方 Paid Tier API Key | 官方 30 天 Ultra 试点 `peruserquota` | 消费端官方途径 `Gemini Apps` 与 `Antigravity` | 消费端非官方网关接入 |
| :--- | :--- | :--- | :--- | :--- |
| 订阅门槛与周期 | GCP 绑有效结算账号 | 个人 Ultra 含 5x 与 20x 独立订户及家庭付费主号，试点至 2027-01-09 | Free 到 Ultra 个人及合规商业账号 | Free 到 Ultra |
| 是否默认训练模型 | 否，走 GCP Paid 条款 | 是，强制 `Unpaid Services` 且无关闭开关 | 默认开启，但设置里可关闭训练或用临时会话 | 本网关 Robin 模式默认开启 `temporaryChat`，按消费端规则对应无痕不入训练集 |
| 关训练后的留存与审阅 | 按 GCP 付费与可选 ZDR 策略 | 无法关闭，官方明文警告勿传机密代码 | 仍留存约 2 个月，人工审阅片段剥离留存最长 3 年 | 依消费端规则仍保留约 2 个月及安全抽审，另加非官方协议风险 |
| 配额可观测与独立性 | 控制台与响应头可查 | 独立于消费端、AIS 与反重力的第 4 个共享月池，余量表即将上线，7 天重登加本机绑定 | 官方周期动态限额 | 可统计分档百分比，但接口易变 |
| 合规与可用状态 | 开放支持第三方开发者 | 已向 7 款合作编码工具开闸，未开大众自助白名单且严禁非名单代理 | 仅限官方客户端使用 | 存在限流、协议失效及违规停权风险 |

具体到我们自己的 `cortico-provider-gemini-gateway`，代码在 `robin` 预设与默认参数里都打开了 `temporaryChat: true`，会在消费端请求载荷里写入 `field 31 = 1` 无痕标记，只有切到官方 API Key 模式才会置为 `false`。按照 Google 官方现行消费端规则，带无痕临时标记的对话不写入历史列表，也不用于训练生成式 AI 模型；因此在“避免默认拿去喂训练集”这一点上，这套默认开启无痕的消费端网关确实比强制锁定 `Unpaid Services` 的官方 30 天试点更保守。

但这里依然要把两道事实边界讲实：第一，不入训练集不等于零留存或无人抽审，按照 Google 官方隐私说明，无痕对话仍会在账号下保留大约两个月用于响应与安全防护，经安全机制抽中的片段脱离账号后最长仍可留存 3 年；第二，网关走的是非官方消费端协议，服务端如何对待第三方发出的无痕位缺少正式 API 合同担保，也不像绑定结算账号的 Paid Tier API Key 那样受 GCP 商业条款或 ZDR 约束。所以把这套默认无痕网关用于日常使用并不在默认训练池里，但碰到密钥、核心商业代码或强保密场景，仍然应该切回带结算账号的 Paid Tier API Key；至于代码层后续只需先为 DPoP 与 `createPerUserQuota` 预留接口，等官方真的在 1 月 9 日试点结束后向普通开发者放开申请再做可选扩展即可。

:::important[第六节重点结论：Ultra 5x 与 20x 均可用并单开第 4 共享月池，但未开一般开发者且仍套免费隐私条款]
Google 已经向 Amp、fx、Hermes Agent、omp、OpenClaw、OpenCode 和 Pi 放开 30 天 Ultra 订阅试点，且结合官方表述与我们在 OpenCode 上的实测，个人 Ultra 5x 与 20x 均可接入，配额也构成独立于消费端、AI Studio 和 Antigravity 之外的第 4 个共享月度池。不过非名单工具与代理仍属明文禁区，家庭组共享成员、Pro 订户与企业账号均被排除，余量表及 5x 与 20x 是否存在容量差异有待后续实测补齐，数据也依然强制适用不可关闭训练的 `Unpaid Services`。相比之下，我们的网关在消费端默认开启 `temporaryChat: true` 按官方无痕规则可避开模型训练，但仍有约两月基础留存以及非官方接入风险，关键隐私工作流仍应使用绑定结算账号的付费 API。
:::

## 七、写到最后

把消费端抓包、24.5 小时本地遥测与官方新接口文档汇总核实一遍后，原本靠体感争论的许多结论都有了直接证据。如今像抓包解析、统计脚本和回归测试这些繁琐体力活大半都能交给 AI 搭架子，值得亲手把握的是遇异常时拿真实数据和官方文档交叉印证的耐心；哪怕只是想统计自己常用的模型在某一时段到底省了多少额度，也很值得单独跑一次记录对照。关于初学者如何上手接触 Gemini、以及本文这几个渠道在实际用法上的具体差别，我们留到下一篇《认识 Gemini》再细聊。

相关实现和改动记录都放在公开仓库里，如果你也遇到过更少见的 Gemini 帧序、隐式缓存或白名单实测结果，欢迎直接在评论区或群里分享日志一起对照。

::github{repo="Unnori/cortico-provider-gemini-gateway"}
