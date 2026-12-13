---
title: "The pull request was ready on Monday"
date: 2026-12-12
draft: true
summary: If an agent saves two days of coding, when does the customer see the change?
---

Imagine a team that wants to let customers change a delivery address after placing an order.

An engineer starts on Monday. By Wednesday afternoon the code is ready. Someone from the payments team reviews it on Thursday, and the change goes live on Friday.

Now run the same week again with a coding agent. The pull request is ready before lunch on Monday.

When does the customer get the feature?

If the payments team still reviews it on Thursday, the answer might well be Friday.

# What was the review waiting for?

The easy conclusion is that reviews are slow. So we could give the payments team a review agent too.

But suppose the reviewer opens the pull request and asks, “What happens if the new address is further away and the delivery fee changes?”

That question was there on Monday morning. We just found an expensive way of asking it on Thursday.

An engineer who’s worked on this flow before might spot it while reading the ticket. Someone new to the team might find it in a test, or by talking to the person who built the original checkout. An agent might miss it entirely if all it can see is the address form.

# Run Monday again

This time, before writing any code, ask the agent to trace where the delivery address is used. Have it find the code that calculates the fee and the tests that describe what happens after checkout.

Now the engineer can take a specific question to the payments team on Monday. Should the customer pay the difference, should we absorb it, or should we limit which address changes we allow?

We still need a person to make that call. We’ve given them three more days to make it.

# What I’d measure

I’d start with the time between picking up the work and a customer being able to use it. Then I’d look at a handful of changes and write down where each one waited, what question held it up and when we could first have asked it.

In both versions of our AI-assisted week, the agent might write exactly the same amount of code. Only one changes when the team discovers the hard part.
