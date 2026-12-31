---
title: "Every Prompt Has a Cost: Picking the Right Model"
date: 2026-04-02
summary: Three simple tiers for choosing between fast, daily-driver and big-reasoning models.
image: images/posts/right-model-for-the-job.webp
imageAlt: "Illustration: three model tiers as bars. Fast costs 0.33×, the daily driver 1× and big reasoning 3×, each with the kind of task it suits."
---

> **Update, December 2026.** The models and multipliers below are from April 2026. GitHub Copilot has since moved to usage-based billing, so read them as relative costs.

Did you know that with GitHub Copilot, every prompt you send consumes requests based on a **model multiplier**?

By being intentional with model selection, you can stretch your monthly requests much further. If you want a quick mental model, think of it like this:

- **GPT-5 mini** → **0×**
- **Claude Haiku 4.5 / GPT-5.4 mini** → **0.33×**
- **Claude Sonnet 4.6** → **1×**
- **Claude Opus 4.6** → **3×**
- **Claude Opus 4.6 fast** → **30×**

This means the same prompt can cost 0 requests with GPT-5 mini, 3 with Claude Opus 4.6, or even 30 with Opus 4.6 fast. GitHub keeps the [full multiplier table](https://docs.github.com/en/copilot/reference/ai-models/supported-models#model-multipliers) in its docs.

To make the most of your tools, it helps to think in **three simple tiers**.

# 1. Fast and cheap

Use for:

- commit messages
- PR titles and summaries
- stack trace summaries
- first-pass repo exploration

Examples: GPT-5.4 mini, Claude Haiku 4.5, Gemini 3 Flash.

# 2. Mid-range, your daily driver

Most coding work should live here:

- feature implementation
- debugging
- multi-file edits
- PR review

Examples: Claude Sonnet 4.6, GPT-5.4, Gemini 3.1 Pro.

# 3. Big reasoning

Use deliberately:

- architecture tradeoffs
- incident debugging
- race conditions
- *“we’re stuck after 2 attempts”*

Example: Claude Opus 4.6.

**If a human would call for a senior engineer review, the task may justify Opus.**

# A simple workflow

Start cheap → move to mid-tier → escalate to Opus only when complexity is real.

A git commit message does **not** need Opus. A fast model often writes a cleaner commit summary than Opus, because the task is mostly compression, not reasoning.

For simple tasks, cheaper models are often better because they keep iteration fast and avoid over-reasoning.

**The goal is not to use the biggest model. It’s to use the right model for the job.**
