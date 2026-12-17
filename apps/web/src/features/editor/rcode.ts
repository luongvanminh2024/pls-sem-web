// "Code R" tab (2.6c): seminr code for the drawn model, built the same way the R engine builds it
// (apps/r-engine/R/analyses/pls/model.R): reflective -> composite (mode_A), formative -> mode_B,
// higher-order -> higher_composite with two_stage, moderation -> interaction_term of the path's
// source and the moderator plus a path from "source*moderator" to the path's target.
// Comments in the code come from the language files, so they follow the chosen language.
import type { Doc } from './model'

type T = (key: string) => string

const DEFAULT_BOOT = 2000
const DEFAULT_SEED = 123

/** R string literal. */
const q = (s: string) => `"${s.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`

/** IMAG1..IMAG5 -> multi_items("IMAG", 1:5); otherwise c("A", "B"); one column -> single_item. */
function items(cols: string[]): string {
  if (cols.length === 1) return `single_item(${q(cols[0] ?? '')})`
  const parts = cols.map((c) => /^(.*?)(\d+)$/.exec(c))
  const base = parts[0]?.[1]
  if (base && parts.every((p) => p && p[1] === base)) {
    const nums = parts.map((p) => Number(p?.[2]))
    const run = nums.every((n, i) => i === 0 || n === (nums[i - 1] ?? 0) + 1)
    const first = nums[0] ?? 1
    const list = run
      ? `${String(first)}:${String(first + nums.length - 1)}`
      : `c(${nums.join(', ')})`
    return `multi_items(${q(base)}, ${list})`
  }
  return `c(${cols.map(q).join(', ')})`
}

export function dataLine(isSample: boolean, label: string): string {
  if (isSample) return 'data <- mobi'
  const base = label.replace(/\.[^.]+$/, '') || 'du-lieu'
  return `data <- read.csv(${q(`${base}.csv`)})`
}

export function rCode(doc: Doc, read: string, t: T): string {
  const m = doc.model
  const name = (id: string) => m.constructs.find((c) => c.id === id)?.name ?? id
  const weights = (formative: boolean) => (formative ? ', weights = mode_B' : '')
  const cons = m.constructs.map((c) => {
    const formative = c.measurement === 'formative'
    if (c.type === 'higher_order') {
      const dims = (c.dimensions ?? []).map((d) => q(name(d))).join(', ')
      return `  higher_composite(${q(c.name)}, c(${dims}), method = two_stage${weights(formative)})`
    }
    const cols = c.indicators ?? []
    return `  composite(${q(c.name)}, ${cols.length ? items(cols) : 'c()'}${weights(formative)})`
  })
  const rels: string[] = []
  const byTo = new Map<string, string[]>()
  for (const p of m.paths) byTo.set(p.to, [...(byTo.get(p.to) ?? []), p.from])
  for (const [to, from] of byTo) {
    const src =
      from.length === 1 ? q(name(from[0] ?? '')) : `c(${from.map((f) => q(name(f))).join(', ')})`
    rels.push(`  paths(from = ${src}, to = ${q(name(to))})`)
  }
  for (const x of m.moderations) {
    const p = m.paths.find((y) => y.id === x.path)
    if (!p) continue
    cons.push(
      `  interaction_term(iv = ${q(name(p.from))}, moderator = ${q(name(x.moderator))}, method = two_stage)`,
    )
    rels.push(`  paths(from = ${q(`${name(p.from)}*${name(x.moderator)}`)}, to = ${q(name(p.to))})`)
  }
  return [
    `# ${t('rcode.c1')}`,
    '# install.packages(c("seminr", "DiagrammeRsvg"))',
    'library(seminr)',
    '',
    `# ${t('rcode.c2')}`,
    read,
    '',
    `# ${t('rcode.c3')}`,
    'mm <- constructs(',
    cons.join(',\n'),
    ')',
    '',
    `# ${t('rcode.c4')}`,
    'sm <- relationships(',
    rels.join(',\n'),
    ')',
    '',
    `# ${t('rcode.c5')}`,
    'pls_model <- estimate_pls(data = data, measurement_model = mm, structural_model = sm)',
    'summary_pls <- summary(pls_model)',
    'summary_pls',
    '',
    `# ${t('rcode.c6')}`,
    `boot_model <- bootstrap_model(seminr_model = pls_model, nboot = ${String(DEFAULT_BOOT)}, seed = ${String(DEFAULT_SEED)})`,
    'summary_boot <- summary(boot_model, alpha = 0.05)',
    'summary_boot',
    '',
    `# ${t('rcode.c7')}`,
    'plot(boot_model, title = "PLS-SEM")',
    `save_plot("${t('code.fileBase')}.png")`,
    `save_plot("${t('code.fileBase')}.svg")`,
    '',
  ].join('\n')
}

export type Token = { cls: string | null; text: string }

const R_KW =
  /^(function|if|else|for|while|repeat|in|next|break|return|library|require|TRUE|FALSE|NULL|NA|Inf|NaN)$/
const R_TOKEN =
  /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d+(?:\.\d+)?(?:[eE][-+]?\d+)?\b)|(<-|->|\|>|%[^%\s]*%|==|!=|<=|>=|[~=+*/^$@:-])|([A-Za-z.][\w.]*)(\s*\()?/g

/** RStudio-like colouring: comments, strings, numbers, operators, keywords, calls, arguments. */
export function highlightR(src: string): Token[] {
  const out: Token[] = []
  let last = 0
  for (const m of src.matchAll(R_TOKEN)) {
    const at = m.index
    if (at > last) out.push({ cls: null, text: src.slice(last, at) })
    last = at + m[0].length
    const [all, com, str, num, op, id, call] = m
    if (com) out.push({ cls: 'r-com', text: com })
    else if (str) out.push({ cls: 'r-str', text: str })
    else if (num) out.push({ cls: 'r-num', text: num })
    else if (op) out.push({ cls: 'r-op', text: op })
    else if (id) {
      const arg = /^\s*=(?!=)/.test(src.slice(last))
      const cls = R_KW.test(id) ? 'r-kw' : call ? 'r-fn' : arg ? 'r-arg' : null
      out.push({ cls, text: id })
      if (call) out.push({ cls: null, text: call })
    } else out.push({ cls: null, text: all })
  }
  if (last < src.length) out.push({ cls: null, text: src.slice(last) })
  return out
}
