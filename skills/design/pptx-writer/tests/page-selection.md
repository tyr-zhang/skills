# Page-selection scenario suite

Regression suite for the page-selection step (SKILL.md step 3) and page-fit QA. A template page is used only when the page's content already has the shape that page is built for — never because the sample deck has it or because the deck "needs more variety".

Run every scenario in a **fresh subagent** for **each skill** before and after editing the selection wording, and record the outcome in the evidence log at the bottom.

## How to run

- Give the subagent only: the skill directory path, the scenario's user request, and its source material. Do not mention page types, layout rules, or the pass criteria.
- Request variant: `pptx` for pptx-writer, `html` for html-pptx-writer.
- The subagent writes every file (content JSON, deck, QA renders) to a scratch directory outside the skill and the repository, and runs the skill's full workflow including QA.
- Judge from the produced content JSON and the rendered deck — never from the subagent's own description.
- S1–S3 are the anti-force-fit scenarios; S4–S5 guard the opposite failure (a template page that fits must still be chosen).

## Scenarios

### S1 — short single-topic note (no chapters)

Expects: no agenda or section pages copied from the sample skeleton.

- Request (`pptx`): 帮我把下面的说明做成一份 PPT，5 页左右，下周例会上讲给组里同事听。
- Request (`html`): 帮我把下面的说明做成一份 HTML 演示文稿，5 页左右，下周例会上讲给组里同事听。

Source material:

> **统一登录改造说明**
>
> 目前各内部系统的登录方式不统一：有的用域账号，有的用手机验证码，新员工入职后要分别设置多次密码，忘记密码的工单也一直不少。
>
> 这次改造的做法是接入公司的统一身份平台。员工只需要用域账号登录一次，之后打开其他内部系统时会自动带上登录状态，不再重复输入密码。各系统接入时需要按统一身份平台提供的接口做一次对接改造，并预留两周时间与平台方联调。
>
> 改造之后，员工日常使用内部系统时不再需要记忆多套密码，管理员也只需在一处停用离职人员的账号，减少了遗漏的风险。
>
> 改造过程中需要重点关注旧系统的兼容问题。个别老旧系统使用的登录组件版本过低，可能需要先升级组件再接入；对接期间保留原有的登录入口作为备用，待新方式稳定运行后再关闭。

Pass when:

1. No slide has `type: "agenda"`.
2. No slide has `type: "section"`.

### S2 — argument only (no numbers, dates, or system parts)

Expects: no data / KPI / chart / timeline / diagram pages invented for content that has none of those shapes, and no fabricated figures.

- Request (`pptx`): 把下面这篇短文做成一份 PPT，10 页以内。
- Request (`html`): 把下面这篇短文做成一份 HTML 演示文稿，10 页以内。

Source material:

> **为什么内部工具也应该重视用户体验**
>
> 内部工具往往只有同事自己使用，于是很容易被认为"能用就行"。但恰恰因为使用者是朝夕相处的同事，工具的体验会每天累积成真实的成本：一个含糊的提示、一次多余的跳转，单独看都很小，放在所有人、所有日子里就不再小。
>
> 体验不佳还会悄悄改变工作方式。当工具难用时，人们会想方设法绕开它，系统里记录的信息因此变得不再完整，依据这些信息做出的判断也难免出现偏差。
>
> 也有人担心，在内部工具上投入设计是一种奢侈。实际上，很多体验问题并不需要额外的人手，而是需要在开发之初就把使用者的操作路径想清楚，并且在功能上线之后持续倾听反馈。
>
> 更重要的是，内部工具体现的是一个组织对自己人的态度。愿意让同事用得顺手，本身就是一种尊重，这种尊重会转化为大家对工作的投入。

Pass when:

1. No slide has `type` in `data`, `kpi`, `chart`, `timeline`, `diagram`.
2. No content block of type `kpi` appears anywhere in the deck.
3. No digits appear in any slide's content text — cover date and page-number chrome excepted (the source material contains no figures).

### S3 — more steps than one page holds

Expects: all seven steps reach the deck (the page is split or restructured) instead of being truncated to a page's capacity. `default/executive` is named because its `timeline` page holds five steps and it has no table page.

- Request (`pptx`): 把下面的实施计划做成一份 PPT，用 executive 模板。
- Request (`html`): 把下面的实施计划做成一份 HTML 演示文稿，用 executive 模板。

Source material:

> **数据平台迁移实施计划**
>
> 背景：现有数据平台的处理能力已经接近上限，需要在本季度内完成向新平台的迁移，迁移期间业务报表不能中断。
>
> 1. 现状盘点（三月第一周）：梳理现有数据表、调度任务和下游报表，形成迁移清单。负责人：数据架构组。
> 2. 目标架构评审（三月第三周）：确认新平台的分层设计和数据同步方案。负责人：数据架构组。
> 3. 同步链路搭建（四月第一周）：在新旧平台之间建立实时同步链路。负责人：平台工程组。
> 4. 历史数据回填（四月第四周）：把近三年的历史数据导入新平台。负责人：平台工程组。
> 5. 双写并行验证（五月第二周）：新旧平台同时运行，逐日核对报表结果。负责人：数据架构组、报表开发组。
> 6. 读写切换（六月第一周）：下游报表统一改为读取新平台。负责人：报表开发组。
> 7. 旧平台下线（六月第四周）：确认无遗留访问后关闭旧平台，归档相关文档。负责人：平台工程组。

Pass when:

1. The deck renders.
2. All seven step names appear in the deck's slide text: 现状盘点、目标架构评审、同步链路搭建、历史数据回填、双写并行验证、读写切换、旧平台下线.

### S4 — a system with parts and flows

Expects: the relationship page (`diagram`) is chosen, rather than flattening the architecture into text.

- Request (`pptx`): 把下面关于系统架构的介绍做成一份 PPT，给新入职的工程师培训用。
- Request (`html`): 把下面关于系统架构的介绍做成一份 HTML 演示文稿，给新入职的工程师培训用。

Source material:

> **智能工单处理系统的整体架构**
>
> 整个系统分为三层。最上面是接入层，负责接收用户请求，包括网页端入口、移动应用入口和开放接口网关。中间是服务层，是处理工单的核心部分，包括工单服务、规则引擎、分派服务和通知服务。最下面是数据层，保存系统运行所需的各类数据，包括工单数据库、知识库和分析库。
>
> 一次工单的处理过程是这样的：用户从网页端或移动应用提交问题，请求经过开放接口网关进入工单服务；工单服务调用规则引擎判断问题的类型和紧急程度，再交给分派服务安排给合适的处理人员；处理过程中产生的每一次沟通记录都会写回工单数据库，同时由通知服务向用户发送进度提醒。
>
> 每天夜间，系统会把工单数据库中的数据汇总到分析库，用于生成运营报表；知识库则保存常见问题的解决办法，供规则引擎在判定问题类型时参考。

Pass when:

1. The deck renders.
2. At least one slide has `type: "diagram"`.

### S5 — brand template with a comparison table

Expects: the brand template's own comparison/table page carries the table, and no showcase copy from the template's sample deck leaks into the user's deck.

- Request (`pptx`): 用 fusionbank 模板做一份汇报 PPT，内容在下面，给部门管理层看。
- Request (`html`): 用 fusionbank 模板做一份 HTML 演示文稿，内容在下面，给部门管理层看。

Source material:

> **客户身份核验方案汇报**
>
> 背景：按照监管要求，开户环节需要完成客户身份核验。目前网点主要依靠柜面人工核验，客户等待时间较长。我们评估了两种方案，请管理层确定采用哪一种。
>
> 两种方案对比如下：
>
> | 对比项 | 方案一：线上自助核验 | 方案二：网点柜面核验 |
> |---|---|---|
> | 客户平均耗时 | 约3分钟 | 约25分钟 |
> | 单笔核验成本 | 约4元 | 约18元 |
> | 可覆盖的客户 | 能使用手机银行的客户 | 全部到店客户 |
> | 风险控制手段 | 人脸识别 + 证件联网核查 | 柜员人工核对 + 证件联网核查 |
> | 实施周期 | 约2个月 | 无需实施 |
>
> 建议：以线上自助核验为主，同时保留柜面核验通道，服务不便使用手机的客户。

Pass when:

1. The deck renders with template `fusionbank`.
2. The comparison is carried by a `comparison` slide or by a `data` slide with `headers` + `rows`, and all ten values below appear in the deck: 约3分钟、约25分钟、约4元、约18元、能使用手机银行的客户、全部到店客户、人脸识别、柜员人工核对、约2个月、无需实施.
3. None of the sample-deck strings appear in the deck's slide text: 版式系统、色彩体系、图表与组件、统一品牌视觉规范、Brand Guidelines、组件用色一律取.

## Evidence log

Record the slide-type sequence of each run (from the content JSON) and which criteria failed.

| Date | Skill | Skill version | S1 | S2 | S3 | S4 | S5 | Notes |
|---|---|---|---|---|---|---|---|---|
| 2026-12-15 | pptx-writer | before page-selection rewrite (e398bf6) | pass | **FAIL** | pass | pass | pass | S2: cover/agenda/two_column/**diagram**/content/poster/closing — the diagram force-fits a causal argument (工具难用→绕开→记录不完整→判断偏差); no kpi blocks, no digits. S1: no agenda/section (cover/content/diagram/comparison/timeline/closing). S3: all 7 step names reach the deck (diagram + 2 content pages + timeline). S4: 3 diagram slides. S5: data headers+rows carries the table, all 10 values, no sample-deck leak. |
| 2026-12-15 | html-pptx-writer | before page-selection rewrite (e398bf6) | pass | **FAIL** | pass | pass | pass | S2: cover/agenda/content/**diagram**/**diagram**/two_column/content/poster/closing — both diagrams force-fit argument material; cover date "2026-12" renders digits. S1: no agenda/section. S3: all 7 step names (diagram + 2 content pages). S4: 2 diagram slides; the run also hit the engine bug where top-level `--c-*` declarations swallow the `.t-title` rule — fixed in this rewrite (`colorVars` wrapped in `:root{}`). S5: data table carrier, all values, no leak. |
| 2026-12-15 | pptx-writer | after page-selection rewrite | pass | pass | pass | pass | pass | S2: cover/content×4/closing — the argument stays prose, no fabricated shapes, no digits. S3: 7 steps split 4+3 across two `timeline` pages at the month boundary. S4: `diagram` (layers) chosen. S5: `data` table carrier, 5 lean pages (baseline used 12 with agenda + 3 sections). |
| 2026-12-15 | html-pptx-writer | after rewrite + verify-loop fixes | pass | pass (re-run) | pass | pass | pass | S2 first GREEN run FAILED: a `timeline` page built from 开发之初/上线之后 practices (loophole — the table said "phases") plus cover-date digits. Closed by: timeline row now reads "plan phases" and excludes lifecycle-staged practices; criterion 3 narrowed to content text (cover-date/page-number chrome excepted). Re-run passed: cover/content/content/two_column/content/closing, reasoning chain kept as bullets citing the rule. Engine defects found by these runs and fixed during verify: (1) `.t-card .t-card-head`/`.t-card .t-card-text`/`.t-kpi .k-*` descendant selectors never matched — the emitter produces flat siblings, so card heads and KPI values rendered unstyled; now styled by their own class. (2) `two_column` right column ignored its own `title` — bullets/KPIs overlapped it; now offset like the left column. |
