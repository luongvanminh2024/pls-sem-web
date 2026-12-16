// /api/v1/jobs calls. Types are written by hand for now; D0.13 generates them from OpenAPI.
import { apiFetch } from './client'

export type JobStatus = 'queued' | 'dispatched' | 'running' | 'done' | 'error' | 'cancelled'

/** A job as Django reports it. */
export interface Job {
  job_id: string
  status: JobStatus
  progress: number
  backend: string
  error_code: string
  /** '' | engine_starting | engine_busy | resending */
  notice: string
}

export const createSampleJob = () =>
  apiFetch<Job>('/api/v1/jobs', { method: 'POST', body: JSON.stringify({ sample: 'mobi' }) })

export const runJob = (id: string) => apiFetch<Job>(`/api/v1/jobs/${id}/run`, { method: 'POST' })

export const getJob = (id: string) => apiFetch<Job>(`/api/v1/jobs/${id}`)

export const getResultLink = (id: string) => apiFetch<{ url: string }>(`/api/v1/jobs/${id}/result`)
