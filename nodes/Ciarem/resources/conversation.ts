import type { INodeProperties } from 'n8n-workflow';
import {
	cursorPagination,
	listProperties,
	simplifyOutput,
	simplifyProperty,
} from '../shared/output';

const resource = ['conversation'];
const show = (...operation: string[]) => ({ resource, operation });

const SIMPLE_FIELDS = [
	'id',
	'display_name',
	'channel_kind',
	'status',
	'handled_by',
	'assignee_id',
	'contact_id',
	'summary',
	'last_message_at',
	'created_at',
];

/** The conversation picker, shared with the Message resource. */
export const conversationLocator = (
	displayOptions: INodeProperties['displayOptions'],
	url: string,
): INodeProperties => ({
	displayName: 'Conversation',
	name: 'conversationId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	required: true,
	displayOptions,
	modes: [
		{
			displayName: 'From List',
			name: 'list',
			type: 'list',
			placeholder: 'Select a conversation...',
			typeOptions: { searchListMethod: 'listConversations', searchable: false },
		},
		{
			displayName: 'By ID',
			name: 'id',
			type: 'string',
			placeholder: 'e.g. conv_8Hn3VtKq2RmXw5JpL0cYd',
		},
	],
	routing: { request: { url } },
});

export const conversationDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource } },
		options: [
			{
				name: 'Assign',
				value: 'assign',
				action: 'Assign a conversation',
				description: 'Assign a conversation to a member',
				routing: {
					request: { method: 'POST' },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a conversation',
				description: 'Get a single conversation',
				routing: {
					request: { method: 'GET' },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many conversations',
				description: 'Get many conversations, most recent first',
				routing: {
					request: { method: 'GET', url: '/conversations' },
					send: { paginate: true },
					operations: { pagination: cursorPagination(100, SIMPLE_FIELDS) },
				},
			},
			{
				name: 'Unassign',
				value: 'unassign',
				action: 'Unassign a conversation',
				description: 'Remove the member a conversation is assigned to',
				routing: {
					request: { method: 'POST', body: { email: null } },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
		],
		default: 'getAll',
	},

	conversationLocator(
		{ show: show('assign', 'get', 'unassign') },
		'=/conversations/{{ toPathSegment($value) }}{{ $parameter.operation === "get" ? "" : "/assign" }}',
	),

	// Assign
	{
		displayName: 'Member Name or ID',
		name: 'memberEmail',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getMemberEmails' },
		required: true,
		default: '',
		displayOptions: { show: show('assign') },
		description:
			'The member to assign, identified by the email they sign in with. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: { send: { type: 'body', property: 'email' } },
	},
	{
		displayName: 'Keep AI Answering',
		name: 'keepAi',
		type: 'boolean',
		default: false,
		displayOptions: { show: show('assign') },
		description:
			'Whether the AI keeps answering while the member owns the conversation. When off, the member takes the chat over and the AI stops.',
		routing: { send: { type: 'body', property: 'keep_ai' } },
	},

	// Get Many
	...listProperties(show('getAll'), 100),
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show('getAll') },
		options: [
			{
				displayName: 'Assignee Names or IDs',
				name: 'assigneeIds',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getMembers' },
				default: [],
				description:
					'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: { send: { type: 'query', property: 'assignee_id' } },
			},
			{
				displayName: 'Contact ID',
				name: 'contactId',
				type: 'string',
				placeholder: 'e.g. cnt_4Fq2ZkT9mPb1XwYc7LdRs',
				default: '',
				description: 'Only conversations with this contact',
				routing: { send: { type: 'query', property: 'contact_id' } },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'multiOptions',
				options: [
					{ name: 'Open', value: 'open' },
					{ name: 'Resolved', value: 'resolved' },
				],
				default: [],
				routing: { send: { type: 'query', property: 'status' } },
			},
		],
	},

	simplifyProperty(show('assign', 'get', 'getAll', 'unassign')),
];
