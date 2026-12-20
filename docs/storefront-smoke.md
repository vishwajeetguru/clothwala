# Storefront smoke check

Run `npm ci`, then `npm run typecheck`, `npm run lint`, and `npm run build -- --base=/clothwala/`. Open the built storefront with `npm run preview`; if the root URL does not resolve, open `/clothwala/` on the printed localhost address. Repeat keyboard and scroll checks at desktop and narrow phone widths in a fresh browser session.

| Check | Steps | Pass condition |
| --- | --- | --- |
| Search → Add | Open Search, type a visible product's name or part of it, choose its result, select an available size if required, and add it. Open the bag. | The correct product and size appear in the bag, and its count increases once. |
| Rail scroll and Tab | Open a storefront with an overflowing product rail. Swipe or scroll to the far end, then navigate the rail with Tab and Shift+Tab. | All cards are reachable, keyboard focus is visible, and focused controls scroll into view without trapping Tab or blocking vertical page scrolling. |
| Escape and focus | Open Search, product details, and the bag separately with the keyboard. In each overlay move focus to a child control, then press Escape. | Only the active overlay closes. Focus returns to its trigger or a useful fallback when that trigger is no longer on the page. |
| Slow and missing media | Disable cache in DevTools, select a slow network preset, and reload. Temporarily block an image or video request and repeat Search → Add while media is pending. | Labels and controls remain usable, delayed or failed media does not collapse the layout, and optional media does not block shopping. |

Record the browser, viewport, build or commit, and affected product or rail for any failure. CI verifies types, Hooks rules, and the production build; this checklist verifies browser behavior.

## Demo checkout

1. From Collection or Brands, put a sized piece in Bag, then choose **Proceed to checkout**. Confirm **Return to bag** restores the original page and selection. Empty Bag cannot start checkout.
2. Submit empty shipping to reveal inline errors; **Use example address** populates the form. Express adds ₹350. Apply `WELCOME10` for 10% off items only, and remove it to restore the subtotal. Checkout uses an illustrative fixed INR conversion; catalogue prices are unchanged.
3. At 360px and 430px, expand **Order summary**, scroll the form, and check that summary, form, and step indicator remain reachable. At desktop width the form is left, summary right. Check keyboard navigation and visible focus.
4. In Payment, enter `fail@upi`, select **Verify**, then **Place demo order**. After the processing state, Retry must fail again. Choose another method; shipping and Bag stay intact. **Cash on delivery** adds ₹50. Try **Load test card** and bank choice without entering real credentials.
5. Use `demo@upi` (verify first) for success. Check that confirmation contains the purchased variants and matching total, **Track order** opens the local status, and **Continue browsing** returns to Collection with an empty Bag. No money moved, nothing shipped, and no receipt was sent. The demo order snapshot stays in this browser; the example shipping address is saved only if you opt in.
