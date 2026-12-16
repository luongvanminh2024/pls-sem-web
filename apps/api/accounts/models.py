"""Tables of the accounts module (docs/plan.md section 4, `profiles`)."""

import uuid

from django.db import models


class Profile(models.Model):
    """One person with an account.

    `id` equals the account id of the login provider (Supabase Auth today). Other tables point here,
    never at `auth.users`, so the login provider can change (dev/plan.md section 8).
    """

    class Role(models.TextChoices):
        USER = 'user'
        ADMIN = 'admin'

    class ThemeColor(models.TextChoices):
        JADE = 'jade'
        BLACK = 'black'
        BLUE = 'blue'

    class ThemeMode(models.TextChoices):
        LIGHT = 'light'
        DARK = 'dark'
        SYSTEM = 'system'

    class Language(models.TextChoices):
        VI = 'vi'
        EN = 'en'

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    email = models.EmailField(max_length=320, unique=True)
    display_name = models.CharField(max_length=200, blank=True)
    avatar_url = models.URLField(max_length=1000, blank=True)
    providers = models.JSONField(default=list, blank=True)  # e.g. ["email", "google"]
    signup_method = models.CharField(
        max_length=20, blank=True
    )  # email | google | microsoft | admin
    theme_color = models.CharField(max_length=10, choices=ThemeColor, default=ThemeColor.JADE)
    theme_mode = models.CharField(max_length=10, choices=ThemeMode, default=ThemeMode.SYSTEM)
    language = models.CharField(max_length=2, choices=Language, default=Language.VI)
    terms_accepted_at = models.DateTimeField(null=True, blank=True)
    role = models.CharField(max_length=10, choices=Role, default=Role.USER)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'profiles'

    def __str__(self) -> str:
        return self.email
