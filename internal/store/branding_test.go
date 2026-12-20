package store

import (
	"context"
	"testing"
	"time"
)

func TestBranding(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()
	tenant, err := s.CreateTenant(ctx, "Acme")
	mustOK(t, err)
	mustOK(t, s.SetBranding(ctx, nil, "default", Branding{Name: "Global", Logo: "old"}))
	mustOK(t, s.SetBranding(ctx, nil, "default", Branding{Name: "Global", Logo: "logo"}))
	mustOK(t, s.SetBranding(ctx, &tenant.ID, "default", Branding{Name: "Acme"}))
	global, err := s.GetBranding(ctx, nil)
	if err != nil || len(global) != 1 || global["default"] != (Branding{Name: "Global", Logo: "logo"}) {
		t.Fatalf("global: %+v %v", global, err)
	}
	scoped, err := s.GetBranding(ctx, &tenant.ID)
	if err != nil || len(scoped) != 1 || scoped["default"] != (Branding{Name: "Acme"}) {
		t.Fatalf("tenant: %+v %v", scoped, err)
	}
	mustOK(t, s.SetBranding(ctx, &tenant.ID, "default", Branding{}))
	if scoped, err := s.GetBranding(ctx, &tenant.ID); err != nil || len(scoped) != 0 {
		t.Fatalf("empty branding kept: %+v %v", scoped, err)
	}
	mustErrorIs(t, s.SetBranding(ctx, nil, "other", Branding{Name: "x"}), ErrConflict)
	mustOK(t, s.SetBranding(ctx, &tenant.ID, "kuraka", Branding{Color: "#000000"}))
	mustOK(t, s.DeleteTenant(ctx, tenant.ID))
	var n int
	mustOK(t, s.db.QueryRowContext(ctx, `SELECT count(*) FROM branding WHERE tenant_id IS NOT NULL`).Scan(&n))
	if n != 0 {
		t.Fatalf("tenant branding not cascaded: %d rows", n)
	}
}

func TestBrandingAssets(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()
	for _, id := range []string{"logo", "unused"} {
		mustOK(t, s.CreateBrandingAsset(ctx, id, "image/png", []byte(id)))
	}
	mustErrorIs(t, s.CreateBrandingAsset(ctx, "logo", "image/png", []byte("x")), ErrConflict)
	mustOK(t, s.SetBranding(ctx, nil, "kuraka", Branding{Logo: "logo"}))
	mustOK(t, s.DeleteUnusedBrandingAssets(ctx, time.Now().Add(-time.Hour)))
	if _, _, err := s.GetBrandingAsset(ctx, "unused"); err != nil {
		t.Fatalf("fresh asset deleted: %v", err)
	}
	mustOK(t, s.DeleteUnusedBrandingAssets(ctx, time.Now().Add(time.Hour)))
	contentType, data, err := s.GetBrandingAsset(ctx, "logo")
	if err != nil || contentType != "image/png" || string(data) != "logo" {
		t.Fatalf("used asset: %q %q %v", contentType, data, err)
	}
	_, _, err = s.GetBrandingAsset(ctx, "unused")
	mustErrorIs(t, err, ErrNotFound)
}

func TestBrandingThemeSeal(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()
	want := Branding{Theme: "custom", Mode: "dark", Color: "#111111", AccentColor: "#222222",
		Seal: "custom", SealLight: "light", SealDark: "dark", SealURL: "https://acme.test"}
	mustOK(t, s.SetBranding(ctx, nil, "kuraka", want))
	got, err := s.GetBranding(ctx, nil)
	if err != nil || got["kuraka"] != want {
		t.Fatalf("theme and seal: %+v %v", got, err)
	}
	// Rows saved before theme and seal existed stay valid.
	_, err = s.db.ExecContext(ctx, `INSERT INTO branding(tenant_id, app, data) VALUES (NULL, 'desk', '{"name":"Old","logo":"x"}')`)
	mustOK(t, err)
	if got, err := s.GetBranding(ctx, nil); err != nil || got["desk"] != (Branding{Name: "Old", Logo: "x"}) {
		t.Fatalf("old row: %+v %v", got, err)
	}
	for _, id := range []string{"light", "dark", "unused"} {
		mustOK(t, s.CreateBrandingAsset(ctx, id, "image/png", []byte(id)))
	}
	mustOK(t, s.DeleteUnusedBrandingAssets(ctx, time.Now().Add(time.Hour)))
	for _, id := range []string{"light", "dark"} {
		if _, _, err := s.GetBrandingAsset(ctx, id); err != nil {
			t.Fatalf("seal asset %s deleted: %v", id, err)
		}
	}
	_, _, err = s.GetBrandingAsset(ctx, "unused")
	mustErrorIs(t, err, ErrNotFound)
}

func TestBrandingFullDesign(t *testing.T) {
	s := newTestStore(t)
	ctx := context.Background()
	off := false
	// A row holding only full_design=false is not empty.
	mustOK(t, s.SetBranding(ctx, nil, "desk", Branding{FullDesign: &off}))
	mustOK(t, s.SetBranding(ctx, nil, "stalwart", Branding{Name: "Mail"}))
	got, err := s.GetBranding(ctx, nil)
	if err != nil || got["desk"].FullDesign == nil || *got["desk"].FullDesign || got["stalwart"].FullDesign != nil {
		t.Fatalf("full design: %+v %v", got, err)
	}
	on := true
	mustOK(t, s.SetBranding(ctx, nil, "desk", Branding{FullDesign: &on}))
	if got, err := s.GetBranding(ctx, nil); err != nil || got["desk"].FullDesign == nil || !*got["desk"].FullDesign {
		t.Fatalf("full design on: %+v %v", got, err)
	}
}
