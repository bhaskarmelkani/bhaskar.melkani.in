---
title: "Your AI Agent Should Learn From Every Correction"
date: 2026-10-04
summary: A practical self-improvement loop for turning repeated feedback into reusable skills.
image: images/posts/learn-from-every-correction.webp
imageAlt: "Illustration: corrections on Task N become a skill called Clear Product Writing, which is tested and used on Task N+1."
source: https://x.com/bhaskarmelkani/status/2106757637920510432
---

*A practical self-improvement loop for turning repeated feedback into reusable skills.*

We use AI to write code, investigate incidents, analyse data and draft documents.

Along the way, we teach it things.

> *“Separate decisions from discussion.”*
>
> *“Don’t invent an owner if the notes don’t name one.”*
>
> *“Check the traces before blaming the timeout.”*
>
> *“Use the current convention, not the one from six months ago.”*

Eventually, the output is good.

Then we close the conversation.

Next time, we repeat the same lesson.

We completed the task, but we didn’t leave stepping stones for the next attempt.

That is one of the biggest missed opportunities in everyday agentic work: **not making the model smarter, but making the system around it better.**

# Recursive self-improvement, quickly explained

Recursive self-improvement (RSI) is usually discussed at a much grander scale: a system improves its capabilities, then uses those gains to improve itself again.

You can think about that loop at three layers:

- **Model weights** — a model helps generate training data, self-play trajectories, synthetic examples or reasoning traces, and a later model is trained on that output.
- **AI research** — agents modify training code, run experiments, evaluate the result and keep what works. In Andrej Karpathy’s *autoresearch* run, an agent tried roughly 700 experiments over two days and retained about 20 additive improvements. Stacked together, they reduced the “time to GPT-2” benchmark from 2.02 hours to 1.80 hours — about 11%.
- **The harness** — the instructions, context, skills, tools, examples, scripts, checks and evals wrapped around the model.

The first two are where the classic RSI conversation lives.

The third is where most of us can do something useful today.

The model can stay exactly the same while the way we use it gets better:

**Task N → correction → reusable skill → test → Task N+1**

It is not full recursive self-improvement in the classic sense.

But it gives us the same engineering instinct: **turn experience into a better next iteration instead of throwing it away.**

# Turn corrections into a skill

Start with a recurring task.

Say you regularly turn meeting notes into a team update.

The first draft might mix decisions with discussion, quietly invent owners, bury risks and smooth over missing information.

You correct it.

The next draft is much better.

At that point, don’t just close the chat.

Ask the agent to extract the reusable method:

> Review this conversation, my corrections and the final accepted output.
>
> Turn the reusable lessons into a short Agent Skill.
>
> Include:
>
> - when to use it, and when not to
> - the inputs it needs
> - the steps to follow
> - one example
> - a check for every mistake we corrected
>
> Capture the method, not this task’s specific answers.
>
> Do not repeat existing project instructions.
>
> Leave out names, credentials and personal data.
>
> Ask about anything genuinely unclear.

The important phrase is **“capture the method.”**

You are not building a scrapbook of old answers.

You are building procedural memory.

This is increasingly portable. The Agent Skills SKILL.md convention is supported by Claude Code, Cursor, GitHub Copilot and OpenCode.

In Claude Code, for example, a project skill can live directly under:

```
.claude/skills/
```

Review what the agent creates, commit it if it belongs to the repository, and use it on the next real task.

# The manual loop is already becoming automatic

Asking for the skill at the end of a task is the manual version of a broader pattern.

Nous Research’s Hermes Agent treats skills as procedural memory.

It can create or update skills after working through a non-trivial workflow, recovering from dead ends or receiving a user correction.

An optional write-approval gate can stage those changes for human review before they land.

That distinction matters.

Self-improvement does not have to mean:

> *“Let the agent rewrite itself unchecked.”*

A useful loop can still have explicit evaluation and approval boundaries.

# Capture the reasoning, not the answer

What you save matters more than how much you save.

A common trap is turning a one-off answer into a permanent instruction.

> *“This service times out because setting X is wrong. Use value Y.”*

That may be correct today.

Six months later, the code, infrastructure or defaults may have changed — but the saved instruction still sounds confident.

The durable lesson is the **method**:

- Where should the agent look first?
- What evidence supports or rules out a hypothesis?
- Which sources are authoritative?
- When should it stop and ask?

A timeout skill should teach the agent to inspect the **current configuration, traces, downstream latency and recent changes** before choosing a fix.

That method still works after the specific value changes.

> ***Teach the agent how to reach a conclusion, not which conclusion to reach.***

# Test before you trust it

Creating a skill captures a lesson.

Testing it is what turns the lesson into an improvement loop.

For the meeting-update example, try it on varied inputs:

- a routine sync
- a meeting with several decisions
- a sparse set of notes with missing information

Compare the results with and without the skill.

Did it need fewer corrections?

Were owners supported by the source?

Were unknowns flagged instead of invented?

Did any new failure mode appear?

Change one thing at a time, then keep the change only if it helps across examples rather than merely fixing the last case.

Anthropic’s skill-creator follows the same idea: run eval prompts, grade the outputs and, when needed, use blind A/B comparison so the judge does not know which skill version produced which result.

**Creating a skill captures a lesson. Testing and refining it turns the lesson into an improvement loop.**

# The output is no longer just the task

When you work this way, the output of an agent is no longer just the code, investigation or document you asked for.

Part of the output becomes a **better system for producing the next one.**

Over time, the repository accumulates procedural memory:

- skills
- validation scripts
- examples
- evals
- checks

Corrections stop being disposable feedback and start becoming infrastructure.

That is the practical version of self-improvement I find most useful:

**not waiting for a model to rewrite its own weights, but making sure task N leaves something behind that helps task N+1.**

# Try this week

Pick **one correction you keep repeating**.

Use a current task, or reopen a past one where the correction happened. In Claude Code, that might simply mean `/resume`.

Ask the agent to turn the reusable lesson into a skill.

Review it.

Then test it on the next few real examples.

Keep only what reduces corrections without introducing new mistakes.

Before you close task N, ask:

> ***What can I capture and test to make task N+1 better?***

AI will not automatically learn the right lesson from every conversation.

But our workflows can make sure the lesson does not disappear with the chat.
