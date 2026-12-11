import type { INodeProperties } from 'n8n-workflow';

const showOnlyForContactGetMany = {
	operation: ['getAll'],
	resource: ['contact'],
};

export const contactGetManyDescription: INodeProperties[] = [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		displayOptions: {
			show: showOnlyForContactGetMany,
		},
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		routing: {
			send: {
				paginate: '={{ $value }}',
			},
			operations: {
				pagination: {
					type: 'generic',
					properties: {
						continue: '={{ !!$response.body.next_cursor }}',
						// n8n replaces the whole query string with this one, so every
						// filter of the original request must be repeated here.
						request: {
							qs: {
								q: '={{ $request.qs.q }}',
								cursor: '={{ $response.body?.next_cursor }}',
							},
						},
					},
				},
			},
		},
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		displayOptions: {
			show: {
				...showOnlyForContactGetMany,
				returnAll: [false],
			},
		},
		typeOptions: {
			minValue: 1,
			maxValue: 200,
		},
		default: 50,
		routing: {
			send: {
				type: 'query',
				property: 'limit',
			},
			output: {
				maxResults: '={{$value}}',
			},
		},
		description: 'Max number of results to return',
	},
	{
		displayName: 'Search',
		name: 'q',
		type: 'string',
		displayOptions: {
			show: showOnlyForContactGetMany,
		},
		default: '',
		description: 'Text to match against name, email and phone',
		routing: {
			send: {
				type: 'query',
				property: 'q',
				value: '={{ $value || undefined }}',
			},
		},
	},
];
