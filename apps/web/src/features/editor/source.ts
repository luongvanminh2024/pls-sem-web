// Where the editor's columns come from (an upload, or the mobi sample), and the draft that is
// saved in the browser after every change (dev/plan.md section 12a), so a reload or a lost
// connection does not lose the drawing.
import { getUpload, fetchDataTable } from '../../shared/api/uploads'
import { shownEdits } from '../upload/useUpload'
import type { Doc } from './model'

/** Columns of the seminr `mobi` sample (packages/schemas/examples/mobi.plsweb). */
export const MOBI_COLUMNS = [
  'CUEX1',
  'CUEX2',
  'CUEX3',
  'CUSA1',
  'CUSA2',
  'CUSA3',
  'CUSCO',
  'CUSL1',
  'CUSL2',
  'CUSL3',
  'IMAG1',
  'IMAG2',
  'IMAG3',
  'IMAG4',
  'IMAG5',
  'PERQ1',
  'PERQ2',
  'PERQ3',
  'PERQ4',
  'PERQ5',
  'PERQ6',
  'PERQ7',
  'PERV1',
  'PERV2',
]
export const SAMPLE_ID = 'mobi'

export interface EditorSource {
  /** Upload id, or "mobi" for the sample. */
  key: string
  /** Shown above the column list: the file name, or the sample's name. */
  label: string
  /** Number columns the user did not hide: the ones that can be indicators. */
  columns: string[]
}

export async function loadSource(key: string, sampleLabel: string): Promise<EditorSource> {
  if (key === SAMPLE_ID) return { key, label: sampleLabel, columns: MOBI_COLUMNS }
  const upload = await getUpload(key)
  const table = await fetchDataTable(upload.prepared_url || upload.data_url)
  const hidden = new Set(shownEdits(upload, table).hidden)
  const columns = table.columns
    .filter((c) => c.type === 'numeric' && !hidden.has(c.name))
    .map((c) => c.name)
  return { key, label: upload.filename, columns }
}

const draftKey = (key: string) => `plsweb.draft.${key}`

export function readDraft(key: string): Doc | null {
  try {
    const raw = localStorage.getItem(draftKey(key))
    if (!raw) return null
    const d = JSON.parse(raw) as {
      model?: Partial<Doc['model']>
      layout?: Doc['layout']
    }
    if (!d.model || !Array.isArray(d.model.constructs) || !d.layout) return null
    return {
      model: {
        constructs: d.model.constructs,
        paths: d.model.paths ?? [],
        moderations: d.model.moderations ?? [],
      },
      layout: d.layout,
    }
  } catch {
    return null
  }
}

export function writeDraft(key: string, doc: Doc) {
  try {
    if (!doc.model.constructs.length) localStorage.removeItem(draftKey(key))
    else localStorage.setItem(draftKey(key), JSON.stringify(doc))
  } catch {
    // Storage full or blocked (private mode): the drawing still works, it is just not kept.
  }
}
