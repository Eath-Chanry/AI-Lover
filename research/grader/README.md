# Can simple rules grade learners' code?

AppMind checks each code lab against a short "done when" list. Without an AI key it uses hand-written text patterns ([`lib/lab-rules.ts`](../../lib/lab-rules.ts)). This experiment measures how often those rules are right.

## Result

| Measure | Rule-based grader |
|---|---|
| Items judged correctly | 81.3% (95% interval 76.8–85.4%) |
| Always answering "done" (baseline) | 80.5% |
| Agreement beyond chance (Cohen's kappa) | 0.43 |
| Finished items marked "not done" | 43 of 322 (13.4%) |
| Real mistakes marked "done" | 32 of 78 (41.0%) |
| Correct submissions that passed every item | 28 of 48 |
| Flawed submissions with at least one real mistake found | 33 of 48 |

**The rules are barely better than always saying "done", and they miss 4 in 10 mistakes.** They are kept as a free fallback, and the app now tells learners that the check is rough.

Every wrong judgement is listed in [`results.json`](results.json) under `errors`.

### Why it fails

- **Correct code in another style is rejected.** The rules expect names from the starter code. A learner who writes `_busy` and `_answer` instead of `_loading` and `_reply` fails three items in lab 2-1.
- **Order and logic are invisible.** 18 of the 32 missed mistakes have the right pieces used wrongly: the field is cleared before its text is saved, `||` and `&&` are combined without brackets, or `> 500` is used where `>= 500` is needed.
- **Meaning is invisible.** The other 14 are about wording, such as a spec that says it sends "whatever the AI needs".

## Method

1. **Tasks:** 12 labs on 4 platforms (iOS, Android, Flutter, React Native), which makes 48 tasks.
2. **Submissions:** one correct and one flawed answer for each task, 96 in total. Flawed answers have one or two realistic beginner mistakes.
3. **Labels:** true or false for every checklist item, in `submissions/<platform>/labels.json`, with a sentence describing the mistake.
4. **Blind authors:** four AI agents (Claude), one per platform, wrote the submissions and labels. They saw the task, checklist, hint and starter code. They were told not to open the grader's code and reported that they didn't.
5. **Excluded item:** "you ran the tests and they pass" (lab 3-3) was left out before the first run, because code can't show it. That leaves 400 items.
6. **Scoring:** [`score.ts`](score.ts). The interval comes from a bootstrap that resamples whole submissions, because items in one submission are related.
7. **No tuning:** the rules were not changed after the results were known.

## Limits

- The labels were written by AI. People have not checked them yet.
- The rules, the submissions and the labels all came from the same family of AI models, so they may share habits that real learners don't have.
- Half the submissions are flawed on purpose. Real error rates will differ.
- Almost nothing was compiled. The iOS code for labs 1-1 to 3-2 and the React Native code were type-checked, the latter with stand-ins for its libraries.
- With 100 items per platform, differences between platforms may be chance.

## Run it

```bash
npm run research:grader
```

The rule-based part is free and gives the same numbers every time. To also score Claude with the same prompt the app uses (needs an API key and costs money):

```bash
ANTHROPIC_API_KEY=your-key npm run research:grader -- --ai
```

**The Claude run has not been done yet**, so there is no claim here about whether it grades better.

## Next steps

1. Have two people label a sample, and report how often they agree.
2. Run Claude and a smaller model, and compare accuracy, cost and delay.
3. Collect real learners' submissions, with their permission.
