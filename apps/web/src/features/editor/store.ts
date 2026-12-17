// Editor state (dev/plan.md section 7): one Zustand store holds the drawn model, the selection and
// the undo history. Every change goes through `run` (a command: the state before it is kept, so
// Ctrl+Z puts it back). A drag is one command: `begin` keeps the state at the start, `live` moves
// things without filling the history, `end` drops the entry if nothing moved.
import { create } from 'zustand'
import { emptyDoc, type Doc } from './model'

const HISTORY = 100
const NOTICE_MS = 2600

export interface EditorState {
  doc: Doc
  past: Doc[]
  future: Doc[]
  /** Selected items: construct ids, `ind:<construct>/<column>` and `path:<id>`. */
  sel: string[]
  /** Construct whose name is being typed on the diagram. */
  renaming: string | null
  /** Data column whose code is asked for (a yellow box was double-clicked). */
  renamingCol: string | null
  /** Dotted grid on the canvas (kept in the browser, "plsweb.grid"). */
  grid: boolean
  /** The view is being moved with the right mouse button (or left + right) held. */
  panning: boolean
  /** Snapshot taken by `begin`, while a drag is under way. */
  gesture: Doc | null
  /** Short message shown over the canvas for a few seconds. */
  notice: { text: string; at: number } | null
  /** Tool in use: connect two circles, or attach a moderator to a path. */
  mode: Mode
  /** Double-clicked tool: stays on after each link until Esc. */
  sticky: boolean
  /** First circle chosen in the current tool. */
  pending: string | null
  /** Path under the moderator arrow (it snaps to its middle). */
  hoverPath: string | null
  /** Constructs marked red by the last model check. */
  bad: string[]

  load: (doc: Doc) => void
  run: (change: (doc: Doc) => void) => void
  begin: () => void
  live: (change: (doc: Doc) => void) => void
  end: () => void
  undo: () => void
  redo: () => void
  select: (sel: string[]) => void
  setRenaming: (id: string | null) => void
  setRenamingCol: (col: string | null) => void
  setGrid: (on: boolean) => void
  setPanning: (on: boolean) => void
  say: (text: string) => void
  setMode: (mode: Mode, sticky?: boolean) => void
  setPending: (id: string | null) => void
  setHoverPath: (id: string | null) => void
  setBad: (ids: string[]) => void
}

/** connect / moderate: link tools; hand: drag moves the view (2.11). */
export type Mode = 'connect' | 'moderate' | 'hand' | null

const push = (past: Doc[], doc: Doc) => [...past, doc].slice(-HISTORY)

const GRID_KEY = 'plsweb.grid'
function readGrid(): boolean {
  try {
    return localStorage.getItem(GRID_KEY) !== '0'
  } catch {
    return true
  }
}

export const useEditor = create<EditorState>()((set, get) => ({
  doc: emptyDoc(),
  past: [],
  future: [],
  sel: [],
  renaming: null,
  renamingCol: null,
  grid: readGrid(),
  panning: false,
  gesture: null,
  notice: null,
  mode: null,
  sticky: false,
  pending: null,
  hoverPath: null,
  bad: [],

  load: (doc) => {
    set({ doc, past: [], future: [], sel: [], renaming: null, gesture: null, mode: null, bad: [] })
  },
  run: (change) => {
    const before = get().doc
    const next = structuredClone(before)
    change(next)
    set({ doc: next, past: push(get().past, before), future: [] })
  },
  begin: () => {
    set({ gesture: get().doc })
  },
  live: (change) => {
    const next = structuredClone(get().doc)
    change(next)
    set({ doc: next })
  },
  end: () => {
    const { gesture, doc, past } = get()
    if (!gesture) return
    const moved = JSON.stringify(gesture) !== JSON.stringify(doc)
    set({ gesture: null, ...(moved ? { past: push(past, gesture), future: [] } : {}) })
  },
  undo: () => {
    const { past, doc, future } = get()
    const prev = past.at(-1)
    if (!prev) return
    set({ doc: prev, past: past.slice(0, -1), future: [doc, ...future], sel: [] })
  },
  redo: () => {
    const { past, doc, future } = get()
    const next = future[0]
    if (!next) return
    set({ doc: next, past: push(past, doc), future: future.slice(1), sel: [] })
  },
  select: (sel) => {
    set({ sel })
  },
  setRenaming: (id) => {
    set({ renaming: id })
  },
  setRenamingCol: (col) => {
    set({ renamingCol: col })
  },
  setPanning: (on) => {
    set({ panning: on })
  },
  setGrid: (on) => {
    set({ grid: on })
    try {
      localStorage.setItem(GRID_KEY, on ? '1' : '0')
    } catch {
      // Not kept after a reload.
    }
  },
  say: (text) => {
    const notice = { text, at: Date.now() }
    set({ notice })
    window.setTimeout(() => {
      if (get().notice === notice) set({ notice: null })
    }, NOTICE_MS)
  },
  setMode: (mode, sticky = false) => {
    set({ mode, sticky: mode !== null && sticky, pending: null, hoverPath: null })
  },
  setPending: (id) => {
    set({ pending: id })
  },
  setHoverPath: (id) => {
    if (get().hoverPath !== id) set({ hoverPath: id })
  },
  setBad: (ids) => {
    set({ bad: ids })
  },
}))
