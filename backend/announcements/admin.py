from django.contrib import admin

from .models import Announcement, ContactMessage

admin.site.register([Announcement, ContactMessage])
