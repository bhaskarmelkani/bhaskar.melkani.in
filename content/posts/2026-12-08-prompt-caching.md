---
title: "Prompt Caching: Quietly Cutting 90% Off Your Coding Agent Bill"
date: 2026-12-08
summary: How prompt caching works, the math of a 40-step session, and the 7 ways you break the cache without noticing.
image: images/posts/prompt-caching.webp
imageAlt: "Illustration: a cached context of over 100,000 tokens with 2,500 new tokens added at step 40, and a 40-step session cost of $5.10 without the cache against $0.53 with it."
source: https://x.com/bhaskarmelkani/status/2130334981784523203
---

Your coding agent spends over 95% of its token budget re-reading text it already read 30 seconds ago.

Not long ago, we used AI in short chats: a question, an answer, maybe a follow-up. Now we run hour-long agent sessions in Claude Code, Cursor, or Copilot. On our screen, we type one line. Behind the scenes, the agent resends the entire world on every single turn.

Language models are stateless between API calls. Every time an agent reads a file, runs a test, or answers your next prompt, it has to send the entire conversation from scratch: system instructions, tool definitions, every file read, every command output, and every prior message, plus your one new line at the end.

By step 40 of a coding task, an agent can send over 100,000 tokens per call, and almost all of them are identical to step 39. [Manus measured](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) roughly 100 input tokens for every output token in its agent.

Without a shortcut, agents would be too slow and too expensive to use. That shortcut is prompt caching.

# How prompt caching actually works

Take a tiny two-turn chat:

**You:** What's the capital of Spain?

**Model:** Madrid.

**You:** And its population?

To know what "its" refers to, the model has to read all three lines from start to finish before writing a single word. That reading phase is called prefill.

Prefill isn't passive scanning. For every token it reads, the model computes key and value vectors at each attention layer, recording how that token relates to everything before it. Together, these form the KV cache (key-value cache), and building it is where most of the compute goes on a long prompt.

Here is the trick that makes caching possible: a token's KV state depends only on the tokens up to and including it, never on the tokens after it. The KV state for "Spain" depends only on "What's the capital of Spain", not on whatever comes next.

Look at what the API receives on each turn:

**Turn 1:** What's the capital of Spain?

**Turn 2:** What's the capital of Spain? / Madrid. / And its population?

Turn 2 starts with the exact same text as Turn 1. Here is what happens, in order:

1. **Request arrives:** the unchanged first line, plus two new lines.
2. **Prefix lookup:** the provider checks whether a recent request started with those exact tokens. Turn 1 did, and its KV cache is still alive. Caches expire after a period of inactivity: [5 minutes or 1 hour on Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching#1-hour-cache-duration), and [up to 24 hours on OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching), depending on the model and plan.
3. **Cache load:** the provider loads the stored KV states for "What's the capital of Spain?" instead of recomputing them.
4. **Incremental prefill:** the model processes only the two new lines ("Madrid." and "And its population?") and builds their states on top.
5. **Cache update:** it responds and saves the combined KV states for Turn 3.

Step 2 is strict. The provider [matches your prompt against the cache](https://platform.claude.com/docs/en/build-with-claude/prompt-caching#how-prompt-caching-works) token by token from the very first token, and stops at the first mismatch. Everything before the mismatch is a cache hit. Everything after it is recomputed from scratch.

Think of a reader who has already read 40 pages of a book. If those pages stay untouched, they jump straight to page 41. If someone edits a sentence on page 3, they have to re-read everything from page 3 onward.

That is why a tiny edit at the top of a prompt costs far more than a huge addition at the bottom. In a three-line chat, the savings barely register. In a 100,000-token coding session with a 2,500-token tool output, the model loads 100,000 tokens and computes 2,500, skipping almost all the work on every single step.

# Faster, cheaper, and higher rate limits

Skipping prefill pays off in three ways:

- **Lower latency:** time to first token drops sharply because prefill is most of the wait.
- **10–20× cheaper input:** [Anthropic](https://platform.claude.com/docs/en/about-claude/pricing), [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching) and [Google](https://ai.google.dev/gemini-api/docs/pricing) charge roughly a tenth of the base input price for cached tokens, and their newest models go to a twentieth (95% off). On Claude Sonnet 5.5, cached reads cost $0.10/M vs. $2.00/M uncached. Gemini 4 Argon has the same ratio: $0.20/M vs. $4.00/M.
- **More rate-limit headroom:** on the Claude API, [cache reads don't count](https://platform.claude.com/docs/en/api/rate-limits) toward input-tokens-per-minute limits. Only uncached input and cache writes do.

One caveat on pricing: writing a new prefix to the cache costs extra. On Anthropic it's 1.25× base input for a 5-minute TTL, or 2× for a 1-hour TTL. OpenAI's GPT-5.6 and later charge 1.25× too (2.5× for a 12-hour cache). Older OpenAI models and Gemini's implicit caching have no write fee.

Flip the math around and you see the real risk: breaking the cache makes a turn 10–20× more expensive. Not a few percent more. An entire order of magnitude.

# A 40-step coding session, by the numbers

Suppose you ask an agent to fix a failing test.

Step 1 sends 15,000 tokens (system prompt, tool definitions, project instructions, and your prompt). Nothing is cached yet, so the model processes all 15,000.

Step 2 sends 17,500 tokens (the previous 15,000 plus one 2,500-token tool result). 15,000 hit the cache; the model processes 2,500.

Step 3 sends 20,000 tokens. 17,500 hit the cache; the model processes 2,500.

Fast-forward to step 40. The agent sends 112,500 tokens per call, yet the model still only processes 2,500 new tokens.

Across the full 40-step session (~2.55M input tokens sent) at [Sonnet 5.5 prices](https://platform.claude.com/docs/en/about-claude/pricing):

- Without caching: ~2.55M tokens processed → ~$5.10
- With caching: ~112k tokens written + ~2.44M read from cache → ~$0.53

That is 96% of the compute skipped and nearly a 10× cut in input cost. You can verify the split in the [usage block](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) of every API response:

```json
"usage": {
  "cache_read_input_tokens": 110000,
  "cache_creation_input_tokens": 2500,
  "input_tokens": 0
}
```

Caching doesn't make long context free, though. Even a 100% cache hit still pays the cached read rate across the entire history, so step 40 still costs more than step 2. Shorter context is always cheaper; caching just eliminates redundant work.

# Why agent teams obsess over hit rates

Coding agents live or die on this math. In [Prompt caching is everything](https://x.com/trq212/status/2024574133011673516), Thariq Shihipar of Anthropic's Claude Code team explains that they build the entire harness around preserving the cache. They alert on the cache hit rate and declare an incident when it drops too low.

The example in [Anthropic's cost docs](https://code.claude.com/docs/en/costs#prompt-cache-statistics) shows 91% of input tokens coming from cache on the `/usage` line. Developers who log their own long runs see more: a median of 97% cache reads across [13 full agent runs](https://dev.to/rulestack/our-claude-code-agents-median-run-used-798m-tokens-97-of-them-cache-reads-how-many-does-one-2e34), and 97% again in [a 30-day log of 44.6B tokens](https://dev.to/ji_ai/claude-code-token-usage-97-of-446b-tokens-were-cache-re-reads-18ji).

Even at 97% cache reads, there is a catch. In that 30-day log, cache writes were under 3% of tokens yet almost a third of the list-price bill. Normal incremental writes are tiny. A cache break forces the model to rewrite the entire 100,000+ token context at full write price. A handful of silent breaks in a long session can cost as much as all your cached reads combined.

# The 7 ways you accidentally break the cache

Prompt caching has three strict conditions: identical prefix, same model, within the TTL window. Break any of them and you won't see an error. The next turn just quietly gets slower and 10–20× more expensive.

One mental model prevents almost every mistake: treat your context as append-only. Add to the end. Never mutate what is already there.

Using Claude Code as the concrete example (its [prompt caching docs](https://code.claude.com/docs/en/prompt-caching) cover every case, and other harnesses follow the same rules), here is what breaks the cache:

1. **[Switching models mid-session.](https://code.claude.com/docs/en/prompt-caching#switching-models)** Every model keeps its own cache. If you are 100,000 tokens deep in Opus, switching to Haiku for a "quick, cheap question" actually costs more than letting Opus answer, because Haiku has to process the entire 100k history cold. Delegate cheap side tasks to a [subagent](https://code.claude.com/docs/en/prompt-caching#subagents-and-the-cache) instead. It has its own context and leaves the main cache intact.
2. **[Changing effort or thinking mid-session.](https://code.claude.com/docs/en/prompt-caching#changing-effort-level)** On most models, effort and thinking settings are part of the cache key, so a change re-reads everything. For effort, Fable 5.1 and later, Opus 5.5, Sonnet 5.5 and Haiku 5.5 keep the cache on the Claude API or a Claude subscription, but not on Bedrock, Google Cloud, or a Claude apps gateway.
3. **[Toggling fast mode mid-session.](https://code.claude.com/docs/en/prompt-caching#turning-on-fast-mode)** Fast mode and standard speed keep separate caches, so the first fast turn re-reads the whole session at fast-mode prices. Pick it at the start, not an hour in.
4. **[Walking away past the TTL.](https://code.claude.com/docs/en/prompt-caching#cache-lifetime)** In Claude Code, the cache lasts 1 hour on a Claude subscription and 5 minutes on an API key or cloud provider. Come back after expiry in a 150,000-token Opus 5.5 session, and your next line costs ~$0.75 (5-minute write rate) instead of ~$0.03 warm. Two fixes: API users who pause often can set [promptCacheTtl](https://code.claude.com/docs/en/settings-reference#promptcachettl) to 1h, trading a higher write fee for fewer cold rebuilds. And since Claude Code v2.1.299, [idle compaction](https://code.claude.com/docs/en/settings-reference#idlecompaction) summarizes sessions over 200,000 tokens after ~54 idle minutes, just before the 1-hour cache expires, so you resume from a short summary instead of a cold full-context read.
5. **[Running /compact on a cold session.](https://code.claude.com/docs/en/prompt-caching#compacting-the-conversation)** Compacting while warm reads the old prefix cheaply from cache. Compacting after a break pays to re-read the whole history uncached just to summarize it. Compact at natural stopping points before stepping away, or use [/rewind](https://code.claude.com/docs/en/prompt-caching#rewinding-the-conversation) to jump back to an already-cached prefix.
6. **[Adding or removing tools mid-session.](https://code.claude.com/docs/en/prompt-caching#connecting-or-removing-an-mcp-server)** Tool definitions sit at the very top of the prompt. Changing one invalidates everything after it. With [tool search](https://code.claude.com/docs/en/mcp#scale-with-mcp-tool-search) on (the default on supported models, loading lightweight stubs instead of full schemas), connecting an MCP server mid-session stays safe. For the same reason, Claude Code keeps every tool in every request and implements plan mode as a tool call rather than swapping tool sets.
7. **Over-clever "token-saving" rewrites.** Some harnesses prune old tool results every turn, rotate system prompts, or [inject a live timestamp](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) at the top of the prompt. Every one of those mutates the prefix and triggers a full re-read: saving a few thousand tokens to pay for a hundred thousand. Always check whether an optimization appends or rewrites.

[What stays safe](https://code.claude.com/docs/en/prompt-caching#actions-that-keep-the-cache) in Claude Code: editing files in your repo, changing permission modes, running skills and commands, `/recap`, `/rewind`, and spawning subagents. Editing CLAUDE.md mid-session is safe too. The change simply waits to apply until `/clear`, `/compact`, or a restart.

# Research worth reading

- **[Don't Break the Cache](https://arxiv.org/abs/2601.06007) (PwC, 2026).** Across OpenAI, Anthropic and Google on long agent tasks, caching cut API costs by 41–80% and time to first token by 13–31%. Caching only the stable prefix beat naively caching everything.
- **[RadixAttention / SGLang](https://arxiv.org/abs/2312.07104) (NeurIPS 2024).** The open-source blueprint: cached prefixes live in a radix tree, so requests with a shared start reuse KV states, for up to 6.4× higher throughput. [vLLM](https://docs.vllm.ai/en/stable/design/prefix_caching/) offers automatic prefix caching along similar lines.
- **[CacheBlend](https://arxiv.org/abs/2405.16444) (EuroSys 2025).** Reuses cached document chunks anywhere in a RAG prompt, not just the prefix, cutting time to first token by 2.2–3.3×.
- **[Auditing Prompt Caching in Language Model APIs](https://arxiv.org/abs/2502.07776) (Stanford, ICML 2025).** Cache hits answer faster, so a shared cache can leak what other users sent. The authors detected cross-user cache sharing at seven API providers, and at least five providers made changes after disclosure. Anthropic and OpenAI now isolate caches per organization.

The model reads every token you send. The prompt cache decides whether you pay for it once, or on every single step.

What's the sneakiest cache-breaker you've run into in your agent setup? [Tell me on X](https://x.com/bhaskarmelkani/status/2130334981784523203).

**Further reading:** [How Claude Code uses prompt caching](https://code.claude.com/docs/en/prompt-caching), Thariq Shihipar's [Prompt caching is everything](https://claude.com/blog/lessons-from-building-claude-code-prompt-caching-is-everything), [Manus's context engineering lessons](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus), and the prompt caching guides from [Anthropic](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) and [OpenAI](https://developers.openai.com/api/docs/guides/prompt-caching).
