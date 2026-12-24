# Example workflows

Ready-to-import n8n workflows that pair the Ciarem nodes with the tools Ciarem customers use. Each one opens with a sticky note that explains the flow, what to set up first, and what Ciarem already does on its own.

## Import one

1. In n8n, open **Workflows > Create workflow**.
2. Open the **⋯** menu and choose **Import from File**, then pick a file from this folder. You can also copy the file's contents and paste them on the canvas.
3. Select your **Ciarem API** credential in the Ciarem nodes, connect the other apps, and fill in the steps marked in red: the template, team, tag or member to use.

Template names, tags, teams and contact properties in the examples are placeholders. Create yours in Ciarem first and pick them in the nodes. The Ciarem Trigger needs an n8n with a public HTTPS address.

## The examples

| File | What it does | Other apps |
|---|---|---|
| [01-shopify-abandoned-cart](01-shopify-abandoned-cart.json) | An hour after a checkout is abandoned, sends a template with the cart and a button back to the checkout | Shopify |
| [02-shopify-order-updates](02-shopify-order-updates.json) | Order paid: funnel stage *Customer*, order total on the contact, confirmation template. Order shipped: tracking button | Shopify |
| [03-salesforce-ai-handoff](03-salesforce-ai-handoff.json) | When the AI hands a chat to people: Salesforce lead with the last messages of the chat, follow-up task, assignment, note with the Salesforce link, Slack ping | Salesforce, Slack |
| [04-ai-agent-order-assistant](04-ai-agent-order-assistant.json) | An n8n AI agent that looks up Shopify orders and answers with the Ciarem tools: text, buttons, or a transfer to Support | OpenAI, Shopify |
| [05-calendly-bookings](05-calendly-bookings.json) | Calendly booking confirmation, a reminder 24 hours before with *Confirm* / *Reschedule* buttons, and replies handled | Calendly |
| [06-typeform-website-leads](06-typeform-website-leads.json) | A website form answer becomes a contact, gets a template with a qualification WhatsApp Flow, and is routed by budget | Typeform, Google Sheets |
| [07-stripe-payments](07-stripe-payments.json) | Failed payment: template with a "Pay now" button. Payment received: a thank-you as text inside the 24-hour window, as a template outside it | Stripe |
| [08-slack-inbox-alerts](08-slack-inbox-alerts.json) | Every 15 minutes, a Slack digest of customers waiting over 30 minutes; every failed message logged and posted | Slack, Google Sheets |
| [09-shopify-product-launch](09-shopify-product-launch.json) | A new Shopify product is announced to *Customer* contacts with its photo; replies get photos and a size list | Shopify |

## Already built into Ciarem

These don't need n8n. Set them up in Ciarem:

- **HubSpot, Attio and RD Station:** two-way contact sync, conversations on the timeline, and WhatsApp template sends from HubSpot workflows.
- **Facebook, Instagram and TikTok lead forms:** Ciarem creates the contact and sends an auto-reply template.
- **Bookings on Google or Outlook calendars:** the AI books, reschedules and confirms, and the *Before a meeting* automation sends reminders.
- **Satisfaction surveys:** CSAT or NPS when a conversation is resolved, with buttons, a typed answer or a WhatsApp form, plus a *Survey score* automation trigger.
- **Follow-ups:** the AI writes again to a contact who went quiet, inside the 24-hour window.
- **Reassignment:** assignment rules move a chat to someone else when the advisor doesn't reply in time.
- **Broadcasts:** send a template to a funnel-stage column or a segment.
- **Automations:** triggers such as a property or stage change, a conversation closed or an AI handoff, with waits, conditions and steps to send a template or email, create a task, update the contact, add a note or tag, or call a webhook.

Use n8n for what Ciarem doesn't connect to: Shopify, Salesforce, Stripe, Calendly, Typeform, Slack, Google Sheets, your own AI agents and anything with an API.
