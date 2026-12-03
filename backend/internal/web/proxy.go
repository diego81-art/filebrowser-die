package web

import (
	"fmt"
	"net/http"
	"net/url"
	"strings"

	"github.com/gtsteffaniak/filebrowser/backend/internal/database/share"
	"github.com/gtsteffaniak/filebrowser/backend/pkg/settings"
)

func normalizeHTTPScheme(proto string) string {
	p := strings.ToLower(strings.TrimSpace(proto))
	switch p {
	case "http", "https":
		return p
	default:
		return ""
	}
}

func firstForwardedValue(v string) string {
	v = strings.TrimSpace(v)
	if i := strings.Index(v, ","); i >= 0 {
		v = strings.TrimSpace(v[:i])
	}
	return v
}

// requestScheme returns http or https from TLS and optionally trusted X-Forwarded-Proto.
func requestScheme(r *http.Request) string {
	cfg := &settings.Config
	if cfg.Http.TrustProxyHeaders {
		if proto := normalizeHTTPScheme(firstForwardedValue(r.Header.Get("X-Forwarded-Proto"))); proto != "" {
			return proto
		}
	}
	if r.TLS != nil {
		return "https"
	}
	return "http"
}

// requestHost returns the client-facing host, honoring trusted X-Forwarded-Host.
func requestHost(r *http.Request) string {
	cfg := &settings.Config
	if cfg.Http.TrustProxyHeaders {
		if h := firstForwardedValue(r.Header.Get("X-Forwarded-Host")); h != "" {
			return h
		}
	}
	return r.Host
}

// requestSchemeForPublicURL picks scheme for absolute share URLs (HTTPS default when forwarded host is trusted).
func requestSchemeForPublicURL(r *http.Request) string {
	cfg := &settings.Config
	if cfg.Http.TrustProxyHeaders {
		if proto := normalizeHTTPScheme(firstForwardedValue(r.Header.Get("X-Forwarded-Proto"))); proto != "" {
			return proto
		}
		if firstForwardedValue(r.Header.Get("X-Forwarded-Host")) != "" {
			return "https"
		}
	}
	return requestScheme(r)
}

// sameHostOriginHTTPS reports whether the browser's Origin or Referer uses https
// for the exact same host as the request (safe behind TLS-terminating reverse proxies).
func sameHostOriginHTTPS(r *http.Request, host string) bool {
	if r == nil || host == "" {
		return false
	}
	for _, hdr := range []string{r.Header.Get("Origin"), r.Header.Get("Referer")} {
		if hdr == "" {
			continue
		}
		u, err := url.Parse(hdr)
		if err != nil {
			continue
		}
		if strings.EqualFold(u.Scheme, "https") && strings.EqualFold(u.Host, host) {
			return true
		}
	}
	return false
}

func shareURLParams(r *http.Request) (host, scheme string) {
	if r == nil {
		return "", ""
	}
	host = requestHost(r)
	scheme = requestSchemeForPublicURL(r)
	if scheme == "http" && sameHostOriginHTTPS(r, host) {
		scheme = "https"
	}
	return host, scheme
}

// requestPageFullURL builds the canonical page URL from the request (or http.externalUrl when set).
func requestPageFullURL(r *http.Request) string {
	if settings.Config.Http.ExternalUrl != "" {
		return strings.TrimSuffix(settings.Config.Http.ExternalUrl, "/") + r.URL.Path
	}
	host, scheme := shareURLParams(r)
	return fmt.Sprintf("%s://%s%s", scheme, host, r.URL.Path)
}

// ShareURLFromRequest builds a public share or direct-download URL from the request and server config.
func ShareURLFromRequest(r *http.Request, hash string, isDirectDownload bool, hasPassword bool) string {
	host, scheme := shareURLParams(r)
	return share.PublicShareURL(host, scheme, hash, isDirectDownload, hasPassword)
}
