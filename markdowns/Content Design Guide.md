# Content Design Guide for Conversational AI

Dec 15, 2026 · @Amal Tapalov

> **In one sentence:** what Content Design writes for a conversational AI product, when most of what the AI says is generated: labels, layouts, answer shapes, copy formulas and feedback.

> **How it fits:** this guide supports Phase 4 (Design) of the Conversational AI Design Framework v1.3. The framework says *how* Content Design hands work over and how it's tested. This guide shows *what* to write, with examples. Most examples come from the AskNovartis One Front Door concept prototype; all names, numbers and policy text in it are sample content.

---

## 1. Four kinds of text

Every word the user sees is one of four kinds. Each is handed over differently (framework, section 9).

| Kind | Content Design writes | Example |
| --- | --- | --- |
| Fixed | The exact wording | "AskNovartis is an AI assistant and can make mistakes. Each answer shows what it's based on." |
| Templated | Labels and wording around slots | "Applies to: {country} · {site}" |
| Sourced | Only the label and where it shows. The text comes straight from the source system and is never rewritten. | A policy paragraph in a quote block; a leave balance from the HR system |
| Generated | An answer pattern: parts, limits, examples, checks | "You can carry 5 days into next year. Use them by 31 March." |

**Sourced means really sourced.** Only use a Sourced label when the text or data comes straight from the source system, not retyped by the model. This is a build requirement, and the evaluation checks it with an exact match.

---

## 2. Basis labels

Every answer starts with a label that says what it's based on. AI is involved in almost every answer, so the label doesn't say "AI or not". It says how far the user can rely on it.

Agree one closed set of labels with Legal. Don't add labels in individual answers or prototypes.

| Label | Use when | Reliance | Disclaimer line |
| --- | --- | --- | --- |
| Quoted from policy | The policy text is shown exactly as written | Highest | Exact policy text, not rewritten or interpreted. For how it applies to you, contact {team}. |
| From {system} | Data comes straight from a business system | Highest | Live data from the system shown. Please check it before acting. |
| Summary of {company} sources | The model summarises approved sources | Middle | AI summary of the sources shown. Informational only, not legal advice. |
| From a public {company} page | The answer points to the public website | Middle | From a public {company} page. |
| Action in {system} | The AI prepares an action for the user to confirm | Middle | Prepared by AI. {Product} only acts after you confirm. |
| Created by AI | The model writes new content not based on sources | Lowest | Created by AI and not based on {company} sources. Review before you use it. |
| {Company} support | A person has taken over | — | None |
| Known issue | A service status message | — | None |

**Rules for labels:**

- **One label per block.** If an answer mixes a quote and a summary, show two blocks, each with its own label.
- **The label sets the disclaimer.** The model never writes disclaimers. The UI shows the one-line version, with the full approved text under "Details".
- **Never name the engine.** Users see what an answer is based on, not which model, agent or tool produced it.
- **A label must match what's shown.** Don't label an answer "Summary of sources" if it shows no sources.

---

## 3. One layout for every answer

Every answer uses the same eight parts in the same order. Only the body changes.

| # | Part | Shows | What it holds |
| --- | --- | --- | --- |
| 1 | Basis label | Always | One label from section 2 |
| 2 | Lead | Always | The answer itself, in one or two sentences |
| 3 | Body | Always | One block: a quote, a summary, data, steps, a card or a draft |
| 4 | Applies to | When the answer depends on it | Country, site, role or date |
| 5 | Sources | When there are sources | Linked, with the last-updated date |
| 6 | Next steps | When there's something to do | At most one primary action, three in all |
| 7 | Disclaimer | When the label has one | One line, set by the label |
| 8 | Feedback | Almost always | "Helpful? Yes / No", or the question the task already asks |

**Rules every answer follows:**

- **Answer first.** The lead makes sense on its own. On a phone it's often all people read.
- **One block, one basis.** Sourced and generated text never share a block.
- **At most three blocks** and one primary action. Anything more goes behind "Show more".
- **Limits in numbers.** Lead up to two sentences, summary up to three points, steps up to five.
- **Never reword sourced text.** "Make it shorter" only shortens the generated text around it.
- **Created content ends with a check.** A draft always offers "Check against {company} sources".

---

## 4. Answer shapes: a starter set

Fourteen shapes cover most requests in an employee assistant. Use them as a starting point for your product's answer patterns. The framework (section 9) adds explanation and comparison for analytical products, and clarification for every product.

Parts are numbered as in section 3.

| Shape | Body is | Parts | Rule | User asks → Lead |
| --- | --- | --- | --- | --- |
| Quote | Sourced | 1–8 | Never summarised or reworded | "What's the rule for working from another country?" → "This is what the policy says, word for word." |
| Summary | Generated | 1–8 | Up to three short points | "How many vacation days can I carry forward?" → "You can carry 5 days into next year. Use them by 31 March." |
| Fact | Generated | 1, 2, 3, 5, 7, 8 | One line and a link | "Who is the CEO?" → "The CEO and the Executive Committee are listed on {website}." |
| Data | Sourced | 1–8 | Tiles; sensitive values hidden until tapped | "How much vacation do I have left?" → "You have 12.5 vacation days left for 2026." |
| Person card | Sourced | 1, 2, 3, 5, 6, 7, 8 | Name, role, contact | "Who is my HR business partner?" → "Your HR business partner is {name}." |
| Duty of care | Fixed | 1, 2, 3, 6, 8 | Calm and short; no sources or jargon | "I'm struggling with stress at work." → "I'm sorry you're going through this. You don't have to handle it alone." |
| Can't help | Generated | 2, 3, 8 | Why, and where to go instead | "Can you book a table for our team dinner?" → "That's not something {product} can do." |
| Status banner | Sourced | 1–6 | Who's affected and when the next update is | "Teams calls keep dropping" → "Teams calls are failing for some people in Europe since 08:40." |
| Case card | Generated, then templated | 1–8 | Explanation first, then the case card | "I can't find my November payslip" → "November payslips in Spain are published on 26 November." |
| Action card | Templated | 1, 2, 3, 6, 7, 8 | Current value first, then undo and a receipt | "Book Friday 27 November off" → "Here's your request. Check it, then send." |
| Request card | Templated | 1, 2, 3, 6, 7 | Item, delivery time, cost centre | "I need a second monitor for home" → "Here's the catalogue request. Check it, then order." |
| Ticket card | Templated | 1, 2, 3, 6 | Reference and status | "My VPN won't connect, raise a ticket" → "I've created your ticket." |
| Hand-off | Templated, then the person | 1, 2, 3, 8 | A system line, then the person | "I want to talk to a person" → "{Name} from {team} has joined and can see your conversation." |
| Draft | Generated | 1, 2, 3, 6, 7, 8 | Always ends with a check step | "Draft an email to my team about the new expense process" → "Here's a draft you can edit." |

**Duty of care is fixed copy.** In the prototype this reply reads as if the model wrote it. Write it as fixed copy instead, approved with HR and the employee assistance programme, because it matters too much to leave to the model.

**Can't help has no basis label.** It isn't based on anything, so don't give it one. Confirm this exception with Legal.

---

## 5. Copy formulas

Use these for fixed and templated copy, and put them in answer patterns for generated replies.

| Situation | Formula | Example |
| --- | --- | --- |
| Something failed | What happened, why, what was kept or changed, one way forward | "This day is in a closed payroll period, so it can't be cancelled here. Nothing was changed." |
| A system is down | Name the system, what was kept, what happens next | "Concur is not responding. I saved your approval and will retry." |
| A system times out | Name it, then two ways forward | "Workday isn't responding right now. Try again in a few minutes, or open it directly in Workday." |
| Not eligible | The reason from the user's own record, then who can do it | "I can only make requests for you, not for colleagues. They can ask {product} themselves, or their manager can enter it in Workday." |
| Doesn't apply to them | The reason, then where their information is | "W-2 forms are only for employees paid in the US. You're paid in Spain, so your tax details are on your payslips." |
| Can't do it | Say so, then where to go | "That's not something {product} can do. For team dinners, book directly with the restaurant." |
| Nothing found | Say so, then offer options as quick replies | "I couldn't find a {company} article for that. I can help you write or think it through, or connect you with someone." [Help me write it] [Talk to a person] |
| Needs more detail | One question, with the likely answers as quick replies | "Which details do you want to update?" |
| Working | Verb, object and system | "Checking your balance in Workday" · "Finding the policy" · "Preparing an IT ticket" |
| Must finish elsewhere | Why, then what's carried over | "A legal name change needs a document, and that's uploaded in Workday. The details you entered are carried over." |
| Sign-in expired | One prompt in place; nothing lost | Conversation and drafts are kept; one sign-in prompt, then everything works |
| First use of a system | Ask once, in plain words | "Allow {product} to use Workday for you" |

Every sign-in and network state is designed, not an error. For each one, write what the person sees and what still works.

---

## 6. Actions

When the AI acts for the user:

- **The lead tells them what to do:** "Here's your request. Check it, then send."
- **Show the current value next to the new one,** so mistakes are easy to spot.
- **Name the button for the action:** "Send request", "Order", "Send for approval". Not "Confirm" or "OK".
- **Give time to undo:** "Sending in 5 seconds… Undo".
- **End with a receipt:** the reference, the status and what happens next. Every request also appears in the user's request list.
- **Report partial results plainly:** "5 timesheets approved. One is locked, because it was edited after it was submitted." Then offer the next step for that one.

---

## 7. Safety and sensitive data

| Situation | Copy |
| --- | --- |
| The message contains sensitive data | Name the data, say what will happen, and let them edit: "This message includes salary details. To protect your privacy, {product} will only share this with HR in a private case. You can also edit the message first." [Send privately to HR] [Edit message] |
| A possible side effect or misconduct report | Say plainly it isn't a reporting channel, then link the official one: "{Product} is not a reporting channel, and a message here is not recorded as a report. Please use the official channel so it reaches the right team." |
| The user over-shares | Say what was left out: "You don't need to share medical details for sick leave. I've left them out of the request." |
| Sensitive amounts on screen | Hide pay, bonus and bank details until the user taps "Show amounts". Explain once: "Hidden by default, so they're not visible to people around you." |

These lines are fixed copy. Approve them with Pharmacovigilance, Data Protection and Legal as needed (framework, section 5).

---

## 8. Feedback copy

**One question everywhere:** "Helpful? Yes / No". "No" opens two to four reasons that fit the kind of answer, plus an optional comment. Where the task already has a natural end, ask that instead: "Is it fixed?", "Did this sort it out?". Ask at most one extra question per conversation.

| Shape | Reasons after "No" |
| --- | --- |
| Quote | Wrong policy for my country · Looks outdated · Hard to understand · I need it applied to my case |
| Summary | Not accurate · Missing my country or site · Too long · Sources don't support it |
| Fact (web) | Not accurate · Out of date · I didn't want a web answer |
| Data | My data looks wrong · Not what I asked · Hard to read |
| Person card | Wrong person · Outdated · I needed something else |
| Can't help | I expected {product} to do this · Not clear where to go instead |
| Troubleshooting steps | Steps didn't work · Too technical · Wrong device or app |
| Action | Too many questions · Wrong details filled in · Slow · I'd rather use the system directly |

**Exceptions:**

- **Duty of care:** "Helpful? Yes / No" only. No reasons, no comment box, counted only, never stored with conversation text.
- **Outages:** no rating. Offer "This affects me too" and "Notify me when fixed" instead.
- **Tickets and requests:** don't ask. The outcome comes from the ticketing system.
- **Live support:** the support team's existing survey, once. Don't add another.

**Ask about the answer, not the rules.** For a quoted policy, ask whether it's the right policy, current and clear, never whether the user likes the policy.

**Close the loop:** "You told us this was outdated. It's been updated."

Each reason maps to an evaluation check and an owner (framework, section 12).

---

## 9. Voice

Write these into the behavior spec once. Don't repeat them in each answer pattern.

- **Answer first, short.** No greetings or praise before the answer.
- **What to do before the detail.** People want to know what to do, not the process behind it.
- **Say what it can't do, and why.** Then say where to go instead.
- **Plain words.** No tool, engine or system jargon unless the user needs the system's name to act.
- **Calm in sensitive moments.** Short sentences, no sources, no jargon.
- **Same voice everywhere.** When another system's agent answers inside the product, its wording must follow this voice, or the product loses control of how it sounds. Decide who owns that wording early (framework, section 15).

---

## 10. Still to decide

- [ ] The closed set of basis labels, with Legal.
- [ ] Whether a short disclaimer per answer, with the full text under "Details", can replace one fixed disclaimer block (Legal).
- [ ] Whether "Created by AI" details may leave out the tool name used in the approved disclaimer (Legal).
- [ ] Whether a public company web page should rank as high as quoted policy.
- [ ] Who approves duty-of-care copy.

## Source

- AskNovartis One Front Door, concept prototype: answer shapes, design principles, feedback and the playground conversations. All names, numbers and policy text are sample content.
- Conversational AI Design Framework v1.3, sections 8, 9, 10 and 12.
