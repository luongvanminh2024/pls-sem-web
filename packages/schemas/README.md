# packages/schemas

Versioned JSON Schemas (draft 2020-12) shared by `apps/web`, `apps/api` and `apps/r-engine` (dev/plan.md, section 7).
All keys are `snake_case`. Labels in results are i18n keys from `packages/i18n`, never display text.

| File | What it describes |
|---|---|
| `model.schema.json` | A saved model, also the content of a `.plsweb` file: model, layout, run settings, optional data and results. `format_version: 1` |
| `result.schema.json` | What every analysis returns: a list of blocks `table`, `chart`, `r_output`, `diagram_overlay`. `format_version: 1` |
| `job.schema.json` | v2, stateless R: `job_request` (POST /v1/run, with pre-signed `output` URLs) and `job_status` (content of `progress.json` and the response of `/v1/run`; `done` carries the sha256 of `result.json`) |

## Check

```
cd packages/schemas
npm install
npm run validate                         # all examples; files in examples/invalid/ must be rejected
node scripts/validate.mjs my-model.plsweb   # check one file
```

The checker picks the schema from the file name (`*.plsweb`, `result-*.json`, `job-*.json`) and, after the schema,
checks what JSON Schema cannot: unique ids, paths and moderations pointing at existing constructs, no loops in the
structural model, layout positions for every construct, indicators present in `data.columns`, row lengths, i18n keys
that exist. Errors point at the exact field, e.g. `/model/paths/9/to: construct "Trust" does not exist`.

## Mapping to seminr

| Schema | seminr |
|---|---|
| construct `type: first_order`, `measurement: reflective` | `composite(name, indicators, weights = mode_A)` |
| construct `type: first_order`, `measurement: formative` | `composite(name, indicators, weights = mode_B)` |
| construct `type: higher_order` | `higher_composite(name, dimensions, method = two_stage \| repeated_indicators, weights = mode_A \| mode_B)` |
| path `from -> to` | `paths(from, to)` |
| moderation `moderator` on path `p` | `interaction_term(iv = p.from, moderator, method)` and a path `p.from*moderator -> p.to` |
| run_settings `inner_weights`, `max_iterations`, `stop_criterion` | `estimate_pls(inner_weights = path_weighting \| path_factorial, maxIt, stopCriterion)` |
| run_settings `bootstrap_samples`, `seed` | `bootstrap_model(nboot, seed)` |

Reflective constructs use composite mode A (PLS-SEM as in Hair et al., 2021, *PLS-SEM Using R*), not consistent PLS.

## Examples

- `examples/mobi.plsweb`: the seminr `mobi` model (6 constructs, 9 paths). Used as the reference model from D0.6.
- `examples/mobi-moderation-hoc.plsweb`: moderation, a formative construct and a higher-order construct.
- `examples/result-pls.example.json`, `examples/job-*.example.json`: message shapes. **Numbers are illustrative placeholders, not seminr output.**
- `examples/invalid/`: files that must be rejected, one mistake each.

## Changing a schema

Breaking change = bump `format_version` and add an upgrader `vN -> vN+1` (web and api). Additive optional fields do not need a bump.
