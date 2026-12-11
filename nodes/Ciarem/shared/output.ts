import type {
	DeclarativeRestApiSettings,
	IDataObject,
	IExecutePaginationFunctions,
	IExecuteSingleFunctions,
	IHttpRequestOptions,
	INodeExecutionData,
	INodeProperties,
} from 'n8n-workflow';

/**
 * Makes a send safe to retry: the API returns the first result for a repeated
 * key instead of sending twice. The key is the execution, node and item.
 */
export async function idempotencyKey(
	this: IExecuteSingleFunctions,
	requestOptions: IHttpRequestOptions,
): Promise<IHttpRequestOptions> {
	const executionId = this.getExecutionId();
	if (executionId) {
		requestOptions.headers = {
			...requestOptions.headers,
			'Idempotency-Key': `n8n-${executionId}-${this.getNode().id}-${this.getItemIndex()}`,
		};
	}
	return requestOptions;
}

type ListBody = { items?: IDataObject[]; next_cursor?: string | null };

function pick(json: IDataObject, fields: string[]): IDataObject {
	const out: IDataObject = {};
	for (const field of fields) {
		if (field in json) out[field] = json[field];
	}
	return out;
}

/** Trims a single-record response to `fields` when Simplify is on. */
export function simplifyOutput(fields: string[]) {
	return async function (
		this: IExecuteSingleFunctions,
		items: INodeExecutionData[],
	): Promise<INodeExecutionData[]> {
		if (!this.getNodeParameter('simplify', true)) return items;
		return items.map((item) => ({ ...item, json: pick(item.json, fields) }));
	};
}

/**
 * Reads a list endpoint (`{ items, next_cursor }`) page by page.
 *
 * It serves both Return All and Limit, so a limit above the page size still
 * works. n8n's built-in cursor pagination replaces the whole query string on
 * every page, which drops the filters; this one keeps them.
 */
export function cursorPagination(pageSize: number, simplifyFields?: string[]) {
	return async function (
		this: IExecutePaginationFunctions,
		requestOptions: DeclarativeRestApiSettings.ResultOptions,
	): Promise<INodeExecutionData[]> {
		const returnAll = this.getNodeParameter('returnAll', false) as boolean;
		const limit = returnAll ? Infinity : (this.getNodeParameter('limit', 50) as number);
		const simplify = simplifyFields !== undefined && this.getNodeParameter('simplify', true);
		const pairedItem = { item: this.getItemIndex() };

		const items: INodeExecutionData[] = [];
		let cursor: string | undefined;
		do {
			requestOptions.options.qs = {
				...requestOptions.options.qs,
				limit: Math.min(pageSize, limit - items.length),
				...(cursor ? { cursor } : {}),
			};
			const [page] = await this.makeRoutingRequest(requestOptions);
			const body = (page?.json ?? {}) as ListBody;
			for (const json of body.items ?? []) {
				items.push({ json: simplify ? pick(json, simplifyFields) : json, pairedItem });
			}
			cursor = body.next_cursor ?? undefined;
		} while (cursor && items.length < limit);

		return returnAll ? items : items.slice(0, limit);
	};
}

type Show = { resource: string[]; operation: string[] };

/** The Return All and Limit pair every Get Many operation has. */
export function listProperties(show: Show, maxLimit: number): INodeProperties[] {
	return [
		{
			displayName: 'Return All',
			name: 'returnAll',
			type: 'boolean',
			displayOptions: { show },
			default: false,
			description: 'Whether to return all results or only up to a given limit',
		},
		{
			displayName: 'Limit',
			name: 'limit',
			type: 'number',
			displayOptions: { show: { ...show, returnAll: [false] } },
			typeOptions: { minValue: 1, maxValue: maxLimit },
			default: 50,
			description: 'Max number of results to return',
		},
	];
}

export function simplifyProperty(show: Show): INodeProperties {
	return {
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		displayOptions: { show },
		default: true,
		description: 'Whether to return a simplified version of the response instead of the raw data',
	};
}
