import type {
	IDataObject,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeProperties,
} from 'n8n-workflow';
import {
	cursorPagination,
	listProperties,
	simplifyOutput,
	simplifyProperty,
} from '../shared/output';

const resource = ['template'];
const show = (...operation: string[]) => ({ resource, operation });

const SIMPLE_FIELDS = [
	'id',
	'name',
	'language',
	'category',
	'status',
	'quality_rating',
	'rejected_reason',
	'updated_at',
];

// What a send returns: the queued broadcast.
const SIMPLE_BROADCAST_FIELDS = [
	'id',
	'template_name',
	'status',
	'requested',
	'sent',
	'failed',
	'pending',
	'created_at',
];

const templateLocator = (operation: string, searchListMethod: string): INodeProperties => ({
	displayName: 'Template',
	name: 'templateId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	displayOptions: { show: show(operation) },
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a template...',
			typeOptions: { searchListMethod, searchable: true },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. mtp_2Kd9QmVx7RbT4nHsY1cLp',
		},
	],
	routing: {
		request: {
			url: `=/templates/{{ toPathSegment($value) }}${operation === 'send' ? '/send' : ''}`,
		},
	},
});

type Pairs<K extends string> = { [key in K]?: Array<{ name?: string; value?: string }> };

/** Builds the one-recipient body of a template send from the node's parameters. */
async function buildSendBody(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const recipient: IDataObject = {};
	if (this.getNodeParameter('sendTo') === 'contact') {
		recipient.contact_id = this.getNodeParameter('recipientContactId', undefined, {
			extractValue: true,
		}) as string;
	} else {
		recipient.phone = this.getNodeParameter('recipientPhone') as string;
	}

	const variables = (this.getNodeParameter('variables', {}) as Pairs<'variable'>).variable ?? [];
	if (variables.length) {
		recipient.variables = Object.fromEntries(variables.map(({ name, value }) => [name, value]));
	}

	const extra = this.getNodeParameter('additionalFields', {}) as IDataObject;
	if (extra.couponCode) recipient.coupon_code = extra.couponCode;
	if (extra.headerMediaUrl) recipient.header_media_url = extra.headerMediaUrl;
	if (extra.offerExpiration) recipient.lto_expiration = extra.offerExpiration;
	const suffixes = (extra.urlSuffixes as Pairs<'button'> | undefined)?.button ?? [];
	if (suffixes.length) {
		recipient.url_suffixes = Object.fromEntries(suffixes.map(({ name, value }) => [name, value]));
	}

	requestOptions.body = {
		...(extra.channelId ? { channel_id: extra.channelId } : {}),
		recipients: recipient,
	};

	// A retry of the same item returns the first broadcast and does not send twice.
	const executionId = this.getExecutionId();
	if (executionId) {
		requestOptions.headers = {
			...requestOptions.headers,
			'Idempotency-Key': `n8n-${executionId}-${this.getNode().id}-${this.getItemIndex()}`,
		};
	}
	return requestOptions;
}

export const templateDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource } },
		options: [
			{
				name: 'Get',
				value: 'get',
				action: 'Get a template',
				description: 'Get a single WhatsApp template',
				routing: {
					request: { method: 'GET' },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many templates',
				description: 'Get many WhatsApp templates',
				routing: {
					request: { method: 'GET', url: '/templates' },
					send: { paginate: true },
					operations: { pagination: cursorPagination(200, SIMPLE_FIELDS) },
				},
			},
			{
				name: 'Send',
				value: 'send',
				action: 'Send a template',
				description: 'Send an approved WhatsApp template to a contact or a phone number',
				routing: {
					request: { method: 'POST' },
					send: { preSend: [buildSendBody] },
					output: { postReceive: [simplifyOutput(SIMPLE_BROADCAST_FIELDS)] },
				},
			},
		],
		default: 'send',
	},

	templateLocator('get', 'searchTemplates'),
	templateLocator('send', 'searchApprovedTemplates'),

	// Send
	{
		displayName:
			'The message is queued, not delivered yet: the output is the broadcast, whose counts start at zero. Sending a template is charged to your WhatsApp balance.',
		name: 'sendNotice',
		type: 'notice',
		default: '',
		displayOptions: { show: show('send') },
	},
	{
		displayName: 'Send To',
		name: 'sendTo',
		type: 'options',
		noDataExpression: true,
		options: [
			{ name: 'Contact', value: 'contact' },
			{ name: 'Phone Number', value: 'phone' },
		],
		default: 'contact',
		displayOptions: { show: show('send') },
	},
	{
		displayName: 'Contact',
		name: 'recipientContactId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: { ...show('send'), sendTo: ['contact'] } },
		modes: [
			{
				displayName: 'From List',
				name: 'list',
				type: 'list',
				placeholder: 'Select a contact...',
				typeOptions: { searchListMethod: 'searchContacts', searchable: true },
			},
			{
				displayName: 'By ID',
				name: 'id',
				type: 'string',
				placeholder: 'e.g. cnt_4Fq2ZkT9mPb1XwYc7LdRs',
			},
		],
	},
	{
		displayName: 'Phone Number',
		name: 'recipientPhone',
		type: 'string',
		required: true,
		placeholder: 'e.g. +573001234567',
		default: '',
		displayOptions: { show: { ...show('send'), sendTo: ['phone'] } },
		description:
			'In international format, starting with + and the country code. A number that matches no contact creates one.',
	},
	{
		displayName: 'Variables',
		name: 'variables',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Variable',
		default: {},
		displayOptions: { show: show('send') },
		description:
			'The values the template needs. Variables that come from the contact, such as contact.first_name, are filled in automatically unless set here.',
		options: [
			{
				displayName: 'Variable',
				name: 'variable',
				values: [
					{
						displayName: 'Name or ID',
						name: 'name',
						type: 'options',
						typeOptions: {
							loadOptionsMethod: 'getTemplateVariables',
							loadOptionsDependsOn: ['templateId.value'],
						},
						default: '',
						description:
							'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
					},
					{
						displayName: 'Value',
						name: 'value',
						type: 'string',
						default: '',
					},
				],
			},
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show('send') },
		options: [
			{
				displayName: 'Coupon Code',
				name: 'couponCode',
				type: 'string',
				default: '',
				description: 'For a template with a copy-code button',
			},
			{
				displayName: 'Header Media URL',
				name: 'headerMediaUrl',
				type: 'string',
				placeholder: 'e.g. https://example.com/image.jpg',
				default: '',
				description: 'Public link to the image, video or document for the template header',
			},
			{
				displayName: 'Offer Expiration',
				name: 'offerExpiration',
				type: 'dateTime',
				default: '',
				description: 'For a limited-time offer template: when the offer ends',
			},
			{
				displayName: 'URL Button Suffixes',
				name: 'urlSuffixes',
				type: 'fixedCollection',
				typeOptions: { multipleValues: true },
				placeholder: 'Add Button',
				default: {},
				description: 'For buttons whose link ends in a variable',
				options: [
					{
						displayName: 'Button',
						name: 'button',
						values: [
							{
								displayName: 'Button Index',
								name: 'name',
								type: 'string',
								placeholder: 'e.g. 0',
								default: '',
								description: 'Position of the button in the template, starting at 0',
							},
							{
								displayName: 'Suffix',
								name: 'value',
								type: 'string',
								default: '',
								description: 'The text added to the end of the button link',
							},
						],
					},
				],
			},
			{
				displayName: 'WhatsApp Number Name or ID',
				name: 'channelId',
				type: 'options',
				typeOptions: { loadOptionsMethod: 'getWhatsAppNumbers' },
				default: '',
				description:
					'The number to send from, needed when more than one is connected. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
			},
		],
	},

	// Get Many
	...listProperties(show('getAll'), 200),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show('getAll') },
		options: [
			{
				displayName: 'Category',
				name: 'category',
				type: 'multiOptions',
				options: [
					{ name: 'Authentication', value: 'AUTHENTICATION' },
					{ name: 'Marketing', value: 'MARKETING' },
					{ name: 'Utility', value: 'UTILITY' },
				],
				default: [],
				routing: { send: { type: 'query', property: 'category' } },
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				placeholder: 'e.g. es, en_US',
				default: '',
				description: 'Language codes, separated by commas',
				routing: {
					send: {
						type: 'query',
						property: 'language',
						value: '={{ $value.split(",").map((code) => code.trim()).filter(Boolean) }}',
					},
				},
			},
			{
				displayName: 'Search',
				name: 'q',
				type: 'string',
				default: '',
				description: 'Text to match against the template name',
				routing: { send: { type: 'query', property: 'q' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'multiOptions',
				options: [
					{ name: 'Approved', value: 'APPROVED' },
					{ name: 'Disabled', value: 'DISABLED' },
					{ name: 'Draft', value: 'DRAFT' },
					{ name: 'In Appeal', value: 'IN_APPEAL' },
					{ name: 'Paused', value: 'PAUSED' },
					{ name: 'Pending', value: 'PENDING' },
					{ name: 'Pending Deletion', value: 'PENDING_DELETION' },
					{ name: 'Rejected', value: 'REJECTED' },
				],
				default: [],
				routing: { send: { type: 'query', property: 'status' } },
			},
		],
	},

	simplifyProperty(show('get', 'getAll', 'send')),
];
