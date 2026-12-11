import { createHmac, timingSafeEqual } from 'node:crypto';
import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	type IDataObject,
	type IHookFunctions,
	type IHttpRequestMethods,
	type INodeType,
	type INodeTypeDescription,
	type IWebhookFunctions,
	type IWebhookResponseData,
	type JsonObject,
} from 'n8n-workflow';
import { BASE_URL } from '../Ciarem/shared/methods';

const ALL_EVENTS = '*';

// Sent by Ciarem to check the URL when the webhook is registered.
const VERIFICATION_EVENT = 'endpoint.verification';

// How far the signature's timestamp may be from now.
const SIGNATURE_TOLERANCE_SECONDS = 300;

type StaticData = { endpointId?: string; secret?: string };

async function api(
	this: IHookFunctions,
	method: IHttpRequestMethods,
	url: string,
	body?: IDataObject,
): Promise<IDataObject> {
	return (await this.helpers.httpRequestWithAuthentication.call(this, 'ciaremApi', {
		baseURL: BASE_URL,
		method,
		url,
		body,
		json: true,
	})) as IDataObject;
}

const httpStatus = (error: unknown): number | undefined => {
	const { httpCode, response } = error as { httpCode?: string; response?: { status?: number } };
	return response?.status ?? (httpCode ? Number(httpCode) : undefined);
};

// The API reports a refused request as `{ detail: "code" }` or `{ detail: { code } }`.
const errorCode = (error: unknown): string | undefined => {
	const detail = (error as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
	if (typeof detail === 'string') return detail;
	return (detail as { code?: string } | undefined)?.code;
};

/** Checks `ciarem-signature: t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">`. */
function isSignatureValid(header: string | undefined, rawBody: Buffer, secret: string): boolean {
	const parts = Object.fromEntries(
		(header ?? '').split(',').map((part) => part.trim().split('=') as [string, string]),
	);
	const timestamp = Number(parts.t);
	if (!parts.v1 || !Number.isFinite(timestamp)) return false;
	if (Math.abs(Date.now() / 1000 - timestamp) > SIGNATURE_TOLERANCE_SECONDS) return false;

	const expected = createHmac('sha256', secret).update(`${parts.t}.`).update(rawBody).digest();
	const received = Buffer.from(parts.v1, 'hex');
	return received.length === expected.length && timingSafeEqual(received, expected);
}

export class CiaremTrigger implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Ciarem Trigger',
		name: 'ciaremTrigger',
		icon: { light: 'file:../Ciarem/ciarem.png', dark: 'file:../Ciarem/ciarem.png' },
		group: ['trigger'],
		version: 1,
		subtitle: '={{ $parameter["events"].join(", ") }}',
		description: 'Starts the workflow when something happens in Ciarem',
		defaults: {
			name: 'Ciarem Trigger',
		},
		inputs: [],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'ciaremApi', required: true }],
		webhooks: [
			{
				name: 'default',
				httpMethod: 'POST',
				responseMode: 'onReceived',
				path: 'webhook',
			},
		],
		properties: [
			{
				displayName: 'Events',
				name: 'events',
				type: 'multiOptions',
				required: true,
				default: [],
				description: 'The events that start the workflow',
				options: [
					{
						name: 'All Events',
						value: ALL_EVENTS,
						description: 'Every event, including ones added to Ciarem later',
					},
					{
						name: 'Automation Step',
						value: 'automation.step',
						description:
							"An automation's Call Webhook step ran. It arrives only when the automation names this webhook.",
					},
					{
						name: 'Catalog Deleted',
						value: 'catalog.deleted',
					},
					{
						name: 'Catalog Record Created',
						value: 'catalog.record.created',
					},
					{
						name: 'Catalog Record Deleted',
						value: 'catalog.record.deleted',
					},
					{
						name: 'Catalog Record Updated',
						value: 'catalog.record.updated',
					},
					{
						name: 'Catalog Records Created in Bulk',
						value: 'catalog.records.bulk_created',
					},
					{
						name: 'Catalog Records Deleted in Bulk',
						value: 'catalog.records.bulk_deleted',
					},
					{
						name: 'Contact Created',
						value: 'contact.created',
					},
					{
						name: 'Contact Deleted',
						value: 'contact.deleted',
					},
					{
						name: 'Contact Funnel Stage Changed',
						value: 'contact.funnel_stage.changed',
					},
					{
						name: 'Contact Merged',
						value: 'contact.merged',
					},
					{
						name: 'Contact Owner Changed',
						value: 'contact.owner.changed',
					},
					{
						name: 'Contact Updated',
						value: 'contact.updated',
					},
					{
						name: 'Conversation AI Handoff',
						value: 'conversation.ai_handoff',
						description: 'The AI handed the conversation to the team',
					},
					{
						name: 'Conversation Assigned',
						value: 'conversation.assigned',
					},
					{
						name: 'Conversation Closed',
						value: 'conversation.closed',
					},
					{
						name: 'Conversation Created',
						value: 'conversation.created',
					},
					{
						name: 'Conversation Tagged',
						value: 'conversation.tagged',
					},
					{
						name: 'Conversation Unassigned',
						value: 'conversation.unassigned',
						description: 'The conversation lost its assignee',
					},
					{
						name: 'Conversation Untagged',
						value: 'conversation.untagged',
					},
					{
						name: 'Message Failed',
						value: 'messages.failed',
						description: 'A message to the contact failed',
					},
					{
						name: 'Message Received',
						value: 'messages.inbound',
						description: 'A contact sent a message. The event includes the message itself.',
					},
					{
						name: 'Message Sent',
						value: 'messages.outbound',
						description:
							'A message went out to the contact, from the team, the AI, a template or the API',
					},
					{
						name: 'WhatsApp Flow Completed',
						value: 'whatsapp_flow.completed',
					},
				],
			},
		],
	};

	webhookMethods = {
		default: {
			async checkExists(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as StaticData;
				if (!staticData.endpointId) return false;

				try {
					const endpoint = await api.call(
						this,
						'GET',
						`/webhook-endpoints/${encodeURIComponent(staticData.endpointId)}`,
					);
					if (endpoint.url === this.getNodeWebhookUrl('default')) return true;
				} catch (error) {
					if (httpStatus(error) !== 404) {
						throw new NodeApiError(this.getNode(), error as JsonObject);
					}
				}

				// Gone, or registered for another URL: register again.
				delete staticData.endpointId;
				delete staticData.secret;
				return false;
			},

			async create(this: IHookFunctions): Promise<boolean> {
				const selected = this.getNodeParameter('events', []) as string[];
				const events = selected.includes(ALL_EVENTS) ? [ALL_EVENTS] : selected;
				if (!events.length) {
					throw new NodeOperationError(this.getNode(), 'Choose at least one event', {
						description: 'Select the events that should start this workflow in Events.',
					});
				}

				let endpoint: IDataObject;
				try {
					endpoint = await api.call(this, 'POST', '/webhook-endpoints', {
						url: this.getNodeWebhookUrl('default'),
						description: `n8n: ${this.getWorkflow().name ?? 'workflow'}`.slice(0, 500),
						events,
					});
				} catch (error) {
					const code = errorCode(error);
					if (code === 'endpoint_limit_reached') {
						throw new NodeOperationError(
							this.getNode(),
							'This Ciarem organization already has the maximum number of webhooks',
							{
								description:
									'Each active workflow with a Ciarem Trigger uses one. In Ciarem, open Settings > Webhooks and delete the ones you no longer need.',
							},
						);
					}
					if (code === 'invalid_url') {
						throw new NodeOperationError(
							this.getNode(),
							'Ciarem cannot reach this n8n webhook URL',
							{
								description:
									'Ciarem only calls public HTTPS addresses. On a self-hosted n8n, set WEBHOOK_URL to the public HTTPS address of your instance.',
							},
						);
					}
					throw new NodeApiError(this.getNode(), error as JsonObject);
				}

				const staticData = this.getWorkflowStaticData('node') as StaticData;
				staticData.endpointId = endpoint.id as string;
				staticData.secret = endpoint.secret as string;
				// An endpoint Ciarem could not verify yet comes back switched off. It is
				// not an error: Ciarem checks the URL again by itself and keeps the
				// events until it answers.
				return true;
			},

			async delete(this: IHookFunctions): Promise<boolean> {
				const staticData = this.getWorkflowStaticData('node') as StaticData;
				if (!staticData.endpointId) return true;

				try {
					await api.call(
						this,
						'DELETE',
						`/webhook-endpoints/${encodeURIComponent(staticData.endpointId)}`,
					);
				} catch (error) {
					// Already deleted in Ciarem: nothing left to remove.
					if (httpStatus(error) !== 404) {
						throw new NodeApiError(this.getNode(), error as JsonObject);
					}
				}

				delete staticData.endpointId;
				delete staticData.secret;
				return true;
			},
		},
	};

	async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
		const event = this.getBodyData();

		// Ciarem checks the URL while the webhook is still being registered, before
		// this node has the signing secret. Answering is all it asks for.
		if (event.type === VERIFICATION_EVENT) {
			return { webhookResponse: { received: true } };
		}

		const request = this.getRequestObject() as unknown as { rawBody?: Buffer };
		const { secret } = this.getWorkflowStaticData('node') as StaticData;
		const signature = this.getHeaderData()['ciarem-signature'] as string | undefined;
		if (!secret || !request.rawBody || !isSignatureValid(signature, request.rawBody, secret)) {
			this.getResponseObject().status(401).json({ message: 'Invalid signature' });
			return { noWebhookResponse: true };
		}

		// An automation's "call webhook" step can post to this URL whatever the
		// subscription is; only pass on what was asked for.
		const events = this.getNodeParameter('events', []) as string[];
		if (!events.includes(ALL_EVENTS) && !events.includes(event.type as string)) {
			return { webhookResponse: { received: true } };
		}

		return { workflowData: [this.helpers.returnJsonArray(event)] };
	}
}
