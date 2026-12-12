"""The refresh look loads without the OG flashing first, and never runs a cached old refresh (28 Nov 2026)."""
import hashlib
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class RefreshBootTest(unittest.TestCase):
    def setUp(self):
        self.html = (ROOT / 'index.html').read_text()
        self.head = self.html[:self.html.index('<body>')]

    def test_page_stays_dark_until_the_refresh_is_on(self):
        self.assertIn("className+=' rf-boot'", self.head)
        self.assertIn('html.rf-boot body{opacity:0}', self.head)
        self.assertIn('transition:none!important', self.head)
        self.assertIn('setTimeout(function(){document.documentElement.classList.remove', self.head)  # failsafe
        tail = self.html[self.html.rindex('Library refresh, 28 Nov 2026'):]
        self.assertIn('document.body.offsetWidth;document.documentElement.classList.remove', tail)
        self.assertIn("else document.documentElement.classList.remove('rf-boot')", tail)

    def test_og_is_never_hidden(self):
        self.assertIn("if(!/[?&]og(?:[=&]|$)/.test(location.search))", self.head)

    def test_refresh_files_are_versioned_to_their_contents(self):
        for name, attr in (('refresh.css', 'href'), ('refresh.js', 'src'), ('music-core.js', 'src'), ('music-home.js', 'src')):
            v = hashlib.sha256((ROOT / name).read_bytes()).hexdigest()[:10]
            found = re.findall(rf'{attr}="{re.escape(name)}\?v=([0-9a-f]+)"', self.html)
            self.assertEqual(found, [v], f'{name}: run build.py to restamp the hook')


if __name__ == '__main__':
    unittest.main()
