---
sidebar_label: Traveling Task Notes
sidebar_position: 4
title: "Traveling Task Notes: Your Note Goes With the Task"
description: "When a task is transferred to a coworker or a department, the notes written on it go with it. The next person sees who wrote each note and when."
---
import Tabs from '@theme/Tabs';
import TabItem from '@theme/TabItem';

# 🧳 Traveling Task Notes

**When a task moves, the notes move with it. The next person starts with the full story instead of starting from zero.**

A voicemail comes in. One staff member calls back, gets no answer, and learns that the daughter is the main contact. They transfer the task to another department. Without Traveling Task Notes, the next person sees the voicemail and nothing else, and has to ask what already happened. With it, they open the task and see this at the top:

> **Previous Notes**
>
> **Maria, Dec 1, 9:42 AM:** Called back, no answer. Daughter is the main contact.

## Why It Matters

- **No repeated work.** Nobody calls a family twice to ask the same question.
- **No chasing coworkers.** The answer to "what happened with this one?" is on the task.
- **It helps most with new callers.** Someone calling for the first time has no client record yet. The notes on the task are the only history there is.

## How It Works

1. A staff member works a task and types a note, the same way as today.
2. They press **Send**, then **Transfer**, and pick a coworker or a department. The note they typed is already filled in.
3. The person who picks up the task sees a **Previous Notes** box at the top, showing who wrote each note, the date and the time.
4. They add their own note the usual way. The earlier note is not changed.
5. If the task moves again, every earlier note goes along, oldest first.

```mermaid
flowchart LR
    A[Agent A writes a note] --> T1[Transfer]
    T1 --> B[Agent B sees A's note, adds their own]
    B --> T2[Transfer]
    T2 --> C[Agent C sees both notes]
```

## Works With

| Task type | Notes travel on Transfer |
|---|---|
| Voicemail | ✅ |
| Fax | ✅ |
| Web form | ✅ |
| Email | ✅ |
| Live phone call, web chat | Coming in a later update |

Notes travel on a **Transfer**, which keeps the task inside ThreadConnect. They are not added to a Hand off or Refer out email.

## What Does Not Change

- Staff write notes in the same place they do today.
- Notes are internal. Nothing in them is sent to the caller.
- Reports work the way they did before.
- Each note is limited to 250 characters.
- Previous Notes can be read but not edited.

---

<Tabs>
<TabItem value="agents" label="👤 Staff Agents" default>

## For Staff Agents

Type your note, press **Send**, then **Transfer**. The next person sees it. Step by step: **[Notes travel with the task](/end-users/staff-agents/task-sender#notes-travel-with-the-task)**.

If you do not see a Previous Notes box, check three things: the task was transferred to you, a note was written before it was sent, and you have reloaded ThreadConnect since the feature was switched on.

</TabItem>
<TabItem value="admins" label="👑 Administrators">

## For Administrators

Traveling Task Notes is switched on per organization by the ThreadConnect team. It needs the [ThreadConnect Task Sender](/getting-started/feature-library/task-transfer-and-hand-off) (the **Send** button), because notes travel when a task is transferred.

- There is nothing to set up on your side.
- After it is switched on, ask your staff to reload ThreadConnect once.
- Notes stay with a task thread for 90 days.

</TabItem>
</Tabs>

## Availability

✅ **Available** for voicemail, fax, web form and email. Switched on per organization by the ThreadConnect team. Talk to your [ThreadConnect Care Team](/get-support/overview) to turn it on.

---

*Related: [ThreadConnect Task Sender](/end-users/staff-agents/task-sender) (agent how-to) · [Task Sender: Transfer, Hand off & Refer out](/getting-started/feature-library/task-transfer-and-hand-off) · [What's New](/whats-new).*
