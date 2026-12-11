# @ciarem/n8n-nodes-ciarem

This is an n8n community node. It lets you use Ciarem in your n8n workflows.

Ciarem is a customer messaging CRM with a shared inbox for WhatsApp, Instagram, Messenger, web chat and email, and AI agents that reply to customers.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/n8n-community-license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation.

## Operations

**Contact**

- Get: get a single contact by ID.
- Get Many: list contacts, with an optional search by name, email or phone.

More operations are on the way.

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
