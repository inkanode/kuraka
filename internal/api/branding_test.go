package api

import (
	"bytes"
	"context"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/InkaNode/kuraka/internal/libredesk"
	"github.com/InkaNode/kuraka/internal/store"
)

var testPNG = []byte("\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR")

func dataURL(mime string, data []byte) string {
	return "data:" + mime + ";base64," + base64.StdEncoding.EncodeToString(data)
}

func uploadAsset(t *testing.T, c *testClient, mime string, data []byte) string {
	t.Helper()
	return object(t, c.do("POST", "/branding/assets", map[string]string{"data": dataURL(mime, data)}, 201))["id"].(string)
}

func getAsset(t *testing.T, h *harness, id string) (int, http.Header, []byte) {
	t.Helper()
	resp, err := http.Get(h.http.URL + "/branding/assets/" + id)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(resp.Body)
	if err != nil {
		t.Fatal(err)
	}
	return resp.StatusCode, resp.Header, data
}

func TestResolveBranding(t *testing.T) {
	global := map[string]store.Branding{
		"default":  {Name: "Inka", Logo: "glogo", Color: "#111111", Banner: "gbanner"},
		"kuraka":   {Color: "#222222"},
		"stalwart": {Name: "Inka Mail"},
	}
	tenant := map[string]store.Branding{
		"default":  {Name: "Acme", Icon: "ticon"},
		"kuraka":   {GradientFrom: "#333333"},
		"stalwart": {Name: "ignored"},
	}
	for _, c := range []struct {
		app  string
		want store.Branding
	}{
		{"kuraka", store.Branding{Name: "Acme", Logo: "glogo", Icon: "ticon", Color: "#222222", GradientFrom: "#333333", Banner: "gbanner"}},
		{"stalwart", store.Branding{Name: "Inka Mail", Logo: "glogo", Color: "#111111", Banner: "gbanner"}},
		{"desk", store.Branding{Name: "Acme", Logo: "glogo", Icon: "ticon", Color: "#111111"}},
	} {
		if got := resolveBranding(c.app, tenant, global); got != c.want {
			t.Errorf("%s: got %+v, want %+v", c.app, got, c.want)
		}
	}
	if got := resolveBranding("kuraka", nil, nil); got != (store.Branding{}) {
		t.Errorf("empty: %+v", got)
	}
}

func TestBrandingValidation(t *testing.T) {
	h := newHarness(t, true)
	tenant := h.tenant("Acme")
	for _, c := range []struct {
		path string
		body map[string]string
	}{
		{"/branding/kuraka", map[string]string{"color": "red"}},
		{"/branding/kuraka", map[string]string{"gradient_to": "#12345"}},
		{"/branding/kuraka", map[string]string{"name": strings.Repeat("é", 65)}},
		{"/branding/kuraka", map[string]string{"name": "a\nb"}},
		{"/branding/kuraka", map[string]string{"title": "x"}},
		{"/branding/other", map[string]string{"name": "x"}},
		{fmt.Sprintf("/branding/stalwart?tenant=%d", tenant), map[string]string{"name": "x"}},
		{"/branding/kuraka", map[string]string{"logo": strings.Repeat("0", 32)}},
		{"/branding/kuraka", map[string]string{"icon": "../x"}},
		{"/branding/desk", map[string]string{"color": "#000000"}},
		{"/branding/default", map[string]string{"maintenance_message": "Maintenance"}},
		{"/branding/stalwart", map[string]string{"maintenance_message": "Maintenance"}},
		{"/branding/desk", map[string]string{"maintenance_message": "Maintenance"}},
		{"/branding/kuraka", map[string]string{"maintenance_message": strings.Repeat("界", 501)}},
		{"/branding/kuraka", map[string]string{"maintenance_message": "a\tb"}},
		{"/branding/kuraka", map[string]string{"maintenance_message": "a\rb"}},
		{"/branding/kuraka", map[string]string{"maintenance_message": "\x00text"}},
		{"/branding/kuraka", map[string]string{"maintenance_message": "text\x7f"}},
	} {
		assertCode(t, h.root.do("PUT", c.path, c.body, 422), "invalid_input")
	}
	h.root.do("PUT", "/branding/kuraka?tenant=999", map[string]string{"name": "x"}, 404)
	h.admin(tenant, "admin@acme.test").do("PUT", "/branding/kuraka", map[string]string{"name": "x"}, 403)
	id := uploadAsset(t, h.root, "image/png", testPNG)
	out := object(t, h.root.do("PUT", "/branding/kuraka", map[string]string{"name": "  Inka  ", "color": "#ABCDEF", "logo": id}, 200))
	saved := out["saved"].(map[string]any)
	if len(saved) != 3 || saved["name"] != "Inka" || saved["color"] != "#abcdef" || saved["logo"] != id || len(out["desks"].([]any)) != 0 {
		t.Fatalf("saved: %v", out)
	}
}

func TestBrandingMaintenanceMessage(t *testing.T) {
	h := newHarness(t, true)
	message := strings.Repeat("界", 498) + "\nX"
	out := object(t, h.root.do("PUT", "/branding/kuraka", map[string]string{"maintenance_message": "  " + message + "  \n"}, 200))
	if saved := out["saved"].(map[string]any); saved["maintenance_message"] != message {
		t.Fatalf("saved: %v", saved)
	}
	global, err := h.st.GetBranding(context.Background(), nil)
	if err != nil || global["kuraka"].MaintenanceMessage != message {
		t.Fatalf("stored message: %+v %v", global, err)
	}
	tenant := map[string]store.Branding{"kuraka": {Name: "Tenant"}}
	if got := resolveBranding("kuraka", tenant, global); got.MaintenanceMessage != message {
		t.Fatalf("inherited message: %+v", got)
	}
	tenant["kuraka"] = store.Branding{MaintenanceMessage: "Tenant message"}
	if got := resolveBranding("kuraka", tenant, global); got.MaintenanceMessage != "Tenant message" {
		t.Fatalf("tenant message: %+v", got)
	}
	h.root.do("PUT", "/branding/kuraka", map[string]string{"maintenance_message": "  \n  "}, 200)
	if got := object(t, h.root.do("GET", "/branding/kuraka", nil, 200)); got["maintenance_message"] != nil {
		t.Fatalf("empty message: %v", got)
	}
}

func TestBrandingAssetUpload(t *testing.T) {
	h := newHarness(t, true)
	id := uploadAsset(t, h.root, "image/png", testPNG)
	if !brandingAssetID.MatchString(id) {
		t.Fatalf("asset id %q", id)
	}
	big := append(append([]byte{}, testPNG...), make([]byte, maxBrandingAsset)...)
	for _, data := range []string{
		dataURL("image/jpeg", testPNG),
		dataURL("image/png", big),
		dataURL("image/svg+xml", []byte("<html><script>alert(1)</script></html>")),
		dataURL("text/html", []byte("<svg></svg>")),
		"image/png;base64," + base64.StdEncoding.EncodeToString(testPNG),
		"data:image/png;base64,***",
	} {
		assertCode(t, h.root.do("POST", "/branding/assets", map[string]string{"data": data}, 422), "invalid_input")
	}
	status, headers, data := getAsset(t, h, id)
	if status != 200 || headers.Get("Content-Type") != "image/png" || headers.Get("Cache-Control") != "public, max-age=31536000, immutable" || !bytes.Equal(data, testPNG) {
		t.Fatalf("png: %d %v", status, headers)
	}
	svg := uploadAsset(t, h.root, "image/svg+xml", []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`))
	status, headers, _ = getAsset(t, h, svg)
	if status != 200 || headers.Get("Content-Type") != "image/svg+xml" || headers.Get("Content-Security-Policy") != "default-src 'none'; style-src 'unsafe-inline'; sandbox" {
		t.Fatalf("svg: %d %v", status, headers)
	}
	for _, missing := range []string{strings.Repeat("0", 32), "not-an-id"} {
		if status, _, _ := getAsset(t, h, missing); status != 404 {
			t.Fatalf("%s: status %d", missing, status)
		}
	}
}

func TestPublicBranding(t *testing.T) {
	h := newHarness(t, true)
	tenant := h.tenant("Acme")
	id := uploadAsset(t, h.root, "image/png", testPNG)
	logo := "http://kuraka.test/branding/assets/" + id
	h.root.do("PUT", "/branding/default", map[string]string{"name": "Inka", "logo": id}, 200)
	h.root.do("PUT", "/branding/stalwart", map[string]string{"name": "Inka Mail"}, 200)
	h.root.do("PUT", fmt.Sprintf("/branding/kuraka?tenant=%d", tenant), map[string]string{"name": "Acme", "color": "#123456"}, 200)
	anon := h.newClient()
	if got := object(t, anon.do("GET", "/branding/kuraka", nil, 200)); len(got) != 2 || got["name"] != "Inka" || got["logo"] != logo {
		t.Fatalf("anonymous: %v", got)
	}
	if got := object(t, h.root.do("GET", "/branding/kuraka", nil, 200)); len(got) != 2 || got["name"] != "Inka" {
		t.Fatalf("superadmin: %v", got)
	}
	if got := object(t, h.admin(tenant, "admin@acme.test").do("GET", "/branding/kuraka", nil, 200)); len(got) != 3 || got["name"] != "Acme" || got["color"] != "#123456" || got["logo"] != logo {
		t.Fatalf("tenant: %v", got)
	}
	if got := object(t, anon.do("GET", "/branding/stalwart", nil, 200)); len(got) != 2 || got["name"] != "Inka Mail" || got["logo"] != logo {
		t.Fatalf("stalwart: %v", got)
	}
	anon.do("GET", "/branding/desk", nil, 404)
	anon.do("GET", "/branding", nil, 401)
	view := object(t, h.root.do("GET", fmt.Sprintf("/branding?tenant=%d", tenant), nil, 200))
	if view["scope"].(map[string]any)["kuraka"].(map[string]any)["name"] != "Acme" || view["global"].(map[string]any)["default"].(map[string]any)["logo"] != id {
		t.Fatalf("admin view: %v", view)
	}
	if view := object(t, h.root.do("GET", "/branding", nil, 200)); view["global"] != nil || view["scope"].(map[string]any)["stalwart"] == nil {
		t.Fatalf("global view: %v", view)
	}
	h.root.do("GET", "/branding?tenant=999", nil, 404)
}

func TestDeskBrandingPush(t *testing.T) {
	h, _, hd := integrations(t)
	tenant := h.tenant("Acme")
	helpdesk(t, h.root, tenant)
	helpdesk(t, h.root, h.tenant("Other"))
	enc, err := h.s.box.Seal([]byte("setup-password"))
	if err != nil {
		t.Fatal(err)
	}
	pending, err := h.st.CreateHelpdesk(context.Background(), store.Helpdesk{TenantID: tenant, Kind: "libredesk", Name: "pending.test", URL: "http://pending.test", Status: "pending", SetupSecretEnc: enc})
	if err != nil {
		t.Fatal(err)
	}
	id := uploadAsset(t, h.root, "image/png", testPNG)
	logo := "http://kuraka.test/branding/assets/" + id
	h.root.do("PUT", "/branding/kuraka", map[string]string{"name": "Kuraka only"}, 200)
	if len(hd.branding) != 0 {
		t.Fatalf("kuraka branding pushed: %v", hd.branding)
	}
	out := object(t, h.root.do("PUT", "/branding/default", map[string]string{"name": "Inka", "logo": id, "color": "#000000"}, 200))
	if desks := out["desks"].([]any); len(desks) != 2 || desks[0].(map[string]any)["url"] != "http://desk.test" || desks[0].(map[string]any)["error"] != nil {
		t.Fatalf("desks: %v", out)
	}
	if len(hd.branding) != 2 || hd.branding[0] != [4]string{"Inka", logo, "", ""} {
		t.Fatalf("pushed: %v", hd.branding)
	}
	hd.branding, hd.brandingErr = nil, errors.New("down")
	out = object(t, h.root.do("PUT", fmt.Sprintf("/branding/desk?tenant=%d", tenant), map[string]string{"name": "Acme Desk", "icon": id}, 200))
	if desks := out["desks"].([]any); len(desks) != 1 || desks[0].(map[string]any)["error"] != "Helpdesk branding failed" {
		t.Fatalf("failed push: %v", out)
	}
	if len(hd.branding) != 1 || hd.branding[0] != [4]string{"Acme Desk", logo, logo, ""} {
		t.Fatalf("tenant push: %v", hd.branding)
	}
	hd.branding, hd.brandingErr = nil, nil
	h.root.do("POST", fmt.Sprintf("/helpdesks/%d/activate", pending.ID), nil, 200)
	if len(hd.branding) != 1 || hd.branding[0] != [4]string{"Acme Desk", logo, logo, ""} {
		t.Fatalf("activation push: %v", hd.branding)
	}
}

func TestDeskRootURLPush(t *testing.T) {
	h, _, hd := integrations(t)
	tenant := h.tenant("Plain")
	enc, err := h.s.box.Seal([]byte("setup-password"))
	if err != nil {
		t.Fatal(err)
	}
	desk, err := h.st.CreateHelpdesk(context.Background(), store.Helpdesk{TenantID: tenant, Kind: "libredesk", Name: "desk.plain.test", URL: "http://kuraka-plain-desk:9000", Status: "pending", SetupSecretEnc: enc})
	if err != nil {
		t.Fatal(err)
	}
	h.root.do("POST", fmt.Sprintf("/helpdesks/%d/activate", desk.ID), nil, 200)
	if len(hd.branding) != 1 || hd.branding[0] != [4]string{"", "", "", "https://desk.plain.test"} {
		t.Fatalf("root URL push: %v", hd.branding)
	}
}

func TestResolveBrandingThemeSeal(t *testing.T) {
	global := map[string]store.Branding{
		"default": {Theme: "lapis", Mode: "dark", Seal: "hidden", SealURL: "https://global.test"},
		"kuraka":  {AccentColor: "#222222"},
	}
	tenant := map[string]store.Branding{
		"kuraka": {Theme: "custom", Color: "#111111", Seal: "custom", SealLight: "tlight"},
	}
	want := store.Branding{Theme: "custom", Mode: "dark", Color: "#111111", AccentColor: "#222222",
		Seal: "custom", SealLight: "tlight", SealURL: "https://global.test"}
	if got := resolveBranding("kuraka", tenant, global); got != want {
		t.Errorf("kuraka: got %+v, want %+v", got, want)
	}
	if got := resolveBranding("kuraka", nil, global); got.Theme != "lapis" || got.AccentColor != "#222222" || got.Seal != "hidden" {
		t.Errorf("global: %+v", got)
	}
	// Stalwart and the desk never take theme or seal.
	for _, app := range []string{"stalwart", "desk"} {
		got := resolveBranding(app, tenant, global)
		if got.Theme != "" || got.Mode != "" || got.AccentColor != "" || got.Seal != "" || got.SealLight != "" || got.SealDark != "" || got.SealURL != "" {
			t.Errorf("%s: %+v", app, got)
		}
	}
}

func TestBrandingThemeSealValidation(t *testing.T) {
	h := newHarness(t, true)
	tenant := h.tenant("Acme")
	id := uploadAsset(t, h.root, "image/png", testPNG)
	for _, c := range []struct {
		path string
		body map[string]string
	}{
		{"/branding/kuraka", map[string]string{"theme": "neon"}},
		{"/branding/kuraka", map[string]string{"theme": "OXIDO"}},
		{"/branding/kuraka", map[string]string{"mode": "auto"}},
		{"/branding/kuraka", map[string]string{"accent_color": "red"}},
		{"/branding/kuraka", map[string]string{"accent_color": "#12345"}},
		{"/branding/kuraka", map[string]string{"seal": "big"}},
		{"/branding/kuraka", map[string]string{"seal": "custom"}},
		{"/branding/kuraka", map[string]string{"seal": "custom", "seal_dark": id}},
		{"/branding/kuraka", map[string]string{"seal": "custom", "seal_light": strings.Repeat("0", 32)}},
		{"/branding/kuraka", map[string]string{"seal_light": "../x"}},
		{"/branding/kuraka", map[string]string{"seal_dark": strings.Repeat("0", 32)}},
		{"/branding/kuraka", map[string]string{"seal_url": "http://acme.test"}},
		{"/branding/kuraka", map[string]string{"seal_url": "javascript:alert(1)"}},
		{"/branding/kuraka", map[string]string{"seal_url": "//acme.test"}},
		{"/branding/kuraka", map[string]string{"seal_url": "acme.test"}},
		{"/branding/kuraka", map[string]string{"seal_url": "https://"}},
		{"/branding/kuraka", map[string]string{"seal_url": "https://acme.test/a b"}},
		{"/branding/kuraka", map[string]string{"seal_url": "https://acme.test/\n"}},
		{fmt.Sprintf("/branding/kuraka?tenant=%d", tenant), map[string]string{"seal_url": "ftp://acme.test"}},
	} {
		assertCode(t, h.root.do("PUT", c.path, c.body, 422), "invalid_input")
	}
	for _, app := range []string{"stalwart", "desk"} {
		for _, body := range []map[string]string{
			{"theme": "lapis"}, {"mode": "dark"}, {"accent_color": "#123456"}, {"seal": "hidden"},
			{"seal_light": id}, {"seal_dark": id}, {"seal_url": "https://acme.test"},
		} {
			assertCode(t, h.root.do("PUT", "/branding/"+app, body, 422), "invalid_input")
		}
	}
	out := object(t, h.root.do("PUT", "/branding/kuraka", map[string]string{
		"theme": "custom", "mode": "light", "color": "#ABCDEF", "accent_color": "#FEDCBA",
		"seal": "custom", "seal_light": id, "seal_dark": id, "seal_url": "https://acme.test/inka?a=1",
	}, 200))
	want := map[string]any{"theme": "custom", "mode": "light", "color": "#abcdef", "accent_color": "#fedcba",
		"seal": "custom", "seal_light": id, "seal_dark": id, "seal_url": "https://acme.test/inka?a=1"}
	saved := out["saved"].(map[string]any)
	if len(saved) != len(want) {
		t.Fatalf("saved: %v", saved)
	}
	for k, v := range want {
		if saved[k] != v {
			t.Fatalf("saved %s: %v", k, saved)
		}
	}
	// Default is inherited by Kuraka, so it takes the same fields.
	h.root.do("PUT", "/branding/default", map[string]string{"theme": "lapis", "mode": "system", "seal": "hidden"}, 200)
	// A seal that stops using an image releases it.
	h.root.do("PUT", "/branding/kuraka", map[string]string{"seal": "hidden"}, 200)
	h.root.do("PUT", "/branding/kuraka", map[string]string{"seal": "inkanode", "seal_url": ""}, 200)
}

func TestPublicBrandingThemeSeal(t *testing.T) {
	h := newHarness(t, true)
	tenant := h.tenant("Acme")
	light := uploadAsset(t, h.root, "image/png", testPNG)
	dark := uploadAsset(t, h.root, "image/svg+xml", []byte(`<svg xmlns="http://www.w3.org/2000/svg"></svg>`))
	base := "http://kuraka.test/branding/assets/"
	h.root.do("PUT", "/branding/default", map[string]string{"theme": "lapis", "mode": "dark", "seal": "hidden"}, 200)
	h.root.do("PUT", "/branding/stalwart", map[string]string{"name": "Inka Mail"}, 200)
	h.root.do("PUT", fmt.Sprintf("/branding/kuraka?tenant=%d", tenant), map[string]string{
		"theme": "custom", "color": "#123456", "accent_color": "#654321",
		"seal": "custom", "seal_light": light, "seal_dark": dark, "seal_url": "https://acme.test",
	}, 200)
	anon := h.newClient()
	got := object(t, anon.do("GET", "/branding/kuraka", nil, 200))
	if len(got) != 3 || got["theme"] != "lapis" || got["mode"] != "dark" || got["seal"] != "hidden" {
		t.Fatalf("anonymous: %v", got)
	}
	got = object(t, h.admin(tenant, "admin@acme.test").do("GET", "/branding/kuraka", nil, 200))
	if len(got) != 8 || got["theme"] != "custom" || got["mode"] != "dark" || got["color"] != "#123456" || got["accent_color"] != "#654321" ||
		got["seal"] != "custom" || got["seal_light"] != base+light || got["seal_dark"] != base+dark || got["seal_url"] != "https://acme.test" {
		t.Fatalf("tenant: %v", got)
	}
	if got := object(t, anon.do("GET", "/branding/stalwart", nil, 200)); len(got) != 1 || got["name"] != "Inka Mail" {
		t.Fatalf("stalwart: %v", got)
	}
}

func TestResolveFullDesign(t *testing.T) {
	on, off := true, false
	for _, c := range []struct {
		name           string
		app            string
		tenant, global map[string]store.Branding
		want           bool
	}{
		{"nothing set", "desk", nil, nil, true},
		{"global off", "desk", nil, map[string]store.Branding{"desk": {FullDesign: &off}}, false},
		{"tenant overrides global", "desk", map[string]store.Branding{"desk": {FullDesign: &on}}, map[string]store.Branding{"desk": {FullDesign: &off}}, true},
		{"tenant off over global on", "desk", map[string]store.Branding{"desk": {FullDesign: &off}}, map[string]store.Branding{"desk": {FullDesign: &on}}, false},
		{"tenant unset takes global", "desk", map[string]store.Branding{"desk": {Name: "x"}}, map[string]store.Branding{"desk": {FullDesign: &off}}, false},
		{"stalwart global", "stalwart", nil, map[string]store.Branding{"stalwart": {FullDesign: &off}}, false},
		{"stalwart ignores tenant", "stalwart", map[string]store.Branding{"stalwart": {FullDesign: &off}}, nil, true},
	} {
		if got := resolveFullDesign(c.app, c.tenant, c.global); got != c.want {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

func TestBrandingFullDesignValidation(t *testing.T) {
	h := newHarness(t, true)
	tenant := h.tenant("Acme")
	for _, path := range []string{"/branding/kuraka", "/branding/default", fmt.Sprintf("/branding/stalwart?tenant=%d", tenant)} {
		assertCode(t, h.root.do("PUT", path, map[string]any{"full_design": false}, 422), "invalid_input")
	}
	for _, path := range []string{"/branding/desk", fmt.Sprintf("/branding/desk?tenant=%d", tenant), "/branding/stalwart"} {
		out := object(t, h.root.do("PUT", path, map[string]any{"full_design": false}, 200))
		if saved := out["saved"].(map[string]any); saved["full_design"] != false {
			t.Fatalf("%s saved: %v", path, saved)
		}
	}
	global, err := h.st.GetBranding(context.Background(), nil)
	if err != nil || global["desk"].FullDesign == nil || *global["desk"].FullDesign || global["stalwart"].FullDesign == nil {
		t.Fatalf("stored: %+v %v", global, err)
	}
}

// styledHelpdesk is a helpdesk that also takes the Kuraka design.
type styledHelpdesk struct {
	*fakeHelpdesk
	styles []libredesk.DeskStyle
}

func (f *styledHelpdesk) ApplyBrandingStyle(_ context.Context, name, logo, favicon, root string, style *libredesk.DeskStyle) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.styles = append(f.styles, *style)
	return nil
}

func TestDeskStylePush(t *testing.T) {
	h, _, hd := integrations(t)
	sd := &styledHelpdesk{fakeHelpdesk: hd}
	h.s.newHelpdesk = func(string, string, string) HelpdeskAPI { return sd }
	acme, other := h.tenant("Acme"), h.tenant("Other")
	helpdesk(t, h.root, acme)
	helpdesk(t, h.root, other)
	last := func() libredesk.DeskStyle { return sd.styles[len(sd.styles)-1] }

	h.root.do("PUT", "/branding/desk", map[string]any{"full_design": false}, 200)
	if len(sd.styles) != 2 || last() != (libredesk.DeskStyle{Style: "coupled", Palette: "oxido", Mode: "system"}) {
		t.Fatalf("global full_design push: %v", sd.styles)
	}
	// A tenant override wins; only that tenant is pushed.
	sd.styles = nil
	h.root.do("PUT", fmt.Sprintf("/branding/desk?tenant=%d", acme), map[string]any{"full_design": true}, 200)
	if len(sd.styles) != 1 || last().Style != "full" {
		t.Fatalf("tenant full_design push: %v", sd.styles)
	}
	// A Kuraka theme or mode change re-syncs every helpdesk, with lapis and the mode.
	sd.styles = nil
	h.root.do("PUT", "/branding/kuraka", map[string]any{"theme": "lapis", "mode": "dark"}, 200)
	styles := map[string]bool{}
	for _, got := range sd.styles {
		if got.Palette != "lapis" || got.Mode != "dark" {
			t.Fatalf("theme push: %v", sd.styles)
		}
		styles[got.Style] = true
	}
	if len(sd.styles) != 2 || !styles["full"] || !styles["coupled"] {
		t.Fatalf("theme push: %v", sd.styles)
	}
	// Anything else about Kuraka's brand does not.
	sd.styles = nil
	h.root.do("PUT", "/branding/kuraka", map[string]any{"theme": "lapis", "mode": "dark", "name": "Inka"}, 200)
	if len(sd.styles) != 0 {
		t.Fatalf("name-only change pushed: %v", sd.styles)
	}
	// A custom theme maps to oxido.
	h.root.do("PUT", fmt.Sprintf("/branding/kuraka?tenant=%d", acme), map[string]any{"theme": "custom", "color": "#123456"}, 200)
	if len(sd.styles) != 1 || last() != (libredesk.DeskStyle{Style: "full", Palette: "oxido", Mode: "dark"}) {
		t.Fatalf("custom theme push: %v", sd.styles)
	}
}

func TestTenantHelpdeskInheritsGlobalThemeChange(t *testing.T) {
	h := newHarness(t, true)
	tenant := h.tenant("Acme")
	h.root.do("PUT", "/branding/kuraka", map[string]string{"theme": "oxido"}, 200)

	palettes := make(chan string, 1)
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/v1/inboxes", func(w http.ResponseWriter, r *http.Request) {
		w.WriteHeader(http.StatusOK)
	})
	mux.HandleFunc("GET /api/v1/settings/general", func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `{"status":"success","data":{"app.kuraka_style":"full","app.kuraka_palette":"oxido","app.kuraka_mode":"system"}}`)
	})
	mux.HandleFunc("PUT /api/v1/settings/general", func(w http.ResponseWriter, r *http.Request) {
		var settings map[string]string
		if err := json.NewDecoder(r.Body).Decode(&settings); err != nil {
			t.Errorf("decode Libredesk settings: %v", err)
			w.WriteHeader(http.StatusBadRequest)
			return
		}
		select {
		case palettes <- settings["app.kuraka_palette"]:
		default:
			t.Error("unexpected extra Libredesk settings update")
		}
		io.WriteString(w, `{"status":"success","data":true}`)
	})
	desk := httptest.NewServer(mux)
	defer desk.Close()
	h.root.do("POST", "/helpdesks", map[string]any{
		"tenant_id": tenant, "name": "Support", "url": desk.URL,
		"api_key": "test-key", "api_secret": "test-secret",
	}, 201)

	h.root.do("PUT", "/branding/kuraka", map[string]string{"theme": "lapis"}, 200)
	select {
	case got := <-palettes:
		if got != "lapis" {
			t.Fatalf("app.kuraka_palette = %q, want lapis", got)
		}
	default:
		t.Fatal("tenant helpdesk did not receive a settings update")
	}
}

func TestDeskStyleSkippedForUnstyledClients(t *testing.T) {
	h, _, hd := integrations(t)
	tenant := h.tenant("Acme")
	helpdesk(t, h.root, tenant)
	h.root.do("PUT", "/branding/desk", map[string]any{"full_design": false}, 200)
	h.root.do("PUT", "/branding/kuraka", map[string]any{"theme": "lapis"}, 200)
	if len(hd.branding) != 0 {
		t.Fatalf("pushed to a client without style support: %v", hd.branding)
	}
}
