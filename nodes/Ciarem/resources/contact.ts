import type { INodeProperties } from 'n8n-workflow';
import {
	cursorPagination,
	listProperties,
	simplifyOutput,
	simplifyProperty,
} from '../shared/output';
import { customPropertiesField, sendCustomProperties } from '../shared/properties';

const resource = ['contact'];
const show = (...operation: string[]) => ({ resource, operation });

const SIMPLE_FIELDS = [
	'id',
	'first_name',
	'last_name',
	'email',
	'phone',
	'country',
	'city',
	'funnel_stage_id',
	'owner_member_id',
	'created_at',
];

const ORIGINS = [
	{ name: 'Ads', value: 'ADS' },
	{ name: 'API', value: 'API' },
	{ name: 'Event', value: 'EVENT' },
	{ name: 'Import', value: 'IMPORT' },
	{ name: 'Manual', value: 'MANUAL' },
	{ name: 'Other', value: 'OTHER' },
	{ name: 'Outbound', value: 'OUTBOUND' },
	{ name: 'Referral', value: 'REFERRAL' },
	{ name: 'Social', value: 'SOCIAL' },
	{ name: 'Web', value: 'WEB' },
];

const body = (property: string): INodeProperties['routing'] => ({
	send: { type: 'body', property },
});

// Sent only when filled in, so an empty box never blanks a field.
const optionalBody = (property: string): INodeProperties['routing'] => ({
	send: { type: 'body', property, value: '={{ $value || undefined }}' },
});

const nameAndContact = (routing: typeof body): INodeProperties[] => [
	{
		displayName: 'First Name',
		name: 'firstName',
		type: 'string',
		default: '',
		routing: routing('first_name'),
	},
	{
		displayName: 'Last Name',
		name: 'lastName',
		type: 'string',
		default: '',
		routing: routing('last_name'),
	},
	{
		displayName: 'Email',
		name: 'email',
		type: 'string',
		placeholder: 'e.g. nathan@example.com',
		default: '',
		routing: routing('email'),
	},
	{
		displayName: 'Phone',
		name: 'phone',
		type: 'string',
		placeholder: 'e.g. +573001234567',
		default: '',
		description: 'In international format, starting with + and the country code',
		routing: routing('phone'),
	},
];

const otherFields: INodeProperties[] = [
	{
		displayName: 'City',
		name: 'city',
		type: 'string',
		default: '',
		routing: body('city'),
	},
	{
		displayName: 'Country',
		name: 'country',
		type: 'string',
		placeholder: 'e.g. CO',
		default: '',
		description: 'Two-letter country code',
		routing: { send: { type: 'body', property: 'country', value: '={{ $value.toUpperCase() }}' } },
	},
	{
		displayName: 'Funnel Stage Name or ID',
		name: 'funnelStageId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getFunnelStages' },
		default: '',
		description:
			'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		routing: body('funnel_stage_id'),
	},
	{
		displayName: 'Instagram',
		name: 'instagram',
		type: 'string',
		placeholder: 'e.g. nathan.smith',
		default: '',
		description: 'Instagram username, without the @',
		routing: body('instagram'),
	},
	{
		displayName: 'Origin',
		name: 'origin',
		type: 'options',
		options: ORIGINS,
		default: 'API',
		description: 'Where the contact came from',
		routing: body('origin'),
	},
	{
		displayName: 'Owner Name or ID',
		name: 'ownerMemberId',
		type: 'options',
		typeOptions: { loadOptionsMethod: 'getMembers' },
		default: '',
		description:
			'The member who owns the contact. Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>.',
		routing: body('owner_member_id'),
	},
];

const byName = (a: INodeProperties, b: INodeProperties) =>
	a.displayName.localeCompare(b.displayName);

const query = (property: string, value?: string): INodeProperties['routing'] => ({
	send: { type: 'query', property, ...(value ? { value } : {}) },
});

export const contactDescription: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: { show: { resource } },
		options: [
			{
				name: 'Create',
				value: 'create',
				action: 'Create a contact',
				description: 'Create a new contact',
				routing: {
					request: { method: 'POST', url: '/contacts' },
					send: { preSend: [sendCustomProperties] },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
			{
				name: 'Delete',
				value: 'delete',
				action: 'Delete a contact',
				description: 'Delete a contact permanently',
				routing: {
					request: { method: 'DELETE' },
					output: {
						postReceive: [{ type: 'set', properties: { value: '={{ { "deleted": true } }}' } }],
					},
				},
			},
			{
				name: 'Get',
				value: 'get',
				action: 'Get a contact',
				description: 'Get a single contact',
				routing: {
					request: { method: 'GET' },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
			{
				name: 'Get Many',
				value: 'getAll',
				action: 'Get many contacts',
				description: 'Get many contacts',
				routing: {
					request: { method: 'GET', url: '/contacts' },
					send: { paginate: true },
					operations: { pagination: cursorPagination(200, SIMPLE_FIELDS) },
				},
			},
			{
				name: 'Update',
				value: 'update',
				action: 'Update a contact',
				description: 'Change fields of a contact',
				routing: {
					request: { method: 'PATCH' },
					send: { preSend: [sendCustomProperties] },
					output: { postReceive: [simplifyOutput(SIMPLE_FIELDS)] },
				},
			},
		],
		default: 'getAll',
	},

	// Get, Update, Delete
	{
		displayName: 'Contact',
		name: 'contactId',
		type: 'resourceLocator',
		default: { mode: 'list', value: '' },
		required: true,
		displayOptions: { show: show('get', 'update', 'delete') },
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
		routing: { request: { url: '=/contacts/{{ toPathSegment($value) }}' } },
	},

	// Create
	...nameAndContact(optionalBody).map((field) => ({
		...field,
		displayOptions: { show: show('create') },
	})),
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show('create') },
		options: otherFields,
	},

	// Update
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: { show: show('update') },
		options: [...nameAndContact(body), ...otherFields].sort(byName),
	},

	customPropertiesField({ show: show('create', 'update') }),

	// Get Many
	...listProperties(show('getAll'), 200),
	{
		displayName: 'Search',
		name: 'q',
		type: 'string',
		displayOptions: { show: show('getAll') },
		default: '',
		description: 'Text to match against name, email and phone',
		routing: query('q', '={{ $value || undefined }}'),
	},
	{
		displayName: 'Filters',
		name: 'filters',
		type: 'collection',
		placeholder: 'Add Filter',
		default: {},
		displayOptions: { show: show('getAll') },
		options: [
			{
				displayName: 'Countries',
				name: 'country',
				type: 'string',
				placeholder: 'e.g. CO, PE',
				default: '',
				description: 'Two-letter country codes, separated by commas',
				routing: query(
					'country',
					'={{ $value.split(",").map((code) => code.trim().toUpperCase()).filter(Boolean) }}',
				),
			},
			{
				displayName: 'Created After',
				name: 'createdFrom',
				type: 'dateTime',
				default: '',
				description: 'Only contacts created on or after this day',
				routing: query('created_from', '={{ $value ? String($value).slice(0, 10) : undefined }}'),
			},
			{
				displayName: 'Created Before',
				name: 'createdTo',
				type: 'dateTime',
				default: '',
				description: 'Only contacts created on or before this day',
				routing: query('created_to', '={{ $value ? String($value).slice(0, 10) : undefined }}'),
			},
			{
				displayName: 'Email',
				name: 'email',
				type: 'string',
				placeholder: 'e.g. nathan@example.com',
				default: '',
				description: 'Only the contact with exactly this email, ignoring case',
				routing: query('email'),
			},
			{
				displayName: 'Funnel Stage Names or IDs',
				name: 'funnelStageIds',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getFunnelStages' },
				default: [],
				description:
					'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: query('funnel_stage_ids'),
			},
			{
				displayName: 'Origins',
				name: 'origin',
				type: 'multiOptions',
				options: ORIGINS,
				default: [],
				description: 'Where the contact came from',
				routing: query('origin'),
			},
			{
				displayName: 'Owner Names or IDs',
				name: 'ownerMemberIds',
				type: 'multiOptions',
				typeOptions: { loadOptionsMethod: 'getMembers' },
				default: [],
				description:
					'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
				routing: query('owner_member_id'),
			},
			{
				displayName: 'Phone',
				name: 'phone',
				type: 'string',
				placeholder: 'e.g. +573001234567',
				default: '',
				description: 'Only the contact with exactly this phone number, in international format',
				routing: query('phone'),
			},
			{
				displayName: 'Sort By',
				name: 'sort',
				type: 'options',
				options: [
					{ name: 'City', value: 'city' },
					{ name: 'Country', value: 'country' },
					{ name: 'Most Recent', value: 'recent' },
					{ name: 'Name', value: 'name' },
					{ name: 'Origin', value: 'origin' },
				],
				default: 'recent',
				routing: query('sort'),
			},
			{
				displayName: 'Sort Direction',
				name: 'sortDir',
				type: 'options',
				options: [
					{ name: 'Ascending', value: 'asc' },
					{ name: 'Descending', value: 'desc' },
				],
				default: 'desc',
				routing: query('sort_dir'),
			},
		],
	},

	simplifyProperty(show('create', 'get', 'getAll', 'update')),
];
