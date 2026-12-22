package handlers

import (
	"regexp"
	"strings"
)

var (
	// "Related reading" items naming a post that was archived: the clean-up took away
	// the start of the link and left its title and </a> behind.
	orphanLinkItem = regexp.MustCompile(`(?i)\s*<li>[^<]*</a>\s*</li>`)

	postLink = regexp.MustCompile(`(?is)<a\s[^>]*?href="(?:https://nepalfillings\.com)?/blog/([a-z0-9-]+)/?(?:[?#][^"]*)?"[^>]*>(.*?)</a>`)
)

// dropDeadPostLinks keeps an article from sending readers to posts that aren't there.
// Some articles link to addresses that never existed, and posts can be archived after
// others have linked to them. The words stay; only the link goes. published returns
// which of the given slugs can be opened. If it fails, the links are left alone.
func dropDeadPostLinks(html string, published func(slugs []string) ([]string, error)) string {
	html = orphanLinkItem.ReplaceAllString(html, "")

	var slugs []string
	for _, m := range postLink.FindAllStringSubmatch(html, -1) {
		slugs = append(slugs, strings.ToLower(m[1]))
	}
	if len(slugs) == 0 {
		return html
	}

	found, err := published(slugs)
	if err != nil {
		return html
	}
	live := make(map[string]bool, len(found))
	for _, slug := range found {
		live[slug] = true
	}

	return postLink.ReplaceAllStringFunc(html, func(link string) string {
		m := postLink.FindStringSubmatch(link)
		// A second <a inside means the first link was never ended, so where it stops is a guess
		if live[strings.ToLower(m[1])] || strings.Contains(strings.ToLower(m[2]), "<a ") {
			return link
		}
		return m[2]
	})
}
