# Venture map provider setup

The patch works immediately using OpenFreeMap's MapLibre-compatible Positron style.

For a contracted production provider, set either:

```text
NEXT_PUBLIC_MAP_STYLE_URL=https://your-provider.example/style.json
```

or:

```text
NEXT_PUBLIC_MAPTILER_KEY=your-public-maptiler-key
```

When both are present, `NEXT_PUBLIC_MAP_STYLE_URL` takes priority.

After adding or changing a `NEXT_PUBLIC_` variable in Vercel, redeploy the project because Next.js embeds public environment variables at build time.

Venture keeps Google Maps links separate. The embedded maps are for discovery and route order; Google Maps handles live directions, traffic, and transit.

## Lock the MapTiler key to Venture's address

`NEXT_PUBLIC_MAPTILER_KEY` is sent to every visitor's browser, so anyone can
copy it. Restricting it by web address stops other sites from running up
Venture's MapTiler usage with it. This is a MapTiler dashboard setting; no code
change is needed.

1. Sign in at cloud.maptiler.com, open **API keys** and click Venture's key.
2. Under **Allowed HTTP origins**, add `venture.boogiebangers.com` and save.
   Don't add `*.vercel.app`: that would let anyone's Vercel site use the key.
3. In Vercel, set `NEXT_PUBLIC_MAPTILER_KEY` for **Production** only. Preview
   deploys and local dev then fall back to OpenFreeMap instead of showing a
   blank map because their address isn't allowed.
4. Redeploy if you changed the Vercel variable, then open the live site's map
   and check it loads. To test the lock, open the style URL
   (`https://api.maptiler.com/maps/streets-v4/style.json?key=...`) directly in
   a new tab: it should be refused, while the site's map
   still loads.

If Venture moves to a new domain, add it to the allowed list before switching.
