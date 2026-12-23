# @ciarem/n8n-nodes-ciarem

This is an n8n community node. It lets you use Ciarem in your n8n workflows.

Ciarem is a customer messaging CRM with a shared inbox for WhatsApp, Instagram, Messenger, web chat and email, and AI agents that reply to customers.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/n8n-community-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Trigger](#trigger)
[Usage](#usage)
[Examples](#examples)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Resources](#resources)

## Installation

n8n has verified this node, so you can install it from inside n8n, on n8n Cloud or on a self-hosted instance:

1. Open a workflow, open the nodes panel and search for **Ciarem**.
2. Open it and select **Install node**. Only the instance owner or an admin can do this.

On a self-hosted instance you can also install `@ciarem/n8n-nodes-ciarem` by hand: see the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.

## Operations

**Contact**

- Create: add a contact, including its custom properties.
- Delete: delete a contact permanently.
- Get: get a single contact.
- Get Many: list contacts, with a search by name, email or phone, an exact match on phone or email, and filters for country, origin, funnel stage, owner and creation date.
- Update: change fields of a contact, including its custom properties.

**Conversation**

- Add Tags, Set Tags, Remove Tag: change the conversation's tags.
- Assign: assign a conversation to a member, and choose whether the AI keeps answering.
- Get: get a single conversation, with its AI summary and when its 24-hour WhatsApp window closes.
- Get Many: list conversations, most recent first, filtered by status, assignee or contact.
- Pause AI: stop the AI and hand the conversation to the team.
- Resolve: close the conversation.
- Resume AI: hand the conversation back to the AI.
- Transfer to Team: give the conversation to a team, whose assignment rules pick a member.
- Unassign: remove the member a conversation is assigned to.

**Message**

- Add Note: add an internal note the team sees; it is never sent to the contact.
- Get Many: get the messages of a conversation.
- Send Buttons: send a message with up to three reply buttons.
- Send File: send an image, video, audio or document from a public link.
- Send List: send a WhatsApp message that opens a list of options.
- Send Text: send a text message.
- Send WhatsApp Flow: send a WhatsApp form the contact fills in. Each send is tracked, so **WhatsApp Flow Completed** in the trigger tells you who answered.

On WhatsApp, Instagram and Messenger, messages go out only within 24 hours of the contact's last message. Outside that window, send a WhatsApp template; a template with a Flow button sends a form at any time.

**WhatsApp Template**

- Get: get a single template.
- Get Many: list templates, filtered by status, category, language or name.
- Send: send an approved template to a contact or to a phone number.

Records are picked from a list or by ID. Read operations return a short version of each record by default; turn **Simplify** off to get every field.

## Trigger

The **Ciarem Trigger** node starts a workflow when something happens in Ciarem: a message arrives or fails, a contact is created or changes stage, a conversation is assigned, tagged, handed off by the AI or closed, a WhatsApp form (Flow) is completed, and more. Choose the events in **Events**, or **All Events** to also receive ones added to Ciarem later.

When the workflow is activated, the node registers a webhook in Ciarem, and it removes it when the workflow is deactivated. Every request is checked against Ciarem's signature.

- Ciarem only sends to public HTTPS addresses. On a self-hosted n8n, set `WEBHOOK_URL` to the public HTTPS address of your instance.
- Each active workflow with a Ciarem Trigger uses one of your organization's webhooks. If you reach the limit, remove unused ones in Ciarem under **Settings > Webhooks**.
- **Message Received** carries the conversation and contact IDs. Use **Message > Get Many** with the conversation ID to read the message.

## Usage

**Add a lead and welcome them on WhatsApp**

1. Add a **Ciarem** node with **Contact > Create** and map the name and phone from your form or CRM.
2. Add a second **Ciarem** node with **WhatsApp Template > Send**. Choose the template, set **Send To** to **Contact**, switch the contact to **By ID** and use the ID from the first node.
3. Under **Variables**, fill in the values the template asks for.

Sending a template is charged to your WhatsApp balance. The message is queued when the node finishes: its output is the broadcast, whose counts start at zero.

**Review open conversations**

Add a **Ciarem** node with **Conversation > Get Many**, filter **Status** to **Open**, and follow it with **Message > Get Many** using the conversation ID to read each thread.

## Examples

The [examples](examples/) folder has ready-to-import workflows: abandoned carts and order updates with Shopify, Salesforce leads from AI handoffs, Calendly bookings, Stripe payments, Typeform leads qualified with a WhatsApp form, Slack alerts, and an AI agent that uses the Ciarem node as its tools. It also lists what Ciarem already does without n8n.

## Credentials

You need a Ciarem account on a plan that includes API access.

1. In Ciarem, open **Settings > API keys** and create a key. Only admins can create keys.
2. Copy the key. It starts with `oak_` and is shown once.
3. In n8n, create a **Ciarem API** credential and paste the key.

n8n checks the key by calling `GET https://api.ciarem.ai/v1/me`.

## Compatibility

This node needs n8n 2.46.1 or later.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Ciarem API reference](https://api.ciarem.ai/v1/docs)
