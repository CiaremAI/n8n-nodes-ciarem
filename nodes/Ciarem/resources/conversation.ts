import type {
	IExecuteSingleFunctions,
	INodeExecutionData,
	INodeProperties,
	INodePropertyOptions,
} from 'n8n-workflow';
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
	'window_expires_at',
];

// Where each operation goes after /conversations/{id}.
const PATHS: Record<string, string> = {
	get: '',
	assign: '/assign',
	unassign: '/assign',
	resolve: '/resolve',
	pauseAi: '/pause-ai',
	resumeAi: '/resume-ai',
	transferToTeam: '/team',
	addTags: '/tags',
	setTags: '/tags',
};

const TAG_OPERATIONS = ['addTags', 'setTags', 'removeTag'];

/** The tag operations answer with the conversation's tags: one item, so an empty list still flows on. */
async function tagsItem(
	this: IExecuteSingleFunctions,
	items: INodeExecutionData[],
): Promise<INodeExecutionData[]> {
	const conversationId = this.getNodeParameter('conversationId', undefined, { extractValue: true });
	return items.map((item) => ({
		...item,
		json: { conversation_id: conversationId, tags: item.json.items },
	}));
}

const actionRouting = (
	operation: string,
	method: 'POST' | 'PUT' | 'DELETE' = 'POST',
): INodePropertyOptions['routing'] => ({
	request: { method },
	output: {
		postReceive: [TAG_OPERATIONS.includes(operation) ? tagsItem : simplifyOutput(SIMPLE_FIELDS)],
	},
});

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
				name: 'Add Tags',
				value: 'addTags',
				action: 'Add tags to a conversation',
				description: 'Add tags; the ones it has stay',
				routing: actionRouting('addTags'),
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
				name: 'Pause AI',
				value: 'pauseAi',
				action: 'Pause the AI on a conversation',
				description: 'Stop the AI and hand the conversation to the team',
				routing: actionRouting('pauseAi'),
			},
			{
				name: 'Remove Tag',
				value: 'removeTag',
				action: 'Remove a tag from a conversation',
				description: 'Take one tag off the conversation',
				routing: actionRouting('removeTag', 'DELETE'),
			},
			{
				name: 'Resolve',
				value: 'resolve',
				action: 'Resolve a conversation',
				description: "Close the conversation; the contact's next message opens a new one",
				routing: actionRouting('resolve'),
			},
			{
				name: 'Resume AI',
				value: 'resumeAi',
				action: 'Resume the AI on a conversation',
				description: 'Hand the conversation back to the AI',
				routing: actionRouting('resumeAi'),
			},
			{
				name: 'Set Tags',
				value: 'setTags',
				action: 'Set the tags of a conversation',
				description: "Replace the conversation's tags; none removes them all",
				routing: actionRouting('setTags', 'PUT'),
			},
			{
				name: 'Transfer to Team',
				value: 'transferToTeam',
				action: 'Transfer a conversation to a team',
				description: 'Give the conversation to a team, whose assignment rules pick a member',
				routing: actionRouting('transferToTeam', 'PUT'),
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
		{ show: { resource, operation: [...Object.keys(PATHS), 'removeTag'] } },
		'=/conversations/{{ toPathSegment($value) }}{{ $parameter.operation === "removeTag" ? "/tags/" + toPathSegment($parameter.tagId) : ' +
			JSON.stringify(PATHS) +
			'[$parameter.operation] }}',
	),

	// Pause AI
	{
		displayName:
			'An assigned conversation stays with its member. One with no assignee goes to the queue, and the assignment rules pick a member.',
		name: 'pauseNotice',
		type: 'notice',
		default: '',
		displayOptions: { show: show('pauseAi') },
	},

	// Resume AI
	{
		displayName: 'Options',
		name: 'resumeOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: { show: show('resumeAi') },
		options: [
			{
				displayName: 'Keep Assignee',
				name: 'keepAssignee',
				type: 'boolean',
				default: false,
				description:
					'Whether the conversation stays assigned to its member while the AI answers. When off, it is unassigned.',
				routing: { send: { type: 'body', property: 'keep_assignee' } },
			},
			{
				displayName: 'Reply Now',
				name: 'replyNow',
				type: 'boolean',
				default: false,
				description:
					"Whether the AI answers the contact's last message now, instead of waiting for their next one",
				routing: { send: { type: 'body', property: 'reply_now' } },
			},
		],
	},

	// Transfer to Team
	{
		displayName: 'Team Name or ID',
		name: 'teamId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getTeams' },
		required: true,
		default: '',
		displayOptions: { show: show('transferToTeam') },
		description:
			'The conversation is unassigned, the AI stops, and the team\'s assignment rules pick a member. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: { send: { type: 'body', property: 'team_id' } },
	},

	// Tags
	{
		displayName: 'Tag Names or IDs',
		name: 'tagIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getConversationTags' },
		required: true,
		default: [],
		displayOptions: { show: show('addTags') },
		description:
			'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		routing: { send: { type: 'body', property: 'tag_ids' } },
	},
	{
		displayName: 'Tag Names or IDs',
		name: 'tagIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getConversationTags' },
		default: [],
		displayOptions: { show: show('setTags') },
		description:
			'The conversation\'s tags after this step; none removes them all. Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: { send: { type: 'body', property: 'tag_ids' } },
	},
	{
		displayName: 'Tag Name or ID',
		name: 'tagId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getConversationTags' },
		required: true,
		default: '',
		displayOptions: { show: show('removeTag') },
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
	},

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

	simplifyProperty(
		show('assign', 'get', 'getAll', 'pauseAi', 'resolve', 'resumeAi', 'transferToTeam', 'unassign'),
	),
];
