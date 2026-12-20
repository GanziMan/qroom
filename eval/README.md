# Appliance analysis eval

Measures the analysis pipeline (Pass A → B → C → finalize) on real photos, so model,
effort and prompt changes can be compared with numbers instead of impressions.

## Cases

One folder per appliance under `eval/cases/` (git-ignored except `example/`; keep the real
set in the project files so it isn't published):

```
eval/cases/boiler-ko/
  case.json
  panel.jpg
  closeup.jpg   (optional, up to 3 photos)
```

`case.json`:

- `host_lang`: the host's language (`ko`, `ja`, `en`, ...), `host_name`: optional name the host would type.
- `photos`: file names, main control panel first.
- `expected.device_type`: one of `DEVICE_TYPES`.
- `expected.controls[]`: `text` exactly as printed on the device, `photo_index`, `box` on a 0-1000 scale
  (`x`,`y` = top-left, `w`,`h`), and optionally `risk` (`safe`/`caution`/`danger`).
  Rough boxes are fine; IoU ≥ 0.5 counts as a hit.

Fastest way to build an answer key: put the photos and a `case.json` without `expected`, run
`npm run eval -- --only boiler-ko --bootstrap`, then correct the texts, boxes and risks it wrote.

## Running

Needs `ANTHROPIC_API_KEY` and `GOOGLE_AI_API_KEY` (from `.env.local` or the shell). Calls the real
APIs, about $0.05 per appliance.

```
npm run eval                         # all cases
npm run eval -- --only boiler-ko     # one case
npm run eval -- --skip-b             # without Gemini boxes (is Pass B worth it?)
npm run eval -- --skip-c             # without crop verification
```

Columns: text recall/precision (exact text after NFKC and whitespace removal), mean IoU and IoU≥0.5
over text-matched controls, risk misses (expected danger/caution predicted lower), share of labels
that passed verification, cost and seconds per appliance. Full output goes to `eval/results/`.
