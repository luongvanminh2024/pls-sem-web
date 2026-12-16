"""Profile reads and writes."""

import uuid

from accounts.models import Profile


class ProfileRepository:
    """The only place that touches the `profiles` table."""

    def get(self, profile_id: uuid.UUID) -> Profile | None:
        """Return one profile, or None."""
        return Profile.objects.filter(pk=profile_id).first()

    def get_or_create(self, profile_id: uuid.UUID, email: str) -> Profile:
        """Return the profile for a login id, creating a minimal one on first sight."""
        profile, _ = Profile.objects.get_or_create(pk=profile_id, defaults={'email': email})
        return profile
