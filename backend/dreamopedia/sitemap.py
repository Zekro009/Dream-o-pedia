"""sitemap.xml for search engines, listing the website's public pages."""
import os
from xml.sax.saxutils import escape

from django.http import HttpResponse
from django.views.decorators.cache import cache_page

from dreams.classifier import CATEGORIES
from dreams.models import Dream
from forum.models import Category, Thread

STATIC_PAGES = ["/", "/themes", "/forum", "/about", "/privacy", "/terms"]


@cache_page(60 * 60)
def sitemap(request):
    base = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")
    urls = [(p, None) for p in STATIC_PAGES]
    urls += [(f"/?theme={c.slug}", None) for c in CATEGORIES]
    urls += [(f"/forum?category={c.slug}", None) for c in Category.objects.all()]
    dreams = Dream.objects.filter(
        visibility__in=[Dream.Visibility.PUBLIC, Dream.Visibility.ANONYMOUS],
        audience=Dream.Audience.ADULT,
    ).values_list("id", "updated_at")[:20000]
    urls += [(f"/dreams/{pk}", updated) for pk, updated in dreams]
    threads = Thread.objects.filter(is_removed=False, is_deleted=False).values_list("id", "created_at", "edited_at")[:20000]
    urls += [(f"/forum/t/{pk}", edited or created) for pk, created, edited in threads]

    items = []
    for path, modified in urls:
        lastmod = f"<lastmod>{modified.date().isoformat()}</lastmod>" if modified else ""
        items.append(f"<url><loc>{escape(base + path)}</loc>{lastmod}</url>")
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
        + "".join(items)
        + "</urlset>"
    )
    return HttpResponse(xml, content_type="application/xml")
