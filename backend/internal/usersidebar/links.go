package usersidebar

import (
	"github.com/gtsteffaniak/filebrowser/backend/internal/database/users"
	"github.com/gtsteffaniak/filebrowser/backend/pkg/settings"
)

// prepareFrontendLink converts a stored sidebar link for API responses (source paths → display names).
func prepareFrontendLink(link users.SidebarLink) (users.SidebarLink, bool) {
	if !users.IsSourceSidebarCategory(link.Category) {
		return link, true
	}
	source, ok := resolveSourceLink(link)
	if !ok {
		return link, false
	}
	if full, ok := settings.Config.Server.SourceMap[source.Path]; ok {
		category := users.NormalizeSidebarLinkCategory(link.Category)
		if full.Config.ResolvedRules.IndexingDisabled &&
			users.BaseSidebarLinkCategory(category) == string(users.SidebarLinkSource) {
			if users.SidebarLinkDiskScopeRoot(category) {
				link.Category = string(users.SidebarLinkSourceAltRoot)
			} else {
				link.Category = string(users.SidebarLinkSourceAlt)
			}
		}
	}
	link.SourceName = source.Name
	if link.Name == "" {
		link.Name = source.Name
	}
	return link, true
}

// FrontendLinks converts backend sidebar links to frontend-style links.
// Tools links are excluded because the Tools section has been removed.
func FrontendLinks(links []users.SidebarLink, _ bool) []users.SidebarLink {
	if !users.SourceConfigLoaded() {
		return []users.SidebarLink{}
	}
	newLinks := []users.SidebarLink{}
	for _, link := range links {
		if link.Category == "tool" {
			continue
		}
		if users.IsSourceSidebarCategory(link.Category) {
			if link.SourceName == "" {
				continue
			}
			prepared, ok := prepareFrontendLink(link)
			if !ok {
				continue
			}
			link = prepared
		}
		newLinks = append(newLinks, link)
	}
	return newLinks
}
