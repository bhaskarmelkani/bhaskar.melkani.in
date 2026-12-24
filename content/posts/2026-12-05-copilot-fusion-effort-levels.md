---
title: "Choosing an effort level instead of a model: what GitHub Copilot Fusion changes for teams"
date: 2026-12-05
summary: The mix you tested can change, and the reviewer has to read diffs as if no model already did.
image: images/posts/copilot-fusion-effort-levels.webp
imageAlt: "Illustration: Models A, B and C feeding into one response, with effort levels Standard, High and Max, and Max selected."
source: https://x.com/bhaskarmelkani/status/2129254342368903410
---

For a long time, the first decision in any AI coding task has been which model to use. Many of us built habits around it: one model for quick edits, another for a hard bug, a second opinion from a different one when a change looks risky. GitHub Copilot Fusion takes that habit and moves it inside the product. You say how much effort a task deserves, and Fusion picks the models.

I covered Fusion's benchmark numbers in my last post on it. This piece is about the other half, what it means for the people who build and review with it.

# What Fusion is, in plain English

Fusion is not a new model. GitHub's docs describe it as a runtime model router and orchestrator. You select it in the model picker, and for each request it decides which models to use and how to combine them, then hands back a single response.

You choose an effort level: Standard, High or Max. For each task, Fusion scores what is being asked on reasoning, code generation, debugging and tool use, then picks the most efficient way of working that still meets the quality bar for that level. There are three ways it can work:

- **Single:** one model does the task.
- **Cascade:** an efficient model drafts, and a judge decides whether to accept the draft or escalate to a stronger model.
- **Critique:** one model drafts, other models review it in parallel, and the first model revises using their feedback.

![Diagram of how Copilot Fusion handles a task. A router scores the prompt, then picks Single, Cascade or Critique, and all three lead to one response.](../images/posts/copilot-fusion-patterns.webp)

This is close to what a careful developer does by hand. GitHub says as much: developers already coordinate models manually, choosing one, asking another to review, or escalating a hard problem, and Fusion moves that into the runtime. It began as Project HydraFusion, a research preview GitHub announced on 4 September.

# What the numbers say, and what they don't

Two sources are worth keeping apart.

Artificial Analysis is an independent benchmark. On its Coding Agent Index v2.1, Fusion Max scores 60 at $4.13 per task. Claude Code with Fable 5.2 at xhigh scores 58 at $15.47, and Claude Code with Opus 5.5 costs $12.61 per task. Artificial Analysis also notes that these are pay-per-token API costs, not subscription prices, and that $4.13 is still above the median of $2.14 across the agents it tests. Fusion also trails on parts of the index: 46 against 49 for Fable 5.2 on FrontierCode, and 63 against 68 for Devin Fusion on SWE-Atlas-QnA.

One detail I find useful is that Artificial Analysis also ran two single cheap models in the same Copilot setup. GLM-5.3-Flash at max effort scored 35 at $0.47 per task, and GPT-6 Luna at max scored 21 at $0.16. My reading is that the 60 does not come from simply choosing cheap models. It comes from knowing when a cheap model is enough, and GitHub's October changelog lists frontier models such as Claude Opus 5.5 and GPT-6 Astra in the pool.

![Chart of Coding Agent Index score against cost per task. Copilot Fusion Max scores 60 at $4.13, Gemini 4 Neon 59 at $6.86, Devin Fusion 58 at $8.75, Claude Code with Fable 5.2 58 at $15.47, GLM-5.3-Flash 35 at $0.47 and GPT-6 Luna 21 at $0.16.](../images/posts/copilot-fusion-score-cost.webp)

GitHub's own tests are a different thing. Against Opus 5, its best tuned configuration scored 4.9 points higher on TerminalBench 2.1 at 67% lower estimated cost, 1.5 points lower on DeepSWE at 36% lower cost, and 0.1 points lower on its internal CheckpointBench at 65% lower cost. GitHub says it tuned the routing policy across those evaluation sets, and that it still needs to validate the results on real developer workloads. So I read them as promising, run by the vendor, and tuned on the benchmarks they report. The two sets of results use different benchmarks and different baselines, so I would not add them together.

# What changes when you stop choosing the model

**The thing you test keeps moving:** GitHub's docs say the execution patterns and the model pool may change over time, and that the pool changes as new models arrive. A result we measured last month can stop describing next month's Fusion. We should rerun our own tasks on a schedule and write down the date.

**The same name can mean a different mix:** Fusion only uses models your plan and your administrators allow. If a model that Max needs is disabled, Max does not show up in the picker, and if none are available, Fusion does not appear at all. My inference is that two teams can both say they use Fusion Max and be running different combinations.

**Cost becomes a range:** There is no separate Fusion fee, and you pay each model's standard rate. High and Max can use more than one model for a task, so a task may use more credits than it would on Standard. Until 31 December 2026, paid plans also get a 30% discount on model costs with Fusion, so any comparison made this month flatters it. We should compare again in January. The docs say you can hover over the effort level under a response to see which models ran, which means the information exists, and we should capture it.

**More happens out of sight:** Fusion shows progress, but only the final response, because drafts may be revised or discarded. The docs add that if Fusion discards a draft, file edits the draft already made in your workspace are not undone automatically, so changes need a review before commit. GitHub's own preview post calls waiting without enough visibility a real trade-off. In practice that means working on a branch and reading the diff.

# Where the human fits

This is my view, not something I can measure. With Critique, models review a model's work, and then a person reviews the result. My guess is that knowing a second model already looked at a change can make a tired reviewer skim. That cost does not show up in a bill or a benchmark. It lands on the person reading the diff.

The effort level is also the one decision Fusion leaves with us on every prompt. It asks for a judgement about how much a task deserves, which is a different skill from knowing which model is good at what. Some teams will need to practise it on purpose.

# What I take from this

The model used to be the thing we chose, and we could point at it when something broke. With Fusion, what we choose is a promise about quality and cost per task. We should hold that promise to our own checks: our own tasks, a record of which models ran, and a person who reads the change as carefully as if no model had reviewed it.

*This started from [Nicolas Bustamante's explanation of how the Fusion router works](https://x.com/nicbstme/status/2128921865544671590). He works on AI at Microsoft, according to his profile.*
