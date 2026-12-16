"""Service layer: business rules (who may see what, limits, job dispatch).

Calls repositories and ports only; never knows Supabase, SeaweedFS or R directly.
"""
