---
title: "Formal Verification: Checking the Cases Nobody Thought Of"
date: 2026-12-04
summary: How model checking catches design flaws that tests miss, why AI makes it practical, and where to start.
image: images/posts/formal-verification.webp
imageAlt: "Illustration: a wallet with €100 and two withdrawals of €80. Both check the balance, both deduct, and the balance ends at minus €60, which breaks the rule that it never goes below zero."
---

Now that coding agents write code this fast, a different problem shows up: how do we know the code is right?

Today we rely on tests and code review. Both only cover the situations someone thought of. Two requests arrive in an unlucky order, or a retry fires halfway through, and the bug goes straight past a green CI.

There's a technique that doesn't depend on someone thinking of the case first. It's called **formal verification**. It has existed for decades, and AI is now making it practical for everyday engineering teams. This post is a first look: one example, the basic ideas, and where to read more.

> Testing checks the cases you thought of. Formal verification checks every case the rules allow.

# Start with an example

Say you're building a wallet. There's one rule that must never break: **the balance never goes below €0**. A rule like this, one that must hold at every moment, is called an **invariant**.

A withdrawal runs in two steps. First it **checks** that the balance covers the amount. Then it **deducts** the amount.

We test it the usual way: unit and integration tests for every case we can think of. A normal withdrawal, a withdrawal of the exact balance, a withdrawal that's too big. All green.

But we can't cover every case. The ones we miss tend to involve timing and ordering: race conditions, deadlocks, retries that run a request twice, messages that arrive out of order.

A **model checker** doesn't have that limit. You give it a short description of the design, called a **specification** (or "spec"), and the invariant. It then runs every possible scenario against your design and reports any that break the invariant.

Here's one our tests would miss. The wallet holds €100, and two withdrawals of €80 arrive together. Both check the balance before either one deducts, so both pass, and the balance drops below €0. That's a **race condition**. The unit tests stay green, because nobody thought to test it. The model checker catches it, because it runs every case, including the ones nobody thought of.

Once you fix the design, for example by making check-and-deduct a single step, you run the checker again and it confirms that no scenario breaks the invariant.

That, in one example, is formal verification.

# What you just saw

Here are the three terms from the example again, with a little more detail:

- **The specification (or "spec")**: a short, exact description of how the system behaves. Here: "a withdrawal checks the balance, then deducts". It's written in a small language built for this, such as TLA+ or Quint. It isn't your production code. It's a model of your design.
- **The invariant**: the rule that must always hold. Here: "the balance never goes below €0".
- **The model checker**: the tool that tries every possible sequence of steps for a small setup (here, two requests and one wallet) and looks for one that breaks the invariant. When it finds one, it shows you the exact steps that led to it.

# Why tests miss this kind of bug

Hillel Wayne, the author of Learn TLA+, splits bugs into two kinds:

- **Code bugs**: the code doesn't match your design. A typo, an off-by-one, a missing null check.
- **Design flaws**: the code matches your design, and the design itself has a hole. A race condition, a deadlock, a double charge.

We have good tools for code bugs: types, linters, tests. For design flaws, the usual advice is "think really hard" and hope someone spots it in an RFC or a PR review.

The wallet bug was a design flaw. The code did exactly what the design said. Formal verification swaps "think really hard" for a machine that checks every case.

# Two flavours

There are two main ways to do formal verification. The difference is what gets checked: your design or your code.

**Model checking checks the design.** It's what the wallet example used.

- What you write: a short model of the design, plus its invariants. No production code.
- What the tool does: tries every sequence of steps the model allows, automatically, for a small setup such as two withdrawals on one wallet.
- What you get: the exact steps that break an invariant, or confirmation that nothing breaks it in that setup.
- Tools: TLA+, Quint.

**Theorem proving checks the code.** It's how the seL4 kernel and the open-source libraries in the next section were verified.

- What you write: an exact statement of what the code must do, plus a proof that it does.
- What the tool does: checks every step of your proof. It doesn't try cases.
- What you get: a guarantee that covers every input, not only a small setup. The cost is effort: the proof is usually many times longer than the code.
- Tools: Lean, Rocq, Dafny.

For backend engineering, model checking is the place to start. AWS has used TLA+ since 2011 on services like S3 and DynamoDB. One DynamoDB bug it found needed at least 35 steps in a specific order to trigger. That bug had already passed design reviews, code reviews and testing.

If TLA+'s maths notation puts you off, try [Quint](https://quint.sh/faq). It uses the same logic as TLA+, with syntax that looks like TypeScript and a VS Code extension.

# Why now: what AI changes

Formal verification isn't new. Most teams skipped it because it cost too much. Proving the seL4 operating-system kernel correct took about half a person-day per line of code.

Martin Kleppmann argues in [Prediction: AI will make formal verification go mainstream](https://martin.kleppmann.com/2025/12/08/ai-formal-verification.html) that LLMs change this, for three reasons:

- **AI-written code needs a stronger check.** When an agent produces a 600-line PR in two minutes, human review becomes the bottleneck. Tests written by the same agent tend to have the same blind spots as its code.
- **Specs and proofs get much cheaper.** Turning a design into formal syntax and grinding through proof steps is mechanical, repetitive work. Agents are good at that.
- **Hallucinations can't fool a checker.** When you ask an LLM to review its own code, it can be confidently wrong. A checker follows fixed rules. If the model makes up a step that isn't valid, the checker rejects it on the spot and the model has to try again. So a hallucination costs one more attempt by the agent, instead of a production incident later.

This is already happening. In October 2026, Anthropic published [research](https://www.anthropic.com/research/formal-verification) where Claude wrote the proofs and a proof checker called Rocq confirmed them. The result: 239 fuzz-test entry points across 123 open-source libraries, proven never to crash on any input under 64 MB. Along the way, Claude found hundreds of bugs, patched them, and proved the patched code.

# The catch: a check is only as good as the spec

- **"Verified" doesn't mean "bug-free".** A checker only sees the spec. It can't tell whether the spec describes your real system correctly. Take the wallet. Our spec said a withdrawal is two steps, check then deduct. That's how the real code works, so the checker found the bug. Now suppose we had written the spec with a single "withdraw" step. The checker would report "all clear", while the real code still ran two steps and the bug stayed in production.
- **AI can write the spec. It can't decide what matters.** An agent can keep changing a spec until the checker goes green, including by simplifying away the exact bug you cared about. Whether that spec describes how your services, queues and databases really behave is still an engineer's call.
- **Use it where mistakes are expensive.** It pays off on small, high-stakes logic: state machines, money, concurrency. It doesn't pay off on UI layouts or fast-changing CRUD.

# I'm still learning this

I spent some time reading up on formal verification to put this post together, though I'm still new to it myself. Over the coming weeks I plan to dig deeper and start putting it into practice.

I think this is one of the most crucial skills for the near future. Right now the bottleneck isn't writing code. It's validating what models produce. Once we can build tight verification loops where a deterministic checker catches mistakes automatically, generating code becomes the easy part: models can iterate freely until the spec holds, removing the validation bottleneck.

If you've tried formal verification, TLA+, Quint or anything similar, I'd love to hear how it went.

**AI made writing code cheap. Writing down what must never break is the part that still needs an engineer.**

**Further reading:** to try it yourself, start with [Learn TLA+](https://learntla.com/) by Hillel Wayne and the [Quint FAQ](https://quint.sh/faq). For the bigger picture, read [How Amazon Web Services Uses Formal Methods](https://www.amazon.science/publications/how-amazon-web-services-uses-formal-methods) (Newcombe et al., CACM 2015), Martin Kleppmann's [Prediction: AI will make formal verification go mainstream](https://martin.kleppmann.com/2025/12/08/ai-formal-verification.html) and Anthropic's [LLMs are making formal software verification feasible at a much larger scale](https://www.anthropic.com/research/formal-verification), which also covers what proofs can't guarantee.
