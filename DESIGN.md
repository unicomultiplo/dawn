---
name: Unico e Multiplo
description: Italian design and homeware store; a welcoming table of objects and gift ideas.
colors:
  ink: "#121212"
  paper: "#ffffff"
  linen-grey: "#f3f3f3"
  night-black: "#000000"
  logo-yellow: "#f4cf5f"
  campaign-steel-blue: "#598db2"
  campaign-red: "#cc0033"
typography:
  display:
    fontFamily: "Roboto, sans-serif"
    fontSize: "4rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.06rem"
  headline:
    fontFamily: "Roboto, sans-serif"
    fontSize: "2.4rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.06rem"
  title:
    fontFamily: "Roboto, sans-serif"
    fontSize: "1.8rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.06rem"
  body:
    fontFamily: "Roboto, sans-serif"
    fontSize: "1.6rem"
    fontWeight: 400
    lineHeight: 1.8
    letterSpacing: "0.06rem"
  label:
    fontFamily: "Roboto, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.1rem"
rounded:
  none: "0px"
  card: "8px"
  control: "6px"
  thumb: "6px"
  button: "8px"
  panel: "12px"
  pill: "40px"
spacing:
  section: "16px"
  grid: "20px"
  page-max: "1400px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    padding: "0 24px"
    height: "40px"
    typography: "{typography.label}"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.button}"
    padding: "0 24px"
    height: "40px"
    typography: "{typography.label}"
  button-small:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    padding: "0 16px"
    height: "36px"
    typography: "{typography.label}"
  button-main-action:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
    height: "44px"
    typography: "{typography.label}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "0 16px"
    height: "44px"
  product-card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
  badge:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
  announcement-bar:
    backgroundColor: "{colors.night-black}"
    textColor: "{colors.paper}"
---

# Design System: Unico e Multiplo

<!-- Values come from config/settings_data.json (theme editor) and Dawn's assets/base.css. Sizes are in rem on Dawn's 62.5% root: 1.6rem = 16px. -->

## Overview

**Creative North Star: "The Gift Table"**

The store is a generous table laid with objects and ideas. The tablecloth is plain: white surfaces, near-black ink, one sans-serif family. The colour comes from what is laid on it. Seletti, Bitossi and Brandani pieces are loud, patterned and handmade, and the large product and lifestyle photography carries the palette. The interface's job is to welcome and guide (occasions, recipients, budgets), not to decorate.

Density is relaxed, Dawn-standard: a 1400px page width, 16px between sections, 20px grid gutters, and full-bleed editorial banners between product rows. The friendliness lives in small things: softly rounded buttons and fields, pill-shaped badges, and the warm yellow "o" of the logo.

The table is re-laid every season. Campaign bands (Black Friday, Natale, San Valentino) bring their own colours. The table itself (header, type, controls, cards) stays the same underneath them.

**Key Characteristics:**
- White and near-black chrome; colour comes from products, photography and campaigns.
- A single sans-serif family (Roboto 400) for everything, with Dawn's open letter-spacing.
- Softly rounded controls (8px buttons, 6px fields and menu tiles), 8px cards and photos, 12px panels and pill badges; only full-width bands are square.
- Flat: no shadows anywhere.
- Black is the action colour; the logo yellow is the only brand accent.

## Colors

A neutral tablecloth with one warm brand accent; every other colour is seasonal merchandising.

### Primary
- **Ink** (`ink`): text, primary buttons, filled navigation pills (e.g. "BLACK FRIDAY") and the quick-link button rows on collections. Primary actions are ink on paper. Black is the brand's action colour.

### Secondary
- **Logo Yellow** (`logo-yellow`): the brand's one accent, from the "o" of the logo. It is used as a section background for promo bands and as a button colour in its own scheme. Use it sparingly, as a moment of warmth, never as body chrome.

### Neutral
- **Paper** (`paper`): the default background of pages, cards, the header and the cart drawer.
- **Linen Grey** (`linen-grey`): quiet alternate sections and the footer.
- **Night Black** (`night-black`): the announcement bar and inverted feature sections.

### Campaign colours (merchandising, not brand)
- **Campaign Red** (`campaign-red`): Black Friday and Natale bands, such as the 6px red line under the header and the highlighted menu item.
- **Campaign Steel Blue** (`campaign-steel-blue`): the button colour in the product and collection card scheme. It reads as an accent, but it is a merchandising choice made in the theme editor.

The theme editor holds about 20 colour schemes (`config/settings_data.json` → `color_schemes`). Many are one-off campaign schemes (burgundy `#930e40`/`#b25578`, dark green `#2b4743`, charcoal `#434343`). They belong to the season that created them and are not part of the system.

### Named Rules
**The Tablecloth Rule.** Chrome stays paper, ink and linen grey. Any other colour on screen should come from a product, a photograph, the logo yellow or a running campaign.

**The Seasonal Guest Rule.** Campaign colours live inside a section's colour scheme and leave with the season. Never promote a campaign colour into the header, base type or default controls.

## Typography

**Display Font:** Roboto (with system sans-serif fallback), weight 400
**Body Font:** Roboto, weight 400

**Character:** One plain, friendly grotesque in a regular weight, with medium (500) reserved for button labels. Hierarchy comes from size alone, never from weight or a second family. The serif "multiplo" in the logo is a logo asset, not a typeface for the site.

### Hierarchy
- **Display** (400, 30px mobile / 40px desktop, line-height 1.3): page titles: product names, collection titles, banner headlines. Hero banners use the larger Dawn display sizes (40–62px).
- **Headline** (400, 20px / 24px, 1.3): section headings ("Il Blog U&M", "I brand che definiscono il tuo stile").
- **Title** (400, 17px / 18px, 1.3): card titles, drawer and modal titles. Cards in a collection grid are the exception: 14px (15px from 750px), 400, two lines at most.
- **Body** (400, 15px mobile / 16px desktop, line-height 1.8, letter-spacing 0.06rem): descriptions, collection intros, editorial text. Keep lines to about 70ch.
- **Label** (400, 15px, letter-spacing 0.1rem): navigation and form labels. Buttons use 14px, medium (500), with normal tracking. Menu items appear in capitals because the merchant writes them that way in the admin menu; no CSS forces uppercase.

### Named Rules
**The One Voice Rule.** One family and one weight for text; button labels alone take medium (500). If something needs more emphasis, make it larger or give it more space, not bold. The exception is `<strong>` inside merchant-written copy.

## Layout

The page width is 1400px (`page_width`), with Dawn's 5rem side padding on desktop and 1.5rem on mobile. Sections are separated by 16px (`spacing_sections`), and product grids use 20px gaps (`spacing_grid_horizontal`, `spacing_grid_vertical`). Collections show 4 columns on desktop and 2 on mobile. Product pages use Dawn's split layout: media on the left, details on the right (sticky from 750px).

The header has the logo (180px wide on desktop, so it doesn't outweigh the 13px menu) at top left and search, account and cart icons at top right, with a dropdown menu on its own row underneath. A black announcement bar with a carousel sits above it. Editorial image banners run full-width between product rows.

Section spacing and composition on editor-managed templates belong to the merchant. New sections must offer padding settings rather than hard-code spacing.

On the homepage, vertical rhythm comes from section padding, not separators: chapter headings (rich-text sections) take 80px top padding. `spacing_sections` stays at 16px because it also spaces collection and product pages. Section headings are 24px (20px on phones) and left-aligned, with their text and photos on the same left edge; only the hero and the one featured object ("Divinamente originale", 40px) are louder, and only the newsletter, the service promises and full-width bands are centred. Categories come before the editorial sections, and there is one blog section. Sections are told apart by space: 96px from the end of one section to the next heading (80px top padding), against 20–40px inside a section, and a section's button sits on its left edge, under its content, never centred between two sections. The service promises are one column on phones and tablets, with 56px icons, so none hides in a slider.

## Elevation & Depth

The system is completely flat. Every shadow setting in the theme editor (buttons, inputs, cards, media, popups, drawers) is at or near 0% opacity. Depth comes from colour-scheme changes between sections and from 1px borders: media at 5% opacity, popups and drawers at 10%.

### Named Rules
**The Flat Table Rule.** Nothing floats. Separate things with a change of scheme, a hairline border or space, never a shadow.

## Shapes

The shape language is gently soft everywhere. Buttons have 8px corners; other controls (inputs, option choices, quantity selectors) have 6px, and badges are full pills (40px). This is the friendly note the system relies on. Product, collection and blog cards, photos and text boxes take 8px, like the buttons, from the theme editor's corner settings. A photo rounds all four corners, except in a tinted card, where the card is the visible shape. Anything that runs edge to edge (hero, banners) stays square. Interface panels take 12px (`--radius-panel`): the header dropdown, the search panel, the cart and account summary panels, info boxes, address cards, the add-address panel and the product page's photo frame. Thumbnails inside or under those surfaces (cart and order rows, the product gallery) take 6px (`--radius-thumb`). A panel that runs edge to edge on a phone drops its corners, and drawers stay square because they slide in from the screen edge. Media keeps a faint 1px border at 5% opacity.

### Named Rules
**The Soft Table Rule.** Anything you touch (buttons, fields, pills, badges) and every interface panel around it (menus, cart, account) gets rounded corners, 12px for panels and 6px for their thumbnails. The product page's gallery follows it too: the photo frame is a 12px panel and its thumbnails 6px tiles, like the option tiles. Cards, photos and text boxes take the buttons' 8px, and nothing but pills and round icons goes above 12px, so the shop reads soft without looking like an app. Full-width bands stay square.

## Components

### Buttons
Friendly, solid and plain.
- **Shape:** shadcn's large size: 8px corners, 40px tall with 24px side padding. Shortcut chips (`button--small`) are 36px with 16px; full-width main actions (add to cart, checkout) are 44px. On touch screens every button is at least 44px. (36px everywhere read too small for a shop.) Label 14px medium (500), normal tracking.
- **Primary:** ink background with paper label, e.g. "Aggiungi al carrello", which spans the full width of the product form.
- **Secondary:** shadcn's outline button without its shadow: clear fill, ink label, 1px border at 25% of the label colour (at 15% it read as a caption next to ink buttons). Over a photo (a banner without its text box) the border goes to full opacity, because a light edge disappears on an image.
- **Tertiary:** no border and no fill; used for small icon actions such as the cart's remove button.
- **Paper buttons** (account pages' Modifica / Elimina / Annulla, the 3D-model button) behave as secondary: 25% border, tint on hover. A light fill never takes the primary hover.
- **Border:** a real CSS border on the button, never Dawn's box-shadow ring, so it stays an even 1px all the way round the corners and never changes width.
- **Hover / Press:** the fill tints, the border stays put. Primary moves its fill's lightness 30% (press: 45%) toward the middle, so ink lightens while steel blue, yellow and white darken and the label never loses contrast; secondary goes from clear to 6% (press: 10%); tertiary goes from none to 6% (press: 10%).
- **Focus:** a 3px ring at 50% of the foreground colour, flush with the button (no offset, no glow). 25% looked softer but failed 3:1.
- Labels often end with an arrow ("→") to signal moving forward to a collection or article.

### Chips / Quick links
- **Style:** rows of outline buttons near the top of a collection ("Natale con Seletti", "Idee regalo sotto 50€") act as the occasion, brand and budget shortcuts. They share the primary buttons' 8px corners and 36px height. On the homepage they follow a 24px title, "Cerchi un regalo?", because budgets and recipients alone don't say they are gift shortcuts: beside the chips from 990px, above them below that, where the chips wrap instead of scrolling so none is hidden.

### Badges
- **Style:** pill (40px), paper background, ink text, top right of the card image. Sale badges show a percentage ("-10%"), and sale and sold-out badges use the same scheme.

### Cards / Containers
- **Product card:** "card" style, paper background, 8px corners on the photo, no border, no shadow, no image padding, left-aligned text, no vendor line (product titles already start with the brand) and no currency code ("€22,00"). Products with a photo option show up to four 38px variant photos under the price, then "+N" (three on phones when there are more than four); each is a plain link to that variant. Not in "Completa con".
- **Collection and blog cards:** 8px corners, with no border or shadow. Blog cards use the "standard" style, with text below the image.

### Inputs / Fields
- **Style:** the outline button's border: a real 1px border at 25% of the text colour, 6px radius, paper background, 44px tall (the main-action height), 16px side padding. Dawn's floating label stays inside the field. Text fields, selects, the cart note, price filters, search, newsletter and account forms all share it.
- **Hover / Focus:** hover darkens the border to 45%, never thickening it. Focus turns it ink and adds the buttons' 3px ring at 50%, drawn on the whole field, so a field's own buttons (search, newsletter arrow, steppers) sit inside it; those buttons show a small inset ring when they hold keyboard focus.
- **Quantity:** the same field, with − and + as ghost buttons inset 4px that tint 6% on hover (never on touch, where it would stick) and 10% on press, like the menu tiles. The number is regular weight with tabular figures. Tapping the number selects it, and Enter only confirms it (in the cart it would submit to the checkout). It accepts whole numbers only (`inputmode="numeric"`): empty, negative or typed-in nonsense goes back to the last valid value, anything else is rounded and held between the minimum and the maximum, and − and + fade with `aria-disabled` at the ends. The maximum is the stock left when the variant is tracked by Shopify and cannot be oversold, the same number on the product page and in the cart (`quantity-max` snippet; the cart field holds the whole line). Pressing + at the maximum or typing more shows a 14px ink "Massimo disponibile: 3" (the field's current maximum) until the next valid change, with no gap while empty: under the stepper on the product page, in the row's error text in the drawer and /cart, where nothing is sent and focus stays on the button. On the product page, when only one more can be added the same line reads "Ultimo disponibile" from load, and when the cart already holds every unit "Hai già nel carrello tutta la disponibilità".
- **Selects:** same field, 16px ink text, caret 16px in from the border. Sort-by is the toolbar's compact variant: 36px (the small button's height, 44px on touch), 14px text, 12px padding, ellipsis when the option is longer than the field.
- **States:** disabled fades the field to 60% with a 15% border; an invalid field (`aria-invalid`) keeps the ink border at rest, with the message and icon below saying why (the palette has no error colour). Autofilled fields stay on the scheme background, and the date picker icon sits at 60% until hovered.
- **Checkboxes:** shadcn's checkbox with the fields' border: a 16px box with a 4px corner and a 1px border at 25% (45% when the box or its label is hovered); checked fills box and border ink with a paper tick; keyboard focus turns the border ink and adds the 3px ring at 50%. Filters (drawer and search toolbar), the gift-card recipient toggle and the address "default" checkbox all share it; other native checkboxes and radios take the ink accent colour.

### Filter drawer
- **Trigger:** "Filtra" is the toolbar's small outline button (36px, 44px on touch, beside the 36px sort field) with a filter icon and, when filters are on, an ink pill counting them.
- **Sheet:** left-aligned 20px title with the product count below at 70%, and a 40px ghost close button (6px corner, 6% tint on hover) level with the title. No rule under the header. Inside a filter (Brand, Prezzo) the panel covers that header and its back row becomes the title: a chevron and the filter name at the same 20px, level with the close button.
- **Rows:** filter groups, the submenu back row and every checkbox value are the menu's 6px tint tiles inset 10px, with chevrons rather than arrows. Values show their count right-aligned at 60% in tabular figures, not in brackets; a checked value is marked by the ink checkbox alone, with no row tint. Unavailable values fade to 40%.
- **Motion:** both drawers and their drill-in panels slide in 280ms on one ease-out curve (`--duration-drawer`, `--ease-drawer` in base.css), and each drawer's backdrop (menu, filters, cart) fades on the same timing to the shared `--drawer-backdrop-opacity` (50% ink), so it arrives and leaves with the sheet. The parent list stays in place until the panel covers it, and "Filtra" fades out as a filter's panel arrives. Going back, header and list are shown at once and the leaving panel uncovers them; a delayed fade-in on the header read as a flicker.
- **Footer:** two equal 44px buttons, outline "Rimuovi tutto" / "Cancella" and primary "Applica". Drawer buttons stay ink whatever the grid section's colour scheme paints its buttons.

### Cart
- **Sheet:** the filter drawer's sheet: 37.5rem wide (100vw − 5rem on phones), 24px side inset, 20px ink "Carrello" with the item count below at 70%, a 40px (44px on touch) ghost close button 16px from the corner, no rule under the header, the shared 280ms slide. Header, free-shipping progress, rows and footer all re-render from the server on every change.
- **Free shipping:** a 14px line and a 6px pill bar (10% ink track, ink fill) under the header and at the top of the /cart panel, from the `free_shipping_threshold` setting in euros (blank or 0 hides it). It compares `cart.total_price`; the shipping row then reads "Gratuita", otherwise "Gratuita da €79" (the threshold; "Calcolata al pagamento" when none is set). Once reached, the fill turns logo yellow instead of ink. The bar does not animate, because the section is replaced, not updated.
- **Rows:** one layout for drawer and /cart, separated by 10% hairlines with 24px above and below. Gaps grow outwards: 6px between text lines, 12px above the date, 16px above the stepper (equal 4-12px gaps read as one tight block): 80px thumb (96px on /cart, 120px from 1200px) with a 5% border and 6px corners; vendor 12px, name 15px, options 13px, all but the name at 70%; a unit price only when quantity is above 1 or discounted. Bottom line: a 36px stepper (+ fades at the stock limit) (44px on touch, where each ± button's hit area is 44px square: 8px over the number field and 4px outward on phones, 4px all round from 750px) left, line price right. − at 1 removes the line, like 0. Remove is a 36px ghost icon button (44px on touch) at the row's top right. In the drawer on phones under 400px the thumb is 72px so the stepper keeps its room beside the price; under 350px the price drops under the stepper, and a quantity error spans the row. Under 370px the drawer's two buttons stack, each full width and 44px. The remove button sits over the details column, which keeps 36px of right padding so a name never runs under it. The table headers are visually hidden.
- **Shipping date:** a dated row shows "Spedito dopo il 23 dicembre" under its name and options as plain 13px ink text after the truck in a 20px logo-yellow circle, on the same left edge as the name, on one line from 390px up. With two or more rows, the latest date repeats right above the checkout buttons ("2 articoli spediti dopo il 22 gennaio", counting the units with that date; 14px on the product page's tinted strip with the solid 24px circle). Both are regular weight: only button labels are medium in the cart. A row counts as dated when its quantity is more than what ships now, so raising the quantity can add a date.
- **Footer:** "Aggiungi una nota" as a ghost button sized to its label (36px, 44px on touch, 6px corner, 6% tint, caret beside the text; a full-width tile looked messy against the open textarea), open when a note exists. 14px summary rows (labels 70%, tabular figures); the drawer drops them unless they add something: subtotal only with a cart discount, shipping only when there is no free-shipping bar (on a phone they pushed the second item off screen). Then then the total (16px label, 22-24px value) and a 12px tax note at 70% that never mentions shipping ("Imposte incluse. Sconti applicati al pagamento." plus an "Info spedizioni" link). Drawer: a fixed frame, so the header and the two buttons are always on screen; the rows scroll, and on short screens so does the note and summary (capped at 38% of the height, note field at most 12rem tall). Two 44px buttons side by side, 8px apart, outline "Vedi carrello" then primary "Vai al pagamento", as in the filter drawer, except the primary takes the remaining width because its label wraps in an equal half. /cart: one full-width primary, with wallet buttons below it at 44px and 8px corners, 8px apart.
- **Page:** the title is Display (30px, 40px from 750px) with the item count beside it at 16px, 70%; "Continua lo shopping" stays a 14px link with a left arrow (right-aligned from 750px, under the title on phones). From 990px the columns align with the header's page width and the order summary is a sticky panel (4% ink tint, 12px corners, 32px padding, no border, 360px minimum, 64px gap from the rows from 1200px, 40px below that) stuck 24px below the sticky header (`--header-height`, which follows the header's real height); the grid is `main:has(> .shopify-section cart-items)`, so merchant sections added to the template span the full width. Rows from 1200px (and 750-989px, where the panel is below) are aligned columns on fixed tracks: thumb (120px; 96px on 750-989px and phones), details, 112px stepper, 100px total (16px, right-aligned), 44px ghost remove, all centred on the thumb, 24px padding, a 10% hairline above the first row and below the last. From 990 to 1199px the list is too narrow beside the panel, so rows keep the stacked layout with a 96px thumb. On phones the panel is full-bleed (no corners; an inset 4% card read as a faint box). The cart block ends 80px (48px on phones) above the next section. An empty cart is a single centred column, its button in ink.
- **Captions and empty drawer:** the empty drawer's message is Headline, its "Hai un account?" prompt is body size.

### Account pages
- **Frame:** /account, the order page and /account/addresses follow /cart: a Display title (30px, 40px from 750px) with an optional 14px back link above it at 70% and a 16px subline at 70%; header actions right-aligned from 750px. From 990px a main column plus the cart's sticky summary panel (4% ink tint, 12px corners, 32px padding, 360px), full-bleed on phones.
- **Orders:** a table from 750px (13px headers at 70%, 10% hairlines, the whole row is the link with a 4% hover tint and a chevron); on phones each order is a tappable stacked row (number and total, date, badges).
- **Status badges:** 13px pills in three ink tones and no other colour: solid (6% fill) when done (paid, shipped), outline (25% border) when pending, muted (outline, 70% text) for refunded, voided and cancelled. A cancelled order shows "Annullato" instead of a shipping status.
- **Order page:** shipments with an outline "Traccia la spedizione", item rows like the cart's (80px thumb, 96px from 750px), addresses in two columns, and a "Riepilogo ordine" panel; a cancellation sits in a 4% tint box under the title.
- **Addresses:** cards with a 1px 10% border and 12px corners (1, 2, 3 columns), default first with a "Predefinito" badge, outline "Modifica" and ghost "Elimina". "Nuovo indirizzo" opens a 4% tint panel with a two-column form; an edited card spans the row and swaps its address for the form.

### Product page
- **Buy box:** brand 14px at 70% (underline on hover only), title, price with the compare-at struck through and no currency code (the `price` snippet's `hide_currency`; product cards get the same from the theme setting `currency_code_enabled`, off). Key sizes sit in one 14px 70% line right under the price (capacity, then "Ø 15 cm", or length × depth × height when there is no diameter; nothing when none exist) — only on products whose options can't change the size (measures are stored per product), and never a lone unlabelled length. The short description follows (its own `short_description` block): 16px at 75%, bold keywords at 500, four lines at most with line breaks flattened, then "Leggi tutto" (the same text link as "Continua a leggere" below) only when something is hidden. It appears nowhere else on the page. One options selector sits before the quantity and draws both kinds of choice the same way: products linked by the GLO app (plain links, one row per group) and Shopify variants (radios, one row per option). A row is photo tiles (80px photo, 6px corners, 10% border, 45% on hover and ink for the selected one, 12px label under it) or 44px-high text chips with the same border and states. The legend reads "Decorazione: Zora". A choice's label drops the words every title in its group shares, and the leading words that at least 70% of them share (up to the first word that is not shared, and never past a " - "), so Vanilla Fly shows "Azure" and Turbo Moka "3 tazze"; a label that would end up empty keeps the full title. A price shows on every choice of a row only when the row's prices differ, a sold-out choice is faded and read as "Esaurito", and more than 12 choices show the first 12 (always including the selected one) and a "Mostra tutte (N)" button. Choosing a variant never scrolls a phone to the photo, and opening a linked product keeps the scroll position; from 750px the stepper and the 44px "Aggiungi al carrello" share one row (the button drops under the stepper where the column is too narrow, up to about 990px) and there is no bar; below 750px the bottom bar is the only buy button, always in place, and the stepper row stacks like the option rows above it: the "Quantità" label (with "(1 nel carrello)") on top, 12px above the stepper on the left edge. Changing variant keeps the quantity inside the new limits; an add resets it to the minimum. A title with the separate word "set" reads "Numero di set" instead (no piece counts). When the selected variant is sold out the stepper, the mini buy box and the bottom bar are hidden and only the disabled "Esaurito" button stays; a wholly sold-out product adds an outline "Scopri prodotti simili" button (its smallest collection) under it. "Completa con" replaces the old bundle box: always open (no accordion), right under the trust panel, a 16px ink heading over three rows per page, with 44px "Scegli opzioni" buttons padded on both sides; a direct add button there says "Aggiungi", so it is not mistaken for the main button; a product with no complementary data shows nothing. The SKU closes the buy box as "Codice prodotto: …" at 13px 60%, under it, so it no longer sits between title and price. The quick-add popup shows the product name (20px) and no bottom bar. Keyboard focus on a choice takes the buttons' 3px 50% ring.
- **Shipping date:** products that don't ship right away show "Spedito dopo il 23 dicembre" (16px, 500) over "Consegna nei giorni successivi." (14px), in ink beside a truck in a 40px logo-yellow circle, on a 12px panel tinted 18% yellow, 12px under the stepper and the button: it follows the chosen variant and quantity, and above the stepper it would push it away between two taps. Absent on every other product and when sold out. It follows the quantity: hidden until the quantity (plus what the cart already holds) reaches the point where the date applies, so the page and the bar show it only then. The date alone repeats as a 14px 500 strip in the same tint, with a 24px circle, beside the other two "Aggiungi al carrello" (phone bar, mini buy box).
- **Trust panel:** right under the button, a 12px panel with a 4% ink tint: three icon rows (free shipping over `free_shipping_threshold`, or "Spedizione gratuita" when the cart plus the chosen quantity of this variant reaches it, recalculated on every quantity, variant or cart change; "Confezione regalo disponibile", "Paga in 3 rate con Klarna"). Below the threshold the shipping row also links "Costi di spedizione" to the shipping policy. Returns and refunds are deliberately not mentioned here (owner's choice). Then a 10% hairline and "Pagamenti sicuri" with at most five logos and no "+N" count (it read as unexplained). The full logo list stays in the footer. Only claims the merchant confirmed go here.
- **Details:** one `product-details` section replaces the old "Scopri di più" band, accordions and collection band. It is a full-bleed linen-grey band (`scheme-2`, 64px padding, 48px on phones; both are section settings) so it reads apart from the paper buy area above and the related products below; the product section ends 48px above it. From 990px it follows the product grid above it (55% column, 5rem gap): a left-aligned h2 across the page, then one 640px reading column under the gallery (specs, then description, so their right edges line up), and under the buy box a 12px paper panel (the first colour scheme, since a 4% tint barely read on linen) that starts with a mini buy box (56px variant image with 6px corners and a 5% border, the current price, the shipping date on a tinted strip when there is one, a full-width 44px "Aggiungi al carrello"; it clicks the main button and mirrors its price, label and sold-out state) over a 10% hairline; the box is collapsed (200ms height/opacity, none under reduced motion, out of the tab order) while the main button is visible and opens once it has slid fully under the sticky header, and the whole panel hides with it when it has no article or collection link, then "Approfondisci" (the article link) and "Vedi anche" (the product's smallest collection, without the " | …" part of its title), both underlined 16px ink links under a 13px 70% label, so "Aggiungi al carrello" is the panel's only button; the panel is sticky like the buy box. The designer link in the specs is ink and underlined and jumps to the designer band of the same template. The body is 16px with 1.8 line height, `text-wrap: pretty`. Merchant headings are all 18px whatever their level, and bold keywords are 500 in the text colour, so headings stay louder than keywords. Specs are a single-column `<dl>` with 10% hairlines, 70% labels in a 160px track (120px on phones) without colons, and ink values at normal weight; numbers use Italian decimals ("10,5 cm", "250 ml", no trailing ",0"). Descriptions over ~1,500 characters show their first 320px, dissolving over the last 120px, then "Continua a leggere": a 14px 500 text link with the theme caret, never a button (an outline box read as a destination). The faded lines are clickable too. Opening unrolls the visible part over 500ms on the drawer curve while the fade clears (instant under reduced motion); "Mostra meno" keeps the link under the pointer unless that would hide the start of the text. Without JavaScript nothing is clipped. Below 990px everything stacks and the mini buy box is gone; below 750px a bottom bar (paper, 10% top hairline, no shadow, 69px, or 101px with the shipping date as a full-width tinted strip on top; price left on one line with the compare-at (from 2 up it is just the total, e.g. "€175,50", without the compare-at), 44px button right; from 2 up the button reads "Aggiungi 3 al carrello", as the mini buy box does; label and price follow typing, always a whole number inside the limits, and a hidden status line announces "Aggiungi 3 al carrello, €175,50" once the field changes; when the cart already holds every unit the button reads "Vedi carrello" and opens the cart drawer instead of adding) with the chosen option(s) (linked labels, then the variant, joined by " / ") in one underlined 12px 70% line under the price, is always in place, so a phone always has a way to buy; the box waits for the button to slide under the header. That price-and-choice block is a 44px link to the selector (it stops below the sticky header) wherever the product has one, and to the quantity ("Cambia quantità") when it has none. Tapping the bar while the quantity field has focus blurs it first, so the value is corrected before it is sent. The page reserves the bar's height at its end. It stays hidden while the variant is sold out and lifts the WhatsApp button and the cookie trigger above itself while visible.

- **Designer:** right after the details band, before the related products, since it continues the product's story: the name as a section heading (no eyebrow), text at 16px/1.8 capped at 64rem, the photo right, a secondary button. Products without a designer show nothing.
- **Related products:** "Altre idee da abbinare", five cards; on phones one row that swipes sideways with a third card peeking (native scroll, no arrows). Names 15px, text flush with the image, no currency code here only.
- **Sold out:** the stepper, the trust panel and the buy bar go away (nothing to pay for), and "Scopri prodotti simili" becomes the full-width primary button under "Esaurito".
- **Gallery frame:** the main photo area is one square, the full width of the gallery column and flush with the page's left edge (from 990px its height stops at the screen's, so the whole object shows without scrolling), the photo contained (never cropped) with the 5% hairline border and 12px corners; it never changes height between photos or variants. Thumbnails, option tiles and the mini buy box contain their photo too: cropping cut the top and base off tall objects like lamps. Thumbnails have the option tiles' 6px corners; the selected one is marked by its 1px border alone. The thumbnail row spans the same width, its arrows laid over the row's ends and hidden when there is nothing to scroll to.
- **Photo zoom:** opens on the clicked photo, one at a time, fitted whole inside the screen (never above its natural size) on paper, flat. A click or tap enlarges about 2x (or to natural size if larger) around the point; dragging pans; click again to fit. Ghost 44px previous/next buttons (bottom bar on phones, which also swipe), arrow keys, and a 14px tabular "3 / 14" counter, all hidden for a single photo. Only photos the page gallery shows take part. The `image_zoom` setting is "lightbox" on both product templates; "none" turns the zoom off.

### Search
- **Panel:** predictive results (header modal and /search) are a 12px panel: 1px border at 10%, no shadow, 8px padding, detached 8px below the field from 750px; on phones full-bleed under the field with no corners. It scrolls inside the viewport.
- **Headings:** "Suggerimenti", "Prodotti", "Pagine" are 13px, 70%, sentence case, no rule, and `<span>`s, not `<h2>`.
- **Rows:** the menu's 6px tint tiles (6% on hover and keyboard selection, no underline). Suggestions lead with a 16px search icon at 60%; the typed part is 70%, the completion ink, all weight 400.
- **Products:** 56px thumb (6px corners, 5% border), vendor 12px at 70%, name 15px, price 14px with tabular figures. Vendor and price are on (`predictive_search_show_vendor` / `_price`).
- **"Cerca" row:** a full-width tile under a 10% hairline with a 60% arrow. With no results a 14px 70% line says so above it.
- **Shortcuts:** the `search_menu` theme setting renders its links as small ink chips under a 13px 70% "Scorciatoie" heading (nothing when blank). In the header modal they show, in the same panel, only while the field is empty and no results are open (pure CSS); on /search when there is no query or no results.
- **Header modal:** the close button is the drawers' 40px ghost button (44px on touch), and the overlay uses `--drawer-backdrop-opacity`.
- **/search page:** a Display title and a 60rem field, both left-aligned like /cart; the toolbar is the collection's (filter drawer, so `filter_type` is `drawer`). Zero results is one column: the message at 16px, 70%, then the shortcuts.

### Collection pages
Every collection page follows one of five recipes. The header and the end of the page are always the same; only the middle changes.
- **Header:** one H1 from `main-collection-banner`, always first (never a custom-liquid title, never below the grid). Under it, a lead of at most 2–3 lines (≤60ch, 70%), with "Leggi di più" under the text, never over the fade: the product page's text link with the theme caret (the description's own "Leggi di più" / "Mostra meno" toggle below the grid is the same link). Then at most one shortcut row: outline chips (`button--small`) on gift and campaign pages, the one whose filters are applied filled in ink (`aria-current`), image tiles on departments and guides. A gift guide's budget, occasion and vendor chips filter the collection in place; a chip keeps its old destination when that destination has no filter equivalent on the page (Gift Card, the brand hubs, a brand's lines and categories on the Natale-by-brand pages, seasonal collections). "Per lei" plus "Sotto 100€" stays on Per lei (user-approved): filter chips never send the shopper to a collection without the recipient. Every collection page gets one 14px trust row under the lead (`snippets/trust-row.liquid`, also on the homepage under "Cerchi un regalo?" and first in the product trust panel): "Negozio a Civitanova Marche dal 1984" (links to /pages/chi-siamo), gift wrap, free shipping "da" the threshold, WhatsApp, with our line icons. From 750px the store line is the short "Dal 1984" until 990px (then the full line); on a tablet the row is "Dal 1984", gift wrap and shipping, WhatsApp only from 990px; on a phone it is one line with two items ("Dal 1984", "Spedizione gratis da …"): no gift wrap and no WhatsApp, which the floating button already offers; more overflowed 390px. On Regalo pages the row sits above the chips. Grid rows are about 24px apart on a phone and 32px from 750px, price to next photo. On a phone the shortcut row is one row that scrolls sideways with the next item peeking (image tiles become 44px chips: 32px photo, 14px label), never a one-tile slider or a wall of stacked chips, and the first product starts within the first screen.
- **End of the page:** the collection description in a 68ch reading column, collapsed after its first paragraph, then the FAQ if there is one.
- **Catalogo** (categories, brand lines, small brands): header, grid, the designer band when the collection has one, one row of sibling lines or related categories, end. Under 8 products it adds a "Dalla stessa collezione" row so the page never dead-ends.
- **Guida** (departments, category guides such as Bicchieri e calici): the order the team converged on for the 2026 categories (Bicchieri e calici, Tumbler, Posate, Tovaglie e tovagliette), kept as it is. All Guida pages share `templates/collection.guida.json`; their content comes from the page's entry ([D29](docs/ARCHITECTURE.md#d29--guida-regalo-and-vetrina-pages-are-forms-in-the-admin)): header with a "Scegli per brand" or sub-category shortcut row (a row above the grid, Guida only), grid, "Come scegliere" (text, one photo, a link to a guide), the lines or product icons, types and materials, a gift-idea band linking to the gift guides, a "Completa la tavola" tile row, the designer band where the collection has one, FAQ (rows on linen, first one open), a closing banner to a blog guide. A category starts as Catalogo and becomes Guida once its guide content is written. Each band carries its own heading; a heading is never a separate empty section above it.
- **Brand** (Seletti, Bitossi Home, Brandani, knIndustrie): a directory, not a product list (user's choice). Header, one brand image band, then a few tile rows of lines and categories, each under one 24px heading, with one photo style per row and English category labels translated, then the brand or designer story, end.
- **Regalo** (recipient, budget and occasion guides): header with chips and trust row, best-selling grid, then the page's own topics in their own order, as bands of its entry (all Regalo pages share `templates/collection.regalo.json`): text bands on paper, image bands alternating sides at the same fixed height, tile rows (a photo, bold title and text on a card) on linen, never two linen in a row (the second tile row is paper). Then the description, FAQ, closing banner. A help line goes in as a plain band; the logo-yellow help band is not a template slot. Chips come from the entry and show only on Regalo. **Campagna** is Regalo plus a campaign band (one or more consecutive sections in the campaign red scheme) as the first band below the grid, only where the page already has season content and only while the season runs (above the grid it pushed the first product to 756–1037px on a phone).
- **Editing a Guida or Regalo page (staff):** open Content > Metaobjects > Pagina collezione and the page's entry. Chips (Regalo only): filter the collection on the site, copy the address and paste it with a label in Scorciatoie. The row above the grid (Guida only), Fasce in page order (a band with Riquadri is a tile row, one with a photo is image and text), the FAQ (each heading in its text is a question) and the closing banner (a band with a photo). To use the model, pick `guida` or `regalo` in the collection's template dropdown and point Contenuto pagina at the entry. Hide the description with Nascondi la descrizione. Check with `?view=guida` or `?view=regalo` on the collection address. To redo a page, edit its entry; never add a template.
- **The grid:** 24 products per load. Under it, "24 di 362 prodotti" at 14px, the cart's 6px bar and a secondary "Mostra altri prodotti" button (full width on a phone, 320px centred on desktop) append the next 24 in place and leave the URL as it is; Back returns to the same cards and scroll position. No infinite scroll. Sold-out cards go last on gift, campaign and guide pages. A card carries one badge: sold-out replaces the discount.
- **Bands below the grid:** a section heading at the 24px headline size (never larger than the H1), left-aligned, neighbouring bands alternating paper and linen (on gift pages: text on paper, tiles on linen). A tile row uses one kind of photo, lifestyle or cut-out, never both, and every tile has one.

### Articles
- **Column:** title, main photo, text, photos and comments share one left edge in a 100rem column; text stops at 68ch, photos use the full column. Order: title, photo, text, share.
- **Photos:** two across on phones, up to four from 750px, square, 8px corners; a single photo keeps its own shape. Name (bold) and live price sit under it, left-aligned; a sold-out product shows "Esaurito", a collection shows no price.
- **Photo beside text:** a floated photo is at most 35% of the text column, with the text on its other side; on phones it stacks above the text at its own size, at most the column width. A linked photo's price sits under it. A call-to-action link is the theme's button.
- **Tip box:** linen-grey, no side stripe. **FAQ:** the shared accordion.
- Articles never carry their own styles (ARCHITECTURE D31).

### Navigation
- **Desktop:** dropdown menu in capitalised labels, ink at reduced opacity, with an underline on the active item. One campaign item ("NATALE 2026") is a 6px-corner pill painted only behind its label, at the same height as its siblings. The merchant picks it with the header's `campaign_menu_handle` and paints it with `campaign_menu_color_scheme`. The mobile drawer gets the same pill.
- **Campaign line:** a 6px line in a campaign colour sits right under the header. It is not sticky and scrolls away; the header's grey separator stays. It is a `custom-liquid` section in the header group, so the merchant recolours or hides it in the editor.
- **Menu states:** items are 6px-corner targets that tint to 6% ink on hover and focus, and to 10% for the open dropdown and the current page. The dropdown panel is flat (1px border, no shadow), sized to its longest label (22–32rem), with a 12px corner concentric to the 6px row tiles inside it. Nested groups expand in place (animated where the browser supports it) as full-width rows indented one step, with no background slab. Dropdown rows and the mobile drawer rows use the same tint and corners (drawer rows and the submenu back button are inset 10px from the edges; drawer submenus stay drill-in screens, which suit touch). Drawer rows end in a 60% chevron, not an arrow, as in the filter drawer. A submenu's back row is its header: a left chevron and the parent label at 14px, 70% ink, with no tint until hovered or keyboard-focused (it receives focus when the submenu opens, and a resting tint read as a selected item). There are no underlines. The campaign pill darkens slightly on hover instead of tinting.
- **Mobile:** Dawn's menu drawer.
- **Announcement bar:** night black, a carousel with arrows, social icons on the left.

## Do's and Don'ts

### Do:
- **Do** keep chrome on paper, ink and linen grey, and let products and photography bring the colour.
- **Do** use logo yellow (`#f4cf5f`) as the single brand accent, for warmth in promo bands and small moments.
- **Do** use 8px corners on buttons, 6px on fields and menu tiles, and pill shapes on badges.
- **Do** build new sections on Dawn's colour-scheme and padding settings so the merchant can recolour and re-space them for each campaign.
- **Do** guide shoppers with occasion, recipient and budget shortcuts, styled as ink buttons.
- **Do** alternate surfaces between neighbouring bands: a linen-grey section is followed by a paper one. Two grey sections in a row show the 16px section gap as a white stripe.

### Don't:
- **Don't** add shadows. The system is flat.
- **Don't** crop photos in an article's photo grid: they are shown whole in a square cell, since product photos often carry the product name at the edge.
- **Don't** introduce a second typeface, bold display weights, or medium weight outside button labels. Hierarchy comes from size.
- **Don't** use campaign red, steel blue or other one-off scheme colours outside a campaign section.
- **Don't** round cards and photos beyond 8px or panels beyond 12px, and don't round full-width bands. Small thumbnails take 6px (`--radius-thumb`).
- **Don't** put a text-only tile in an image grid. Move its link to the section button, so every tile has an image.
- **Don't** mix icon sets in one list. Our own icons are 24-grid line drawings with a 1.5 stroke (`um-icon-*.svg`, ARCHITECTURE D19).
- **Don't** type "→" into a label where Dawn already draws an arrow icon.
- **Don't** use emoji as icons (✔️ 🎁 🚚) in trust lists or headings; use our line icons.
- **Don't** fill a collection's first phone screen with text: the lead is 2–3 lines and the products follow.
- **Don't** hand-style a link or a custom block as a button. Use the `button` / `button--secondary` classes, or in a custom block the `--buttons-radius`, `--buttons-border-width` and `--font-button-weight` variables, so it follows the next change too.

## Decisions

- **Photo bands on image-with-text: padding 48px; adapt-height ones with a landscape photo stack below 990px (full-width photo, text under it, both on the page edge); text-first bands start on the page edge too.** Side by side at tablet width, the taller text column cropped a landscape photo to a strip; portrait photos stay side by side, since stacked they fill a whole tablet screen.

- **Shop history wording: "dal 1984" plus the place, in chrome (trust row, captions); never "negozio italiano", never a computed "42 anni".** "Da più di quarant'anni" only in body copy. "Negozio italiano" proves nothing on an Italian site and reads as "Italian products".
- **Homepage story band:** `image-with-text` on linen right after the category tiles (so no two linen bands touch): caption "DAL 1984 · CIVITANOVA MARCHE", 24px heading, one paragraph, a primary "La nostra storia" and a text link to Google Maps (the section allows one button). It replaces the generic blurb and the bottom service-promise row; the category tiles carry their own heading. Photos are added in the admin.
- **Chi siamo (`templates/page.chi-siamo.json`):** the page title is the only H1; then bands alternating paper and linen: "Siamo nati come galleria d'arte" (photo), "Unico come il pezzo d'artista, multiplo come la grafica d'autore" (photo right), "Poi la tavola, la casa, i regali", "Come scegliamo" (brands button), "Vieni a trovarci" (photo, address, contacts, "Orari e indicazioni" to Google Maps: hours are never copied into the theme), closing "Idee regalo" / "Tavola e cucina". Photos are empty settings until real ones exist.

- **Homepage section headings match the product page: 24px, left-aligned (user-approved).** Seven 40px headings, mostly centred, gave every section the same weight and made the page look like another site. One featured object may stay large.
- **The mobile sticky add-to-cart bar moves the WhatsApp button above it (user-approved).**
- **Below 750px the bottom bar never hides or moves while scrolling; it replaces the button in the page (user-approved).** Swapping the two on scroll made the bar leave and come back. It is absent only when sold out, where the page shows "Esaurito" instead.
- **Cookie preferences are a plain footer link, "Rivedi le tue scelte sui cookie", beside the policy links; no floating cookie button** (ARCHITECTURE D24).
- **The WhatsApp button is a paper outline button with WhatsApp's solid logo in green (`#178f4f`), not the green disc, and sits below every panel** (header, drawers, overlays). The logo is the one exception to the Tablecloth Rule, because people find WhatsApp by its green; the brand's own `#25d366` is only 2:1 on paper.
- **The 6px campaign line returns, reversing #10.** #10 removed the empty 40px red stripe under the header; the user then asked for a thin line in its place. It is 6px (first tried at 4px, which read as a hairline), not sticky, and uses a colour scheme rather than a hard-coded colour.
- **The campaign menu item is a header setting plus a colour scheme**, not per-handle custom CSS. Only the label is painted, with 6px corners.
- **The header menu is tint tiles, not underlines.** Top-level items, dropdown rows and drawer rows share one 6px tile with 6% hover and 10% open/current tints. Reversing Dawn's underline is deliberate and applies to every menu state.
- **Panels take 12px, cards and photos 8px (user-approved; reverses "catalogue imagery stays square").** 12px on every photo read as slightly too round. Once the product page went soft, square photos made the homepage and collections look like another site. Menu popups, the cart and account panels, info boxes and address cards share `--radius-panel` (12px), and row thumbnails `--radius-thumb` (6px); 2px panels next to 8px buttons read as unfinished.
- **Fields follow the outline button.** A real 1px border at 25%, ink plus a 3px 50% ring on focus, 44px tall. Floating labels stay (the user chose a restyle over moving labels above the field). 25% is below 3:1 for the boundary; the label inside the field identifies it.
- **Checkboxes take the fields' border, not ink.** An ink border at rest read heavier than the 25% fields and outline buttons beside it; like shadcn, the checkbox now shares the input border and turns ink only when checked or focused.
- **The filter drawer is a shadcn sheet built from menu tiles.** Its rows reuse the header menu's tiles and its footer uses real buttons (the clear link became an outline button). Its buttons are forced to ink because the collection grid's scheme painted "Applica" steel blue, which is a campaign colour.
- **Buttons follow shadcn, within the store's rules.** 40px (shadcn large; 36px read too small), 8px corners, medium (500) labels, an outline secondary and a soft focus ring; hover and press tint the fill. Medium is the one exception to the one-weight rule, and buttons the one exception to 6px. No shadow on the outline button (shadows stay banned). The border is a real 1px CSS border because Dawn's 1.3px box-shadow ring drew uneven edges around the corners.
- **Search follows the menu and the drawers.** Its panel is a 12px panel of menu tint tiles, its close button the drawers' ghost button, and its empty state is merchant-chosen shortcut chips (`search_menu`) instead of a blank panel. /search uses the filter drawer so its toolbar matches collections (user-approved).
- **Account pages follow the cart page.** Same title, panel and hairline system; status is shown with ink-tone pills because the palette has no success or error colours.
- **The short description sells, so it sits under the price.** It says what the object is and why to want it, and shoppers who never scroll missed it in the lower section (280–410px down on desktop, up to 1,130px on phones). The four-line limit keeps the longest ones (530 characters) from burying "Aggiungi al carrello".
- **The shipping date is the only yellow on the product page, and no buy button appears without it.** As a 14px grey row it read like the trust lines and was easy to miss. Keep yellow off the rest of the page so it stays the loudest thing next to the button, and say only when the order ships. Solid yellow stays in the circle: a full yellow panel covered twice the button's area and read as a warning.
- **In the cart the date sits on the row and again above the checkout buttons.** About two thirds of products have a date, and the drawer keeps "Vai al pagamento" on screen while most rows are scrolled away, so row dates alone were easy to miss. On rows it is a line of text, never a tinted box: boxed and medium, it read as a second control above the stepper and outweighed the product name. The tinted strip is kept for the line next to the button. Don't say whether an order ships together or in parts.
- **The product page's bottom is one reading column, not tabs or accordions.** Full-width accordions read long and empty on desktop; tabs, tried next, hid a specs table that has one or two rows on more than half the products, and switching made the page jump. Specs sit above the description, where even a single row looks intentional. It follows the page grid, not a centred column. The 16-logo payment wall and grey Klarna box became one trust panel with a compact logo row (user-approved claims only: free shipping, gift wrap, Klarna).
- **Collections are five recipes on one header, not one design per collection (user-approved: compact top, long copy collapsed below the grid, one H1).** 328 collections ran on 44 hand-built templates with four ways of drawing the title, the description above the grid on some and below on others, and tails of up to 17,659px on a phone. Shoppers on phones saw 550–850px of text and chips before a product. Brand hubs stay directories without a product grid, and gift-guide chips filter in place (both user-approved, 2026-12-15).
- **Product cards show prices without the currency code (user-approved).** "€22,00 EUR" repeated on every card in a grid of 36; the product page already hides it.
- **One options selector for linked products and variants.** Choosing a linked product and choosing a variant looked and behaved differently (app swatches, Dawn pills, blank tiles). The theme now draws both with one tile/chip, prices only where a row's prices differ, and a 12-choice cap with "Mostra tutte". Pieces of a set use the same chips. A product with a single variant gets no row. GLO's bundle boxes (two products, no discount) are gone; the existing "Completa con" block takes its place. Versions of a product go in the selector, products that go well together go in "Completa con" (ARCHITECTURE D26).
