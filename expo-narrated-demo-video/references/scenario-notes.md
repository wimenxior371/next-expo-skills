# Scenario notes

Write these before recording. They serve the live demo too: the same notes work for presenting on stage and for driving a recorded take.

## Template

```md
# Demo notes - <date>

Highlights since <last demo>, ordered by demo impact. "Debug" = <where the debug overlay lives>.

## 1. <Feature, in user terms> - <ticket ids>

<One or two sentences: the story this scenario tells and why it matters.>

1. <State or screen shown first>
2. <Next state>
3. <Outcome>

Ways to trigger:

- Full path: <the real user flow, and any helper that speeds it up>.
- Shortcut: debug > <panel> > "<button>".
- Cycle states: "<toggle>" on <screens> switches in place, no restart.
- Needs: <real account / preview build / test data reset>, if any.
```

## What makes a good scenario

- **One story per clip.** "Employees scan, managers redeem" is a scenario; "everything on the dashboard" is not.
- **Ordered by impact.** Lead with what stakeholders asked for; put plumbing (content sources, logging) last.
- **Every state has a trigger.** If a state can only be reached by waiting for a backend, add a debug toggle first or cut it.
- **A visible before and after.** Show the state, flip the toggle on camera, show the change, flip it back if the contrast helps.
- **Real-backend scenarios list their prerequisites**: which account, which build type, how to reset test data between takes.

## Narration examples

Good, plain and on screen:

- "Some accounts are not ready right after sign-up. This screen asks the user to wait."
- "We tap Refresh. The status is still pending, so the screen stays."
- "Before sending, we make the backend fail."
- "The submit fails and a banner explains it. No data is lost."
- "Each text shows its source. Green is live CMS, red is mock."

Avoid:

- Implementation detail: "The 206 response from the exchange endpoint routes to ..." becomes "This account is still being set up."
- Ticket numbers, internal code names, people's names.
- Sign-offs ("That's it", "End of demo"). End on the last meaningful screen.

A short closing line that sums up the point works well instead: "Employees scan, managers redeem." or "Two of the six languages, one content source."
