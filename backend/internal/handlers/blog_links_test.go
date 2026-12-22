package handlers

import (
	"errors"
	"testing"
)

func TestDropDeadPostLinks(t *testing.T) {
	published := func([]string) ([]string, error) { return []string{"live-post"}, nil }

	for name, tc := range map[string]struct{ in, want string }{
		"a dead link keeps its words":       {`<p>See <a href="/blog/gone">our <b>guide</b></a>.</p>`, `<p>See our <b>guide</b>.</p>`},
		"full address, slash, target":       {`<a href="https://nepalfillings.com/blog/gone/" target="_blank">x</a>`, `x`},
		"query and fragment":                {`<a class="c" href="/blog/gone?a=1#b">x</a>`, `x`},
		"a live link stays":                 {`<a href="/blog/live-post">x</a>`, `<a href="/blog/live-post">x</a>`},
		"live and dead side by side":        {`<a href="/blog/live-post">x</a> <a href="/blog/gone">y</a>`, `<a href="/blog/live-post">x</a> y`},
		"category, author and list stay":    {`<a href="/blog/category/sms">a</a><a href="/blog/author/me">b</a><a href="/blog">c</a>`, `<a href="/blog/category/sms">a</a><a href="/blog/author/me">b</a><a href="/blog">c</a>`},
		"other sites stay":                  {`<a href="https://example.com/blog/gone">x</a>`, `<a href="https://example.com/blog/gone">x</a>`},
		"archived related item is dropped":  {"<ul>\n  <li><a href=\"/blog\">All</a></li>\n  <li>Old post</a></li>\n  <li>Old two</a></li>\n</ul>", "<ul>\n  <li><a href=\"/blog\">All</a></li>\n</ul>"},
		"a plain item stays":                {`<ul><li>Just text</li></ul>`, `<ul><li>Just text</li></ul>`},
		"a link that never ends is skipped": {`<a href="/blog/gone">x</p><p><a href="/">y</a>`, `<a href="/blog/gone">x</p><p><a href="/">y</a>`},
	} {
		if got := dropDeadPostLinks(tc.in, published); got != tc.want {
			t.Errorf("%s:\n got %s\nwant %s", name, got, tc.want)
		}
	}

	in := `<a href="/blog/gone">x</a>`
	if got := dropDeadPostLinks(in, func([]string) ([]string, error) { return nil, errors.New("database is down") }); got != in {
		t.Errorf("links must stay when the lookup fails, got %s", got)
	}
}
