// Validates example files (or files given as arguments) against the shared JSON Schemas,
// then runs cross-reference checks JSON Schema cannot express (ids that must exist, cycles...).
// Usage:
//   node scripts/validate.mjs              -> all examples; files in examples/invalid/ must FAIL
//   node scripts/validate.mjs a.plsweb ... -> only the given files (each must pass)
// Schema is picked from the file name: *.plsweb -> model, result-* -> result, job-* -> job,
// data-* -> data (read/prepare requests and statuses, data_table).
import { readFileSync, readdirSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import addFormats from 'ajv-formats'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const i18nVi = JSON.parse(readFileSync(join(root, '..', 'i18n', 'vi.json'), 'utf8'))

const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false, strictRequired: false })
addFormats(ajv)
for (const name of ['model', 'result', 'job', 'data']) {
  ajv.addSchema(JSON.parse(readFileSync(join(root, `${name}.schema.json`), 'utf8')))
}
const BASE = 'https://github.com/luongvanminh2024/pls-sem-web/schemas/'
const validators = {
  model: ajv.getSchema(`${BASE}model.schema.json`),
  result: ajv.getSchema(`${BASE}result.schema.json`),
  job: ajv.getSchema(`${BASE}job.schema.json`),
  data: ajv.getSchema(`${BASE}data.schema.json`),
}

/** Which schema a file follows, from its name. */
function kindOf(file) {
  const name = basename(file)
  if (name.endsWith('.plsweb')) return 'model'
  if (name.startsWith('result')) return 'result'
  if (name.startsWith('job')) return 'job'
  if (name.startsWith('data')) return 'data'
  return null
}

/** Ajv errors as readable lines; drops the noisy "must match then schema" wrappers. */
function schemaErrors(validate) {
  return (validate.errors ?? [])
    .filter((e) => e.keyword !== 'if' && e.keyword !== 'oneOf')
    .map((e) => {
      const where = e.instancePath || '(root)'
      const extra =
        e.keyword === 'enum'
          ? ` (allowed: ${e.params.allowedValues.join(', ')})`
          : e.keyword === 'additionalProperties'
            ? ` ("${e.params.additionalProperty}")`
            : ''
      return `${where}: ${e.message}${extra}`
    })
}

/** True if the directed graph given as edges [from, to] has a cycle. */
function hasCycle(nodes, edges) {
  const next = new Map(nodes.map((n) => [n, []]))
  for (const [a, b] of edges) next.get(a)?.push(b)
  const state = new Map() // 1 = visiting, 2 = done
  const visit = (n) => {
    if (state.get(n) === 1) return true
    if (state.get(n) === 2) return false
    state.set(n, 1)
    for (const m of next.get(n) ?? []) if (visit(m)) return true
    state.set(n, 2)
    return false
  }
  return nodes.some(visit)
}

/** Cross-reference checks for a model (the `model` object of a .plsweb file or job request). */
function modelProblems(model, where = '/model') {
  const out = []
  const ids = new Set()
  const all = [...model.constructs, ...model.paths, ...(model.moderations ?? [])]
  for (const item of all) {
    if (ids.has(item.id)) out.push(`${where}: id "${item.id}" is used more than once`)
    ids.add(item.id)
  }
  const constructs = new Set(model.constructs.map((c) => c.id))
  const paths = new Map(model.paths.map((p) => [p.id, p]))
  model.paths.forEach((p, i) => {
    for (const end of ['from', 'to']) {
      if (!constructs.has(p[end])) out.push(`${where}/paths/${i}/${end}: construct "${p[end]}" does not exist`)
    }
    if (p.from === p.to) out.push(`${where}/paths/${i}: a path cannot start and end at "${p.from}"`)
  })
  const seen = new Set()
  model.paths.forEach((p, i) => {
    const key = `${p.from}->${p.to}`
    if (seen.has(key)) out.push(`${where}/paths/${i}: duplicate path ${key}`)
    seen.add(key)
  })
  if (hasCycle([...constructs], model.paths.map((p) => [p.from, p.to]))) {
    out.push(`${where}/paths: the structural model has a loop (PLS needs a recursive model)`)
  }
  ;(model.moderations ?? []).forEach((m, i) => {
    if (!constructs.has(m.moderator)) out.push(`${where}/moderations/${i}/moderator: construct "${m.moderator}" does not exist`)
    const p = paths.get(m.path)
    if (!p) out.push(`${where}/moderations/${i}/path: path "${m.path}" does not exist`)
    else if (p.from === m.moderator || p.to === m.moderator) {
      out.push(`${where}/moderations/${i}: moderator "${m.moderator}" is already an end of path "${m.path}"`)
    }
  })
  model.constructs.forEach((c, i) => {
    for (const d of c.dimensions ?? []) {
      if (d === c.id) out.push(`${where}/constructs/${i}/dimensions: "${c.id}" cannot be its own dimension`)
      else if (!constructs.has(d)) out.push(`${where}/constructs/${i}/dimensions: construct "${d}" does not exist`)
    }
  })
  return out
}

/** Cross-reference checks for a whole .plsweb file. */
function plswebProblems(doc) {
  const out = modelProblems(doc.model)
  const constructs = new Set(doc.model.constructs.map((c) => c.id))
  for (const id of Object.keys(doc.layout.constructs)) {
    if (!constructs.has(id)) out.push(`/layout/constructs: "${id}" is not a construct`)
  }
  for (const id of constructs) {
    if (!(id in doc.layout.constructs)) out.push(`/layout/constructs: construct "${id}" has no position`)
  }
  if (doc.data) {
    const cols = new Set(doc.data.columns)
    doc.model.constructs.forEach((c, i) => {
      ;(c.indicators ?? []).forEach((ind, j) => {
        if (!cols.has(ind)) out.push(`/model/constructs/${i}/indicators/${j}: column "${ind}" is not in data.columns`)
      })
    })
    if (doc.data.rows) {
      if (doc.data.rows.length !== doc.data.n_rows) {
        out.push(`/data/rows: ${doc.data.rows.length} rows but n_rows is ${doc.data.n_rows}`)
      }
      doc.data.rows.forEach((r, i) => {
        if (r.length !== doc.data.columns.length) {
          out.push(`/data/rows/${i}: ${r.length} values but there are ${doc.data.columns.length} columns`)
        }
      })
    }
  }
  return out
}

/** Every i18n key referenced by a result must exist (CLAUDE.md rule 1). */
function resultProblems(doc) {
  const out = []
  const walk = (node, path) => {
    if (Array.isArray(node)) return node.forEach((v, i) => walk(v, `${path}/${i}`))
    if (node && typeof node === 'object') {
      for (const [k, v] of Object.entries(node)) {
        if ((k === 'key' && path.includes('/notes')) || k.endsWith('_key')) {
          if (typeof v === 'string' && v.includes('.') && !(v in i18nVi)) {
            out.push(`${path}/${k}: i18n key "${v}" is not in packages/i18n`)
          }
        }
        walk(v, `${path}/${k}`)
      }
    }
  }
  walk(doc, '')
  return out
}

/** Sizes of a data_table must agree with its columns and values. */
function dataTableProblems(doc) {
  const out = []
  if (doc.columns.length !== doc.n_cols) out.push(`/columns: ${doc.columns.length} columns but n_cols is ${doc.n_cols}`)
  if (doc.values.length !== doc.n_cols) out.push(`/values: ${doc.values.length} columns but n_cols is ${doc.n_cols}`)
  doc.values.forEach((col, j) => {
    if (col.length !== doc.n_rows) out.push(`/values/${j}: ${col.length} values but n_rows is ${doc.n_rows}`)
  })
  if (doc.row_ids.length !== doc.n_rows) out.push(`/row_ids: ${doc.row_ids.length} ids but n_rows is ${doc.n_rows}`)
  if (new Set(doc.row_ids).size !== doc.row_ids.length) out.push('/row_ids: ids must be unique')
  if (doc.means.length !== doc.n_cols) out.push(`/means: ${doc.means.length} means but n_cols is ${doc.n_cols}`)
  return out
}

/** Validates one file; returns a list of problems (empty = valid). */
function check(file) {
  const kind = kindOf(file)
  if (!kind) return [`cannot tell which schema applies (name it *.plsweb, result-*.json, job-*.json or data-*.json)`]
  let doc
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'))
  } catch (err) {
    return [`not valid JSON: ${err.message}`]
  }
  let validate = validators[kind]
  if (kind === 'job') {
    // Validate against the one message type named in `message`, so errors stay specific.
    const types = ['job_request', 'job_status']
    if (!types.includes(doc?.message)) return [`/message: must be one of ${types.join(', ')}`]
    validate = ajv.getSchema(`${BASE}job.schema.json#/$defs/${doc.message}`)
  }
  if (kind === 'data') {
    const types = [
      'read_data_request',
      'read_data_status',
      'prepare_data_request',
      'prepare_data_status',
      'data_table',
    ]
    if (!types.includes(doc?.message)) return [`/message: must be one of ${types.join(', ')}`]
    validate = ajv.getSchema(`${BASE}data.schema.json#/$defs/${doc.message}`)
  }
  if (!validate(doc)) return schemaErrors(validate)
  if (kind === 'model') return [...plswebProblems(doc), ...(doc.results ?? []).flatMap(resultProblems)]
  if (kind === 'result') return resultProblems(doc)
  if (kind === 'data') return doc.message === 'data_table' ? dataTableProblems(doc) : []
  // job messages
  if (doc.message === 'job_request') return modelProblems(doc.model)
  return []
}

const args = process.argv.slice(2)
const files = args.length
  ? args.map((f) => resolve(f))
  : readdirSync(join(root, 'examples'), { recursive: true })
      .map((f) => join(root, 'examples', f))
      .filter((f) => /\.(plsweb|json)$/.test(f))
let failed = 0
for (const file of files) {
  const shouldFail = !args.length && relative(join(root, 'examples'), file).startsWith('invalid')
  const problems = check(file)
  const name = relative(process.cwd(), file)
  if (shouldFail) {
    if (problems.length === 0) {
      failed++
      console.log(`FAIL  ${name}: expected to be rejected but passed`)
    } else {
      console.log(`ok    ${name}: rejected as expected`)
      for (const p of problems) console.log(`        - ${p}`)
    }
  } else if (problems.length) {
    failed++
    console.log(`FAIL  ${name}`)
    for (const p of problems) console.log(`        - ${p}`)
  } else {
    console.log(`ok    ${name}`)
  }
}
console.log(failed ? `\n${failed} file(s) failed` : `\nAll ${files.length} file(s) OK`)
process.exit(failed ? 1 : 0)
