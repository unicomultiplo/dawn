# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Two primary audiences, weighted equally:

- **Gift buyers**: looking for a distinctive present for an occasion (Natale, San Valentino, Pasqua, weddings, housewarmings, birthdays, graduations), often within a budget band (regali sotto €50 / €100 / €150) or for a recipient (per lei, per lui, genitori, sposi).
- **Home and table enthusiasts**: design lovers furnishing their own home and dressing their table, who follow brands and collections.

The storefront is Italian-language and sells mainly to Italian shoppers.

## Product Purpose

unicoemultiplo.com ("U&M") is an online design and homeware shop with about 2,600 products from curated brands (Seletti, Bitossi Home, Brandani, knIndustrie, Brabantia, and others). Shoppers come to find an object worth giving or keeping. Success means they find something they love and buy it with confidence.

## Positioning

**Curation plus ideas.** Other shops sell the same brands; U&M's edge is the selection itself and the editorial guidance that helps people choose: the U&M blog, gift guides, table-setting inspiration and themed collections. Product pages, collections and editorial content should work together.

## Operating Context

- The store team, who are not developers, compose and rearrange pages in the Shopify theme editor. Homepage, collection and landing templates change often and land in the repo as `Update from Shopify for theme Main` commits.
- The commercial calendar is promo-heavy. Seasonal campaigns (Black Friday, Natale, San Valentino, Pasqua, January sales) regularly take over the homepage, the announcement bar and banners.
- Service promises appear across the site: free delivery from €79 (returns are paid by the customer); cards, PayPal, bank transfer, cash on delivery and Klarna; support by chat, phone, email and WhatsApp.
- There is a newsletter with a 10% sign-up incentive ("Per iscritti Unici vantaggi Multipli").

## Capabilities and Constraints

- Shopify theme forked from Dawn 15.5.0. Plain Liquid, CSS and JS with no build step (see `docs/ARCHITECTURE.md`).
- Sections must stay merchant-configurable in the theme editor. Design work cannot assume fixed copy or a fixed composition on editor-managed templates.
- Designs must also hold up while a campaign takeover is running, not only in a neutral state.
- New UI copy is needed in both Italian (`locales/it.json`) and English (`locales/en.default.json`).
- Chrome UI uses `<span>`, not `<h2>`/`<h3>`, by SEO convention (ARCHITECTURE.md D3).

## Brand Commitments

- Name: Unico e Multiplo, short form "U&M" (e.g. "Il Blog U&M", "NEWSLETTER U&M").
- The voice is warm and second-person, in Italian, framed around design you love and living with objects ("Il design che ami", "Lo stile che dà forma alle tue idee").

## Evidence on Hand

- Real catalogue, brand collections, blog articles and gift-guide collections on the live store.
- Store logo and favicon are set in the theme settings (`config/settings_data.json`).
- No customer testimonials, review data or press coverage were found in the repo. Do not invent them.

## Product Principles

1. **Help people choose.** Curation and ideas set U&M apart, so guidance (occasions, recipients, budgets, inspiration) deserves as much care as the catalogue.
2. **Serve both the gift buyer and the home enthusiast.** Neither path should feel secondary.
3. **The merchant composes.** Build flexible sections the store team can rearrange, not one-off layouts.
4. **Campaigns come and go; the store stays recognisable.** Seasonal promotions must fit the system rather than break it.
5. **Let the objects lead.** The products are design pieces, and the interface should present them, not compete with them.
