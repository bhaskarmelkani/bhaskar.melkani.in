---
title: "Jev and System One Models: Not Every AI Task Needs a Conversation"
date: 2026-10-03
summary: Why ask AI to write an answer when your software only needs a decision?
image: images/posts/system-one-models.webp
imageAlt: "Illustration: a chatbot thinking hard at a laptop on one side, and on the other Jev routing a request to Billing at 0.96, with Delivery, Account and Other close to zero."
source: https://x.com/bhaskarmelkani/status/2106344259267797376
---

When ChatGPT arrived in 2022, it gave us a simple way to use AI: describe what we wanted, get a response and keep the conversation going.

We’ve since put these models inside software too. They route support requests, check search results and choose what an agent should do next. But many of those jobs need one small decision. Which queue? Is this relevant? Try again or stop? Yet we ask a generative model to produce an answer, sometimes after thinking for seconds.

**Jev, a System One model, is built for fast, cheap decisions that software can use directly.** You give it context, a question and the allowed answers. It selects an option and returns probabilities, without generating a written response.

It comes from [TypeSafe AI](https://x.com/typesafeai), co-founded by [Diogo Almeida](https://x.com/CompleteSkeptic), a former OpenAI researcher and co-author of the InstructGPT research that helped underpin ChatGPT.

Classifiers have handled jobs like this for years, often requiring labelled data and training for each task. Jev works more like a general-purpose classifier: you describe the task, provide the context and define the allowed answers. It applies its existing knowledge to the decision, without needing a new model trained for each use case.

Chat models can already return structured outputs. The difference here is not simply “JSON instead of prose.” Jev is built around evaluating the allowed answers, rather than generating a response one token at a time.

# System 1, quickly explained

Daniel Kahneman’s *Thinking, Fast and Slow* popularised two modes of thinking:

- **System 1:** fast and automatic, like knowing 2 + 2.
- **System 2:** slow and deliberate, like working out 17 × 24.

That’s the analogy behind Jev as a **System One model**: quick judgments on well-defined questions, with reasoning models handling the more deliberate work. It describes the intended role, not a claim that the model thinks like a human.

TypeSafe trains it using **Reinforcement Learning for Calibrated Decisions (RLCD)**. RLHF, widely used to train chat models, rewards answers people prefer; RLCD targets honest probabilities. Across many decisions assigned a 90% probability, the goal is for roughly 90% to be correct.

That gives software something useful beyond an answer: a signal for when to act, ask for more information or escalate. A clear winner and a near-tie should not necessarily trigger the same behaviour. TypeSafe exposes the probability distribution so your code can make that distinction.

Whether those probabilities hold up on your own tasks still needs testing. “Calibrated” is not a guarantee that every confident answer is right.

# Give software a judgment it can use

Jev supports three question types:

- **Noul** returns the probability that a yes/no answer is “yes.” For example: “Does this message ask for a refund?” ([source](https://docs.typesafe.ai/primitives/noul))
- **Choice** selects between options and returns probabilities for each. For example: “Which team should handle this request?” ([source](https://docs.typesafe.ai/primitives/choice))
- **Score** gives a numerical rating against ordered levels you define, such as urgency from low to high. It also returns the probabilities across those levels. ([source](https://docs.typesafe.ai/primitives/score))

Imagine a customer writes:

> *“I was charged twice for my order.”*

Your app sends Jev the message and a **Choice** question:

> *Which flow should handle this: billing, delivery, account or other?*

An illustrative result—not a measured response—might look like this:

```json
{
  "choice": "billing",
  "probabilities": {
    "billing": 0.96,
    "delivery": 0.01,
    "account": 0.01,
    "other": 0.02
  }
}
```

A strong billing result could open the payment help flow immediately. A result split between billing and delivery could trigger a follow-up question instead.

Notice what the model has *not* decided: whether a duplicate charge actually occurred, whether the customer qualifies for a refund or whether money should be moved. Those require transaction data, business rules and the appropriate authorisation.

You can also ask several independent questions about the same context in one request. Jev evaluates them in parallel, so routing, urgency and whether the customer wants a human do not need to become three sequential calls. Additional questions still use input tokens.

The same pattern applies to coding agents. Their harness—the code and tools around the model—makes small judgments throughout a task. Is this retrieved file relevant? Did the tool result answer the question? Should the agent try another search? A decision model could handle those checks, leaving the larger model to investigate the bug and write the fix. [LangChain](https://www.langchain.com/blog/building-a-harness-with-jev)

The useful division of labour is straightforward: code handles exact rules, a decision model handles bounded judgments, and a reasoning model handles the work that needs investigation or generation.

# Fast and cheap enough to sit inside the flow

TypeSafe reports **70–500ms per call**, with some calls below 100ms. In its four-workflow benchmark, Jev averaged **0.4 seconds per case**, compared with **78.1 seconds for Claude Sonnet 5**, both scoring 67.8% against model-generated reference labels.

Those qualifications matter. These are vendor results, the comparison models used their providers’ default reasoning settings, and the reference labels came from other models—not independently established ground truth. The figures describe those workflows, not every possible Jev-versus-LLM comparison. [Typesafe Evals](https://evals.typesafe.ai/)

The pricing is easier to reason about.

**Jev charges $0.042 per million input tokens, with zero output cost.** For 1,000 decisions using 1,000 input tokens each, that’s **4.2 cents**.

At Sonnet 5’s published rates, the same workload would cost about **$3** if each answer also used 100 output tokens, excluding reasoning and caching—roughly **70 times more**. That is a worked pricing example, not a claim that every classification needs 100 output tokens.

When a workflow makes many small checks, those differences can add up. Lower latency could let a judgment sit directly inside a customer interaction. Lower costs could make it practical to consider checks at steps where an LLM call previously felt excessive.

ChatGPT made AI usable for people. The promise here is making it usable inside software, at every step.

# Structured does not mean correct

There is an important boundary to keep in mind: **returning an allowed answer is not the same as returning the right answer.**

Jev cannot invent a fifth routing option when you supplied four, but it can choose the wrong one. TypeSafe documents limitations involving numerical precision, multi-step reasoning, distracting context and adversarial input. Its guidance is to keep arithmetic in code, write precise questions and send only the context a decision needs.

My starting point would be one narrow, reversible decision. Compare it with the current approach on real examples. Measure mistakes, latency and cost—and how often the system needs to ask for help.

The goal is not simply to automate more decisions. It is to automate the right ones, while recognising when not to.

# Explore the open-weight options

The same idea is appearing in models you can run and adapt yourself:

- **Kev:** a family of Qwen-based decision models, including a 0.8B version that runs on Apple Silicon laptops. Its API is compatible with TypeSafe’s Python SDK. ([link](https://github.com/jaredpalmer/kev))
- **Bespoke Nimble:** built on Qwen3.5-9B, with training data, model weights and inference code available. The project also shares its training recipe. ([link](https://github.com/bespokelabsai/nimble))
- **Laya:** a smaller encoder-based family with English and multilingual variants, providing another route to locally hosted decisions. ([Hugging Face](https://huggingface.co/convaiinnovations/laya/raw/main/README.md))
- **Perplexity Decider:** a 27B-class decision model fine-tuned from Qwen3.8-27B, supporting text and images. Available as open weights and through Perplexity’s Decisions API. ([Hugging Face](https://huggingface.co/perplexity-ai/pplx-decider-v1-27b))
- **Cloudflare Clef:** a 27B decision model that accepts text, images and video, returning probabilities over your allowed answers. Its API is compatible with Jev. ([Hugging Face](https://huggingface.co/Cloudflare/clef))
- **Or train your own:** Together AI’s *How to train your own Jev for $17* shows how to fine-tune Qwen3.5-4B into a classifier. The $17 covers the training run; deployment costs extra. ([Together AI](https://www.together.ai/blog/how-to-train-your-own-jev))

Some are small enough to run on your own laptop. Kev’s authors report about **149ms for five questions** over a roughly 270-token text using Kev-0.8B on an Apple M5 with 32GB memory. That is a specific local measurement, not a guarantee for longer documents or different hardware.

These models are not interchangeable. Their training, capabilities, supported inputs and calibration differ. Even where the APIs match, the same probability threshold should not be assumed to behave identically. Their own documentation makes testing on your data an important part of adoption.

But they give us practical starting points.

Review where you already use LLMs. Look for calls that only need a yes/no, a choice or a score.

**Could a System One model handle those decisions just as well—and make the whole workflow faster and cheaper?**

**For a deeper look**: [Ben Tossell’s visual explainer](https://bentossell.com/jev/what-is-jev.html), Diogo Almeida’s [AI Engineer talk](https://youtu.be/cJ0EOzey--o) and his [Latent Space interview](https://youtu.be/cFx9Z3ZXca0).

---

**P.S. Jev is named after William Stanley Jevons.** The Jevons paradox describes how greater efficiency can increase total consumption. TypeSafe’s bet is that cheaper AI decisions will mean we use them in many more places.
