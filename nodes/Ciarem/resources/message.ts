import type { INodeProperties } from 'n8n-workflow';
import { cursorPagination, listProperties, simplifyProperty } from '../shared/output';
import { conversationLocator } from './conversation';

const resource = ['message'];
const show = { resource, operation: ['getAll'] };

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

export const messageDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource } },
		options: [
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
		],
		default: 'getAll',
	},
	conversationLocator({ show }, '=/conversations/{{ toPathSegment($value) }}/messages'),
	...listProperties(show, 100),
	simplifyProperty(show),
];
