---
title: "A Harness Gives Hands to the Chatterbox"
date: 2026-04-17
summary: What a harness actually is, why everyone is building one, and why you probably shouldn't start from scratch.
image: images/posts/harness-gives-hands-to-the-chatterbox.webp
imageAlt: "Illustration: a model that can only talk sits inside a harness of memory, permissions, tools and verification, which lets it read code, run commands and open pull requests."
---

What does “**harness**” actually mean, and why is everyone talking about it? The term keeps coming up more and more in AI conversations, so I wanted to simplify it a bit.

At their core, LLMs are amazing text machines. They are great at reasoning, explaining, summarizing, transforming, and chatting. But by themselves, they can only do so much. A raw model has a limited context window, remembers nothing by default, cannot access your code, tools, or systems on its own, and cannot execute actions.

A harness is the software layer around the model that makes it useful for real work by managing context, providing memory, permissions, tools, constraints, verification, workflows, and more.

In simple terms: the model can talk, but the harness helps it do. Or simply, **a harness gives hands to the chatterbox** ;)

That is why tools like OpenCode, Claude Code, and Cursor matter so much. They already provide a strong default harness on top of raw LLMs and make them much more useful out of the box. But they are still, by design, general-purpose. And general-purpose is a great starting point, just not always the best endpoint. As teams go deeper into real workflows, many start building their own layer on top.

# Build one, or improve the one you have?

We’re already seeing more companies talk openly about building their own harness layers: Minion (Stripe), Inspect (Ramp) and Honk (Spotify). But that does not mean everyone should rush to build their own harness from scratch. In many cases, the better move is to start higher up the stack and improve the harnesses you already use.

Modest, practical improvements go a long way: prompts, skills, plugins, configurations, rules, and conventions that help coding agents work better for your environment, your repos, and your workflows. That is your own harness layer.

![Diagram of three nested layers. In the centre, the LLM. Around it, the inner harness layer, such as Claude Code or Codex, with the agent loop, tools, context management, hooks and sub-agents. Around that, our own harness layer with rules, custom skills, hooks, sub-agent config, MCP curation and verification gates.](../images/posts/harness-layers.webp)

# Why the word “harness”?

Think of it like this: **the model is like a horse. It is powerful, fast and impressive, but also unpredictable. Left on its own, it can run in many directions. The harness is what lets you guide that power and make it rideable.**

A powerful horse is impressive. A well-designed harness is what helps you actually get work done.

![Illustration of a horse wearing a harness, with the headstall, blinder, collar, body harness, reins and breeching labelled.](../images/posts/harness-horse.webp)

**P.S.** I really recommend [Theo’s video on this topic](https://www.youtube.com/watch?v=I82j7AzMU80). It explains the idea in a very accessible way.
