---
title: "Harness Adapters: Does Your Model Know Its Kitchen?"
date: 2026-12-18
summary: Why a model's results depend on the harness it runs in, and how to test a model switch before you make it.
image: images/posts/harness-adapters.webp
imageAlt: "Illustration: of 89 coding tasks with an hour per try, the base model solved 50 and the same model with a harness adapter solved 63. The adapted model reached the base score in 25 minutes."
---

Coding agents mostly get the job done these days. When we want one to be faster, cheaper or better at hard tasks, the first thing we change is the model.

We rarely give as much thought to the harness, the software the model runs in, such as Claude Code or OpenCode.

Hugging Face recently ran two experiments to find out how much a model benefits from practising in the harness it’ll use later.

# A good cook in someone else’s kitchen

Put a good cook in a kitchen they’ve never seen. They open four drawers to find a knife and don’t know the oven runs hot. With two hours until dinner, nobody notices. With guests already at the table, every minute counts.

The model is the cook. The harness is the kitchen. It gives the model instructions, runs the tools it calls and manages what stays in context.

Hugging Face let the model practise inside the harness, trying each coding task several times. Fixes that passed the tests scored higher, with a small bonus for using fewer tool calls.

They kept the model’s own weights frozen. What it learned from that practice went into a small set of extra weights called a harness adapter.

# Fewer tool calls, higher pass rates

In [November’s experiment](https://huggingface.co/blog/harness-adapters-at-scale), Hugging Face trained separate adapters for Qwen3.8-27B in Pi, OpenCode and Hermes Agent.

In Pi, the base model solved 20 of 50 hard SWE-bench Pro tasks. With the adapter, it solved 32. On the tasks both solved, the adapted model made 60% fewer tool calls.

Both runs had thinking turned off. When the team switched it on for the base model alone, it solved 37. In this case, changing one setting did more for the pass rate than training an adapter. The adapter still saved work, though: with thinking on, the three adapters merged into one also solved 37, and made fewer tool calls.

# Same score, less than half the time

In [December’s experiment](https://huggingface.co/blog/harness-adapters-for-all), the team tested Inkling-2-Mini in Pi at high reasoning effort. Each of the 89 Terminal-Bench 2.1 tasks got three tries and counted as solved if any one passed.

- With an hour per try, the base model solved 50 tasks and the adapted model solved 63.
- When the team reran the timed-out attempts with four hours per try, the gap shrank to just three tasks, within the margin of error.
- What caught my attention in the [full results](https://huggingface.co/harness-hub/Inkling-2-Mini-pi-adapted) was that the adapted model matched the base model’s one-hour score in 25 minutes.

On the 33 tasks both versions solved every time in the four-hour run, the adapted model used 22% fewer tool calls and 38% fewer output tokens.

On a timed benchmark, being late and being wrong can both earn you a zero.

**A benchmark score belongs to a model, a harness and a budget together.**

# Non-Claude models in Claude Code

I keep coming across the idea of running non-Claude models in Claude Code through a proxy such as LiteLLM. It can be made to work, because the proxy translates the requests, but Anthropic’s [docs](https://code.claude.com/docs/en/llm-gateway) say it doesn’t support routing Claude Code to non-Claude models through any gateway. My advice: stick with the defaults unless you really know what you’re doing.

Hugging Face fitted the model to the harness. Anthropic fits the harness to the model, and refits it for each one. For Opus 5 and Fable 5, it [removed over 80% of Claude Code’s system prompt](https://claude.dev/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models/) with no measurable loss on its coding evaluations, because rules written for older models had started to get in the way. A different model walks into a kitchen laid out for someone else.

**The bigger problem is that a poor fit won’t look like a failure.** You still get your output. You may just be paying more and waiting longer for it. A model that’s cheaper per token can still cost more per task.

Nobody has published a figure for Claude Code. In Hugging Face’s Pi and Codex runs, the model without practice used 1.5 to 1.8 times the output tokens on tasks both versions solved. That’s one open model with and without an adapter, so read it as a rough guide, not a measurement.

# What to do

- **Start with the defaults.** In Claude Code that means Claude models and the settings it ships with. Switch when you have a reason you can name, such as cost, privacy or a task where another model does better.
- **Want another model? Use OpenCode.** It’s built to run many models, so that’s the place to try one.
- **Check the limits of any model you add.** For a model outside its catalogue, [OpenCode’s docs](https://opencode.ai/docs/models) say it assumes a 200,000-token context and a 32,000-token output limit. Set the real values in your config. In Hugging Face’s runs, a default token cap in Pi cut off 17 attempts mid-reasoning, and all 17 failed.
- **Try settings before models.** As the Qwen runs showed, one setting can do more than training. Change the effort level or turn thinking on before you ask for something bigger.
- **If you still want to switch, measure it.** Take a bug you’ve already fixed. Check out the commit before the fix, give both setups the original bug report, and verify each patch with the regression test. Run each setup a few times and compare pass rate, minutes and tokens.

Before you reach for a bigger model, check whether the one you have knows its kitchen.

If you’ve tried the same model in two harnesses, I’d love to hear what you saw.

**Further reading:** Hugging Face's [Introducing harness adapters](https://huggingface.co/blog/harness-adapters-at-scale) and [Harness Adapters for All, Now!](https://huggingface.co/blog/harness-adapters-for-all), the model cards for [Inkling-2-Mini in Pi](https://huggingface.co/harness-hub/Inkling-2-Mini-pi-adapted) and [in Codex](https://huggingface.co/harness-hub/Inkling-2-Mini-codex-adapted), and Anthropic's [Unhobbling agent harnesses](https://claude.dev/blog/unhobbling-agent-harnesses/), [The new rules of context engineering for Claude 5 generation models](https://claude.dev/blog/the-new-rules-of-context-engineering-for-claude-5-generation-models/) and [An update on Claude Code quality reports](https://www.anthropic.com/research/april-23-postmortem).
