=== Brickmoat – Stop Card Testing, Fake Orders & Fraud for WooCommerce ===
Contributors: qaisarmughal
Tags: card testing, fake orders, fraud prevention, carding, bot protection
Requires at least: 6.6
Tested up to: 7.1
Requires PHP: 7.4
Stable tag: 1.0.4
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Stop card testing attacks, fake orders and checkout fraud in WooCommerce. Blocks carding bots, locks down during an attack, clears the failed orders.

== Description ==

Brickmoat is a free fraud prevention plugin for WooCommerce. It stops card testing attacks (also called carding) and the fake orders they leave behind.

Card testing is when bots try hundreds of stolen card numbers on your checkout to find the ones that still work. It leaves you with hundreds of failed orders, a flood of emails, card fees for every attempt, and sometimes a warning from Stripe or PayPal.

Brickmoat stops it where it happens: on every route that can charge a card, on your own server, before your payment provider is ever called.

= Signs of a card testing attack =

* Dozens or hundreds of failed orders within minutes.
* Orders for your cheapest product, with made-up names and addresses.
* A flood of "order failed" emails, or spam orders through PayPal.
* An email from Stripe or PayPal about unusual declined payments.

If that is what you are seeing, install Brickmoat: protection starts the moment it is activated.

**See it on a working shop:** [Brickmoat demo store](https://demowp.brickmoat.com)

**Everything below is free and works on its own. No account is needed.**

* **Protects every way to pay.** The block checkout, the classic checkout, the Store API, pay-for-order links and "add payment method". Bots skip your shop pages and post straight to these routes, which is why a CAPTCHA on the checkout page is not enough.
* **Tells real shoppers from scripts.** A real shopper browses before paying; a bot does not. Brickmoat checks for that quietly, with nothing for the shopper to do.
* **Counts failed cards.** Too many attempts or declines from the same visitor, network, email or device and they are stopped, long before a working card is found.
* **Locks down by itself during an attack.** When declines spike, Brickmoat tightens every check, asks guests a quick "I'm human" question, and relaxes again after an hour of calm. It never switches your checkout off.
* **Clears the fake orders in one click.** Failed and unpaid orders left by an attack go to Trash in the background. Paid orders, orders with staff notes and returning customers are never touched, and it can be undone.
* **One email, not hundreds.** Failed-order emails from an attack are held back and replaced by one summary.
* **Alerts where you will see them.** By email, and in your own Slack channel if you paste a Slack webhook address.
* **A report for Stripe or PayPal.** After an attack, download a summary of what happened to send to your payment provider.
* **A plain reason for every decision.** The event log says why each attempt was allowed, checked or blocked, in words a shop owner can read.
* **Works with HPOS and the Cart and Checkout blocks.**

= Brickmoat Pro (optional, paid online service) =

Pro is a separate online service run by Brickmoat, not extra code in this plugin. Nothing in the plugin is locked, limited or time-limited, with or without it. A licence key only connects your store to the service, which does the things a single store cannot do by itself. The service only receives and sends information: it cannot change anything on your site.

* **Protection from other stores.** The service collects the bots caught on every connected store and sends your store the list, so a bot caught elsewhere is blocked on yours before it tries a single card.
* **Your attack reports hosted online**, as a web page and a PDF you can link to.
* **Discord alerts**, sent by the service.
* **A 90-day history in your online dashboard**, and one dashboard showing every store for people who look after several. The dashboard shows; settings, lockdown and cleanup are always done in your own WordPress dashboard.

= Built to stay out of the way =

* Checks run on your server and take a few milliseconds.
* If anything inside Brickmoat fails, the order is allowed and the error is logged. Brickmoat is never the reason a checkout breaks.
* Card numbers never reach Brickmoat. Your payment provider handles them, as before.

= Source code =

The scripts and styles in the `build` folder are compiled from the readable sources in the plugin's `src` folder, which also holds the build configuration (`package.json`, `webpack.config.js`, `tailwind.config.js`). The `src` folder is not used when the plugin runs. `src/README.md` explains which file is made from what and how to build it.

= Bundled data =

Brickmoat ships three lists inside the plugin, in the `data` folder, so checks at checkout need no outside call. They are read locally and are only replaced when you update the plugin.

* **Throw-away email domains**, from the [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains) project (CC0 1.0, public domain).
* **Address ranges of hosting and cloud providers** (Amazon Web Services, Google Cloud, Microsoft Azure, Oracle Cloud, DigitalOcean, Linode, Vultr and Hetzner), taken from the ranges each provider publishes for this kind of use. These are used to recognise checkouts coming from rented servers.
* **Cloudflare's own address ranges**, published by Cloudflare at cloudflare.com/ips, used to find a visitor's real address when your site is behind Cloudflare.

Each file names its source and the date it was fetched at the top. The admin screens use the [Inter](https://rsms.me/inter/) font, bundled under the SIL Open Font License 1.1 (`build/fonts/OFL.txt`).

Brickmoat is an independent product. It is not made, endorsed or supported by WooCommerce or Automattic.

== Installation ==

1. Install and activate WooCommerce if you have not already.
2. Install Brickmoat from Plugins → Add New, or upload the ZIP, and activate it. If WooCommerce is missing, Brickmoat stays idle and the Plugins screen shows a button to install or activate WooCommerce.
3. That is all. Protection is on. Open **Brickmoat** in the admin menu to choose where attack alerts are sent and how careful Brickmoat should be.

== Frequently Asked Questions ==

= How do I stop card testing attacks on WooCommerce? =

Install and activate Brickmoat. There is nothing to set up. From that moment every route that can charge a card is checked on your own server before your payment provider is called, failed cards are counted for each visitor, network, email and device, and the checkout locks down by itself when declines spike.

= Why am I suddenly getting hundreds of failed orders? =

That is almost always a card testing attack, also called carding. A bot is trying stolen card numbers on your checkout, and every declined card leaves a failed order. The bot usually posts straight to WooCommerce's checkout routes without opening your shop pages, which is why a CAPTCHA on the checkout page does not stop it. Brickmoat checks those routes, and its Cleanup screen moves the failed orders an attack left behind to Trash.

= Does it stop fake orders and spam orders? =

Yes, when they are placed by bots and scripts. Brickmoat tells a real shopper from a script, stops the script before the order reaches your payment provider, and clears the unpaid orders it left. For a person who keeps placing orders you do not want, open the event log, select one of their attempts and choose "Always block this visitor".

= Do I still need a CAPTCHA or reCAPTCHA on my checkout? =

No. Brickmoat checks shoppers quietly, so most of them never see a question. Only an unsure case, or a guest during an attack, is asked a quick "I'm human" question. That question is Brickmoat's own and contacts no one; you can use Cloudflare Turnstile for it instead if you prefer.

= Do I need an account or an API key? =

No. The free plugin works completely on its own. A licence key is only needed for the optional Pro service.

= Does it need WooCommerce? =

Yes. Brickmoat protects a WooCommerce checkout, so it does nothing on a site without WooCommerce. You can still activate it first: it stays idle, and the Plugins screen shows a notice with a button to install or activate WooCommerce. Once WooCommerce is active, protection starts by itself. Brickmoat never stops you from switching WooCommerce off or deleting it.

= Will it block real customers? =

It is built not to. Returning customers and logged-in staff skip the checks, and so do the internet addresses and logged-in customers you add to the "Always allow" list. An unsure case is asked a quick "I'm human" question rather than blocked, and blocks expire on their own. If a real customer is ever stopped, open the event log, select the attempt and choose "Mark as real customer".

= Does it slow down my checkout? =

No. The decision is made on your server from data already at hand, in a few milliseconds. The event log is written after the page has been sent to the shopper.

= Does it work with Stripe, PayPal and other payment gateways? =

Yes. Brickmoat guards WooCommerce's own checkout routes rather than any one gateway, so an order is checked before Stripe, PayPal or any other gateway is asked to charge the card. It works with the block checkout and the classic checkout whichever gateway you use.

= Can I block a visitor myself? =

Yes. In the event log, select an attempt and choose "Always block this visitor". You can undo it under Settings. To make sure someone is never stopped, add their internet address to the "Always allow" list.

= What happens during lockdown? =

Guests answer a quick "I'm human" question, anything even slightly suspicious is stopped, payments that did not come through your shop pages are stopped, and failed-order emails are paused. Lockdown ends by itself after 60 quiet minutes. You can start or end it yourself at any time.

= Can I undo a cleanup? =

Yes. Orders are moved to Trash, never deleted. Use Undo on the Cleanup screen, or restore any order from Trash.

= What data does Brickmoat store? =

For each checkout attempt: the time, the decision and its reasons, the visitor's internet address, a one-way coded version of the email address and of the browser's details, and the order number. It is kept for 30 days and then deleted; you can choose 7, 30 or 90 days under Settings → Privacy. Brickmoat adds suggested text for your privacy policy, and supports WordPress's "Export personal data" and "Erase personal data" tools.

= Does the plugin work without JavaScript in the shopper's browser? =

Yes. A shopper without JavaScript looks a little more suspicious but is not blocked for that alone outside an attack.

== External services ==

The free plugin makes no calls to outside services unless you turn on, or press, one of the following.

= Brickmoat service (only with a Pro licence key) =

If you enter a licence key, the plugin talks to the Brickmoat service at `https://woo.brickmoat.com` from your server. It is used to check the licence, to download the list of bots caught on other stores, to report bots caught on yours, to host your attack reports, to show your store's status in your online dashboard, and to send the Discord alerts you set up in your Brickmoat account.

* **On saving the key and every 5 minutes after:** your licence key, your store's address and name, the address of the Brickmoat screen in your WordPress dashboard (for the online dashboard's "Open in WordPress" link), the plugin, WooCommerce and WordPress versions, whether lockdown is on and when the attack began, your protection level and lockdown options, the number of junk orders waiting for cleanup, and totals for the last 24 hours (attempts, allowed, checked, blocked, declined).
* **When a checkout attempt is blocked or a card is declined:** the visitor's internet address and network, a one-way coded version of the browser's details, the email address used (turned into a one-way code on arrival and then discarded), the payment method and route, and the basket total. Ordinary shoppers are never reported, and card details are never sent.
* **For a guest checkout that already looks suspicious:** the email address, to ask whether it has been seen attacking other stores.
* **When an attack starts and ends:** its start and end times and its totals, used for the alerts you set up in your Brickmoat account and for the report hosted there.

**The service cannot administer your site.** Every connection is opened by your store; the service has no way to call it. What comes back is information only: the state of your licence, the list of bots caught on other stores (each entry adds to a visitor's risk score), warnings that an attack is moving between stores, and links to your reports. A warning is shown as a notice you can dismiss, and emailed if you asked for attack alerts; it changes nothing. Settings can only be changed, lockdown started or ended, and junk orders cleaned up by an administrator signed in to your WordPress dashboard. The service never sends code to your site.

The service is provided by Brickmoat: [terms of service](https://woo.brickmoat.com/terms), [privacy policy](https://woo.brickmoat.com/privacy).

= Support chat (only after you press "Chat with support") =

Every Brickmoat screen has a "Chat with support" button at the bottom. Nothing is loaded from Crisp, and nothing is sent to it, until you press that button. When you do, your browser loads Brickmoat's support chat from Crisp at `client.crisp.chat` and opens it in the bottom-right corner of the screen. From then on Crisp receives:

* what your browser sends to any website it visits: its internet address, the browser's type and language, and the address and title of the Brickmoat screen you are on;
* your store's address, your Brickmoat plan and the plugin version, so that support knows which store is asking;
* what you write in the chat, and your email address if you give it.

Crisp keeps a cookie in your browser so the conversation is still there when you come back. Once opened, the chat stays available on Brickmoat's screens until you close that browser tab. It is never loaded on other admin pages or on your shop, and your shoppers never see it. If the chat cannot load (for example because an ad blocker stops it), Brickmoat offers Crisp's own chat page at `go.crisp.chat` in a new tab instead. Crisp is provided by Crisp IM SAS: [terms](https://crisp.chat/en/terms/), [privacy policy](https://crisp.chat/en/privacy/).

= Slack (only if you paste a Slack webhook address) =

If you paste a Slack "Incoming Webhook" address under Settings → Alerts, your server sends your alerts to that address at `hooks.slack.com`: one message when you save the address, one when an attack starts, one when it ends, and the daily summary if you switched that on. A message holds your store's name, the times of the attack and its totals. No customer details are sent, and no licence is needed. Slack is provided by Slack Technologies: [terms](https://slack.com/terms-of-service/user), [privacy policy](https://slack.com/trust/privacy/privacy-policy).

= Cloudflare Turnstile (only if you add Turnstile keys) =

By default the "I'm human" check is Brickmoat's own and contacts no one. If you enter Cloudflare Turnstile keys in Settings, shoppers who are asked to prove they are human load Turnstile from `challenges.cloudflare.com`, and your server sends the result and the shopper's internet address to Cloudflare to verify it. Turnstile is provided by Cloudflare: [terms](https://www.cloudflare.com/website-terms/), [privacy policy](https://www.cloudflare.com/privacypolicy/).

== Screenshots ==

1. Overview: checkout attempts, card testing bots blocked and why they were stopped.
2. A card testing attack in progress, with lockdown on.
3. Cleanup: the fake and failed orders an attack left behind.
4. The event log: a plain reason for every decision.
5. Settings: protection level, who is always allowed, and alerts.

== Changelog ==

= 1.0.4 =
* The plugin's name on the Plugins screen now says what it does. Its menu is still called Brickmoat.
* The readme answers the questions shop owners ask most: how to stop card testing, where hundreds of failed orders come from, and whether a CAPTCHA is still needed.

= 1.0.3 =
* With Pro active, Settings → Licence now links to your online Brickmoat account and says how to sign in.
* Pro's alert list now says "Discord alerts": text-message alerts are not offered for now.

= 1.0.2 =
* "Chat with support" now opens the chat in the corner of the Brickmoat screen instead of a new tab. Nothing is loaded from the chat service until you press it; "External services" lists what it receives.

= 1.0.1 =
* Brickmoat's screens open faster: the first data each screen shows now comes with the page, using WordPress's own preloading, instead of two more requests to your server.
* New: a "Chat with support" link at the bottom of every Brickmoat screen. It opens Brickmoat's support chat in a new tab; nothing is loaded from it inside WordPress.

= 1.0.0 =
* First release: protection on every checkout route, failed-card limits, automatic lockdown, junk-order cleanup, email and Slack alerts, a downloadable attack report, the event log, and the optional Pro service.

== Upgrade Notice ==

= 1.0.4 =
A clearer name on the Plugins screen and a fuller readme. Nothing changes in how Brickmoat protects your checkout.

= 1.0.3 =
Pro customers can open their online Brickmoat account from Settings → Licence.

= 1.0.2 =
"Chat with support" now opens inside the Brickmoat screen. Nothing is loaded from the chat service until you press it.

= 1.0.1 =
Brickmoat's screens open faster, and every screen has a link to chat with support.

= 1.0.0 =
First release.
