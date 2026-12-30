=== Kevlo Cart – Slide-Out Cart, Free Gifts & Free-Shipping Bar for WooCommerce ===
Contributors: kevlo
Tags: woocommerce, side cart, free gift, free shipping bar, cart
Requires at least: 6.6
Tested up to: 7.2
Requires PHP: 7.4
Stable tag: 1.1.2
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

A slide-out WooCommerce cart that reads your own orders to suggest free-shipping and free-gift amounts, with free gifts shoppers pick a size for.

== Description ==

Kevlo Cart is a slide-out cart for WooCommerce that tells you what to set, not only where to set it. It looks at your own orders and suggests a free-shipping amount and a free gift that fit your store, and you turn each one on with one click.

= What makes Kevlo Cart different =

* **Suggestions from your own orders.** Kevlo Cart reads your paid orders from the last 90 days and suggests settings that fit your store. For example, if your average order is $68, it suggests free shipping at $80 and shows how many of your orders already reach $80. It also suggests one of your low-priced best sellers as a free gift, and "You may also like" products for best sellers that have none. Each suggestion says exactly what it will change, and nothing is sent anywhere.
* **Free gifts with real rules.** As many gifts as you like, each with its own spending amount, products, start and end dates, and quantity. Each gift can be limited to certain categories, first-time or returning customers, customer roles, or countries, and to once per customer. When a cart reaches several gifts, give them all or only the best one.
* **Shoppers pick the size of their free gift.** Choose one size (like "T-shirt – Medium") and everyone gets exactly that. Or choose the whole product, and the cart shows "Choose your size" so each shopper picks their own. The gift stays free whichever size they pick.
* **Change size or colour without leaving the cart.** Shoppers switch an item from Medium to Large right in the cart, instead of removing it and finding it again.
* **One bar, two goals.** The free-shipping amount and the free-gift amount sit on the same progress bar, so shoppers see both at once: "You're $12 away from free shipping", then "$32 away from a free tote bag".

= Everything else it does =

* **Opens as they add to cart** — from shop pages and product pages, so shoppers stay on the page they were browsing.
* **Free-shipping progress bar** — uses your WooCommerce free-shipping minimum automatically, or an amount you choose.
* **Shipping estimate** — shows your WooCommerce shipping cost (or "Free"), with a ZIP code box to check it. What they enter carries on to checkout.
* **Save for later** — moves an item out of the cart into "Saved for later", kept with their account when they sign in.
* **Change quantities or remove items** right in the cart.
* **"You may also like"** — suggests the cross-sells you've set on your products.
* **Discount code box** (optional).
* **Floating cart button** with a live item count, bottom right or left, on computers, phones or both.
* **Opens from your menu's cart link** instead of leaving the page (optional), or from your own buttons (class `kevlo-cart-open`, or any CSS selector).
* **"Continue shopping"** closes the cart so shoppers carry on where they were (or links to the cart page instead).
* **Your colours, font and words** — the panel, text, borders and the floating button, with a live preview as you change them.
* **Light** — no page builder and no extra code libraries. It uses WooCommerce's own cart, so other mini-carts on your site show the same items.

= More from Kevlo =

* **Kevlo** – email the shoppers who leave their cart, plus campaigns, automations and a shared inbox.
* **Kevlo Checkout** – a fast, distraction-free checkout on any device.
* **Kevlo Rewards** – loyalty points, refer-a-friend and free products as rewards.
* **Kevlo Cart Pro** – upsell offers in the cart, shown when the cart has certain products or reaches an amount.

= Source code =

The settings screen's JavaScript in `build/` is compiled. Its readable source is in the plugin's `src/` folder. To rebuild it, run `npm install` and then `npm run build`.

== Installation ==

1. Install and activate Kevlo Cart (WooCommerce must be active).
2. That's it — add something to your cart to see it. Change the look and words under **Kevlo Cart** in your admin menu.

== Frequently Asked Questions ==

= Where do the suggestions come from? =

From the cross-sells (or, if there are none, upsells) you set on each product under Product data → Linked products.

= Does the free-shipping bar give free shipping? =

No — it only shows progress. Set up free shipping itself under WooCommerce → Settings → Shipping, with a minimum order amount; Kevlo Cart reads it automatically.

= How do the recommendations work? =

Kevlo Cart looks at your paid orders from the last 90 days in WooCommerce's own analytics tables: your average order, how many orders reach a given amount, and which products are bought together. Nothing is sent anywhere. Each suggestion says exactly what it will change before you apply it.

= Can shoppers choose the size or colour of a free gift? =

Yes. When you pick the gift, choose the whole product (for example "T-shirt") instead of one size. The gift goes into the cart in your default size with "Choose your size" above it, and the shopper picks theirs from a dropdown. To give everyone the same size, pick that one size (for example "T-shirt – Medium") instead.

= How are the suggested amounts worked out? =

Free shipping is suggested at 15% above your average order, rounded up to the next $5 (the next $10 above $200). A free gift is suggested at 40% above your average order, using one of your in-stock best sellers that costs no more than a fifth of your average order. Each suggestion shows how many of your orders already reach that amount.

= Can a shopper remove the free gift? =

Yes. It then stays out of their cart until the cart drops below the amount and reaches it again.

== Screenshots ==

1. The slide-out cart with a free-shipping and free-gift progress bar.
2. "You're $7 away from free shipping", with "You may also like" suggestions underneath.
3. Recommended for your store: suggestions from your own orders, applied in one click.
4. On phones, the cart slides in so shoppers can keep browsing.

== Changelog ==

= 1.1.2 =
* Fix: logged in, the cart opens below the WordPress toolbar instead of under it.
* Suggestions with nothing set under Linked products: best sellers from the category most of the cart shares. Never something already in the cart.
* New: choose how many products to suggest (1 to 3; 2 by default).
* The live preview shows as many suggestions as you chose, and Kevlo Cart Pro’s “Frequently bought together” column when it’s on.
* Kevlo overview: more room above it, and clearer wording for its two switches.

= 1.1.1 =
* Sizes and colours in the cart: up to 5 choices show as buttons to tap; more open a styled menu instead of the browser's plain list.
* Items with a quantity of 2 or more show their price each under the line total.

= 1.1.0 =
* New: five looks for the goals. Show free shipping, gifts and discounts as reward cards (the new default), a step bar, stacked rows, a compact line or the classic bar. Choose under Goals & gifts, with a live preview.

= 1.0.0 =
* First release.
