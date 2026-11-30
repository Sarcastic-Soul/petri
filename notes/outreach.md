# Site owner outreach (drafts, not sent)

Send from the personal account (Sarcastic-Soul) via the challenge Slack or a Discussion in `cognizant-ai-labs/agentic-web`. Fill in the numbers from `notes/kill_test.md` before sending.

## Recalled? (Chen931222)

Hi Chen, I'm building Petri for the Open Agentic Web Challenge. It tests a site's public agent network against the site's own facts and tunes the instruction text so it works on small models (around 3B, the size that runs in a browser).

I ran Recalled? through it on IBM Granite 4.0 micro (3B). The published network passed 88% of my checks; a tuned version passed 98% on the same checks, with instructions about half as long and about 21% fewer prompt tokens per turn. It now declines photo requests and states the US/Canada scope. Only instruction text changed: no tools, peers or actions.

Would you be OK with me showing Recalled? in Petri's results, and would you want the tuned network as a PR to review? Happy to share the checks and the diff first.

## Kasirku — Rumah Arny (ardianwidyo)

Hi, I'm building Petri for the Open Agentic Web Challenge: it tests a site's public agent network with read-only questions and tunes the instruction text for small models.

I ran Rumah Arny's network on a 3B model (Granite 4.0 micro) using only read actions (shop info and product search, never cart or orders). It passed about half my checks; the main misses were search results it did not read fully (for example it said there was no rice when the search returned Beras Zakat). I'm working on a tuned version.

Would you be OK with Petri showing Kasirku in its results, and would you like the tuned network as a PR when it is ready?

## Generic (other listed sites)

Hi, I'm building Petri for the Open Agentic Web Challenge. It reads a site's public network JSON, asks it read-only questions built from the site's own facts, and tunes only the instruction text so the agents stay accurate and resist prompt injection on small, in-browser-size models. The owner gets a diff to review, never an automatic change.

Could I include <site> in Petri's public results, and would you like the tuned network as a PR?
