# Design rules for the ZPC site (6 December 2026)

These come from BK's reviews. A check (`scripts/check_layout.py`, run by `scripts/build_all.sh`) catches the ones that can be checked from code.

1. **Text never stacks one letter per line.** A heading keeps a readable width (at least about 12 characters). In a two-column grid, the second column may never squeeze the heading. Headings sit in a single column unless the second item is a real graphic.
2. **Never leave a hanging row.** A group of cards, buttons or links is one even row of 3 or 4 (or 2 by 2). No `auto-fill` or `auto-fit` grids, no wrapping rows that leave one item alone. An odd last card spans the full row.
3. **Things align.** Zen always aligns. Cards in a row are the same height, and each card's button sits on the same line as its neighbors. Pin actions to the bottom of the card.
4. **No near-empty screens.** A page screen needs real content (about 45 words or more). A section with less joins the one before it.
5. **Do not repeat one view everywhere.** Pick the layout that fits the content (see `docs/page-layouts.md`).
6. **Color is invited.** Every card in a row carries one palette color. Pages must not read as one muted block.

Exception: `css/site.css` belongs to the old quiz page (`learn.html`) and is skipped by the check until that page is rebuilt.
