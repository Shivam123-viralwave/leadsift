# Leadsift design system

Layout and rhythm follow the structure of clay.com (floating pill nav, big illustrated hero,
use-case tabs over a product table, stacked colour sections, dark closing card, cream footer).
Brand, copy, illustrations and logo are Leadsift's own. No assets were taken from clay.com.

## Type
- Headings: Geist Variable, semibold, tracking -0.035em, tight leading (0.95–1.05)
- Body / UI: Inter Variable

## Colour (tokens live only in client/src/index.css)
- Base: white `--background`, ink `#0B0B0C`, cream `#F6F4EF` for cards/footer, border `#E8E5DE`
- Section families (soft / mid / deep): blue (import), orange (qualify), lime (research), violet (outreach / AI)
- Lead status: ok green = qualified, warn amber = review, bad red = disqualified
- Buttons: ink pill (primary), secondary grey pill, lime pill with lime-deep text (accent CTA)

## Shapes
- Cards 24–32px radius on marketing, 16–24px in app; soft long shadows, no hard borders on colour sections
- Score shown as a small ring + number (green ≥70, amber ≥40, red below)

## Rules
- No raw hex in components except one-off gradient stops in illustrations
- Marketing illustrations use fictional example rows and are labelled "Illustration with example data"
- Features that aren't connected are shown disabled with an explanation (no mock data in the app)
