import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import {
	cursorPagination,
	idempotencyKey,
	listProperties,
	simplifyOutput,
	simplifyProperty,
} from '../shared/output';
import { conversationLocator } from './conversation';

const resource = ['message'];
const show = (...operation: string[]) => ({ resource, operation });

const SIMPLE_FIELDS = [
	'id',
	'conversation_id',
	'direction',
	'type',
	'status',
	'text_body',
	'sender',
	'sender_display_name',
	'created_at',
];

// Where each operation goes after /conversations/{id}/. A Flow send names the Flow.
const PATHS: Record<string, string> = {
	getAll: 'messages',
	sendText: 'messages',
	sendMedia: 'media',
	sendButtons: 'buttons',
	sendList: 'list',
	addNote: 'notes',
};

const SEND_OPERATIONS = ['sendText', 'sendMedia', 'sendButtons', 'sendList', 'sendFlow'];

const sendRouting: INodePropertyOptions['routing'] = {
	request: { method: 'POST' },
	send: { preSend: [idempotencyKey] },
	output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
};

const body = (property: string): INodeProperties['routing'] => ({
	send: { type: 'body', property },
});

// Left out of the request when empty.
const optionalBody = (property: string): INodeProperties['routing'] => ({
	send: { type: 'body', property, value: '={{ $value || undefined }}' },
});

const headerAndFooter: INodeProperties[] = [
	{
		displayName: 'Footer',
		name: 'footer',
		type: 'string',
		default: '',
		description: 'Small text under the message, up to 60 characters',
		routing: optionalBody('footer'),
	},
	{
		displayName: 'Header',
		name: 'header',
		type: 'string',
		default: '',
		description: 'Bold text above the message, up to 60 characters',
		routing: optionalBody('header'),
	},
];

const replyTo: INodeProperties = {
	displayName: 'Reply To Message ID',
	name: 'replyToId',
	type: 'string',
	placeholder: 'e.g. msg_3Lq8WtZp1KcVn6RyD2hXa',
	default: '',
	description: 'Quote a message of this conversation. Its ID comes from Message > Get Many.',
	routing: optionalBody('reply_to_id'),
};

const options = (operation: string, extra: INodeProperties[] = []): INodeProperties => ({
	displayName: 'Options',
	name: 'options',
	type: 'collection',
	placeholder: 'Add Option',
	default: {},
	displayOptions: { show: show(operation) },
	options: [...extra, replyTo],
});

const messageBody = (operation: string, description: string): INodeProperties => ({
	displayName: 'Text',
	name: 'body',
	type: 'string',
	typeOptions: { rows: 3 },
	required: true,
	default: '',
	displayOptions: { show: show(operation) },
	description,
	routing: body('body'),
});

export const messageDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource } },
		options: [
			{
				name: 'Add Note',
				value: 'addNote',
				action: 'Add an internal note',
				description:
					'Add a note the team sees in the conversation; it is never sent to the contact',
				routing: sendRouting,
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many messages',
				description: 'Get the messages of a conversation',
				routing: {
					request: { method: 'GET' },
					send: { paginate: true },
					operations: { pagination: cursorPagination(100, SIMPLE_FIELDS) },
				},
			},
			{
				name: 'Send Buttons',
				value: 'sendButtons',
				action: 'Send a message with buttons',
				description: 'Send a message with up to three reply buttons',
				routing: sendRouting,
			},
			{
				name: 'Send File',
				value: 'sendMedia',
				action: 'Send a file',
				description: 'Send an image, video, audio or document',
				routing: sendRouting,
			},
			{
				name: 'Send List',
				value: 'sendList',
				action: 'Send a list',
				description: 'Send a WhatsApp message that opens a list of options',
				routing: sendRouting,
			},
			{
				name: 'Send Text',
				value: 'sendText',
				action: 'Send a text message',
				description: 'Send a text message to the contact',
				routing: sendRouting,
			},
			{
				name: 'Send WhatsApp Flow',
				value: 'sendFlow',
				action: 'Send a form',
				description: 'Send a WhatsApp form (Flow) the contact fills in',
				routing: sendRouting,
			},
		],
		default: 'sendText',
	},

	conversationLocator(
		{ show: { resource } },
		'=/conversations/{{ toPathSegment($value) }}/{{ $parameter.operation === "sendFlow" ? "flows/" + toPathSegment($parameter.flowId) + "/send" : ' +
			JSON.stringify(PATHS) +
			'[$parameter.operation] }}',
	),

	{
		displayName:
			'On WhatsApp, Instagram and Messenger these go out only within 24 hours of the contact\'s last message. Outside that window, send a WhatsApp Template. The conversation\'s "window_expires_at" says when it closes.',
		name: 'windowNotice',
		type: 'notice',
		default: '',
		displayOptions: { show: show(...SEND_OPERATIONS) },
	},

	// Send Text and Add Note
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 3 },
		required: true,
		default: '',
		displayOptions: { show: show('sendText', 'addNote') },
		routing: body('text'),
	},
	options('sendText'),

	// Send File
	{
		displayName: 'File URL',
		name: 'url',
		type: 'string',
		required: true,
		placeholder: 'e.g. https://example.com/brochure.pdf',
		default: '',
		displayOptions: { show: show('sendMedia') },
		description:
			'Public HTTPS link to an image, video, audio, PDF, Office or text document, up to 16 MB',
		routing: body('url'),
	},
	options('sendMedia', [
		{
			displayName: 'Caption',
			name: 'caption',
			type: 'string',
			default: '',
			routing: optionalBody('caption'),
		},
		{
			displayName: 'File Name',
			name: 'filename',
			type: 'string',
			placeholder: 'e.g. brochure.pdf',
			default: '',
			description: 'The name the contact sees. By default, the last part of the URL.',
			routing: optionalBody('filename'),
		},
	]),

	// Send Buttons
	messageBody(
		'sendButtons',
		'The message above the buttons. Contact fields such as {{contact.first_name}} are filled in.',
	),
	{
		displayName: 'Buttons',
		name: 'buttons',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true, maxAllowedFields: 3 },
		placeholder: 'Add Button',
		required: true,
		default: {},
		displayOptions: { show: show('sendButtons') },
		description: "Up to three. A tap comes back as the contact's reply, with the button's ID.",
		options: [
			{
				displayName: 'Button',
				name: 'button',
				values: [
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						description: 'Up to 20 characters',
					},
					{
						displayName: 'ID',
						name: 'id',
						type: 'string',
						default: '',
						description: "Returned with the contact's reply, to tell the buttons apart",
					},
				],
			},
		],
		routing: {
			send: {
				type: 'body',
				property: 'buttons',
				value:
					'={{ ($value.button ?? []).map((button) => ({ id: button.id, title: button.title })) }}',
			},
		},
	},
	options('sendButtons', headerAndFooter),

	// Send List
	messageBody(
		'sendList',
		'The message above the list. Contact fields such as {{contact.first_name}} are filled in.',
	),
	{
		displayName: 'Button Label',
		name: 'button',
		type: 'string',
		required: true,
		placeholder: 'e.g. See options',
		default: '',
		displayOptions: { show: show('sendList') },
		description: 'The label that opens the list, up to 20 characters',
		routing: body('button'),
	},
	{
		displayName: 'List Items',
		name: 'rows',
		type: 'fixedCollection',
		typeOptions: { multipleValues: true },
		placeholder: 'Add Item',
		required: true,
		default: {},
		displayOptions: { show: show('sendList') },
		description: "Up to ten. A pick comes back as the contact's reply, with the item's ID.",
		options: [
			{
				displayName: 'Item',
				name: 'row',
				values: [
					{
						displayName: 'Title',
						name: 'title',
						type: 'string',
						default: '',
						description: 'Up to 24 characters',
					},
					{
						displayName: 'Description',
						name: 'description',
						type: 'string',
						default: '',
						description: 'Up to 72 characters',
					},
					{
						displayName: 'ID',
						name: 'id',
						type: 'string',
						default: '',
						description: "Returned with the contact's reply, to tell the items apart",
					},
				],
			},
		],
		routing: {
			send: {
				type: 'body',
				property: 'sections',
				value:
					'={{ [{ rows: ($value.row ?? []).map((row) => ({ id: row.id, title: row.title, description: row.description || undefined })) }] }}',
			},
		},
	},
	options('sendList', headerAndFooter),

	// Send WhatsApp Flow
	{
		displayName: 'Flow Name or ID',
		name: 'flowId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getPublishedFlows' },
		required: true,
		default: '',
		displayOptions: { show: show('sendFlow') },
		description:
			'A published WhatsApp Flow. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
	},
	messageBody('sendFlow', 'The text above the button that opens the Flow'),
	options('sendFlow', headerAndFooter),

	// Get Many
	...listProperties(show('getAll'), 100),
	simplifyProperty(show('getAll', 'addNote', ...SEND_OPERATIONS)),
];
